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
var updateRoleSchema = z.object({
    role: z.enum(["OWNER", "ADMIN", "MEMBER", "VIEWER"]),
});
export function memberRoutes(fastify) {
    return __awaiter(this, void 0, void 0, function () {
        var _this = this;
        return __generator(this, function (_a) {
            // List all organization members
            fastify.get("/", { onRequest: [fastify.authenticate] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var organizationId, members;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            organizationId = request.user.organizationId;
                            return [4 /*yield*/, prisma.user.findMany({
                                    where: {
                                        organizationId: organizationId,
                                        deletedAt: null,
                                    },
                                    select: {
                                        id: true,
                                        email: true,
                                        firstName: true,
                                        lastName: true,
                                        role: true,
                                        avatarUrl: true,
                                        lastLoginAt: true,
                                        createdAt: true,
                                    },
                                    orderBy: {
                                        createdAt: "desc",
                                    },
                                })];
                        case 1:
                            members = _a.sent();
                            return [2 /*return*/, reply.send({ members: members })];
                    }
                });
            }); });
            // Get single member
            fastify.get("/:id", { onRequest: [fastify.authenticate] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var organizationId, id, member;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            organizationId = request.user.organizationId;
                            id = request.params.id;
                            return [4 /*yield*/, prisma.user.findFirst({
                                    where: {
                                        id: id,
                                        organizationId: organizationId,
                                        deletedAt: null,
                                    },
                                    select: {
                                        id: true,
                                        email: true,
                                        firstName: true,
                                        lastName: true,
                                        role: true,
                                        avatarUrl: true,
                                        lastLoginAt: true,
                                        createdAt: true,
                                    },
                                })];
                        case 1:
                            member = _a.sent();
                            if (!member) {
                                return [2 /*return*/, reply.status(404).send({ error: "Member not found" })];
                            }
                            return [2 /*return*/, reply.send({ member: member })];
                    }
                });
            }); });
            // Update member role (Owner/Admin only)
            fastify.patch("/:id/role", { onRequest: [fastify.authenticate] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var _a, userId, organizationId, userRole, id, role, targetUser, member;
                return __generator(this, function (_b) {
                    switch (_b.label) {
                        case 0:
                            _a = request.user, userId = _a.userId, organizationId = _a.organizationId, userRole = _a.role;
                            id = request.params.id;
                            role = updateRoleSchema.parse(request.body).role;
                            // Only OWNER and ADMIN can update roles
                            if (userRole !== "OWNER" && userRole !== "ADMIN") {
                                return [2 /*return*/, reply
                                        .status(403)
                                        .send({ error: "Only owners and admins can update roles" })];
                            }
                            if (!(userRole === "ADMIN")) return [3 /*break*/, 2];
                            if (role === "OWNER") {
                                return [2 /*return*/, reply
                                        .status(403)
                                        .send({ error: "Only owners can assign owner role" })];
                            }
                            return [4 /*yield*/, prisma.user.findFirst({
                                    where: { id: id, organizationId: organizationId },
                                })];
                        case 1:
                            targetUser = _b.sent();
                            if ((targetUser === null || targetUser === void 0 ? void 0 : targetUser.role) === "OWNER") {
                                return [2 /*return*/, reply
                                        .status(403)
                                        .send({ error: "Admins cannot modify owner roles" })];
                            }
                            _b.label = 2;
                        case 2:
                            // Cannot change own role if you're the owner (prevent orphan org)
                            if (id === userId && userRole === "OWNER") {
                                return [2 /*return*/, reply
                                        .status(400)
                                        .send({ error: "Owner cannot change their own role" })];
                            }
                            return [4 /*yield*/, prisma.user.update({
                                    where: {
                                        id: id,
                                        organizationId: organizationId,
                                    },
                                    data: {
                                        role: role,
                                    },
                                    select: {
                                        id: true,
                                        email: true,
                                        firstName: true,
                                        lastName: true,
                                        role: true,
                                    },
                                })];
                        case 3:
                            member = _b.sent();
                            return [2 /*return*/, reply.send({
                                    message: "Role updated successfully",
                                    member: member,
                                })];
                    }
                });
            }); });
            // Remove member (Owner/Admin only, cannot remove owner)
            fastify.delete("/:id", { onRequest: [fastify.authenticate] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var _a, userId, organizationId, userRole, id, targetUser;
                return __generator(this, function (_b) {
                    switch (_b.label) {
                        case 0:
                            _a = request.user, userId = _a.userId, organizationId = _a.organizationId, userRole = _a.role;
                            id = request.params.id;
                            // Only OWNER and ADMIN can remove members
                            if (userRole !== "OWNER" && userRole !== "ADMIN") {
                                return [2 /*return*/, reply
                                        .status(403)
                                        .send({ error: "Only owners and admins can remove members" })];
                            }
                            return [4 /*yield*/, prisma.user.findFirst({
                                    where: { id: id, organizationId: organizationId },
                                })];
                        case 1:
                            targetUser = _b.sent();
                            if (!targetUser) {
                                return [2 /*return*/, reply.status(404).send({ error: "Member not found" })];
                            }
                            // Cannot remove owner
                            if (targetUser.role === "OWNER") {
                                return [2 /*return*/, reply
                                        .status(403)
                                        .send({ error: "Cannot remove organization owner" })];
                            }
                            // ADMIN cannot remove other ADMINS
                            if (userRole === "ADMIN" && targetUser.role === "ADMIN") {
                                return [2 /*return*/, reply
                                        .status(403)
                                        .send({ error: "Admins cannot remove other admins" })];
                            }
                            // Cannot remove yourself
                            if (id === userId) {
                                return [2 /*return*/, reply
                                        .status(400)
                                        .send({
                                        error: "Cannot remove yourself. Use leave organization instead.",
                                    })];
                            }
                            return [4 /*yield*/, prisma.user.update({
                                    where: { id: id },
                                    data: { deletedAt: new Date() },
                                })];
                        case 2:
                            _b.sent();
                            return [2 /*return*/, reply.send({ message: "Member removed successfully" })];
                    }
                });
            }); });
            // Leave organization (for members only, not owner)
            fastify.post("/leave", { onRequest: [fastify.authenticate] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var _a, userId, userRole;
                return __generator(this, function (_b) {
                    switch (_b.label) {
                        case 0:
                            _a = request.user, userId = _a.userId, userRole = _a.role;
                            if (userRole === "OWNER") {
                                return [2 /*return*/, reply.status(400).send({
                                        error: "Owner cannot leave organization. Transfer ownership first or delete the organization.",
                                    })];
                            }
                            return [4 /*yield*/, prisma.user.update({
                                    where: { id: userId },
                                    data: { deletedAt: new Date() },
                                })];
                        case 1:
                            _b.sent();
                            return [2 /*return*/, reply.send({ message: "Successfully left the organization" })];
                    }
                });
            }); });
            return [2 /*return*/];
        });
    });
}
