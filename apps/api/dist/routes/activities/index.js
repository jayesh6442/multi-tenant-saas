"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.activityRoutes = activityRoutes;
const zod_1 = require("zod");
const database_1 = require("@repo/database");
const rbac_1 = require("../../plugins/rbac");
const createActivitySchema = zod_1.z.object({
    type: zod_1.z.nativeEnum(database_1.ActivityType),
    title: zod_1.z.string().min(1),
    description: zod_1.z.string().optional(),
    outcome: zod_1.z.string().optional(),
    scheduledAt: zod_1.z.string().datetime().optional(),
    duration: zod_1.z.number().optional(),
    reminderAt: zod_1.z.string().datetime().optional(),
    contactId: zod_1.z.string().optional(),
    dealId: zod_1.z.string().optional(),
    assignedToId: zod_1.z.string().optional(),
});
const updateActivitySchema = zod_1.z.object({
    title: zod_1.z.string().min(1).optional(),
    description: zod_1.z.string().optional(),
    outcome: zod_1.z.string().optional(),
    scheduledAt: zod_1.z.string().datetime().optional(),
    completedAt: zod_1.z.string().datetime().optional(),
    duration: zod_1.z.number().optional(),
    reminderAt: zod_1.z.string().datetime().optional(),
});
async function activityRoutes(fastify) {
    // List activities
    fastify.get("/", { onRequest: [fastify.authenticate] }, async (request, reply) => {
        const { organizationId } = request.user;
        const { type, dealId, contactId, upcoming, completed } = request.query;
        const where = {
            organizationId,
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
        const activities = await database_1.prisma.activity.findMany({
            where,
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
        });
        return reply.send({ activities });
    });
    // Get upcoming tasks/activities
    fastify.get("/upcoming", { onRequest: [fastify.authenticate] }, async (request, reply) => {
        const { organizationId, userId } = request.user;
        const activities = await database_1.prisma.activity.findMany({
            where: {
                organizationId,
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
        });
        return reply.send({ activities });
    });
    // Get single activity
    fastify.get("/:id", { onRequest: [fastify.authenticate] }, async (request, reply) => {
        const { organizationId } = request.user;
        const { id } = request.params;
        const activity = await database_1.prisma.activity.findFirst({
            where: { id, organizationId },
            include: {
                contact: true,
                deal: {
                    select: { id: true, title: true, stage: true, value: true },
                },
                assignedTo: {
                    select: { id: true, firstName: true, lastName: true, email: true },
                },
            },
        });
        if (!activity) {
            return reply.status(404).send({ error: "Activity not found" });
        }
        return reply.send({ activity });
    });
    // Create activity
    fastify.post("/", { onRequest: [fastify.authenticate, rbac_1.requireCrmWriteAccess] }, async (request, reply) => {
        const { organizationId, userId } = request.user;
        const data = createActivitySchema.parse(request.body);
        // Verify contact belongs to organization if provided
        if (data.contactId) {
            const contact = await database_1.prisma.contact.findFirst({
                where: { id: data.contactId, organizationId },
            });
            if (!contact) {
                return reply.status(404).send({ error: "Contact not found" });
            }
        }
        // Verify deal belongs to organization if provided
        if (data.dealId) {
            const deal = await database_1.prisma.deal.findFirst({
                where: { id: data.dealId, organizationId },
            });
            if (!deal) {
                return reply.status(404).send({ error: "Deal not found" });
            }
        }
        const activity = await database_1.prisma.activity.create({
            data: {
                ...data,
                organizationId,
                assignedToId: data.assignedToId || userId,
                scheduledAt: data.scheduledAt
                    ? new Date(data.scheduledAt)
                    : undefined,
                reminderAt: data.reminderAt ? new Date(data.reminderAt) : undefined,
            },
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
        });
        return reply.status(201).send({ activity });
    });
    // Update activity
    fastify.patch("/:id", { onRequest: [fastify.authenticate, rbac_1.requireCrmWriteAccess] }, async (request, reply) => {
        const { organizationId } = request.user;
        const { id } = request.params;
        const data = updateActivitySchema.parse(request.body);
        const activity = await database_1.prisma.activity.updateMany({
            where: { id, organizationId },
            data: {
                ...data,
                scheduledAt: data.scheduledAt
                    ? new Date(data.scheduledAt)
                    : undefined,
                completedAt: data.completedAt
                    ? new Date(data.completedAt)
                    : undefined,
                reminderAt: data.reminderAt ? new Date(data.reminderAt) : undefined,
            },
        });
        if (activity.count === 0) {
            return reply.status(404).send({ error: "Activity not found" });
        }
        const updated = await database_1.prisma.activity.findUnique({
            where: { id },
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
        });
        return reply.send({ activity: updated });
    });
    // Complete activity
    fastify.patch("/:id/complete", { onRequest: [fastify.authenticate, rbac_1.requireCrmWriteAccess] }, async (request, reply) => {
        const { organizationId } = request.user;
        const { id } = request.params;
        const { outcome } = request.body;
        const activity = await database_1.prisma.activity.updateMany({
            where: { id, organizationId },
            data: {
                completedAt: new Date(),
                outcome,
            },
        });
        if (activity.count === 0) {
            return reply.status(404).send({ error: "Activity not found" });
        }
        const updated = await database_1.prisma.activity.findUnique({
            where: { id },
            include: {
                contact: {
                    select: { id: true, firstName: true, lastName: true },
                },
                deal: {
                    select: { id: true, title: true },
                },
            },
        });
        return reply.send({ activity: updated });
    });
    // Delete activity
    fastify.delete("/:id", { onRequest: [fastify.authenticate, rbac_1.requireCrmWriteAccess] }, async (request, reply) => {
        const { organizationId } = request.user;
        const { id } = request.params;
        const activity = await database_1.prisma.activity.deleteMany({
            where: { id, organizationId },
        });
        if (activity.count === 0) {
            return reply.status(404).send({ error: "Activity not found" });
        }
        return reply.send({ message: "Activity deleted successfully" });
    });
}
