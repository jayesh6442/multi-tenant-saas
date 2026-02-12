"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dealRoutes = dealRoutes;
const zod_1 = require("zod");
const database_1 = require("@repo/database");
const rbac_1 = require("../../plugins/rbac");
const createDealSchema = zod_1.z.object({
    title: zod_1.z.string().min(1),
    description: zod_1.z.string().optional(),
    value: zod_1.z.number().min(0),
    expectedCloseDate: zod_1.z.string().datetime().optional(),
    type: zod_1.z.nativeEnum(database_1.DealType).default(database_1.DealType.BUYER_REP),
    contactId: zod_1.z.string(),
    propertyId: zod_1.z.string().optional(),
    agentId: zod_1.z.string().optional(),
});
const updateDealSchema = zod_1.z.object({
    title: zod_1.z.string().min(1).optional(),
    description: zod_1.z.string().optional(),
    value: zod_1.z.number().min(0).optional(),
    expectedCloseDate: zod_1.z.string().datetime().optional(),
    type: zod_1.z.nativeEnum(database_1.DealType).optional(),
    stage: zod_1.z.nativeEnum(database_1.DealStage).optional(),
    status: zod_1.z.nativeEnum(database_1.DealStatus).optional(),
    probability: zod_1.z.number().min(0).max(100).optional(),
    contactId: zod_1.z.string().optional(),
    propertyId: zod_1.z.string().optional(),
    agentId: zod_1.z.string().optional(),
    lostReason: zod_1.z.string().optional(),
});
async function dealRoutes(fastify) {
    // List all deals
    fastify.get("/", { onRequest: [fastify.authenticate] }, async (request, reply) => {
        const { organizationId } = request.user;
        const { stage, status, agentId, search } = request.query;
        const where = {
            organizationId,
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
        const deals = await database_1.prisma.deal.findMany({
            where,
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
        });
        return reply.send({ deals });
    });
    // Get pipeline (grouped by stage for kanban)
    fastify.get("/pipeline", { onRequest: [fastify.authenticate] }, async (request, reply) => {
        const { organizationId } = request.user;
        const deals = await database_1.prisma.deal.findMany({
            where: {
                organizationId,
                deletedAt: null,
                status: database_1.DealStatus.OPEN,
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
        });
        // Group by stage
        const pipeline = {
            NEW_LEAD: deals.filter((d) => d.stage === database_1.DealStage.NEW_LEAD),
            QUALIFIED: deals.filter((d) => d.stage === database_1.DealStage.QUALIFIED),
            SHOWING: deals.filter((d) => d.stage === database_1.DealStage.SHOWING),
            OFFER: deals.filter((d) => d.stage === database_1.DealStage.OFFER),
            UNDER_CONTRACT: deals.filter((d) => d.stage === database_1.DealStage.UNDER_CONTRACT),
            CLOSED: deals.filter((d) => d.stage === database_1.DealStage.CLOSED),
            LOST: deals.filter((d) => d.stage === database_1.DealStage.LOST),
        };
        // Calculate totals
        const totalValue = deals.reduce((sum, d) => sum + d.value, 0);
        const weightedValue = deals.reduce((sum, d) => sum + d.value * (d.probability / 100), 0);
        return reply.send({
            pipeline,
            stats: {
                totalDeals: deals.length,
                totalValue,
                weightedValue: Math.round(weightedValue),
            },
        });
    });
    // Get single deal
    fastify.get("/:id", { onRequest: [fastify.authenticate] }, async (request, reply) => {
        const { organizationId } = request.user;
        const { id } = request.params;
        const deal = await database_1.prisma.deal.findFirst({
            where: { id, organizationId, deletedAt: null },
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
        });
        if (!deal) {
            return reply.status(404).send({ error: "Deal not found" });
        }
        return reply.send({ deal });
    });
    // Create deal
    fastify.post("/", { onRequest: [fastify.authenticate, rbac_1.requireCrmWriteAccess] }, async (request, reply) => {
        const { organizationId, userId } = request.user;
        const data = createDealSchema.parse(request.body);
        // Verify contact belongs to organization
        const contact = await database_1.prisma.contact.findFirst({
            where: { id: data.contactId, organizationId },
        });
        if (!contact) {
            return reply.status(404).send({ error: "Contact not found" });
        }
        // Verify property belongs to organization if provided
        if (data.propertyId) {
            const property = await database_1.prisma.property.findFirst({
                where: { id: data.propertyId, organizationId },
            });
            if (!property) {
                return reply.status(404).send({ error: "Property not found" });
            }
        }
        const deal = await database_1.prisma.deal.create({
            data: {
                ...data,
                organizationId,
                agentId: data.agentId || userId,
                expectedCloseDate: data.expectedCloseDate
                    ? new Date(data.expectedCloseDate)
                    : undefined,
            },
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
        });
        // Update contact status to converted
        await database_1.prisma.contact.update({
            where: { id: data.contactId },
            data: { status: "CONVERTED" },
        });
        return reply.status(201).send({ deal });
    });
    // Update deal (includes stage change)
    fastify.patch("/:id", { onRequest: [fastify.authenticate, rbac_1.requireCrmWriteAccess] }, async (request, reply) => {
        const { organizationId } = request.user;
        const { id } = request.params;
        const data = updateDealSchema.parse(request.body);
        const existingDeal = await database_1.prisma.deal.findFirst({
            where: { id, organizationId, deletedAt: null },
        });
        if (!existingDeal) {
            return reply.status(404).send({ error: "Deal not found" });
        }
        // Handle stage change logic
        let updateData = { ...data };
        if (data.expectedCloseDate) {
            updateData.expectedCloseDate = new Date(data.expectedCloseDate);
        }
        // If stage is CLOSED, update status and actual close date
        if (data.stage === database_1.DealStage.CLOSED) {
            updateData.status = database_1.DealStatus.WON;
            updateData.actualCloseDate = new Date();
        }
        // If stage is LOST, update status
        if (data.stage === database_1.DealStage.LOST) {
            updateData.status = database_1.DealStatus.LOST;
        }
        await database_1.prisma.deal.update({
            where: { id },
            data: updateData,
        });
        const updated = await database_1.prisma.deal.findUnique({
            where: { id },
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
        });
        return reply.send({ deal: updated });
    });
    // Move deal to different stage (for kanban drag-drop)
    fastify.patch("/:id/stage", { onRequest: [fastify.authenticate, rbac_1.requireCrmWriteAccess] }, async (request, reply) => {
        const { organizationId } = request.user;
        const { id } = request.params;
        const { stage } = request.body;
        const existingDeal = await database_1.prisma.deal.findFirst({
            where: { id, organizationId, deletedAt: null },
        });
        if (!existingDeal) {
            return reply.status(404).send({ error: "Deal not found" });
        }
        const updateData = { stage };
        // Auto-update status based on stage
        if (stage === database_1.DealStage.CLOSED) {
            updateData.status = database_1.DealStatus.WON;
            updateData.actualCloseDate = new Date();
        }
        else if (stage === database_1.DealStage.LOST) {
            updateData.status = database_1.DealStatus.LOST;
        }
        else {
            updateData.status = database_1.DealStatus.OPEN;
        }
        const deal = await database_1.prisma.deal.update({
            where: { id },
            data: updateData,
            include: {
                contact: {
                    select: { id: true, firstName: true, lastName: true },
                },
                agent: {
                    select: { id: true, firstName: true, lastName: true },
                },
            },
        });
        return reply.send({ deal });
    });
    // Delete deal (soft delete)
    fastify.delete("/:id", { onRequest: [fastify.authenticate, rbac_1.requireCrmWriteAccess] }, async (request, reply) => {
        const { organizationId } = request.user;
        const { id } = request.params;
        const deal = await database_1.prisma.deal.updateMany({
            where: { id, organizationId, deletedAt: null },
            data: { deletedAt: new Date() },
        });
        if (deal.count === 0) {
            return reply.status(404).send({ error: "Deal not found" });
        }
        return reply.send({ message: "Deal deleted successfully" });
    });
}
