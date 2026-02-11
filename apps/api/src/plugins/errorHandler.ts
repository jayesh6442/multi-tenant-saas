import {
  FastifyInstance,
  FastifyError,
  FastifyRequest,
  FastifyReply,
} from "fastify";
import fp from "fastify-plugin";

export const errorHandler = fp(async (fastify: FastifyInstance) => {
  fastify.setErrorHandler(
    (error: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
      fastify.log.error(error);

      // Zod validation errors
      if (error.validation) {
        return reply.status(400).send({
          error: "Validation Error",
          message: error.message,
          code: "VALIDATION_ERROR",
        });
      }

      // JWT errors
      if (
        error.code === "FST_JWT_NO_AUTHORIZATION_IN_COOKIE" ||
        error.code === "FST_JWT_AUTHORIZATION_TOKEN_INVALID"
      ) {
        return reply.status(401).send({
          error: "Unauthorized",
          message: "Invalid or expired token",
          code: "UNAUTHORIZED",
        });
      }

      // Default error response
      const statusCode = error.statusCode || 500;
      const message =
        statusCode >= 500 ? "Internal Server Error" : error.message;

      reply.status(statusCode).send({
        error: error.name || "Error",
        message,
        code: error.code || "UNKNOWN_ERROR",
        ...(process.env.NODE_ENV === "development" && { stack: error.stack }),
      });
    },
  );
});
