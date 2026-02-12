import { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma, ContactType, ContactStatus } from "@repo/database";
import { requireCrmWriteAccess } from "../../plugins/rbac";

const createContactSchema = z.object({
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

const updateContactSchema = createContactSchema.partial();

interface JWTPayload {
  userId: string;
  organizationId: string;
  role: string;
}

export async function contactRoutes(fastify: FastifyInstance) {
  // List all contacts
  fastify.get(
    "/",
    { onRequest: [fastify.authenticate] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;
      const { type, status, search } = request.query as {
        type?: string;
        status?: string;
        search?: string;
      };

      const where: any = {
        organizationId,
        deletedAt: null,
      };

      if (type) where.type = type;
      if (status) where.status = status;
      if (search) {
        where.OR = [
          { firstName: { contains: search, mode: "insensitive" } },
          { lastName: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
        ];
      }

      const contacts = await prisma.contact.findMany({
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
    },
  );

  // Get single contact
  fastify.get(
    "/:id",
    { onRequest: [fastify.authenticate] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;
      const { id } = request.params as { id: string };

      const contact = await prisma.contact.findFirst({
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
    },
  );

  // Create contact
  fastify.post(
    "/",
    { onRequest: [fastify.authenticate, requireCrmWriteAccess] },
    async (request, reply) => {
      const { organizationId, userId } = request.user as JWTPayload;
      const data = createContactSchema.parse(request.body);

      const contact = await prisma.contact.create({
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
    },
  );

  // Update contact
  fastify.patch(
    "/:id",
    { onRequest: [fastify.authenticate, requireCrmWriteAccess] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;
      const { id } = request.params as { id: string };
      const data = updateContactSchema.parse(request.body);

      const contact = await prisma.contact.updateMany({
        where: { id, organizationId, deletedAt: null },
        data,
      });

      if (contact.count === 0) {
        return reply.status(404).send({ error: "Contact not found" });
      }

      const updated = await prisma.contact.findUnique({
        where: { id },
        include: {
          assignedTo: {
            select: { id: true, firstName: true, lastName: true, email: true },
          },
        },
      });

      return reply.send({ contact: updated });
    },
  );

  // Delete contact (soft delete)
  fastify.delete(
    "/:id",
    { onRequest: [fastify.authenticate, requireCrmWriteAccess] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;
      const { id } = request.params as { id: string };

      const contact = await prisma.contact.updateMany({
        where: { id, organizationId, deletedAt: null },
        data: { deletedAt: new Date() },
      });

      if (contact.count === 0) {
        return reply.status(404).send({ error: "Contact not found" });
      }

      return reply.send({ message: "Contact deleted successfully" });
    },
  );
}
