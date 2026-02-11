// Export Prisma Client and types
export * from "@prisma/client";

// Re-export the client
export { PrismaClient } from "@prisma/client";

// Database configuration helper
export const createPrismaClient = () => {
  return new PrismaClient({
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  });
};

// Types for organization context
export interface OrganizationContext {
  organizationId: string;
  userId: string;
  role: "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";
}
