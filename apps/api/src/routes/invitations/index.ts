import { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { prisma, OrganizationRole } from "@repo/database";
import crypto from "crypto";

const inviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(["ADMIN", "MEMBER", "VIEWER"]).default("MEMBER"),
});

const acceptInviteSchema = z.object({
  token: z.string(),
  password: z.string().min(8),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
});

interface JWTPayload {
  userId: string;
  organizationId: string;
  role: OrganizationRole;
}

export async function invitationRoutes(fastify: FastifyInstance) {
  // Send invitation (Owner/Admin only)
  fastify.post(
    "/",
    { onRequest: [fastify.authenticate] },
    async (request: FastifyRequest, reply) => {
      const { email, role } = inviteSchema.parse(request.body);
      const {
        organizationId,
        userId,
        role: userRole,
      } = request.user as JWTPayload;

      // Only OWNER and ADMIN can invite
      if (userRole !== "OWNER" && userRole !== "ADMIN") {
        return reply
          .status(403)
          .send({ error: "Only owners and admins can invite users" });
      }

      // Check if user already exists in org
      const existingUser = await prisma.user.findUnique({
        where: { email },
      });

      if (existingUser && existingUser.organizationId === organizationId) {
        return reply
          .status(400)
          .send({ error: "User is already a member of this organization" });
      }

      // Check if there's already a pending invitation
      const existingInvite = await prisma.invitation.findFirst({
        where: {
          email,
          organizationId,
          acceptedAt: null,
        },
      });

      if (existingInvite) {
        return reply
          .status(400)
          .send({ error: "Pending invitation already exists for this email" });
      }

      // Generate invitation token
      const token = crypto.randomBytes(32).toString("hex");

      // Create invitation
      const invitation = await prisma.invitation.create({
        data: {
          email,
          role: role as OrganizationRole,
          token,
          organizationId,
          invitedBy: userId,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
        },
      });

      // TODO: Send email with invitation link
      // For now, return the token in response (for development)
      console.log(`📧 Invitation sent to ${email}`);
      console.log(
        `🔗 Invitation link: ${process.env.APP_URL}/invite/accept?token=${token}`,
      );

      return reply.status(201).send({
        invitation: {
          id: invitation.id,
          email: invitation.email,
          role: invitation.role,
          expiresAt: invitation.expiresAt,
        },
        // Remove this in production - only for testing
        token: process.env.NODE_ENV === "development" ? token : undefined,
      });
    },
  );

  // List pending invitations
  fastify.get(
    "/",
    { onRequest: [fastify.authenticate] },
    async (request: FastifyRequest, reply) => {
      const { organizationId, role: userRole } = request.user as JWTPayload;

      if (userRole !== "OWNER" && userRole !== "ADMIN") {
        return reply
          .status(403)
          .send({ error: "Only owners and admins can view invitations" });
      }

      const invitations = await prisma.invitation.findMany({
        where: {
          organizationId,
          acceptedAt: null,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: "desc" },
      });

      return reply.send({ invitations });
    },
  );

  // Cancel invitation
  fastify.delete(
    "/:id",
    { onRequest: [fastify.authenticate] },
    async (request, reply) => {
      const { organizationId, role: userRole } = request.user as JWTPayload;
      const { id } = request.params as { id: string };

      if (userRole !== "OWNER" && userRole !== "ADMIN") {
        return reply
          .status(403)
          .send({ error: "Only owners and admins can cancel invitations" });
      }

      const invitation = await prisma.invitation.findFirst({
        where: {
          id,
          organizationId,
        },
      });

      if (!invitation) {
        return reply.status(404).send({ error: "Invitation not found" });
      }

      await prisma.invitation.delete({
        where: { id },
      });

      return reply.send({ message: "Invitation cancelled" });
    },
  );

  // Validate invitation token
  fastify.get(
    "/validate",
    async (
      request: FastifyRequest<{ Querystring: { token: string } }>,
      reply,
    ) => {
      const { token } = request.query;

      const invitation = await prisma.invitation.findUnique({
        where: { token },
        include: { organization: true },
      });

      if (
        !invitation ||
        invitation.acceptedAt ||
        invitation.expiresAt < new Date()
      ) {
        return reply
          .status(400)
          .send({ error: "Invalid or expired invitation" });
      }

      return reply.send({
        valid: true,
        email: invitation.email,
        organization: {
          name: invitation.organization.name,
        },
        role: invitation.role,
      });
    },
  );

  // Accept invitation
  fastify.post("/accept", async (request, reply) => {
    const { token, password, firstName, lastName } = acceptInviteSchema.parse(
      request.body,
    );

    const invitation = await prisma.invitation.findUnique({
      where: { token },
      include: { organization: true },
    });

    if (
      !invitation ||
      invitation.acceptedAt ||
      invitation.expiresAt < new Date()
    ) {
      return reply.status(400).send({ error: "Invalid or expired invitation" });
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: invitation.email },
    });

    if (existingUser) {
      return reply.status(400).send({
        error:
          "User already exists. Please login and accept the invitation from your dashboard.",
      });
    }

    // Create user
    const bcrypt = await import("bcrypt");
    const passwordHash = await bcrypt.hash(password, 12);

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: invitation.email,
          passwordHash,
          firstName,
          lastName,
          organizationId: invitation.organizationId,
          role: invitation.role,
          emailVerified: true, // Auto-verify since they came through invitation
        },
      });

      await tx.invitation.update({
        where: { id: invitation.id },
        data: { acceptedAt: new Date() },
      });

      return user;
    });

    // Generate tokens
    const accessToken = fastify.jwt.sign({
      userId: result.id,
      organizationId: invitation.organizationId,
      role: invitation.role,
    });

    const refreshToken = fastify.jwt.sign(
      { userId: result.id, type: "refresh" },
      { expiresIn: "7d" },
    );

    await prisma.refreshToken.create({
      data: {
        userId: result.id,
        token: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return reply.status(201).send({
      message: "Invitation accepted successfully",
      user: {
        id: result.id,
        email: result.email,
        firstName: result.firstName,
        lastName: result.lastName,
        role: result.role,
        organization: {
          id: invitation.organization.id,
          name: invitation.organization.name,
          slug: invitation.organization.slug,
        },
      },
      accessToken,
      refreshToken,
    });
  });
}
