const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

interface RequestOptions extends RequestInit {
  token?: string;
}

type QueryValue = string | number | boolean | undefined | null;

function withQuery(endpoint: string, query?: Record<string, QueryValue>) {
  if (!query) return endpoint;

  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  });

  const queryString = params.toString();
  return queryString ? `${endpoint}?${queryString}` : endpoint;
}

export async function apiClient(
  endpoint: string,
  options: RequestOptions = {},
) {
  const url = `${API_URL}${endpoint}`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (options.token) {
    headers["Authorization"] = `Bearer ${options.token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });
  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => ({ error: "Unknown error" }));
    throw new Error(error.error || error.message || "Request failed");
  }

  return response.json();
}

export const authApi = {
  login: (email: string, password: string) =>
    apiClient("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  register: (data: {
    email: string;
    password: string;
    firstName?: string;
    lastName?: string;
    organizationName: string;
  }) =>
    apiClient("/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  me: (token: string) => apiClient("/auth/me", { token }),

  refresh: (refreshToken: string) =>
    apiClient("/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refreshToken }),
    }),

  logout: (refreshToken?: string) =>
    apiClient("/auth/logout", {
      method: "POST",
      body: JSON.stringify({ refreshToken }),
    }),
};

export const dashboardApi = {
  getStats: (token: string) => apiClient("/dashboard/stats", { token }),
};

export const contactsApi = {
  getAll: (
    token: string,
    query?: { type?: string; status?: string; search?: string },
  ) => apiClient(withQuery("/contacts", query), { token }),

  getById: (token: string, contactId: string) =>
    apiClient(`/contacts/${contactId}`, { token }),

  create: (token: string, data: any) =>
    apiClient("/contacts", {
      method: "POST",
      body: JSON.stringify(data),
      token,
    }),

  update: (token: string, contactId: string, data: any) =>
    apiClient(`/contacts/${contactId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
      token,
    }),

  remove: (token: string, contactId: string) =>
    apiClient(`/contacts/${contactId}`, {
      method: "DELETE",
      token,
    }),
};

export const dealsApi = {
  getAll: (
    token: string,
    query?: { stage?: string; status?: string; agentId?: string; search?: string },
  ) => apiClient(withQuery("/deals", query), { token }),

  getPipeline: (token: string) => apiClient("/deals/pipeline", { token }),

  getById: (token: string, dealId: string) => apiClient(`/deals/${dealId}`, { token }),

  create: (token: string, data: any) =>
    apiClient("/deals", {
      method: "POST",
      body: JSON.stringify(data),
      token,
    }),

  update: (token: string, dealId: string, data: any) =>
    apiClient(`/deals/${dealId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
      token,
    }),

  updateStage: (token: string, dealId: string, stage: string) =>
    apiClient(`/deals/${dealId}/stage`, {
      method: "PATCH",
      body: JSON.stringify({ stage }),
      token,
    }),

  remove: (token: string, dealId: string) =>
    apiClient(`/deals/${dealId}`, {
      method: "DELETE",
      token,
    }),
};

export const propertiesApi = {
  getAll: (
    token: string,
    query?: {
      status?: string;
      type?: string;
      minPrice?: number;
      maxPrice?: number;
      search?: string;
    },
  ) => apiClient(withQuery("/properties", query), { token }),

  getById: (token: string, propertyId: string) =>
    apiClient(`/properties/${propertyId}`, { token }),

  create: (token: string, data: any) =>
    apiClient("/properties", {
      method: "POST",
      body: JSON.stringify(data),
      token,
    }),

  update: (token: string, propertyId: string, data: any) =>
    apiClient(`/properties/${propertyId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
      token,
    }),

  remove: (token: string, propertyId: string) =>
    apiClient(`/properties/${propertyId}`, {
      method: "DELETE",
      token,
    }),
};

export const activitiesApi = {
  getAll: (
    token: string,
    query?: {
      type?: string;
      dealId?: string;
      contactId?: string;
      upcoming?: boolean;
      completed?: boolean;
    },
  ) => apiClient(withQuery("/activities", query), { token }),

  getUpcoming: (token: string) => apiClient("/activities/upcoming", { token }),

  getById: (token: string, activityId: string) =>
    apiClient(`/activities/${activityId}`, { token }),

  create: (token: string, data: any) =>
    apiClient("/activities", {
      method: "POST",
      body: JSON.stringify(data),
      token,
    }),

  update: (token: string, activityId: string, data: any) =>
    apiClient(`/activities/${activityId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
      token,
    }),

  complete: (token: string, activityId: string, outcome?: string) =>
    apiClient(`/activities/${activityId}/complete`, {
      method: "PATCH",
      body: JSON.stringify({ outcome }),
      token,
    }),

  remove: (token: string, activityId: string) =>
    apiClient(`/activities/${activityId}`, {
      method: "DELETE",
      token,
    }),
};

export const membersApi = {
  getAll: (token: string) => apiClient("/members", { token }),

  getById: (token: string, memberId: string) => apiClient(`/members/${memberId}`, { token }),

  updateRole: (token: string, memberId: string, role: string) =>
    apiClient(`/members/${memberId}/role`, {
      method: "PATCH",
      body: JSON.stringify({ role }),
      token,
    }),

  remove: (token: string, memberId: string) =>
    apiClient(`/members/${memberId}`, {
      method: "DELETE",
      token,
    }),

  leave: (token: string) =>
    apiClient("/members/leave", {
      method: "POST",
      token,
    }),
};

type InviteRole = "ADMIN" | "MEMBER" | "VIEWER";

export const invitationsApi = {
  create: (token: string, data: { email: string; role: InviteRole }) =>
    apiClient("/invitations", {
      method: "POST",
      body: JSON.stringify(data),
      token,
    }),

  getAll: (token: string) => apiClient("/invitations", { token }),

  cancel: (token: string, invitationId: string) =>
    apiClient(`/invitations/${invitationId}`, {
      method: "DELETE",
      token,
    }),

  validateToken: (token: string) =>
    apiClient(withQuery("/invitations/validate", { token })),

  accept: (data: {
    token: string;
    password: string;
    firstName?: string;
    lastName?: string;
  }) =>
    apiClient("/invitations/accept", {
      method: "POST",
      body: JSON.stringify(data),
    }),
};
