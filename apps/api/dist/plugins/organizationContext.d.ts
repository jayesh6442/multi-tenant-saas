import { FastifyInstance, FastifyRequest } from "fastify";
import { OrganizationContext } from "@repo/database";
declare module "fastify" {
    interface FastifyRequest {
        organizationContext: OrganizationContext;
    }
}
export declare const organizationContext: (fastify: FastifyInstance) => Promise<void>;
export declare const requireAuth: (request: FastifyRequest) => Promise<void>;
//# sourceMappingURL=organizationContext.d.ts.map