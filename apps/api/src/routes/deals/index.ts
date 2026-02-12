import { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma, DealStage, DealType, DealStatus } from "@repo/database";
import { requireCrmWriteAccess } from "../../plugins/rbac";

const createDealSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  value: z.number().min(0),
  expectedCloseDate: z.string().datetime().optional(),
  type: z.nativeEnum(DealType).default(DealType.BUYER_REP),
  contactId: z.string(),
  propertyId: z.string().optional(),
  agentId: z.string().optional(),
});

const updateDealSchema = z.object({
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

interface JWTPayload {
  userId: string;
  organizationId: string;
  role: string;
}

export async function dealRoutes(fastify: FastifyInstance) {
  // List all deals
  fastify.get(
    "/",
    { onRequest: [fastify.authenticate] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;
      const { stage, status, agentId, search } = request.query as {
        stage?: string;
        status?: string;
        agentId?: string;
        search?: string;
      };

      const where: any = {
        organizationId,
        deletedAt: null,
      };

      if (stage) where.stage = stage;
      if (status) where.status = status;
      if (agentId) where.agentId = agentId;
      if (search) {
        where.OR = [
          { title: { contains: search, mode: "insensitive" } },
          { contact: { firstName: { contains: search, mode: "insensitive" } } },
          { contact: { lastName: { contains: search, mode: "insensitive" } } },
        ];
      }

      const deals = await prisma.deal.findMany({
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
    },
  );

  // Get pipeline (grouped by stage for kanban)
  fastify.get(
    "/pipeline",
    { onRequest: [fastify.authenticate] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;

      const deals = await prisma.deal.findMany({
        where: {
          organizationId,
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
      });

      // Group by stage
      const pipeline = {
        NEW_LEAD: deals.filter((d) => d.stage === DealStage.NEW_LEAD),
        QUALIFIED: deals.filter((d) => d.stage === DealStage.QUALIFIED),
        SHOWING: deals.filter((d) => d.stage === DealStage.SHOWING),
        OFFER: deals.filter((d) => d.stage === DealStage.OFFER),
        UNDER_CONTRACT: deals.filter(
          (d) => d.stage === DealStage.UNDER_CONTRACT,
        ),
        CLOSED: deals.filter((d) => d.stage === DealStage.CLOSED),
        LOST: deals.filter((d) => d.stage === DealStage.LOST),
      };

      // Calculate totals
      const totalValue = deals.reduce((sum, d) => sum + d.value, 0);
      const weightedValue = deals.reduce(
        (sum, d) => sum + d.value * (d.probability / 100),
        0,
      );

      return reply.send({
        pipeline,
        stats: {
          totalDeals: deals.length,
          totalValue,
          weightedValue: Math.round(weightedValue),
        },
      });
    },
  );

  // Get single deal
  fastify.get(
    "/:id",
    { onRequest: [fastify.authenticate] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;
      const { id } = request.params as { id: string };

      const deal = await prisma.deal.findFirst({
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
    },
  );

  // Create deal
  fastify.post(
    "/",
    { onRequest: [fastify.authenticate, requireCrmWriteAccess] },
    async (request, reply) => {
      const { organizationId, userId } = request.user as JWTPayload;
      const data = createDealSchema.parse(request.body);

      // Verify contact belongs to organization
      const contact = await prisma.contact.findFirst({
        where: { id: data.contactId, organizationId },
      });

      if (!contact) {
        return reply.status(404).send({ error: "Contact not found" });
      }

      // Verify property belongs to organization if provided
      if (data.propertyId) {
        const property = await prisma.property.findFirst({
          where: { id: data.propertyId, organizationId },
        });
        if (!property) {
          return reply.status(404).send({ error: "Property not found" });
        }
      }

      const deal = await prisma.deal.create({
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
      await prisma.contact.update({
        where: { id: data.contactId },
        data: { status: "CONVERTED" },
      });

      return reply.status(201).send({ deal });
    },
  );

  // Update deal (includes stage change)
  fastify.patch(
    "/:id",
    { onRequest: [fastify.authenticate, requireCrmWriteAccess] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;
      const { id } = request.params as { id: string };
      const data = updateDealSchema.parse(request.body);

      const existingDeal = await prisma.deal.findFirst({
        where: { id, organizationId, deletedAt: null },
      });

      if (!existingDeal) {
        return reply.status(404).send({ error: "Deal not found" });
      }

      // Handle stage change logic
      let updateData: any = { ...data };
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

      await prisma.deal.update({
        where: { id },
        data: updateData,
      });

      const updated = await prisma.deal.findUnique({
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
    },
  );

  // Move deal to different stage (for kanban drag-drop)
  fastify.patch(
    "/:id/stage",
    { onRequest: [fastify.authenticate, requireCrmWriteAccess] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;
      const { id } = request.params as { id: string };
      const { stage } = request.body as { stage: DealStage };

      const existingDeal = await prisma.deal.findFirst({
        where: { id, organizationId, deletedAt: null },
      });

      if (!existingDeal) {
        return reply.status(404).send({ error: "Deal not found" });
      }

      const updateData: any = { stage };

      // Auto-update status based on stage
      if (stage === DealStage.CLOSED) {
        updateData.status = DealStatus.WON;
        updateData.actualCloseDate = new Date();
      } else if (stage === DealStage.LOST) {
        updateData.status = DealStatus.LOST;
      } else {
        updateData.status = DealStatus.OPEN;
      }

      const deal = await prisma.deal.update({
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
    },
  );

  // Delete deal (soft delete)
  fastify.delete(
    "/:id",
    { onRequest: [fastify.authenticate, requireCrmWriteAccess] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;
      const { id } = request.params as { id: string };

      const deal = await prisma.deal.updateMany({
        where: { id, organizationId, deletedAt: null },
        data: { deletedAt: new Date() },
      });

      if (deal.count === 0) {
        return reply.status(404).send({ error: "Deal not found" });
      }

      return reply.send({ message: "Deal deleted successfully" });
    },
  );
}
