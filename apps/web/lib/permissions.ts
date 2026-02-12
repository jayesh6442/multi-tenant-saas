export type UserRole = "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";

export const canWriteCrm = (role?: string | null) =>
  role === "OWNER" || role === "ADMIN" || role === "MEMBER";

export const canManageTeam = (role?: string | null) =>
  role === "OWNER" || role === "ADMIN";
