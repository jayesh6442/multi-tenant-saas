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
import { prisma, DealStage, DealType, DealStatus } from "@repo/database";
import { requireCrmWriteAccess } from "../../plugins/rbac";
var createDealSchema = z.object({
    title: z.string().min(1),
    description: z.string().optional(),
    value: z.number().min(0),
    expectedCloseDate: z.string().datetime().optional(),
    type: z.nativeEnum(DealType).default(DealType.BUYER_REP),
    contactId: z.string(),
    propertyId: z.string().optional(),
    agentId: z.string().optional(),
});
var updateDealSchema = z.object({
    title: z.string().min(1).optional(),
    description: z.string().optional(),
    value: z.number().min(0).optional(),
    expectedCloseDate: z.string().datetime().optional(),
    type: z.nativeEnum(DealType).optional(),
    stage: z.nativeEnum(DealStage).optional(),
    status: z.nativeEnum(DealStatus).optional(),
    probability: z.number().min(0).max(100).optional(),
    contactId: z.string().optional(),
    propertyId: z.string().optional(),
    agentId: z.string().optional(),
    lostReason: z.string().optional(),
});
export function dealRoutes(fastify) {
    return __awaiter(this, void 0, void 0, function () {
        var _this = this;
        return __generator(this, function (_a) {
            // List all deals
            fastify.get("/", { onRequest: [fastify.authenticate] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var organizationId, _a, stage, status, agentId, search, where, deals;
                return __generator(this, function (_b) {
                    switch (_b.label) {
                        case 0:
                            organizationId = request.user.organizationId;
                            _a = request.query, stage = _a.stage, status = _a.status, agentId = _a.agentId, search = _a.search;
                            where = {
                                organizationId: organizationId,
                                deletedAt: null,
                            };
                            if (stage)
                                where.stage = stage;
                            if (status)
                                where.status = status;
                            if (agentId)
                                where.agentId = agentId;
                            if (search) {
                                where.OR = [
                                    { title: { contains: search, mode: "insensitive" } },
                                    { contact: { firstName: { contains: search, mode: "insensitive" } } },
                                    { contact: { lastName: { contains: search, mode: "insensitive" } } },
                                ];
                            }
                            return [4 /*yield*/, prisma.deal.findMany({
                                    where: where,
                                    include: {
                                        contact: {
                                            select: {
                                                id: true,
                                                firstName: true,
                                                lastName: true,
                                                email: true,
                                                phone: true,
                                            },
                                        },
                                        property: {
                                            select: {
                                                id: true,
                                                address: true,
                                                city: true,
                                                price: true,
                                                images: true,
                                            },
                                        },
                                        agent: {
                                            select: { id: true, firstName: true, lastName: true, email: true },
                                        },
                                        activities: {
                                            orderBy: { createdAt: "desc" },
                                            take: 3,
                                        },
                                    },
                                    orderBy: { createdAt: "desc" },
                                })];
                        case 1:
                            deals = _b.sent();
                            return [2 /*return*/, reply.send({ deals: deals })];
                    }
                });
            }); });
            // Get pipeline (grouped by stage for kanban)
            fastify.get("/pipeline", { onRequest: [fastify.authenticate] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var organizationId, deals, pipeline, totalValue, weightedValue;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            organizationId = request.user.organizationId;
                            return [4 /*yield*/, prisma.deal.findMany({
                                    where: {
                                        organizationId: organizationId,
                                        deletedAt: null,
                                        status: DealStatus.OPEN,
                                    },
                                    include: {
                                        contact: {
                                            select: {
                                                id: true,
                                                firstName: true,
                                                lastName: true,
                                                email: true,
                                                phone: true,
                                            },
                                        },
                                        property: {
                                            select: {
                                                id: true,
                                                address: true,
                                                city: true,
                                                price: true,
                                                images: true,
                                            },
                                        },
                                        agent: {
                                            select: { id: true, firstName: true, lastName: true },
                                        },
                                        activities: {
                                            orderBy: { createdAt: "desc" },
                                            take: 1,
                                        },
                                    },
                                    orderBy: { createdAt: "desc" },
                                })];
                        case 1:
                            deals = _a.sent();
                            pipeline = {
                                NEW_LEAD: deals.filter(function (d) { return d.stage === DealStage.NEW_LEAD; }),
                                QUALIFIED: deals.filter(function (d) { return d.stage === DealStage.QUALIFIED; }),
                                SHOWING: deals.filter(function (d) { return d.stage === DealStage.SHOWING; }),
                                OFFER: deals.filter(function (d) { return d.stage === DealStage.OFFER; }),
                                UNDER_CONTRACT: deals.filter(function (d) { return d.stage === DealStage.UNDER_CONTRACT; }),
                                CLOSED: deals.filter(function (d) { return d.stage === DealStage.CLOSED; }),
                                LOST: deals.filter(function (d) { return d.stage === DealStage.LOST; }),
                            };
                            totalValue = deals.reduce(function (sum, d) { return sum + d.value; }, 0);
                            weightedValue = deals.reduce(function (sum, d) { return sum + d.value * (d.probability / 100); }, 0);
                            return [2 /*return*/, reply.send({
                                    pipeline: pipeline,
                                    stats: {
                                        totalDeals: deals.length,
                                        totalValue: totalValue,
                                        weightedValue: Math.round(weightedValue),
                                    },
                                })];
                    }
                });
            }); });
            // Get single deal
            fastify.get("/:id", { onRequest: [fastify.authenticate] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var organizationId, id, deal;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            organizationId = request.user.organizationId;
                            id = request.params.id;
                            return [4 /*yield*/, prisma.deal.findFirst({
                                    where: { id: id, organizationId: organizationId, deletedAt: null },
                                    include: {
                                        contact: true,
                                        property: true,
                                        agent: {
                                            select: { id: true, firstName: true, lastName: true, email: true },
                                        },
                                        activities: {
                                            orderBy: { createdAt: "desc" },
                                            include: {
                                                assignedTo: {
                                                    select: { id: true, firstName: true, lastName: true },
                                                },
                                            },
                                        },
                                        documents: {
                                            include: {
                                                uploadedBy: {
                                                    select: { id: true, firstName: true, lastName: true },
                                                },
                                            },
                                        },
                                    },
                                })];
                        case 1:
                            deal = _a.sent();
                            if (!deal) {
                                return [2 /*return*/, reply.status(404).send({ error: "Deal not found" })];
                            }
                            return [2 /*return*/, reply.send({ deal: deal })];
                    }
                });
            }); });
            // Create deal
            fastify.post("/", { onRequest: [fastify.authenticate, requireCrmWriteAccess] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var _a, organizationId, userId, data, contact, property, deal;
                return __generator(this, function (_b) {
                    switch (_b.label) {
                        case 0:
                            _a = request.user, organizationId = _a.organizationId, userId = _a.userId;
                            data = createDealSchema.parse(request.body);
                            return [4 /*yield*/, prisma.contact.findFirst({
                                    where: { id: data.contactId, organizationId: organizationId },
                                })];
                        case 1:
                            contact = _b.sent();
                            if (!contact) {
                                return [2 /*return*/, reply.status(404).send({ error: "Contact not found" })];
                            }
                            if (!data.propertyId) return [3 /*break*/, 3];
                            return [4 /*yield*/, prisma.property.findFirst({
                                    where: { id: data.propertyId, organizationId: organizationId },
                                })];
                        case 2:
                            property = _b.sent();
                            if (!property) {
                                return [2 /*return*/, reply.status(404).send({ error: "Property not found" })];
                            }
                            _b.label = 3;
                        case 3: return [4 /*yield*/, prisma.deal.create({
                                data: __assign(__assign({}, data), { organizationId: organizationId, agentId: data.agentId || userId, expectedCloseDate: data.expectedCloseDate
                                        ? new Date(data.expectedCloseDate)
                                        : undefined }),
                                include: {
                                    contact: {
                                        select: { id: true, firstName: true, lastName: true, email: true },
                                    },
                                    property: {
                                        select: { id: true, address: true, city: true },
                                    },
                                    agent: {
                                        select: { id: true, firstName: true, lastName: true },
                                    },
                                },
                            })];
                        case 4:
                            deal = _b.sent();
                            // Update contact status to converted
                            return [4 /*yield*/, prisma.contact.update({
                                    where: { id: data.contactId },
                                    data: { status: "CONVERTED" },
                                })];
                        case 5:
                            // Update contact status to converted
                            _b.sent();
                            return [2 /*return*/, reply.status(201).send({ deal: deal })];
                    }
                });
            }); });
            // Update deal (includes stage change)
            fastify.patch("/:id", { onRequest: [fastify.authenticate, requireCrmWriteAccess] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var organizationId, id, data, existingDeal, updateData, updated;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            organizationId = request.user.organizationId;
                            id = request.params.id;
                            data = updateDealSchema.parse(request.body);
                            return [4 /*yield*/, prisma.deal.findFirst({
                                    where: { id: id, organizationId: organizationId, deletedAt: null },
                                })];
                        case 1:
                            existingDeal = _a.sent();
                            if (!existingDeal) {
                                return [2 /*return*/, reply.status(404).send({ error: "Deal not found" })];
                            }
                            updateData = __assign({}, data);
                            if (data.expectedCloseDate) {
                                updateData.expectedCloseDate = new Date(data.expectedCloseDate);
                            }
                            // If stage is CLOSED, update status and actual close date
                            if (data.stage === DealStage.CLOSED) {
                                updateData.status = DealStatus.WON;
                                updateData.actualCloseDate = new Date();
                            }
                            // If stage is LOST, update status
                            if (data.stage === DealStage.LOST) {
                                updateData.status = DealStatus.LOST;
                            }
                            return [4 /*yield*/, prisma.deal.update({
                                    where: { id: id },
                                    data: updateData,
                                })];
                        case 2:
                            _a.sent();
                            return [4 /*yield*/, prisma.deal.findUnique({
                                    where: { id: id },
                                    include: {
                                        contact: {
                                            select: { id: true, firstName: true, lastName: true, email: true },
                                        },
                                        property: {
                                            select: { id: true, address: true, city: true },
                                        },
                                        agent: {
                                            select: { id: true, firstName: true, lastName: true },
                                        },
                                    },
                                })];
                        case 3:
                            updated = _a.sent();
                            return [2 /*return*/, reply.send({ deal: updated })];
                    }
                });
            }); });
            // Move deal to different stage (for kanban drag-drop)
            fastify.patch("/:id/stage", { onRequest: [fastify.authenticate, requireCrmWriteAccess] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var organizationId, id, stage, existingDeal, updateData, deal;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            organizationId = request.user.organizationId;
                            id = request.params.id;
                            stage = request.body.stage;
                            return [4 /*yield*/, prisma.deal.findFirst({
                                    where: { id: id, organizationId: organizationId, deletedAt: null },
                                })];
                        case 1:
                            existingDeal = _a.sent();
                            if (!existingDeal) {
                                return [2 /*return*/, reply.status(404).send({ error: "Deal not found" })];
                            }
                            updateData = { stage: stage };
                            // Auto-update status based on stage
                            if (stage === DealStage.CLOSED) {
                                updateData.status = DealStatus.WON;
                                updateData.actualCloseDate = new Date();
                            }
                            else if (stage === DealStage.LOST) {
                                updateData.status = DealStatus.LOST;
                            }
                            else {
                                updateData.status = DealStatus.OPEN;
                            }
                            return [4 /*yield*/, prisma.deal.update({
                                    where: { id: id },
                                    data: updateData,
                                    include: {
                                        contact: {
                                            select: { id: true, firstName: true, lastName: true },
                                        },
                                        agent: {
                                            select: { id: true, firstName: true, lastName: true },
                                        },
                                    },
                                })];
                        case 2:
                            deal = _a.sent();
                            return [2 /*return*/, reply.send({ deal: deal })];
                    }
                });
            }); });
            // Delete deal (soft delete)
            fastify.delete("/:id", { onRequest: [fastify.authenticate, requireCrmWriteAccess] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var organizationId, id, deal;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            organizationId = request.user.organizationId;
                            id = request.params.id;
                            return [4 /*yield*/, prisma.deal.updateMany({
                                    where: { id: id, organizationId: organizationId, deletedAt: null },
                                    data: { deletedAt: new Date() },
                                })];
                        case 1:
                            deal = _a.sent();
                            if (deal.count === 0) {
                                return [2 /*return*/, reply.status(404).send({ error: "Deal not found" })];
                            }
                            return [2 /*return*/, reply.send({ message: "Deal deleted successfully" })];
                    }
                });
            }); });
            return [2 /*return*/];
        });
    });
}
