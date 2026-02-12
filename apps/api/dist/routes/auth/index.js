"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRoutes = authRoutes;
const bcrypt_1 = __importDefault(require("bcrypt"));
const zod_1 = require("zod");
const database_1 = require("@repo/database");
const registerSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(8),
    firstName: zod_1.z.string().optional(),
    lastName: zod_1.z.string().optional(),
    organizationName: zod_1.z.string().min(1),
});
const loginSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string(),
});
async function authRoutes(fastify) {
    // Register
    fastify.post("/register", async (request, reply) => {
        const { email, password, firstName, lastName, organizationName } = registerSchema.parse(request.body);
        // Check if user exists
        const existingUser = await database_1.prisma.user.findUnique({ where: { email } });
        if (existingUser) {
            return reply.status(400).send({ error: "User already exists" });
        }
        // Get free plan
        const freePlan = await database_1.prisma.plan.findUnique({ where: { name: "Free" } });
        if (!freePlan) {
            return reply.status(500).send({ error: "Plan configuration error" });
        }
        // Create slug from organization name
        const slug = organizationName
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, "");
        // Check slug uniqueness
        const existingOrg = await database_1.prisma.organization.findUnique({
            where: { slug },
        });
        if (existingOrg) {
            return reply
                .status(400)
                .send({ error: "Organization name already taken" });
        }
        // Hash password
        const passwordHash = await bcrypt_1.default.hash(password, 12);
        // Create organization and user in transaction
        const result = await database_1.prisma.$transaction(async (tx) => {
            const organization = await tx.organization.create({
                data: {
                    name: organizationName,
                    slug,
                    planId: freePlan.id,
                    subscriptionStatus: "TRIALING",
                    subscriptionCurrentPeriodStart: new Date(),
                    subscriptionCurrentPeriodEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days trial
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
        const refreshToken = fastify.jwt.sign({ userId: result.user.id, type: "refresh" }, { expiresIn: "7d" });
        // Store refresh token
        await database_1.prisma.refreshToken.create({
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
        const user = await database_1.prisma.user.findUnique({
            where: { email },
            include: { organization: true },
        });
        if (!user || !user.passwordHash) {
            return reply.status(401).send({ error: "Invalid credentials" });
        }
        const validPassword = await bcrypt_1.default.compare(password, user.passwordHash);
        if (!validPassword) {
            return reply.status(401).send({ error: "Invalid credentials" });
        }
        // Update last login
        await database_1.prisma.user.update({
            where: { id: user.id },
            data: { lastLoginAt: new Date() },
        });
        // Generate tokens
        const accessToken = fastify.jwt.sign({
            userId: user.id,
            organizationId: user.organizationId,
            role: user.role,
        });
        const refreshToken = fastify.jwt.sign({ userId: user.id, type: "refresh" }, { expiresIn: "7d" });
        // Store refresh token
        await database_1.prisma.refreshToken.create({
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
        const { refreshToken } = request.body;
        if (!refreshToken) {
            return reply.status(401).send({ error: "Refresh token required" });
        }
        try {
            const decoded = fastify.jwt.verify(refreshToken);
            if (decoded.type !== "refresh") {
                return reply.status(401).send({ error: "Invalid token type" });
            }
            const storedToken = await database_1.prisma.refreshToken.findUnique({
                where: { token: refreshToken },
                include: { user: { include: { organization: true } } },
            });
            if (!storedToken ||
                storedToken.revokedAt ||
                storedToken.expiresAt < new Date()) {
                return reply.status(401).send({ error: "Invalid refresh token" });
            }
            // Generate new access token
            const accessToken = fastify.jwt.sign({
                userId: storedToken.userId,
                organizationId: storedToken.user.organizationId,
                role: storedToken.user.role,
            });
            return reply.send({ accessToken });
        }
        catch {
            return reply.status(401).send({ error: "Invalid refresh token" });
        }
    });
    // Logout
    fastify.post("/logout", async (request, reply) => {
        const { refreshToken } = request.body;
        if (refreshToken) {
            await database_1.prisma.refreshToken.updateMany({
                where: { token: refreshToken },
                data: { revokedAt: new Date() },
            });
        }
        return reply.send({ message: "Logged out successfully" });
    });
    // Get current user
    fastify.get("/me", { onRequest: [fastify.authenticate] }, async (request, reply) => {
        const user = await database_1.prisma.user.findUnique({
            where: { id: request.user.userId },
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
    });
}
