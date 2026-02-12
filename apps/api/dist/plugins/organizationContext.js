"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAuth = exports.organizationContext = void 0;
const fastify_plugin_1 = __importDefault(require("fastify-plugin"));
exports.organizationContext = (0, fastify_plugin_1.default)(async (fastify) => {
    fastify.addHook("onRequest", async (request) => {
        try {
            // Verify JWT token
            await request.jwtVerify();
            const payload = request.user;
            // Extract organization context from JWT payload
            request.organizationContext = {
                organizationId: payload.organizationId,
                userId: payload.userId,
                role: payload.role,
            };
        }
        catch {
            // If JWT verification fails, we'll let the route handler deal with it
            // Routes that require auth should use `onRequest: [fastify.authenticate]`
        }
    });
});
// Helper to enforce authentication
const requireAuth = async (request) => {
    await request.jwtVerify();
};
exports.requireAuth = requireAuth;
