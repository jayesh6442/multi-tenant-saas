import { FastifyInstance } from "fastify";
import { prisma, DealStage, DealStatus } from "@repo/database";

interface JWTPayload {
  userId: string;
  organizationId: string;
  role: string;
}

export async function dashboardRoutes(fastify: FastifyInstance) {
  // Get dashboard stats
  fastify.get(
    "/stats",
    { onRequest: [fastify.authenticate] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;

      // Get counts
      const [
        contactsCount,
        propertiesCount,
        activeDealsCount,
        closedDealsCount,
        activitiesCount,
      ] = await Promise.all([
        prisma.contact.count({
          where: { organizationId, deletedAt: null },
        }),
        prisma.property.count({
          where: { organizationId, deletedAt: null },
        }),
        prisma.deal.count({
          where: { organizationId, deletedAt: null, status: DealStatus.OPEN },
        }),
        prisma.deal.count({
          where: { organizationId, deletedAt: null, status: DealStatus.WON },
        }),
        prisma.activity.count({
          where: { organizationId },
        }),
      ]);

      // Get pipeline value
      const pipelineValue = await prisma.deal.aggregate({
        where: {
          organizationId,
          deletedAt: null,
          status: DealStatus.OPEN,
        },
        _sum: {
          value: true,
        },
      });

      // Get weighted pipeline value
      const deals = await prisma.deal.findMany({
        where: {
          organizationId,
          deletedAt: null,
          status: DealStatus.OPEN,
        },
        select: {
          value: true,
          probability: true,
        },
      });

      const weightedValue = deals.reduce(
        (sum, deal) => sum + deal.value * (deal.probability / 100),
        0,
      );

      // Get deals by stage
      const dealsByStage = await Promise.all(
        Object.values(DealStage).map(async (stage) => ({
          stage,
          count: await prisma.deal.count({
            where: { organizationId, deletedAt: null, stage },
          }),
        })),
      );

      // Get recent deals
      const recentDeals = await prisma.deal.findMany({
        where: { organizationId, deletedAt: null },
        orderBy: { createdAt: "desc" },
        take: 5,
        include: {
          contact: {
            select: { firstName: true, lastName: true },
          },
          agent: {
            select: { firstName: true, lastName: true },
          },
        },
      });

      // Get upcoming activities
      const upcomingActivities = await prisma.activity.findMany({
        where: {
          organizationId,
          completedAt: null,
          scheduledAt: { gte: new Date() },
        },
        orderBy: { scheduledAt: "asc" },
        take: 5,
        include: {
          contact: {
            select: { firstName: true, lastName: true },
          },
          deal: {
            select: { title: true },
          },
          assignedTo: {
            select: { firstName: true, lastName: true },
          },
        },
      });

      return reply.send({
        stats: {
          contacts: contactsCount,
          properties: propertiesCount,
          activeDeals: activeDealsCount,
          closedDeals: closedDealsCount,
          activities: activitiesCount,
          pipelineValue: pipelineValue._sum.value || 0,
          weightedValue: Math.round(weightedValue),
        },
        dealsByStage,
        recentDeals,
        upcomingActivities,
      });
    },
  );
}
