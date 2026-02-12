"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.dashboardRoutes = dashboardRoutes;
const database_1 = require("@repo/database");
async function dashboardRoutes(fastify) {
    // Get dashboard stats
    fastify.get("/stats", { onRequest: [fastify.authenticate] }, async (request, reply) => {
        const { organizationId } = request.user;
        // Get counts
        const [contactsCount, propertiesCount, activeDealsCount, closedDealsCount, activitiesCount,] = await Promise.all([
            database_1.prisma.contact.count({
                where: { organizationId, deletedAt: null },
            }),
            database_1.prisma.property.count({
                where: { organizationId, deletedAt: null },
            }),
            database_1.prisma.deal.count({
                where: { organizationId, deletedAt: null, status: database_1.DealStatus.OPEN },
            }),
            database_1.prisma.deal.count({
                where: { organizationId, deletedAt: null, status: database_1.DealStatus.WON },
            }),
            database_1.prisma.activity.count({
                where: { organizationId },
            }),
        ]);
        // Get pipeline value
        const pipelineValue = await database_1.prisma.deal.aggregate({
            where: {
                organizationId,
                deletedAt: null,
                status: database_1.DealStatus.OPEN,
            },
            _sum: {
                value: true,
            },
        });
        // Get weighted pipeline value
        const deals = await database_1.prisma.deal.findMany({
            where: {
                organizationId,
                deletedAt: null,
                status: database_1.DealStatus.OPEN,
            },
            select: {
                value: true,
                probability: true,
            },
        });
        const weightedValue = deals.reduce((sum, deal) => sum + deal.value * (deal.probability / 100), 0);
        // Get deals by stage
        const dealsByStage = await Promise.all(Object.values(database_1.DealStage).map(async (stage) => ({
            stage,
            count: await database_1.prisma.deal.count({
                where: { organizationId, deletedAt: null, stage },
            }),
        })));
        // Get recent deals
        const recentDeals = await database_1.prisma.deal.findMany({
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
        const upcomingActivities = await database_1.prisma.activity.findMany({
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
    });
}
