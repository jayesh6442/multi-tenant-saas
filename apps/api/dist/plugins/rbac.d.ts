import { FastifyReply, FastifyRequest } from "fastify";
import { OrganizationRole } from "@repo/database";
export declare const requireRoles: (...allowedRoles: OrganizationRole[]) => (request: FastifyRequest, reply: FastifyReply) => Promise<undefined>;
export declare const requireCrmWriteAccess: (request: FastifyRequest, reply: FastifyReply) => Promise<undefined>;
//# sourceMappingURL=rbac.d.ts.map