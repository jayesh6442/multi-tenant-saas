"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireCrmWriteAccess = exports.requireRoles = void 0;
const requireRoles = (...allowedRoles) => async (request, reply) => {
    const user = request.user;
    if (!user?.role || !allowedRoles.includes(user.role)) {
        return reply.status(403).send({
            error: "Forbidden: insufficient permissions",
        });
    }
};
exports.requireRoles = requireRoles;
exports.requireCrmWriteAccess = (0, exports.requireRoles)("OWNER", "ADMIN", "MEMBER");
