import { FastifyInstance, FastifyRequest } from "fastify";
import bcrypt from "bcrypt";
import { z } from "zod";
import { prisma, OrganizationRole } from "@repo/database";

interface JWTPayload {
  userId: string;
  organizationId: string;
  role: OrganizationRole;
}

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  organizationName: z.string().min(1),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

export async function authRoutes(fastify: FastifyInstance) {
  // Register
  fastify.post("/register", async (request, reply) => {
    const { email, password, firstName, lastName, organizationName } =
      registerSchema.parse(request.body);

    // Check if user exists
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return reply.status(400).send({ error: "User already exists" });
    }

    // Get free plan
    const freePlan = await prisma.plan.findUnique({ where: { name: "Free" } });
    if (!freePlan) {
      return reply.status(500).send({ error: "Plan configuration error" });
    }

    // Create slug from organization name
    const slug = organizationName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    // Check slug uniqueness
    const existingOrg = await prisma.organization.findUnique({
      where: { slug },
    });
    if (existingOrg) {
      return reply
        .status(400)
        .send({ error: "Organization name already taken" });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 12);

    // Create organization and user in transaction
    const result = await prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name: organizationName,
          slug,
          planId: freePlan.id,
          subscriptionStatus: "TRIALING",
          subscriptionCurrentPeriodStart: new Date(),
          subscriptionCurrentPeriodEnd: new Date(
            Date.now() + 14 * 24 * 60 * 60 * 1000,
          ), // 14 days trial
        },
      });

      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          firstName,
          lastName,
          organizationId: organization.id,
          role: "OWNER",
        },
      });

      return { organization, user };
    });

    // Generate tokens
    const accessToken = fastify.jwt.sign({
      userId: result.user.id,
      organizationId: result.organization.id,
      role: result.user.role,
    });

    const refreshToken = fastify.jwt.sign(
      { userId: result.user.id, type: "refresh" },
      { expiresIn: "7d" },
    );

    // Store refresh token
    await prisma.refreshToken.create({
      data: {
        userId: result.user.id,
        token: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return reply.status(201).send({
      user: {
        id: result.user.id,
        email: result.user.email,
        firstName: result.user.firstName,
        lastName: result.user.lastName,
        role: result.user.role,
        organization: {
          id: result.organization.id,
          name: result.organization.name,
          slug: result.organization.slug,
        },
      },
      accessToken,
      refreshToken,
    });
  });

  // Login
  fastify.post("/login", async (request, reply) => {
    const { email, password } = loginSchema.parse(request.body);

    const user = await prisma.user.findUnique({
      where: { email },
      include: { organization: true },
    });

    if (!user || !user.passwordHash) {
      return reply.status(401).send({ error: "Invalid credentials" });
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      return reply.status(401).send({ error: "Invalid credentials" });
    }

    // Update last login
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Generate tokens
    const accessToken = fastify.jwt.sign({
      userId: user.id,
      organizationId: user.organizationId,
      role: user.role,
    });

    const refreshToken = fastify.jwt.sign(
      { userId: user.id, type: "refresh" },
      { expiresIn: "7d" },
    );

    // Store refresh token
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        token: refreshToken,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return reply.send({
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        organization: {
          id: user.organization.id,
          name: user.organization.name,
          slug: user.organization.slug,
        },
      },
      accessToken,
      refreshToken,
    });
  });

  // Refresh token
  fastify.post("/refresh", async (request, reply) => {
    const { refreshToken } = request.body as { refreshToken: string };

    if (!refreshToken) {
      return reply.status(401).send({ error: "Refresh token required" });
    }

    try {
      const decoded = fastify.jwt.verify(refreshToken) as {
        userId: string;
        type: string;
      };

      if (decoded.type !== "refresh") {
        return reply.status(401).send({ error: "Invalid token type" });
      }

      const storedToken = await prisma.refreshToken.findUnique({
        where: { token: refreshToken },
        include: { user: { include: { organization: true } } },
      });

      if (
        !storedToken ||
        storedToken.revokedAt ||
        storedToken.expiresAt < new Date()
      ) {
        return reply.status(401).send({ error: "Invalid refresh token" });
      }

      // Generate new access token
      const accessToken = fastify.jwt.sign({
        userId: storedToken.userId,
        organizationId: storedToken.user.organizationId,
        role: storedToken.user.role,
      });

      return reply.send({ accessToken });
    } catch {
      return reply.status(401).send({ error: "Invalid refresh token" });
    }
  });

  // Logout
  fastify.post("/logout", async (request, reply) => {
    const { refreshToken } = request.body as { refreshToken: string };

    if (refreshToken) {
      await prisma.refreshToken.updateMany({
        where: { token: refreshToken },
        data: { revokedAt: new Date() },
      });
    }

    return reply.send({ message: "Logged out successfully" });
  });

  // Get current user
  fastify.get(
    "/me",
    { onRequest: [fastify.authenticate] },
    async (request, reply) => {
      const user = await prisma.user.findUnique({
        where: { id: (request.user as JWTPayload).userId },
        include: { organization: true },
      });

      if (!user) {
        return reply.status(404).send({ error: "User not found" });
      }

      return reply.send({
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          organization: {
            id: user.organization.id,
            name: user.organization.name,
            slug: user.organization.slug,
          },
        },
      });
    },
  );
}
