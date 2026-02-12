import { FastifyReply, FastifyRequest } from "fastify";
import { OrganizationRole } from "@repo/database";

interface JWTPayload {
  userId: string;
  organizationId: string;
  role: OrganizationRole;
}

export const requireRoles =
  (...allowedRoles: OrganizationRole[]) =>
  async (request: FastifyRequest, reply: FastifyReply) => {
    const user = request.user as Partial<JWTPayload> | undefined;

    if (!user?.role || !allowedRoles.includes(user.role as OrganizationRole)) {
      return reply.status(403).send({
        error: "Forbidden: insufficient permissions",
      });
    }
  };

export const requireCrmWriteAccess = requireRoles("OWNER", "ADMIN", "MEMBER");
