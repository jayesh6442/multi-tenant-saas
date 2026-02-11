var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g;
    return g = { next: verb(0), "throw": verb(1), "return": verb(2) }, typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
import bcrypt from "bcrypt";
import { z } from "zod";
import { prisma } from "@repo/database";
var registerSchema = z.object({
    email: z.string().email(),
    password: z.string().min(8),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    organizationName: z.string().min(1),
});
var loginSchema = z.object({
    email: z.string().email(),
    password: z.string(),
});
export function authRoutes(fastify) {
    return __awaiter(this, void 0, void 0, function () {
        var _this = this;
        return __generator(this, function (_a) {
            // Register
            fastify.post("/register", function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var _a, email, password, firstName, lastName, organizationName, existingUser, freePlan, slug, existingOrg, passwordHash, result, accessToken, refreshToken;
                var _this = this;
                return __generator(this, function (_b) {
                    switch (_b.label) {
                        case 0:
                            _a = registerSchema.parse(request.body), email = _a.email, password = _a.password, firstName = _a.firstName, lastName = _a.lastName, organizationName = _a.organizationName;
                            return [4 /*yield*/, prisma.user.findUnique({ where: { email: email } })];
                        case 1:
                            existingUser = _b.sent();
                            if (existingUser) {
                                return [2 /*return*/, reply.status(400).send({ error: "User already exists" })];
                            }
                            return [4 /*yield*/, prisma.plan.findUnique({ where: { name: "Free" } })];
                        case 2:
                            freePlan = _b.sent();
                            if (!freePlan) {
                                return [2 /*return*/, reply.status(500).send({ error: "Plan configuration error" })];
                            }
                            slug = organizationName
                                .toLowerCase()
                                .replace(/[^a-z0-9]+/g, "-")
                                .replace(/(^-|-$)/g, "");
                            return [4 /*yield*/, prisma.organization.findUnique({
                                    where: { slug: slug },
                                })];
                        case 3:
                            existingOrg = _b.sent();
                            if (existingOrg) {
                                return [2 /*return*/, reply
                                        .status(400)
                                        .send({ error: "Organization name already taken" })];
                            }
                            return [4 /*yield*/, bcrypt.hash(password, 12)];
                        case 4:
                            passwordHash = _b.sent();
                            return [4 /*yield*/, prisma.$transaction(function (tx) { return __awaiter(_this, void 0, void 0, function () {
                                    var organization, user;
                                    return __generator(this, function (_a) {
                                        switch (_a.label) {
                                            case 0: return [4 /*yield*/, tx.organization.create({
                                                    data: {
                                                        name: organizationName,
                                                        slug: slug,
                                                        planId: freePlan.id,
                                                        subscriptionStatus: "TRIALING",
                                                        subscriptionCurrentPeriodStart: new Date(),
                                                        subscriptionCurrentPeriodEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 days trial
                                                    },
                                                })];
                                            case 1:
                                                organization = _a.sent();
                                                return [4 /*yield*/, tx.user.create({
                                                        data: {
                                                            email: email,
                                                            passwordHash: passwordHash,
                                                            firstName: firstName,
                                                            lastName: lastName,
                                                            organizationId: organization.id,
                                                            role: "OWNER",
                                                        },
                                                    })];
                                            case 2:
                                                user = _a.sent();
                                                return [2 /*return*/, { organization: organization, user: user }];
                                        }
                                    });
                                }); })];
                        case 5:
                            result = _b.sent();
                            accessToken = fastify.jwt.sign({
                                userId: result.user.id,
                                organizationId: result.organization.id,
                                role: result.user.role,
                            });
                            refreshToken = fastify.jwt.sign({ userId: result.user.id, type: "refresh" }, { expiresIn: "7d" });
                            // Store refresh token
                            return [4 /*yield*/, prisma.refreshToken.create({
                                    data: {
                                        userId: result.user.id,
                                        token: refreshToken,
                                        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
                                    },
                                })];
                        case 6:
                            // Store refresh token
                            _b.sent();
                            return [2 /*return*/, reply.status(201).send({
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
                                    accessToken: accessToken,
                                    refreshToken: refreshToken,
                                })];
                    }
                });
            }); });
            // Login
            fastify.post("/login", function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var _a, email, password, user, validPassword, accessToken, refreshToken;
                return __generator(this, function (_b) {
                    switch (_b.label) {
                        case 0:
                            _a = loginSchema.parse(request.body), email = _a.email, password = _a.password;
                            return [4 /*yield*/, prisma.user.findUnique({
                                    where: { email: email },
                                    include: { organization: true },
                                })];
                        case 1:
                            user = _b.sent();
                            if (!user || !user.passwordHash) {
                                return [2 /*return*/, reply.status(401).send({ error: "Invalid credentials" })];
                            }
                            return [4 /*yield*/, bcrypt.compare(password, user.passwordHash)];
                        case 2:
                            validPassword = _b.sent();
                            if (!validPassword) {
                                return [2 /*return*/, reply.status(401).send({ error: "Invalid credentials" })];
                            }
                            // Update last login
                            return [4 /*yield*/, prisma.user.update({
                                    where: { id: user.id },
                                    data: { lastLoginAt: new Date() },
                                })];
                        case 3:
                            // Update last login
                            _b.sent();
                            accessToken = fastify.jwt.sign({
                                userId: user.id,
                                organizationId: user.organizationId,
                                role: user.role,
                            });
                            refreshToken = fastify.jwt.sign({ userId: user.id, type: "refresh" }, { expiresIn: "7d" });
                            // Store refresh token
                            return [4 /*yield*/, prisma.refreshToken.create({
                                    data: {
                                        userId: user.id,
                                        token: refreshToken,
                                        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
                                    },
                                })];
                        case 4:
                            // Store refresh token
                            _b.sent();
                            return [2 /*return*/, reply.send({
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
                                    accessToken: accessToken,
                                    refreshToken: refreshToken,
                                })];
                    }
                });
            }); });
            // Refresh token
            fastify.post("/refresh", function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var refreshToken, decoded, storedToken, accessToken, _a;
                return __generator(this, function (_b) {
                    switch (_b.label) {
                        case 0:
                            refreshToken = request.body.refreshToken;
                            if (!refreshToken) {
                                return [2 /*return*/, reply.status(401).send({ error: "Refresh token required" })];
                            }
                            _b.label = 1;
                        case 1:
                            _b.trys.push([1, 3, , 4]);
                            decoded = fastify.jwt.verify(refreshToken);
                            if (decoded.type !== "refresh") {
                                return [2 /*return*/, reply.status(401).send({ error: "Invalid token type" })];
                            }
                            return [4 /*yield*/, prisma.refreshToken.findUnique({
                                    where: { token: refreshToken },
                                    include: { user: { include: { organization: true } } },
                                })];
                        case 2:
                            storedToken = _b.sent();
                            if (!storedToken ||
                                storedToken.revokedAt ||
                                storedToken.expiresAt < new Date()) {
                                return [2 /*return*/, reply.status(401).send({ error: "Invalid refresh token" })];
                            }
                            accessToken = fastify.jwt.sign({
                                userId: storedToken.userId,
                                organizationId: storedToken.user.organizationId,
                                role: storedToken.user.role,
                            });
                            return [2 /*return*/, reply.send({ accessToken: accessToken })];
                        case 3:
                            _a = _b.sent();
                            return [2 /*return*/, reply.status(401).send({ error: "Invalid refresh token" })];
                        case 4: return [2 /*return*/];
                    }
                });
            }); });
            // Logout
            fastify.post("/logout", function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var refreshToken;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0:
                            refreshToken = request.body.refreshToken;
                            if (!refreshToken) return [3 /*break*/, 2];
                            return [4 /*yield*/, prisma.refreshToken.updateMany({
                                    where: { token: refreshToken },
                                    data: { revokedAt: new Date() },
                                })];
                        case 1:
                            _a.sent();
                            _a.label = 2;
                        case 2: return [2 /*return*/, reply.send({ message: "Logged out successfully" })];
                    }
                });
            }); });
            // Get current user
            fastify.get("/me", { onRequest: [fastify.authenticate] }, function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                var user;
                return __generator(this, function (_a) {
                    switch (_a.label) {
                        case 0: return [4 /*yield*/, prisma.user.findUnique({
                                where: { id: request.user.userId },
                                include: { organization: true },
                            })];
                        case 1:
                            user = _a.sent();
                            if (!user) {
                                return [2 /*return*/, reply.status(404).send({ error: "User not found" })];
                            }
                            return [2 /*return*/, reply.send({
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
                                })];
                    }
                });
            }); });
            return [2 /*return*/];
        });
    });
}
