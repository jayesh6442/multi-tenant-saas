"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendInvitationEmail = sendInvitationEmail;
const node_net_1 = __importDefault(require("node:net"));
const node_tls_1 = __importDefault(require("node:tls"));
function parseBoolean(value, fallback) {
    if (!value)
        return fallback;
    return ["1", "true", "yes", "on"].includes(value.toLowerCase());
}
function getEmailConfig() {
    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT || 465);
    const secure = parseBoolean(process.env.SMTP_SECURE, port === 465);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    const from = process.env.EMAIL_FROM;
    const appName = process.env.APP_NAME || "Real Estate CRM";
    if (!host || !from || Number.isNaN(port)) {
        throw new Error("Email is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_SECURE and EMAIL_FROM.");
    }
    if ((user && !pass) || (!user && pass)) {
        throw new Error("SMTP auth config is incomplete. Set both SMTP_USER and SMTP_PASS.");
    }
    return { host, port, secure, user, pass, from, appName };
}
function formatRole(role) {
    return role.charAt(0) + role.slice(1).toLowerCase();
}
function formatExpiry(expiresAt) {
    return new Intl.DateTimeFormat("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
    }).format(expiresAt);
}
function sanitizeHeader(value) {
    return value.replace(/[\r\n]+/g, " ").trim();
}
function normalizeBody(value) {
    return value.replace(/\r?\n/g, "\r\n");
}
function dotStuff(value) {
    return value
        .split("\r\n")
        .map((line) => (line.startsWith(".") ? `.${line}` : line))
        .join("\r\n");
}
function envelopeFrom(from) {
    const match = from.match(/<([^>]+)>/);
    return match?.[1] || from.trim();
}
class SmtpClient {
    constructor(config, socket) {
        this.config = config;
        this.buffer = "";
        this.lineQueue = [];
        this.lineWaiters = [];
        this.closedError = null;
        this.socket = socket;
        this.socket.setEncoding("utf8");
        this.socket.on("data", (chunk) => {
            this.buffer += chunk;
            this.flushLines();
        });
        this.socket.on("error", (error) => {
            this.closedError = error;
        });
        this.socket.on("close", () => {
            if (!this.closedError) {
                this.closedError = new Error("SMTP connection closed");
            }
        });
    }
    static async connect(config) {
        const socket = await new Promise((resolve, reject) => {
            if (config.secure) {
                const tlsSocket = node_tls_1.default.connect({
                    host: config.host,
                    port: config.port,
                    servername: config.host,
                }, () => resolve(tlsSocket));
                tlsSocket.once("error", reject);
                return;
            }
            const plainSocket = node_net_1.default.connect({
                host: config.host,
                port: config.port,
            }, () => resolve(plainSocket));
            plainSocket.once("error", reject);
        });
        return new SmtpClient(config, socket);
    }
    flushLines() {
        let index = this.buffer.indexOf("\r\n");
        while (index >= 0) {
            const line = this.buffer.slice(0, index);
            this.buffer = this.buffer.slice(index + 2);
            const waiter = this.lineWaiters.shift();
            if (waiter) {
                waiter(line);
            }
            else {
                this.lineQueue.push(line);
            }
            index = this.buffer.indexOf("\r\n");
        }
    }
    async nextLine(timeoutMs = 15000) {
        if (this.lineQueue.length > 0) {
            return this.lineQueue.shift();
        }
        if (this.closedError) {
            throw this.closedError;
        }
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                reject(new Error("Timed out waiting for SMTP response"));
            }, timeoutMs);
            this.lineWaiters.push((line) => {
                clearTimeout(timeout);
                resolve(line);
            });
        });
    }
    async readResponse() {
        const lines = [];
        let expectedCode = null;
        while (true) {
            const line = await this.nextLine();
            lines.push(line);
            const parsed = line.match(/^(\d{3})([ -])(.*)$/);
            if (!parsed)
                continue;
            const [, code, sep] = parsed;
            if (sep === "-") {
                if (!expectedCode)
                    expectedCode = code;
                continue;
            }
            if (!expectedCode || expectedCode === code) {
                return {
                    code: Number(code),
                    lines,
                };
            }
        }
    }
    write(command) {
        this.socket.write(command);
    }
    async command(command, expectedCodes) {
        this.write(`${command}\r\n`);
        const response = await this.readResponse();
        if (!expectedCodes.includes(response.code)) {
            throw new Error(`SMTP command failed (${command}): ${response.lines.join(" | ")}`);
        }
        return response;
    }
    async send({ to, subject, html, text }) {
        const greeting = await this.readResponse();
        if (greeting.code !== 220) {
            throw new Error(`SMTP server rejected connection: ${greeting.lines.join(" | ")}`);
        }
        await this.command("EHLO localhost", [250]);
        if (this.config.user && this.config.pass) {
            await this.command("AUTH LOGIN", [334]);
            await this.command(Buffer.from(this.config.user).toString("base64"), [334]);
            await this.command(Buffer.from(this.config.pass).toString("base64"), [235]);
        }
        await this.command(`MAIL FROM:<${envelopeFrom(this.config.from)}>`, [250]);
        await this.command(`RCPT TO:<${to}>`, [250, 251]);
        await this.command("DATA", [354]);
        const boundary = `boundary_${Date.now()}_${Math.random().toString(16).slice(2)}`;
        const message = dotStuff([
            `From: ${sanitizeHeader(this.config.from)}`,
            `To: ${sanitizeHeader(to)}`,
            `Subject: ${sanitizeHeader(subject)}`,
            `Date: ${new Date().toUTCString()}`,
            "MIME-Version: 1.0",
            `Content-Type: multipart/alternative; boundary="${boundary}"`,
            "",
            `--${boundary}`,
            'Content-Type: text/plain; charset="UTF-8"',
            "Content-Transfer-Encoding: 8bit",
            "",
            normalizeBody(text),
            "",
            `--${boundary}`,
            'Content-Type: text/html; charset="UTF-8"',
            "Content-Transfer-Encoding: 8bit",
            "",
            normalizeBody(html),
            "",
            `--${boundary}--`,
            "",
        ].join("\r\n"));
        this.write(`${message}\r\n.\r\n`);
        const dataResponse = await this.readResponse();
        if (dataResponse.code !== 250) {
            throw new Error(`SMTP DATA failed: ${dataResponse.lines.join(" | ")}`);
        }
        await this.command("QUIT", [221]);
        this.socket.end();
    }
}
async function sendEmail(params) {
    const config = getEmailConfig();
    const client = await SmtpClient.connect(config);
    await client.send(params);
}
async function sendInvitationEmail({ toEmail, organizationName, role, inviteLink, expiresAt, }) {
    const { appName } = getEmailConfig();
    const prettyRole = formatRole(role);
    const expiry = formatExpiry(expiresAt);
    const subject = `You're invited to join ${organizationName} on ${appName}`;
    const text = [
        `You've been invited to join ${organizationName} as ${prettyRole}.`,
        "",
        `Accept invitation: ${inviteLink}`,
        `Expires: ${expiry}`,
    ].join("\n");
    const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;line-height:1.5;color:#111827;">
      <h2 style="margin:0 0 12px;">You're invited to ${organizationName}</h2>
      <p style="margin:0 0 8px;">You've been invited as <strong>${prettyRole}</strong>.</p>
      <p style="margin:0 0 16px;">
        <a href="${inviteLink}" style="display:inline-block;background:#111827;color:#ffffff;padding:10px 14px;border-radius:6px;text-decoration:none;">
          Accept Invitation
        </a>
      </p>
      <p style="margin:0 0 8px;font-size:13px;color:#4b5563;">Or copy this link:</p>
      <p style="margin:0 0 8px;font-size:13px;word-break:break-all;">
        <a href="${inviteLink}">${inviteLink}</a>
      </p>
      <p style="margin:0;font-size:13px;color:#6b7280;">This invitation expires on ${expiry}.</p>
    </div>
  `;
    await sendEmail({
        to: toEmail,
        subject,
        html,
        text,
    });
}
