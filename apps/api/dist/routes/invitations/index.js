"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.invitationRoutes = invitationRoutes;
const zod_1 = require("zod");
const database_1 = require("@repo/database");
const crypto_1 = __importDefault(require("crypto"));
const bcrypt_1 = __importDefault(require("bcrypt"));
const email_1 = require("../../services/email");
const inviteSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    role: zod_1.z.enum(["ADMIN", "MEMBER", "VIEWER"]).default("MEMBER"),
});
const acceptInviteSchema = zod_1.z.object({
    token: zod_1.z.string(),
    password: zod_1.z.string().min(1),
    firstName: zod_1.z.string().optional(),
    lastName: zod_1.z.string().optional(),
});
async function invitationRoutes(fastify) {
    // Send invitation (Owner/Admin only)
    fastify.post("/", { onRequest: [fastify.authenticate] }, async (request, reply) => {
        const { email, role } = inviteSchema.parse(request.body);
        const { organizationId, userId, role: userRole, } = request.user;
        const appUrl = (process.env.APP_URL ||
            process.env.FRONTEND_URL ||
            "http://localhost:3000").replace(/\/$/, "");
        // Only OWNER and ADMIN can invite
        if (userRole !== "OWNER" && userRole !== "ADMIN") {
            return reply
                .status(403)
                .send({ error: "Only owners and admins can invite users" });
        }
        // Check if user already exists in org
        const existingUser = await database_1.prisma.user.findUnique({
            where: { email },
            select: {
                id: true,
                organizationId: true,
                deletedAt: true,
            },
        });
        if (existingUser &&
            existingUser.organizationId === organizationId &&
            !existingUser.deletedAt) {
            return reply
                .status(400)
                .send({ error: "User is already a member of this organization" });
        }
        if (existingUser &&
            existingUser.organizationId !== organizationId &&
            !existingUser.deletedAt) {
            return reply.status(400).send({
                error: "User already belongs to another organization. Ask them to leave it first or invite a different email.",
            });
        }
        const now = new Date();
        const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
        const organization = await database_1.prisma.organization.findUnique({
            where: { id: organizationId },
            select: { name: true },
        });
        if (!organization) {
            return reply.status(404).send({ error: "Organization not found" });
        }
        // Reuse existing invitation row if present (schema has unique [organizationId, email])
        const existingInvite = await database_1.prisma.invitation.findUnique({
            where: { organizationId_email: { organizationId, email } },
        });
        if (existingInvite &&
            !existingInvite.acceptedAt &&
            existingInvite.expiresAt > now) {
            return reply
                .status(400)
                .send({ error: "Pending invitation already exists for this email" });
        }
        // Generate invitation token
        const token = crypto_1.default.randomBytes(32).toString("hex");
        const invitationLink = `${appUrl}/invite/accept?token=${token}`;
        const invitation = existingInvite
            ? await database_1.prisma.invitation.update({
                where: { id: existingInvite.id },
                data: {
                    role: role,
                    token,
                    invitedBy: userId,
                    expiresAt,
                    acceptedAt: null,
                },
            })
            : await database_1.prisma.invitation.create({
                data: {
                    email,
                    role: role,
                    token,
                    organizationId,
                    invitedBy: userId,
                    expiresAt,
                },
            });
        try {
            await (0, email_1.sendInvitationEmail)({
                toEmail: email,
                organizationName: organization.name,
                role: invitation.role,
                inviteLink: invitationLink,
                expiresAt: invitation.expiresAt,
            });
        }
        catch (error) {
            await database_1.prisma.invitation.delete({ where: { id: invitation.id } }).catch((cleanupError) => {
                request.log.error({ err: cleanupError, invitationId: invitation.id }, "Failed to cleanup invitation after email error");
            });
            request.log.error({ err: error, email, organizationId }, "Failed to send invitation email");
            return reply.status(500).send({
                error: "Invitation email could not be sent. Check email settings and try again.",
            });
        }
        return reply.status(201).send({
            invitation: {
                id: invitation.id,
                email: invitation.email,
                role: invitation.role,
                expiresAt: invitation.expiresAt,
            },
            // Remove this in production - only for testing
            token: process.env.NODE_ENV === "development" ? token : undefined,
            invitationLink: process.env.NODE_ENV === "development" ? invitationLink : undefined,
        });
    });
    // List pending invitations
    fastify.get("/", { onRequest: [fastify.authenticate] }, async (request, reply) => {
        const { organizationId, role: userRole } = request.user;
        if (userRole !== "OWNER" && userRole !== "ADMIN") {
            return reply
                .status(403)
                .send({ error: "Only owners and admins can view invitations" });
        }
        const invitations = await database_1.prisma.invitation.findMany({
            where: {
                organizationId,
                acceptedAt: null,
                expiresAt: { gt: new Date() },
            },
            orderBy: { createdAt: "desc" },
        });
        return reply.send({ invitations });
    });
    // Cancel invitation
    fastify.delete("/:id", { onRequest: [fastify.authenticate] }, async (request, reply) => {
        const { organizationId, role: userRole } = request.user;
        const { id } = request.params;
        if (userRole !== "OWNER" && userRole !== "ADMIN") {
            return reply
                .status(403)
                .send({ error: "Only owners and admins can cancel invitations" });
        }
        const invitation = await database_1.prisma.invitation.findFirst({
            where: {
                id,
                organizationId,
            },
        });
        if (!invitation) {
            return reply.status(404).send({ error: "Invitation not found" });
        }
        await database_1.prisma.invitation.delete({
            where: { id },
        });
        return reply.send({ message: "Invitation cancelled" });
    });
    // Validate invitation token
    fastify.get("/validate", async (request, reply) => {
        const { token } = request.query;
        const invitation = await database_1.prisma.invitation.findUnique({
            where: { token },
            include: { organization: true },
        });
        if (!invitation ||
            invitation.acceptedAt ||
            invitation.expiresAt < new Date()) {
            return reply
                .status(400)
                .send({ error: "Invalid or expired invitation" });
        }
        const existingUser = await database_1.prisma.user.findUnique({
            where: { email: invitation.email },
            select: {
                id: true,
                deletedAt: true,
                passwordHash: true,
            },
        });
        return reply.send({
            valid: true,
            email: invitation.email,
            organization: {
                name: invitation.organization.name,
            },
            role: invitation.role,
            hasExistingAccount: Boolean(existingUser),
            accountActive: Boolean(existingUser && !existingUser.deletedAt),
            canDirectLogin: Boolean(existingUser?.passwordHash),
        });
    });
    // Accept invitation
    fastify.post("/accept", async (request, reply) => {
        const { token, password, firstName, lastName } = acceptInviteSchema.parse(request.body);
        const invitation = await database_1.prisma.invitation.findUnique({
            where: { token },
            include: { organization: true },
        });
        if (!invitation ||
            invitation.acceptedAt ||
            invitation.expiresAt < new Date()) {
            return reply.status(400).send({ error: "Invalid or expired invitation" });
        }
        // Check if user already exists
        const existingUser = await database_1.prisma.user.findUnique({
            where: { email: invitation.email },
            select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
                role: true,
                passwordHash: true,
                organizationId: true,
                deletedAt: true,
            },
        });
        const now = new Date();
        let result = null;
        if (existingUser) {
            if (!existingUser.passwordHash) {
                if (password.length < 8) {
                    return reply
                        .status(400)
                        .send({ error: "Password must be at least 8 characters" });
                }
            }
            else {
                const validPassword = await bcrypt_1.default.compare(password, existingUser.passwordHash);
                if (!validPassword) {
                    return reply.status(401).send({ error: "Invalid credentials" });
                }
            }
            // A user can only belong to one active organization at a time.
            if (existingUser.organizationId !== invitation.organizationId &&
                !existingUser.deletedAt) {
                return reply.status(409).send({
                    error: "This account already belongs to another organization. Leave that organization first, then accept this invitation.",
                });
            }
            result = await database_1.prisma.$transaction(async (tx) => {
                const user = await tx.user.update({
                    where: { id: existingUser.id },
                    data: {
                        firstName: existingUser.firstName ?? firstName,
                        lastName: existingUser.lastName ?? lastName,
                        passwordHash: existingUser.passwordHash
                            ? undefined
                            : await bcrypt_1.default.hash(password, 12),
                        organizationId: invitation.organizationId,
                        role: invitation.role,
                        emailVerified: true,
                        deletedAt: null,
                        lastLoginAt: now,
                    },
                });
                await tx.invitation.update({
                    where: { id: invitation.id },
                    data: { acceptedAt: now },
                });
                return user;
            });
        }
        else {
            if (password.length < 8) {
                return reply
                    .status(400)
                    .send({ error: "Password must be at least 8 characters" });
            }
            const passwordHash = await bcrypt_1.default.hash(password, 12);
            result = await database_1.prisma.$transaction(async (tx) => {
                const user = await tx.user.create({
                    data: {
                        email: invitation.email,
                        passwordHash,
                        firstName,
                        lastName,
                        organizationId: invitation.organizationId,
                        role: invitation.role,
                        emailVerified: true, // Auto-verify since they came through invitation
                        lastLoginAt: now,
                    },
                });
                await tx.invitation.update({
                    where: { id: invitation.id },
                    data: { acceptedAt: now },
                });
                return user;
            });
        }
        // Generate tokens
        if (!result) {
            return reply.status(500).send({ error: "Failed to accept invitation" });
        }
        const accessToken = fastify.jwt.sign({
            userId: result.id,
            organizationId: result.organizationId,
            role: result.role,
        });
        const refreshToken = fastify.jwt.sign({ userId: result.id, type: "refresh" }, { expiresIn: "7d" });
        await database_1.prisma.refreshToken.create({
            data: {
                userId: result.id,
                token: refreshToken,
                expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            },
        });
        return reply.status(201).send({
            message: "Invitation accepted successfully",
            user: {
                id: result.id,
                email: result.email,
                firstName: result.firstName,
                lastName: result.lastName,
                role: result.role,
                organization: {
                    id: invitation.organization.id,
                    name: invitation.organization.name,
                    slug: invitation.organization.slug,
                },
            },
            accessToken,
            refreshToken,
        });
    });
}
