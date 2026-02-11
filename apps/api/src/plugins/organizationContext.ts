import { FastifyInstance, FastifyRequest } from "fastify";
import fp from "fastify-plugin";
import { OrganizationContext } from "@repo/database";

declare module "fastify" {
  interface FastifyRequest {
    organizationContext: OrganizationContext;
  }
}

export const organizationContext = fp(async (fastify: FastifyInstance) => {
  fastify.addHook("onRequest", async (request: FastifyRequest) => {
    try {
      // Verify JWT token
      await request.jwtVerify();

      const payload = request.user as any;

      // Extract organization context from JWT payload
      request.organizationContext = {
        organizationId: payload.organizationId,
        userId: payload.userId,
        role: payload.role,
      };
    } catch {
      // If JWT verification fails, we'll let the route handler deal with it
      // Routes that require auth should use `onRequest: [fastify.authenticate]`
    }
  });
});

// Helper to enforce authentication
export const requireAuth = async (request: FastifyRequest) => {
  await request.jwtVerify();
};
