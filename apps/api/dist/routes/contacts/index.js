"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.contactRoutes = contactRoutes;
const zod_1 = require("zod");
const database_1 = require("@repo/database");
const rbac_1 = require("../../plugins/rbac");
const createContactSchema = zod_1.z.object({
    firstName: zod_1.z.string().min(1),
    lastName: zod_1.z.string().min(1),
    email: zod_1.z.string().email().optional(),
    phone: zod_1.z.string().optional(),
    type: zod_1.z.nativeEnum(database_1.ContactType).default(database_1.ContactType.BUYER),
    budget: zod_1.z.number().optional(),
    preApproved: zod_1.z.boolean().default(false),
    propertyAddress: zod_1.z.string().optional(),
    listingPrice: zod_1.z.number().optional(),
    source: zod_1.z.string().default("Manual"),
    notes: zod_1.z.string().optional(),
    tags: zod_1.z.array(zod_1.z.string()).default([]),
    assignedToId: zod_1.z.string().optional(),
});
const updateContactSchema = createContactSchema.partial();
async function contactRoutes(fastify) {
    // List all contacts
    fastify.get("/", { onRequest: [fastify.authenticate] }, async (request, reply) => {
        const { organizationId } = request.user;
        const { type, status, search } = request.query;
        const where = {
            organizationId,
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
        const contacts = await database_1.prisma.contact.findMany({
            where,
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
        });
        return reply.send({ contacts });
    });
    // Get single contact
    fastify.get("/:id", { onRequest: [fastify.authenticate] }, async (request, reply) => {
        const { organizationId } = request.user;
        const { id } = request.params;
        const contact = await database_1.prisma.contact.findFirst({
            where: { id, organizationId, deletedAt: null },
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
        });
        if (!contact) {
            return reply.status(404).send({ error: "Contact not found" });
        }
        return reply.send({ contact });
    });
    // Create contact
    fastify.post("/", { onRequest: [fastify.authenticate, rbac_1.requireCrmWriteAccess] }, async (request, reply) => {
        const { organizationId, userId } = request.user;
        const data = createContactSchema.parse(request.body);
        const contact = await database_1.prisma.contact.create({
            data: {
                ...data,
                organizationId,
                assignedToId: data.assignedToId || userId,
            },
            include: {
                assignedTo: {
                    select: { id: true, firstName: true, lastName: true, email: true },
                },
            },
        });
        return reply.status(201).send({ contact });
    });
    // Update contact
    fastify.patch("/:id", { onRequest: [fastify.authenticate, rbac_1.requireCrmWriteAccess] }, async (request, reply) => {
        const { organizationId } = request.user;
        const { id } = request.params;
        const data = updateContactSchema.parse(request.body);
        const contact = await database_1.prisma.contact.updateMany({
            where: { id, organizationId, deletedAt: null },
            data,
        });
        if (contact.count === 0) {
            return reply.status(404).send({ error: "Contact not found" });
        }
        const updated = await database_1.prisma.contact.findUnique({
            where: { id },
            include: {
                assignedTo: {
                    select: { id: true, firstName: true, lastName: true, email: true },
                },
            },
        });
        return reply.send({ contact: updated });
    });
    // Delete contact (soft delete)
    fastify.delete("/:id", { onRequest: [fastify.authenticate, rbac_1.requireCrmWriteAccess] }, async (request, reply) => {
        const { organizationId } = request.user;
        const { id } = request.params;
        const contact = await database_1.prisma.contact.updateMany({
            where: { id, organizationId, deletedAt: null },
            data: { deletedAt: new Date() },
        });
        if (contact.count === 0) {
            return reply.status(404).send({ error: "Contact not found" });
        }
        return reply.send({ message: "Contact deleted successfully" });
    });
}
