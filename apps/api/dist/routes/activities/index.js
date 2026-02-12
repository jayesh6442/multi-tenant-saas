var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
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
import { prisma, ActivityType } from "@repo/database";
import { requireCrmWriteAccess } from "../../plugins/rbac";
var createActivitySchema = z.object({
    type: z.nativeEnum(ActivityType),
    title: z.string().min(1),
    description: z.string().optional(),
    outcome: z.string().optional(),
    scheduledAt: z.string().datetime().optional(),
    duration: z.number().optional(),
    reminderAt: z.string().datetime().optional(),
    contactId: z.string().optional(),
    dealId: z.string().optional(),
    assignedToId: z.string().optional(),
});
var updateActivitySchema = z.object({
    title: z.string().min(1).optional(),
    description: z.string().optional(),
    outcome: z.string().optional(),
    scheduledAt: z.string().datetime().optional(),
    completedAt: z.string().datetime().optional(),
    duration: z.number().optional(),
    reminderAt: z.string().datetime().optional(),
});
export function activityRoutes(fastify) {
    return __awaiter(this, void 0, void 0, function () {
        var _this = this;
        return __generator(this, function (_a) {
            // List activities
            fastify.get("/", { onRequest: [fastify.authenticate] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var organizationId, _a, type, dealId, contactId, upcoming, completed, where, activities;
                return __generator(this, function (_b) {
                    switch (_b.label) {
                        case 0:
                            organizationId = request.user.organizationId;
                            _a = request.query, type = _a.type, dealId = _a.dealId, contactId = _a.contactId, upcoming = _a.upcoming, completed = _a.completed;
                            where = {
                                organizationId: organizationId,
                            };
                            if (type)
                                where.type = type;
                            if (dealId)
                                where.dealId = dealId;
                            if (contactId)
                                where.contactId = contactId;
                            if (upcoming === "true") {
                                where.scheduledAt = { gte: new Date() };
                            }
                            if (completed === "true") {
                                where.completedAt = { not: null };
                            }
                            else if (completed === "false") {
                                where.completedAt = null;
                            }
                            return [4 /*yield*/, prisma.activity.findMany({
                                    where: where,
                                    include: {
                                        contact: {
                                            select: { id: true, firstName: true, lastName: true },
                                        },
                                        deal: {
                                            select: { id: true, title: true, stage: true },
                                        },
                                        assignedTo: {
                                            select: { id: true, firstName: true, lastName: true },
                                        },
                                    },
                                    orderBy: { scheduledAt: "desc" },
                                    take: 50,
                                })];
                        case 1:
                            activities = _b.sent();
                            return [2 /*return*/, reply.send({ activities: activities })];
                    }
                });
            }); });
            // Get upcoming tasks/activities
            fastify.get("/upcoming", { onRequest: [fastify.authenticate] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var _a, organizationId, userId, activities;
                return __generator(this, function (_b) {
                    switch (_b.label) {
                        case 0:
                            _a = request.user, organizationId = _a.organizationId, userId = _a.userId;
                            return [4 /*yield*/, prisma.activity.findMany({
                                    where: {
                                        organizationId: organizationId,
                                        assignedToId: userId,
                                        completedAt: null,
                                        scheduledAt: { gte: new Date() },
                                    },
                                    include: {
                                        contact: {
                                            select: { id: true, firstName: true, lastName: true },
                                        },
                                        deal: {
                                            select: { id: true, title: true, stage: true },
                                        },
                                    },
                                    orderBy: { scheduledAt: "asc" },
                                    take: 10,
                                })];
                        case 1:
                            activities = _b.sent();
                            return [2 /*return*/, reply.send({ activities: activities })];
                    }
                });
            }); });
            // Get single activity
            fastify.get("/:id", { onRequest: [fastify.authenticate] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var organizationId, id, activity;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            organizationId = request.user.organizationId;
                            id = request.params.id;
                            return [4 /*yield*/, prisma.activity.findFirst({
                                    where: { id: id, organizationId: organizationId },
                                    include: {
                                        contact: true,
                                        deal: {
                                            select: { id: true, title: true, stage: true, value: true },
                                        },
                                        assignedTo: {
                                            select: { id: true, firstName: true, lastName: true, email: true },
                                        },
                                    },
                                })];
                        case 1:
                            activity = _a.sent();
                            if (!activity) {
                                return [2 /*return*/, reply.status(404).send({ error: "Activity not found" })];
                            }
                            return [2 /*return*/, reply.send({ activity: activity })];
                    }
                });
            }); });
            // Create activity
            fastify.post("/", { onRequest: [fastify.authenticate, requireCrmWriteAccess] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var _a, organizationId, userId, data, contact, deal, activity;
                return __generator(this, function (_b) {
                    switch (_b.label) {
                        case 0:
                            _a = request.user, organizationId = _a.organizationId, userId = _a.userId;
                            data = createActivitySchema.parse(request.body);
                            if (!data.contactId) return [3 /*break*/, 2];
                            return [4 /*yield*/, prisma.contact.findFirst({
                                    where: { id: data.contactId, organizationId: organizationId },
                                })];
                        case 1:
                            contact = _b.sent();
                            if (!contact) {
                                return [2 /*return*/, reply.status(404).send({ error: "Contact not found" })];
                            }
                            _b.label = 2;
                        case 2:
                            if (!data.dealId) return [3 /*break*/, 4];
                            return [4 /*yield*/, prisma.deal.findFirst({
                                    where: { id: data.dealId, organizationId: organizationId },
                                })];
                        case 3:
                            deal = _b.sent();
                            if (!deal) {
                                return [2 /*return*/, reply.status(404).send({ error: "Deal not found" })];
                            }
                            _b.label = 4;
                        case 4: return [4 /*yield*/, prisma.activity.create({
                                data: __assign(__assign({}, data), { organizationId: organizationId, assignedToId: data.assignedToId || userId, scheduledAt: data.scheduledAt
                                        ? new Date(data.scheduledAt)
                                        : undefined, reminderAt: data.reminderAt ? new Date(data.reminderAt) : undefined }),
                                include: {
                                    contact: {
                                        select: { id: true, firstName: true, lastName: true },
                                    },
                                    deal: {
                                        select: { id: true, title: true },
                                    },
                                    assignedTo: {
                                        select: { id: true, firstName: true, lastName: true },
                                    },
                                },
                            })];
                        case 5:
                            activity = _b.sent();
                            return [2 /*return*/, reply.status(201).send({ activity: activity })];
                    }
                });
            }); });
            // Update activity
            fastify.patch("/:id", { onRequest: [fastify.authenticate, requireCrmWriteAccess] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var organizationId, id, data, activity, updated;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            organizationId = request.user.organizationId;
                            id = request.params.id;
                            data = updateActivitySchema.parse(request.body);
                            return [4 /*yield*/, prisma.activity.updateMany({
                                    where: { id: id, organizationId: organizationId },
                                    data: __assign(__assign({}, data), { scheduledAt: data.scheduledAt
                                            ? new Date(data.scheduledAt)
                                            : undefined, completedAt: data.completedAt
                                            ? new Date(data.completedAt)
                                            : undefined, reminderAt: data.reminderAt ? new Date(data.reminderAt) : undefined }),
                                })];
                        case 1:
                            activity = _a.sent();
                            if (activity.count === 0) {
                                return [2 /*return*/, reply.status(404).send({ error: "Activity not found" })];
                            }
                            return [4 /*yield*/, prisma.activity.findUnique({
                                    where: { id: id },
                                    include: {
                                        contact: {
                                            select: { id: true, firstName: true, lastName: true },
                                        },
                                        deal: {
                                            select: { id: true, title: true },
                                        },
                                        assignedTo: {
                                            select: { id: true, firstName: true, lastName: true },
                                        },
                                    },
                                })];
                        case 2:
                            updated = _a.sent();
                            return [2 /*return*/, reply.send({ activity: updated })];
                    }
                });
            }); });
            // Complete activity
            fastify.patch("/:id/complete", { onRequest: [fastify.authenticate, requireCrmWriteAccess] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var organizationId, id, outcome, activity, updated;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            organizationId = request.user.organizationId;
                            id = request.params.id;
                            outcome = request.body.outcome;
                            return [4 /*yield*/, prisma.activity.updateMany({
                                    where: { id: id, organizationId: organizationId },
                                    data: {
                                        completedAt: new Date(),
                                        outcome: outcome,
                                    },
                                })];
                        case 1:
                            activity = _a.sent();
                            if (activity.count === 0) {
                                return [2 /*return*/, reply.status(404).send({ error: "Activity not found" })];
                            }
                            return [4 /*yield*/, prisma.activity.findUnique({
                                    where: { id: id },
                                    include: {
                                        contact: {
                                            select: { id: true, firstName: true, lastName: true },
                                        },
                                        deal: {
                                            select: { id: true, title: true },
                                        },
                                    },
                                })];
                        case 2:
                            updated = _a.sent();
                            return [2 /*return*/, reply.send({ activity: updated })];
                    }
                });
            }); });
            // Delete activity
            fastify.delete("/:id", { onRequest: [fastify.authenticate, requireCrmWriteAccess] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var organizationId, id, activity;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            organizationId = request.user.organizationId;
                            id = request.params.id;
                            return [4 /*yield*/, prisma.activity.deleteMany({
                                    where: { id: id, organizationId: organizationId },
                                })];
                        case 1:
                            activity = _a.sent();
                            if (activity.count === 0) {
                                return [2 /*return*/, reply.status(404).send({ error: "Activity not found" })];
                            }
                            return [2 /*return*/, reply.send({ message: "Activity deleted successfully" })];
                    }
                });
            }); });
            return [2 /*return*/];
        });
    });
}
