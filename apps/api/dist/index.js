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
var PORT = parseInt(process.env.PORT || "3001");
var HOST = process.env.HOST || "0.0.0.0";
function main() {
    return __awaiter(this, void 0, void 0, function () {
        var app, closeGracefully, err_1;
        var _this = this;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    app = Fastify({
                        logger: process.env.NODE_ENV !== "production",
                    });
                    // Register plugins
                    return [4 /*yield*/, app.register(cors, {
                            origin: process.env.FRONTEND_URL || "http://localhost:3000",
                            credentials: true,
                        })];
                case 1:
                    // Register plugins
                    _a.sent();
                    return [4 /*yield*/, app.register(rateLimit, {
                            max: 100,
                            timeWindow: "1 minute",
                        })];
                case 2:
                    _a.sent();
                    return [4 /*yield*/, app.register(jwt, {
                            secret: process.env.JWT_SECRET,
                            sign: { expiresIn: "15m" },
                        })];
                case 3:
                    _a.sent();
                    // Swagger documentation
                    return [4 /*yield*/, app.register(swagger, {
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
                        })];
                case 4:
                    // Swagger documentation
                    _a.sent();
                    return [4 /*yield*/, app.register(swaggerUi, {
                            routePrefix: "/docs",
                        })];
                case 5:
                    _a.sent();
                    // Custom plugins
                    app.register(errorHandler);
                    app.register(organizationContext);
                    // Add authenticate decorator
                    app.decorate("authenticate", function (request, reply) { return __awaiter(_this, void 0, void 0, function () {
                        var err_2;
                        return __generator(this, function (_a) {
                            switch (_a.label) {
                                case 0:
                                    _a.trys.push([0, 2, , 3]);
                                    return [4 /*yield*/, request.jwtVerify()];
                                case 1:
                                    _a.sent();
                                    return [3 /*break*/, 3];
                                case 2:
                                    err_2 = _a.sent();
                                    reply.status(401).send({ error: "Unauthorized" });
                                    return [3 /*break*/, 3];
                                case 3: return [2 /*return*/];
                            }
                        });
                    }); });
                    // Health check
                    app.get("/health", function () { return __awaiter(_this, void 0, void 0, function () {
                        return __generator(this, function (_a) {
                            return [2 /*return*/, { status: "ok", timestamp: new Date().toISOString() }];
                        });
                    }); });
                    // API routes
                    app.register(authRoutes, { prefix: "/auth" });
                    app.register(invitationRoutes, { prefix: "/invitations" });
                    app.register(memberRoutes, { prefix: "/members" });
                    app.register(contactRoutes, { prefix: "/contacts" });
                    app.register(propertyRoutes, { prefix: "/properties" });
                    app.register(dealRoutes, { prefix: "/deals" });
                    app.register(activityRoutes, { prefix: "/activities" });
                    app.register(dashboardRoutes, { prefix: "/dashboard" });
                    closeGracefully = function (signal) { return __awaiter(_this, void 0, void 0, function () {
                        return __generator(this, function (_a) {
                            switch (_a.label) {
                                case 0:
                                    app.log.info("Received signal ".concat(signal, ", closing gracefully..."));
                                    return [4 /*yield*/, app.close()];
                                case 1:
                                    _a.sent();
                                    return [4 /*yield*/, prisma.$disconnect()];
                                case 2:
                                    _a.sent();
                                    process.exit(0);
                                    return [2 /*return*/];
                            }
                        });
                    }); };
                    process.on("SIGINT", function () { return closeGracefully("SIGINT"); });
                    process.on("SIGTERM", function () { return closeGracefully("SIGTERM"); });
                    _a.label = 6;
                case 6:
                    _a.trys.push([6, 8, , 9]);
                    return [4 /*yield*/, app.listen({ port: PORT, host: HOST })];
                case 7:
                    _a.sent();
                    app.log.info("Server listening on http://".concat(HOST, ":").concat(PORT));
                    return [3 /*break*/, 9];
                case 8:
                    err_1 = _a.sent();
                    app.log.error(err_1);
                    process.exit(1);
                    return [3 /*break*/, 9];
                case 9: return [2 /*return*/];
            }
        });
    });
}
main();
