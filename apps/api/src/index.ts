import Fastify from "fastify";
import cors from "@fastify/cors";
import jwt from "@fastify/jwt";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import "dotenv/config";

import { prisma } from "@repo/database";
import { authRoutes } from "./routes/auth";
import { invitationRoutes } from "./routes/invitations";
import { memberRoutes } from "./routes/members";
import { contactRoutes } from "./routes/contacts";
import { propertyRoutes } from "./routes/properties";
import { dealRoutes } from "./routes/deals";
import { activityRoutes } from "./routes/activities";
import { dashboardRoutes } from "./routes/dashboard";
import { errorHandler } from "./plugins/errorHandler";
import { organizationContext } from "./plugins/organizationContext";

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
  const app = Fastify({
    logger: process.env.NODE_ENV !== "production",
  });

  const allowedOrigins = getAllowedOrigins();

  // Register plugins
  await app.register(cors, {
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

  await app.register(rateLimit, {
    max: 100,
    timeWindow: "1 minute",
  });

  await app.register(jwt, {
    secret: process.env.JWT_SECRET!,
    sign: { expiresIn: "15m" },
  });

  // Swagger documentation
  await app.register(swagger, {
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

  await app.register(swaggerUi, {
    routePrefix: "/docs",
  });

  // Custom plugins
  app.register(errorHandler);
  app.register(organizationContext);

  // Add authenticate decorator
  app.decorate("authenticate", async (request: any, reply: any) => {
    try {
      await request.jwtVerify();
    } catch (err) {
      reply.status(401).send({ error: "Unauthorized" });
    }
  });

  // Health check
  app.get("/health", async () => {
    return { status: "ok", timestamp: new Date().toISOString() };
  });

  // API routes
  app.register(authRoutes, { prefix: "/auth" });
  app.register(invitationRoutes, { prefix: "/invitations" });
  app.register(memberRoutes, { prefix: "/members" });
  app.register(contactRoutes, { prefix: "/contacts" });
  app.register(propertyRoutes, { prefix: "/properties" });
  app.register(dealRoutes, { prefix: "/deals" });
  app.register(activityRoutes, { prefix: "/activities" });
  app.register(dashboardRoutes, { prefix: "/dashboard" });

  // Graceful shutdown
  const closeGracefully = async (signal: string) => {
    app.log.info(`Received signal ${signal}, closing gracefully...`);
    await app.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on("SIGINT", () => closeGracefully("SIGINT"));
  process.on("SIGTERM", () => closeGracefully("SIGTERM"));

  // Start server
  try {
    await app.listen({ port: PORT, host: HOST });
    app.log.info(`Server listening on http://${HOST}:${PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

main();
