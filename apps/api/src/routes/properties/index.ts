import { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma, PropertyType, PropertyStatus } from "@repo/database";
import { requireCrmWriteAccess } from "../../plugins/rbac";

const createPropertySchema = z.object({
  address: z.string().min(1),
  city: z.string().min(1),
  state: z.string().min(1),
  zipCode: z.string().min(1),
  type: z.nativeEnum(PropertyType).default(PropertyType.SINGLE_FAMILY),
  price: z.number().min(0),
  beds: z.number().optional(),
  baths: z.number().optional(),
  sqft: z.number().optional(),
  lotSize: z.number().optional(),
  yearBuilt: z.number().optional(),
  status: z.nativeEnum(PropertyStatus).default(PropertyStatus.ACTIVE),
  mlsNumber: z.string().optional(),
  listingAgentId: z.string().optional(),
  images: z.array(z.string()).default([]),
  description: z.string().optional(),
});

const updatePropertySchema = createPropertySchema.partial();

interface JWTPayload {
  userId: string;
  organizationId: string;
  role: string;
}

export async function propertyRoutes(fastify: FastifyInstance) {
  // List all properties
  fastify.get(
    "/",
    { onRequest: [fastify.authenticate] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;
      const { status, type, minPrice, maxPrice, search } = request.query as {
        status?: string;
        type?: string;
        minPrice?: string;
        maxPrice?: string;
        search?: string;
      };

      const where: any = {
        organizationId,
        deletedAt: null,
      };

      if (status) where.status = status;
      if (type) where.type = type;
      if (minPrice || maxPrice) {
        where.price = {};
        if (minPrice) where.price.gte = parseInt(minPrice);
        if (maxPrice) where.price.lte = parseInt(maxPrice);
      }
      if (search) {
        where.OR = [
          { address: { contains: search, mode: "insensitive" } },
          { city: { contains: search, mode: "insensitive" } },
          { mlsNumber: { contains: search, mode: "insensitive" } },
        ];
      }

      const properties = await prisma.property.findMany({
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
    },
  );

  // Get single property
  fastify.get(
    "/:id",
    { onRequest: [fastify.authenticate] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;
      const { id } = request.params as { id: string };

      const property = await prisma.property.findFirst({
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
    },
  );

  // Create property
  fastify.post(
    "/",
    { onRequest: [fastify.authenticate, requireCrmWriteAccess] },
    async (request, reply) => {
      const { organizationId, userId } = request.user as JWTPayload;
      const data = createPropertySchema.parse(request.body);

      const property = await prisma.property.create({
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
    },
  );

  // Update property
  fastify.patch(
    "/:id",
    { onRequest: [fastify.authenticate, requireCrmWriteAccess] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;
      const { id } = request.params as { id: string };
      const data = updatePropertySchema.parse(request.body);

      const property = await prisma.property.updateMany({
        where: { id, organizationId, deletedAt: null },
        data,
      });

      if (property.count === 0) {
        return reply.status(404).send({ error: "Property not found" });
      }

      const updated = await prisma.property.findUnique({
        where: { id },
        include: {
          listingAgent: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
      });

      return reply.send({ property: updated });
    },
  );

  // Delete property (soft delete)
  fastify.delete(
    "/:id",
    { onRequest: [fastify.authenticate, requireCrmWriteAccess] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;
      const { id } = request.params as { id: string };

      const property = await prisma.property.updateMany({
        where: { id, organizationId, deletedAt: null },
        data: { deletedAt: new Date() },
      });

      if (property.count === 0) {
        return reply.status(404).send({ error: "Property not found" });
      }

      return reply.send({ message: "Property deleted successfully" });
    },
  );
}
