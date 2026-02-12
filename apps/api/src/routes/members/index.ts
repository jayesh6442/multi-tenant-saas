import { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma, OrganizationRole } from "@repo/database";

const updateRoleSchema = z.object({
  role: z.enum(["OWNER", "ADMIN", "MEMBER", "VIEWER"]),
});

interface JWTPayload {
  userId: string;
  organizationId: string;
  role: OrganizationRole;
}

export async function memberRoutes(fastify: FastifyInstance) {
  // List all organization members
  fastify.get(
    "/",
    { onRequest: [fastify.authenticate] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;

      const members = await prisma.user.findMany({
        where: {
          organizationId,
          deletedAt: null,
        },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          avatarUrl: true,
          lastLoginAt: true,
          createdAt: true,
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      return reply.send({ members });
    },
  );

  // Get single member
  fastify.get(
    "/:id",
    { onRequest: [fastify.authenticate] },
    async (request, reply) => {
      const { organizationId } = request.user as JWTPayload;
      const { id } = request.params as { id: string };

      const member = await prisma.user.findFirst({
        where: {
          id,
          organizationId,
          deletedAt: null,
        },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          avatarUrl: true,
          lastLoginAt: true,
          createdAt: true,
        },
      });

      if (!member) {
        return reply.status(404).send({ error: "Member not found" });
      }

      return reply.send({ member });
    },
  );

  // Update member role (Owner/Admin only)
  fastify.patch(
    "/:id/role",
    { onRequest: [fastify.authenticate] },
    async (request, reply) => {
      const {
        userId,
        organizationId,
        role: userRole,
      } = request.user as JWTPayload;
      const { id } = request.params as { id: string };
      const { role } = updateRoleSchema.parse(request.body);

      // Only OWNER and ADMIN can update roles
      if (userRole !== "OWNER" && userRole !== "ADMIN") {
        return reply
          .status(403)
          .send({ error: "Only owners and admins can update roles" });
      }

      // ADMIN cannot modify OWNER
      if (userRole === "ADMIN") {
        if (role === "OWNER") {
          return reply
            .status(403)
            .send({ error: "Only owners can assign owner role" });
        }

        const targetUser = await prisma.user.findFirst({
          where: { id, organizationId },
        });
        if (targetUser?.role === "OWNER") {
          return reply
            .status(403)
            .send({ error: "Admins cannot modify owner roles" });
        }
      }

      // Cannot change own role if you're the owner (prevent orphan org)
      if (id === userId && userRole === "OWNER") {
        return reply
          .status(400)
          .send({ error: "Owner cannot change their own role" });
      }

      const member = await prisma.user.update({
        where: {
          id,
          organizationId,
        },
        data: {
          role: role as OrganizationRole,
        },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
        },
      });

      return reply.send({
        message: "Role updated successfully",
        member,
      });
    },
  );

  // Remove member (Owner/Admin only, cannot remove owner)
  fastify.delete(
    "/:id",
    { onRequest: [fastify.authenticate] },
    async (request, reply) => {
      const {
        userId,
        organizationId,
        role: userRole,
      } = request.user as JWTPayload;
      const { id } = request.params as { id: string };

      // Only OWNER and ADMIN can remove members
      if (userRole !== "OWNER" && userRole !== "ADMIN") {
        return reply
          .status(403)
          .send({ error: "Only owners and admins can remove members" });
      }

      const targetUser = await prisma.user.findFirst({
        where: { id, organizationId },
      });

      if (!targetUser) {
        return reply.status(404).send({ error: "Member not found" });
      }

      // Cannot remove owner
      if (targetUser.role === "OWNER") {
        return reply
          .status(403)
          .send({ error: "Cannot remove organization owner" });
      }

      // ADMIN cannot remove other ADMINS
      if (userRole === "ADMIN" && targetUser.role === "ADMIN") {
        return reply
          .status(403)
          .send({ error: "Admins cannot remove other admins" });
      }

      // Cannot remove yourself
      if (id === userId) {
        return reply
          .status(400)
          .send({
            error: "Cannot remove yourself. Use leave organization instead.",
          });
      }

      await prisma.user.update({
        where: { id },
        data: { deletedAt: new Date() },
      });

      return reply.send({ message: "Member removed successfully" });
    },
  );

  // Leave organization (for members only, not owner)
  fastify.post(
    "/leave",
    { onRequest: [fastify.authenticate] },
    async (request, reply) => {
      const { userId, role: userRole } = request.user as JWTPayload;

      if (userRole === "OWNER") {
        return reply.status(400).send({
          error:
            "Owner cannot leave organization. Transfer ownership first or delete the organization.",
        });
      }

      await prisma.user.update({
        where: { id: userId },
        data: { deletedAt: new Date() },
      });

      return reply.send({ message: "Successfully left the organization" });
    },
  );
}
