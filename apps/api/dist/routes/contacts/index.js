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
import { prisma, ContactType } from "@repo/database";
import { requireCrmWriteAccess } from "../../plugins/rbac";
var createContactSchema = z.object({
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    email: z.string().email().optional(),
    phone: z.string().optional(),
    type: z.nativeEnum(ContactType).default(ContactType.BUYER),
    budget: z.number().optional(),
    preApproved: z.boolean().default(false),
    propertyAddress: z.string().optional(),
    listingPrice: z.number().optional(),
    source: z.string().default("Manual"),
    notes: z.string().optional(),
    tags: z.array(z.string()).default([]),
    assignedToId: z.string().optional(),
});
var updateContactSchema = createContactSchema.partial();
export function contactRoutes(fastify) {
    return __awaiter(this, void 0, void 0, function () {
        var _this = this;
        return __generator(this, function (_a) {
            // List all contacts
            fastify.get("/", { onRequest: [fastify.authenticate] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var organizationId, _a, type, status, search, where, contacts;
                return __generator(this, function (_b) {
                    switch (_b.label) {
                        case 0:
                            organizationId = request.user.organizationId;
                            _a = request.query, type = _a.type, status = _a.status, search = _a.search;
                            where = {
                                organizationId: organizationId,
                                deletedAt: null,
                            };
                            if (type)
                                where.type = type;
                            if (status)
                                where.status = status;
                            if (search) {
                                where.OR = [
                                    { firstName: { contains: search, mode: "insensitive" } },
                                    { lastName: { contains: search, mode: "insensitive" } },
                                    { email: { contains: search, mode: "insensitive" } },
                                ];
                            }
                            return [4 /*yield*/, prisma.contact.findMany({
                                    where: where,
                                    include: {
                                        assignedTo: {
                                            select: { id: true, firstName: true, lastName: true, email: true },
                                        },
                                        deals: {
                                            where: { deletedAt: null },
                                            select: { id: true, stage: true, value: true },
                                        },
                                    },
                                    orderBy: { createdAt: "desc" },
                                })];
                        case 1:
                            contacts = _b.sent();
                            return [2 /*return*/, reply.send({ contacts: contacts })];
                    }
                });
            }); });
            // Get single contact
            fastify.get("/:id", { onRequest: [fastify.authenticate] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var organizationId, id, contact;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            organizationId = request.user.organizationId;
                            id = request.params.id;
                            return [4 /*yield*/, prisma.contact.findFirst({
                                    where: { id: id, organizationId: organizationId, deletedAt: null },
                                    include: {
                                        assignedTo: {
                                            select: { id: true, firstName: true, lastName: true, email: true },
                                        },
                                        deals: {
                                            where: { deletedAt: null },
                                            include: {
                                                property: true,
                                                agent: { select: { id: true, firstName: true, lastName: true } },
                                            },
                                        },
                                        activities: {
                                            orderBy: { createdAt: "desc" },
                                            take: 10,
                                            include: {
                                                assignedTo: {
                                                    select: { id: true, firstName: true, lastName: true },
                                                },
                                            },
                                        },
                                    },
                                })];
                        case 1:
                            contact = _a.sent();
                            if (!contact) {
                                return [2 /*return*/, reply.status(404).send({ error: "Contact not found" })];
                            }
                            return [2 /*return*/, reply.send({ contact: contact })];
                    }
                });
            }); });
            // Create contact
            fastify.post("/", { onRequest: [fastify.authenticate, requireCrmWriteAccess] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var _a, organizationId, userId, data, contact;
                return __generator(this, function (_b) {
                    switch (_b.label) {
                        case 0:
                            _a = request.user, organizationId = _a.organizationId, userId = _a.userId;
                            data = createContactSchema.parse(request.body);
                            return [4 /*yield*/, prisma.contact.create({
                                    data: __assign(__assign({}, data), { organizationId: organizationId, assignedToId: data.assignedToId || userId }),
                                    include: {
                                        assignedTo: {
                                            select: { id: true, firstName: true, lastName: true, email: true },
                                        },
                                    },
                                })];
                        case 1:
                            contact = _b.sent();
                            return [2 /*return*/, reply.status(201).send({ contact: contact })];
                    }
                });
            }); });
            // Update contact
            fastify.patch("/:id", { onRequest: [fastify.authenticate, requireCrmWriteAccess] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var organizationId, id, data, contact, updated;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            organizationId = request.user.organizationId;
                            id = request.params.id;
                            data = updateContactSchema.parse(request.body);
                            return [4 /*yield*/, prisma.contact.updateMany({
                                    where: { id: id, organizationId: organizationId, deletedAt: null },
                                    data: data,
                                })];
                        case 1:
                            contact = _a.sent();
                            if (contact.count === 0) {
                                return [2 /*return*/, reply.status(404).send({ error: "Contact not found" })];
                            }
                            return [4 /*yield*/, prisma.contact.findUnique({
                                    where: { id: id },
                                    include: {
                                        assignedTo: {
                                            select: { id: true, firstName: true, lastName: true, email: true },
                                        },
                                    },
                                })];
                        case 2:
                            updated = _a.sent();
                            return [2 /*return*/, reply.send({ contact: updated })];
                    }
                });
            }); });
            // Delete contact (soft delete)
            fastify.delete("/:id", { onRequest: [fastify.authenticate, requireCrmWriteAccess] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var organizationId, id, contact;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            organizationId = request.user.organizationId;
                            id = request.params.id;
                            return [4 /*yield*/, prisma.contact.updateMany({
                                    where: { id: id, organizationId: organizationId, deletedAt: null },
                                    data: { deletedAt: new Date() },
                                })];
                        case 1:
                            contact = _a.sent();
                            if (contact.count === 0) {
                                return [2 /*return*/, reply.status(404).send({ error: "Contact not found" })];
                            }
                            return [2 /*return*/, reply.send({ message: "Contact deleted successfully" })];
                    }
                });
            }); });
            return [2 /*return*/];
        });
    });
}
