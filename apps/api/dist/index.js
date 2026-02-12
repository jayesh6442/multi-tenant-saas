"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const fastify_1 = __importDefault(require("fastify"));
const cors_1 = __importDefault(require("@fastify/cors"));
const jwt_1 = __importDefault(require("@fastify/jwt"));
const rate_limit_1 = __importDefault(require("@fastify/rate-limit"));
const swagger_1 = __importDefault(require("@fastify/swagger"));
const swagger_ui_1 = __importDefault(require("@fastify/swagger-ui"));
require("dotenv/config");
const database_1 = require("@repo/database");
const auth_1 = require("./routes/auth");
const invitations_1 = require("./routes/invitations");
const members_1 = require("./routes/members");
const contacts_1 = require("./routes/contacts");
const properties_1 = require("./routes/properties");
const deals_1 = require("./routes/deals");
const activities_1 = require("./routes/activities");
const dashboard_1 = require("./routes/dashboard");
const errorHandler_1 = require("./plugins/errorHandler");
const organizationContext_1 = require("./plugins/organizationContext");
const PORT = parseInt(process.env.PORT || "3001");
const HOST = process.env.HOST || "0.0.0.0";
function getAllowedOrigins() {
    const configured = process.env.CORS_ORIGINS || process.env.FRONTEND_URL || "";
    return configured
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean);
}
async function main() {
    const app = (0, fastify_1.default)({
        logger: process.env.NODE_ENV !== "production",
    });
    const allowedOrigins = getAllowedOrigins();
    // Register plugins
    await app.register(cors_1.default, {
        origin: (origin, callback) => {
            // Allow non-browser/server-to-server requests without Origin header.
            if (!origin) {
                callback(null, true);
                return;
            }
            if (allowedOrigins.length === 0) {
                callback(new Error("CORS is not configured. Set CORS_ORIGINS."), false);
                return;
            }
            if (allowedOrigins.includes(origin)) {
                callback(null, true);
                return;
            }
            callback(new Error(`CORS blocked for origin: ${origin}`), false);
        },
        credentials: true,
    });
    await app.register(rate_limit_1.default, {
        max: 100,
        timeWindow: "1 minute",
    });
    await app.register(jwt_1.default, {
        secret: process.env.JWT_SECRET,
        sign: { expiresIn: "15m" },
    });
    // Swagger documentation
    await app.register(swagger_1.default, {
        openapi: {
            info: {
                title: "SaaS API",
                description: "Multi-tenant SaaS API documentation",
                version: "1.0.0",
            },
            components: {
                securitySchemes: {
                    bearerAuth: {
                        type: "http",
                        scheme: "bearer",
                        bearerFormat: "JWT",
                    },
                },
            },
        },
    });
    await app.register(swagger_ui_1.default, {
        routePrefix: "/docs",
    });
    // Custom plugins
    app.register(errorHandler_1.errorHandler);
    app.register(organizationContext_1.organizationContext);
    // Add authenticate decorator
    app.decorate("authenticate", async (request, reply) => {
        try {
            await request.jwtVerify();
        }
        catch (err) {
            reply.status(401).send({ error: "Unauthorized" });
        }
    });
    // Health check
    app.get("/health", async () => {
        return { status: "ok", timestamp: new Date().toISOString() };
    });
    // API routes
    app.register(auth_1.authRoutes, { prefix: "/auth" });
    app.register(invitations_1.invitationRoutes, { prefix: "/invitations" });
    app.register(members_1.memberRoutes, { prefix: "/members" });
    app.register(contacts_1.contactRoutes, { prefix: "/contacts" });
    app.register(properties_1.propertyRoutes, { prefix: "/properties" });
    app.register(deals_1.dealRoutes, { prefix: "/deals" });
    app.register(activities_1.activityRoutes, { prefix: "/activities" });
    app.register(dashboard_1.dashboardRoutes, { prefix: "/dashboard" });
    // Graceful shutdown
    const closeGracefully = async (signal) => {
        app.log.info(`Received signal ${signal}, closing gracefully...`);
        await app.close();
        await database_1.prisma.$disconnect();
        process.exit(0);
    };
    process.on("SIGINT", () => closeGracefully("SIGINT"));
    process.on("SIGTERM", () => closeGracefully("SIGTERM"));
    // Start server
    try {
        await app.listen({ port: PORT, host: HOST });
        app.log.info(`Server listening on http://${HOST}:${PORT}`);
    }
    catch (err) {
        app.log.error(err);
        process.exit(1);
    }
}
main();
