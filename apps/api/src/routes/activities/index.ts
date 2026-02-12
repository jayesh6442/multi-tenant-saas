import { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma, ActivityType } from "@repo/database";
import { requireCrmWriteAccess } from "../../plugins/rbac";

const createActivitySchema = z.object({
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

const updateActivitySchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  outcome: z.string().optional(),
  scheduledAt: z.string().datetime().optional(),
  completedAt: z.string().datetime().optional(),
  duration: z.number().optional(),
  reminderAt: z.string().datetime().optional(),
});

interface JWTPayload {
  userId: string;
  organizationId: string;
  role: string;
}

export async function activityRoutes(fastify: FastifyInstance) {
  // List activities
  fastify.get(
    "/",
    { onRequest: [fastify.authenticate] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;
      const { type, dealId, contactId, upcoming, completed } =
        request.query as {
          type?: string;
          dealId?: string;
          contactId?: string;
          upcoming?: string;
          completed?: string;
        };

      const where: any = {
        organizationId,
      };

      if (type) where.type = type;
      if (dealId) where.dealId = dealId;
      if (contactId) where.contactId = contactId;

      if (upcoming === "true") {
        where.scheduledAt = { gte: new Date() };
      }

      if (completed === "true") {
        where.completedAt = { not: null };
      } else if (completed === "false") {
        where.completedAt = null;
      }

      const activities = await prisma.activity.findMany({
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
    },
  );

  // Get upcoming tasks/activities
  fastify.get(
    "/upcoming",
    { onRequest: [fastify.authenticate] },
    async (request, reply) => {
      const { organizationId, userId } = request.user as JWTPayload;

      const activities = await prisma.activity.findMany({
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
    },
  );

  // Get single activity
  fastify.get(
    "/:id",
    { onRequest: [fastify.authenticate] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;
      const { id } = request.params as { id: string };

      const activity = await prisma.activity.findFirst({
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
    },
  );

  // Create activity
  fastify.post(
    "/",
    { onRequest: [fastify.authenticate, requireCrmWriteAccess] },
    async (request, reply) => {
      const { organizationId, userId } = request.user as JWTPayload;
      const data = createActivitySchema.parse(request.body);

      // Verify contact belongs to organization if provided
      if (data.contactId) {
        const contact = await prisma.contact.findFirst({
          where: { id: data.contactId, organizationId },
        });
        if (!contact) {
          return reply.status(404).send({ error: "Contact not found" });
        }
      }

      // Verify deal belongs to organization if provided
      if (data.dealId) {
        const deal = await prisma.deal.findFirst({
          where: { id: data.dealId, organizationId },
        });
        if (!deal) {
          return reply.status(404).send({ error: "Deal not found" });
        }
      }

      const activity = await prisma.activity.create({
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
    },
  );

  // Update activity
  fastify.patch(
    "/:id",
    { onRequest: [fastify.authenticate, requireCrmWriteAccess] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;
      const { id } = request.params as { id: string };
      const data = updateActivitySchema.parse(request.body);

      const activity = await prisma.activity.updateMany({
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

      const updated = await prisma.activity.findUnique({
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
    },
  );

  // Complete activity
  fastify.patch(
    "/:id/complete",
    { onRequest: [fastify.authenticate, requireCrmWriteAccess] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;
      const { id } = request.params as { id: string };
      const { outcome } = request.body as { outcome?: string };

      const activity = await prisma.activity.updateMany({
        where: { id, organizationId },
        data: {
          completedAt: new Date(),
          outcome,
        },
      });

      if (activity.count === 0) {
        return reply.status(404).send({ error: "Activity not found" });
      }

      const updated = await prisma.activity.findUnique({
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
    },
  );

  // Delete activity
  fastify.delete(
    "/:id",
    { onRequest: [fastify.authenticate, requireCrmWriteAccess] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;
      const { id } = request.params as { id: string };

      const activity = await prisma.activity.deleteMany({
        where: { id, organizationId },
      });

      if (activity.count === 0) {
        return reply.status(404).send({ error: "Activity not found" });
      }

      return reply.send({ message: "Activity deleted successfully" });
    },
  );
}
