"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.propertyRoutes = propertyRoutes;
const zod_1 = require("zod");
const database_1 = require("@repo/database");
const rbac_1 = require("../../plugins/rbac");
const createPropertySchema = zod_1.z.object({
    address: zod_1.z.string().min(1),
    city: zod_1.z.string().min(1),
    state: zod_1.z.string().min(1),
    zipCode: zod_1.z.string().min(1),
    type: zod_1.z.nativeEnum(database_1.PropertyType).default(database_1.PropertyType.SINGLE_FAMILY),
    price: zod_1.z.number().min(0),
    beds: zod_1.z.number().optional(),
    baths: zod_1.z.number().optional(),
    sqft: zod_1.z.number().optional(),
    lotSize: zod_1.z.number().optional(),
    yearBuilt: zod_1.z.number().optional(),
    status: zod_1.z.nativeEnum(database_1.PropertyStatus).default(database_1.PropertyStatus.ACTIVE),
    mlsNumber: zod_1.z.string().optional(),
    listingAgentId: zod_1.z.string().optional(),
    images: zod_1.z.array(zod_1.z.string()).default([]),
    description: zod_1.z.string().optional(),
});
const updatePropertySchema = createPropertySchema.partial();
async function propertyRoutes(fastify) {
    // List all properties
    fastify.get("/", { onRequest: [fastify.authenticate] }, async (request, reply) => {
        const { organizationId } = request.user;
        const { status, type, minPrice, maxPrice, search } = request.query;
        const where = {
            organizationId,
            deletedAt: null,
        };
        if (status)
            where.status = status;
        if (type)
            where.type = type;
        if (minPrice || maxPrice) {
            where.price = {};
            if (minPrice)
                where.price.gte = parseInt(minPrice);
            if (maxPrice)
                where.price.lte = parseInt(maxPrice);
        }
        if (search) {
            where.OR = [
                { address: { contains: search, mode: "insensitive" } },
                { city: { contains: search, mode: "insensitive" } },
                { mlsNumber: { contains: search, mode: "insensitive" } },
            ];
        }
        const properties = await database_1.prisma.property.findMany({
            where,
            include: {
                listingAgent: {
                    select: { id: true, firstName: true, lastName: true, email: true },
                },
                deals: {
                    where: { deletedAt: null },
                    select: { id: true, stage: true, value: true },
                },
            },
            orderBy: { createdAt: "desc" },
        });
        return reply.send({ properties });
    });
    // Get single property
    fastify.get("/:id", { onRequest: [fastify.authenticate] }, async (request, reply) => {
        const { organizationId } = request.user;
        const { id } = request.params;
        const property = await database_1.prisma.property.findFirst({
            where: { id, organizationId, deletedAt: null },
            include: {
                listingAgent: {
                    select: { id: true, firstName: true, lastName: true, email: true },
                },
                deals: {
                    where: { deletedAt: null },
                    include: {
                        contact: true,
                        agent: { select: { id: true, firstName: true, lastName: true } },
                    },
                },
            },
        });
        if (!property) {
            return reply.status(404).send({ error: "Property not found" });
        }
        return reply.send({ property });
    });
    // Create property
    fastify.post("/", { onRequest: [fastify.authenticate, rbac_1.requireCrmWriteAccess] }, async (request, reply) => {
        const { organizationId, userId } = request.user;
        const data = createPropertySchema.parse(request.body);
        const property = await database_1.prisma.property.create({
            data: {
                ...data,
                organizationId,
                listingAgentId: data.listingAgentId || userId,
            },
            include: {
                listingAgent: {
                    select: { id: true, firstName: true, lastName: true, email: true },
                },
            },
        });
        return reply.status(201).send({ property });
    });
    // Update property
    fastify.patch("/:id", { onRequest: [fastify.authenticate, rbac_1.requireCrmWriteAccess] }, async (request, reply) => {
        const { organizationId } = request.user;
        const { id } = request.params;
        const data = updatePropertySchema.parse(request.body);
        const property = await database_1.prisma.property.updateMany({
            where: { id, organizationId, deletedAt: null },
            data,
        });
        if (property.count === 0) {
            return reply.status(404).send({ error: "Property not found" });
        }
        const updated = await database_1.prisma.property.findUnique({
            where: { id },
            include: {
                listingAgent: {
                    select: { id: true, firstName: true, lastName: true, email: true },
                },
            },
        });
        return reply.send({ property: updated });
    });
    // Delete property (soft delete)
    fastify.delete("/:id", { onRequest: [fastify.authenticate, rbac_1.requireCrmWriteAccess] }, async (request, reply) => {
        const { organizationId } = request.user;
        const { id } = request.params;
        const property = await database_1.prisma.property.updateMany({
            where: { id, organizationId, deletedAt: null },
            data: { deletedAt: new Date() },
        });
        if (property.count === 0) {
            return reply.status(404).send({ error: "Property not found" });
        }
        return reply.send({ message: "Property deleted successfully" });
    });
}
