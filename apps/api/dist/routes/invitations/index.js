var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g;
    return g = { next: verb(0), "throw": verb(1), "return": verb(2) }, typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
import { z } from "zod";
import { prisma } from "@repo/database";
import crypto from "crypto";
import bcrypt from "bcrypt";
var inviteSchema = z.object({
    email: z.string().email(),
    role: z.enum(["ADMIN", "MEMBER", "VIEWER"]).default("MEMBER"),
});
var acceptInviteSchema = z.object({
    token: z.string(),
    password: z.string().min(1),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
});
export function invitationRoutes(fastify) {
    return __awaiter(this, void 0, void 0, function () {
        var _this = this;
        return __generator(this, function (_a) {
            // Send invitation (Owner/Admin only)
            fastify.post("/", { onRequest: [fastify.authenticate] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var _a, email, role, _b, organizationId, userId, userRole, existingUser, now, expiresAt, existingInvite, token, invitation, _c;
                return __generator(this, function (_d) {
                    switch (_d.label) {
                        case 0:
                            _a = inviteSchema.parse(request.body), email = _a.email, role = _a.role;
                            _b = request.user, organizationId = _b.organizationId, userId = _b.userId, userRole = _b.role;
                            // Only OWNER and ADMIN can invite
                            if (userRole !== "OWNER" && userRole !== "ADMIN") {
                                return [2 /*return*/, reply
                                        .status(403)
                                        .send({ error: "Only owners and admins can invite users" })];
                            }
                            return [4 /*yield*/, prisma.user.findUnique({
                                    where: { email: email },
                                    select: {
                                        id: true,
                                        organizationId: true,
                                        deletedAt: true,
                                    },
                                })];
                        case 1:
                            existingUser = _d.sent();
                            if (existingUser &&
                                existingUser.organizationId === organizationId &&
                                !existingUser.deletedAt) {
                                return [2 /*return*/, reply
                                        .status(400)
                                        .send({ error: "User is already a member of this organization" })];
                            }
                            if (existingUser &&
                                existingUser.organizationId !== organizationId &&
                                !existingUser.deletedAt) {
                                return [2 /*return*/, reply.status(400).send({
                                        error: "User already belongs to another organization. Ask them to leave it first or invite a different email.",
                                    })];
                            }
                            now = new Date();
                            expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
                            return [4 /*yield*/, prisma.invitation.findUnique({
                                    where: { organizationId_email: { organizationId: organizationId, email: email } },
                                })];
                        case 2:
                            existingInvite = _d.sent();
                            if (existingInvite &&
                                !existingInvite.acceptedAt &&
                                existingInvite.expiresAt > now) {
                                return [2 /*return*/, reply
                                        .status(400)
                                        .send({ error: "Pending invitation already exists for this email" })];
                            }
                            token = crypto.randomBytes(32).toString("hex");
                            if (!existingInvite) return [3 /*break*/, 4];
                            return [4 /*yield*/, prisma.invitation.update({
                                    where: { id: existingInvite.id },
                                    data: {
                                        role: role,
                                        token: token,
                                        invitedBy: userId,
                                        expiresAt: expiresAt,
                                        acceptedAt: null,
                                    },
                                })];
                        case 3:
                            _c = _d.sent();
                            return [3 /*break*/, 6];
                        case 4: return [4 /*yield*/, prisma.invitation.create({
                                data: {
                                    email: email,
                                    role: role,
                                    token: token,
                                    organizationId: organizationId,
                                    invitedBy: userId,
                                    expiresAt: expiresAt,
                                },
                            })];
                        case 5:
                            _c = _d.sent();
                            _d.label = 6;
                        case 6:
                            invitation = _c;
                            // TODO: Send email with invitation link
                            // For now, return the token in response (for development)
                            console.log("\uD83D\uDCE7 Invitation sent to ".concat(email));
                            console.log("\uD83D\uDD17 Invitation link: ".concat(process.env.APP_URL, "/invite/accept?token=").concat(token));
                            return [2 /*return*/, reply.status(201).send({
                                    invitation: {
                                        id: invitation.id,
                                        email: invitation.email,
                                        role: invitation.role,
                                        expiresAt: invitation.expiresAt,
                                    },
                                    // Remove this in production - only for testing
                                    token: process.env.NODE_ENV === "development" ? token : undefined,
                                })];
                    }
                });
            }); });
            // List pending invitations
            fastify.get("/", { onRequest: [fastify.authenticate] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var _a, organizationId, userRole, invitations;
                return __generator(this, function (_b) {
                    switch (_b.label) {
                        case 0:
                            _a = request.user, organizationId = _a.organizationId, userRole = _a.role;
                            if (userRole !== "OWNER" && userRole !== "ADMIN") {
                                return [2 /*return*/, reply
                                        .status(403)
                                        .send({ error: "Only owners and admins can view invitations" })];
                            }
                            return [4 /*yield*/, prisma.invitation.findMany({
                                    where: {
                                        organizationId: organizationId,
                                        acceptedAt: null,
                                        expiresAt: { gt: new Date() },
                                    },
                                    orderBy: { createdAt: "desc" },
                                })];
                        case 1:
                            invitations = _b.sent();
                            return [2 /*return*/, reply.send({ invitations: invitations })];
                    }
                });
            }); });
            // Cancel invitation
            fastify.delete("/:id", { onRequest: [fastify.authenticate] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var _a, organizationId, userRole, id, invitation;
                return __generator(this, function (_b) {
                    switch (_b.label) {
                        case 0:
                            _a = request.user, organizationId = _a.organizationId, userRole = _a.role;
                            id = request.params.id;
                            if (userRole !== "OWNER" && userRole !== "ADMIN") {
                                return [2 /*return*/, reply
                                        .status(403)
                                        .send({ error: "Only owners and admins can cancel invitations" })];
                            }
                            return [4 /*yield*/, prisma.invitation.findFirst({
                                    where: {
                                        id: id,
                                        organizationId: organizationId,
                                    },
                                })];
                        case 1:
                            invitation = _b.sent();
                            if (!invitation) {
                                return [2 /*return*/, reply.status(404).send({ error: "Invitation not found" })];
                            }
                            return [4 /*yield*/, prisma.invitation.delete({
                                    where: { id: id },
                                })];
                        case 2:
                            _b.sent();
                            return [2 /*return*/, reply.send({ message: "Invitation cancelled" })];
                    }
                });
            }); });
            // Validate invitation token
            fastify.get("/validate", function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var token, invitation, existingUser;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            token = request.query.token;
                            return [4 /*yield*/, prisma.invitation.findUnique({
                                    where: { token: token },
                                    include: { organization: true },
                                })];
                        case 1:
                            invitation = _a.sent();
                            if (!invitation ||
                                invitation.acceptedAt ||
                                invitation.expiresAt < new Date()) {
                                return [2 /*return*/, reply
                                        .status(400)
                                        .send({ error: "Invalid or expired invitation" })];
                            }
                            return [4 /*yield*/, prisma.user.findUnique({
                                    where: { email: invitation.email },
                                    select: {
                                        id: true,
                                        deletedAt: true,
                                        passwordHash: true,
                                    },
                                })];
                        case 2:
                            existingUser = _a.sent();
                            return [2 /*return*/, reply.send({
                                    valid: true,
                                    email: invitation.email,
                                    organization: {
                                        name: invitation.organization.name,
                                    },
                                    role: invitation.role,
                                    hasExistingAccount: Boolean(existingUser),
                                    accountActive: Boolean(existingUser && !existingUser.deletedAt),
                                    canDirectLogin: Boolean(existingUser === null || existingUser === void 0 ? void 0 : existingUser.passwordHash),
                                })];
                    }
                });
            }); });
            // Accept invitation
            fastify.post("/accept", function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var _a, token, password, firstName, lastName, invitation, existingUser, now, result, validPassword, passwordHash_1, accessToken, refreshToken;
                var _this = this;
                return __generator(this, function (_b) {
                    switch (_b.label) {
                        case 0:
                            _a = acceptInviteSchema.parse(request.body), token = _a.token, password = _a.password, firstName = _a.firstName, lastName = _a.lastName;
                            return [4 /*yield*/, prisma.invitation.findUnique({
                                    where: { token: token },
                                    include: { organization: true },
                                })];
                        case 1:
                            invitation = _b.sent();
                            if (!invitation ||
                                invitation.acceptedAt ||
                                invitation.expiresAt < new Date()) {
                                return [2 /*return*/, reply.status(400).send({ error: "Invalid or expired invitation" })];
                            }
                            return [4 /*yield*/, prisma.user.findUnique({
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
                                })];
                        case 2:
                            existingUser = _b.sent();
                            now = new Date();
                            result = null;
                            if (!existingUser) return [3 /*break*/, 7];
                            if (!!existingUser.passwordHash) return [3 /*break*/, 3];
                            if (password.length < 8) {
                                return [2 /*return*/, reply
                                        .status(400)
                                        .send({ error: "Password must be at least 8 characters" })];
                            }
                            return [3 /*break*/, 5];
                        case 3: return [4 /*yield*/, bcrypt.compare(password, existingUser.passwordHash)];
                        case 4:
                            validPassword = _b.sent();
                            if (!validPassword) {
                                return [2 /*return*/, reply.status(401).send({ error: "Invalid credentials" })];
                            }
                            _b.label = 5;
                        case 5:
                            // A user can only belong to one active organization at a time.
                            if (existingUser.organizationId !== invitation.organizationId &&
                                !existingUser.deletedAt) {
                                return [2 /*return*/, reply.status(409).send({
                                        error: "This account already belongs to another organization. Leave that organization first, then accept this invitation.",
                                    })];
                            }
                            return [4 /*yield*/, prisma.$transaction(function (tx) { return __awaiter(_this, void 0, void 0, function () {
                                    var user, _a, _b, _c;
                                    var _d, _e;
                                    var _f, _g;
                                    return __generator(this, function (_h) {
                                        switch (_h.label) {
                                            case 0:
                                                _b = (_a = tx.user).update;
                                                _d = {
                                                    where: { id: existingUser.id }
                                                };
                                                _e = {
                                                    firstName: (_f = existingUser.firstName) !== null && _f !== void 0 ? _f : firstName,
                                                    lastName: (_g = existingUser.lastName) !== null && _g !== void 0 ? _g : lastName
                                                };
                                                if (!existingUser.passwordHash) return [3 /*break*/, 1];
                                                _c = undefined;
                                                return [3 /*break*/, 3];
                                            case 1: return [4 /*yield*/, bcrypt.hash(password, 12)];
                                            case 2:
                                                _c = _h.sent();
                                                _h.label = 3;
                                            case 3: return [4 /*yield*/, _b.apply(_a, [(_d.data = (_e.passwordHash = _c,
                                                        _e.organizationId = invitation.organizationId,
                                                        _e.role = invitation.role,
                                                        _e.emailVerified = true,
                                                        _e.deletedAt = null,
                                                        _e.lastLoginAt = now,
                                                        _e),
                                                        _d)])];
                                            case 4:
                                                user = _h.sent();
                                                return [4 /*yield*/, tx.invitation.update({
                                                        where: { id: invitation.id },
                                                        data: { acceptedAt: now },
                                                    })];
                                            case 5:
                                                _h.sent();
                                                return [2 /*return*/, user];
                                        }
                                    });
                                }); })];
                        case 6:
                            result = _b.sent();
                            return [3 /*break*/, 10];
                        case 7:
                            if (password.length < 8) {
                                return [2 /*return*/, reply
                                        .status(400)
                                        .send({ error: "Password must be at least 8 characters" })];
                            }
                            return [4 /*yield*/, bcrypt.hash(password, 12)];
                        case 8:
                            passwordHash_1 = _b.sent();
                            return [4 /*yield*/, prisma.$transaction(function (tx) { return __awaiter(_this, void 0, void 0, function () {
                                    var user;
                                    return __generator(this, function (_a) {
                                        switch (_a.label) {
                                            case 0: return [4 /*yield*/, tx.user.create({
                                                    data: {
                                                        email: invitation.email,
                                                        passwordHash: passwordHash_1,
                                                        firstName: firstName,
                                                        lastName: lastName,
                                                        organizationId: invitation.organizationId,
                                                        role: invitation.role,
                                                        emailVerified: true, // Auto-verify since they came through invitation
                                                        lastLoginAt: now,
                                                    },
                                                })];
                                            case 1:
                                                user = _a.sent();
                                                return [4 /*yield*/, tx.invitation.update({
                                                        where: { id: invitation.id },
                                                        data: { acceptedAt: now },
                                                    })];
                                            case 2:
                                                _a.sent();
                                                return [2 /*return*/, user];
                                        }
                                    });
                                }); })];
                        case 9:
                            result = _b.sent();
                            _b.label = 10;
                        case 10:
                            // Generate tokens
                            if (!result) {
                                return [2 /*return*/, reply.status(500).send({ error: "Failed to accept invitation" })];
                            }
                            accessToken = fastify.jwt.sign({
                                userId: result.id,
                                organizationId: result.organizationId,
                                role: result.role,
                            });
                            refreshToken = fastify.jwt.sign({ userId: result.id, type: "refresh" }, { expiresIn: "7d" });
                            return [4 /*yield*/, prisma.refreshToken.create({
                                    data: {
                                        userId: result.id,
                                        token: refreshToken,
                                        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
                                    },
                                })];
                        case 11:
                            _b.sent();
                            return [2 /*return*/, reply.status(201).send({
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
                                    accessToken: accessToken,
                                    refreshToken: refreshToken,
                                })];
                    }
                });
            }); });
            return [2 /*return*/];
        });
    });
}
