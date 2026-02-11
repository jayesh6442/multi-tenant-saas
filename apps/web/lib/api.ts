const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";

interface RequestOptions extends RequestInit {
  token?: string;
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
};

export const dashboardApi = {
  getStats: (token: string) => apiClient("/dashboard/stats", { token }),
};

export const contactsApi = {
  getAll: (token: string) => apiClient("/contacts", { token }),

  create: (token: string, data: any) =>
    apiClient("/contacts", {
      method: "POST",
      body: JSON.stringify(data),
      token,
    }),
};

export const dealsApi = {
  getAll: (token: string) => apiClient("/deals", { token }),

  getPipeline: (token: string) => apiClient("/deals/pipeline", { token }),

  create: (token: string, data: any) =>
    apiClient("/deals", {
      method: "POST",
      body: JSON.stringify(data),
      token,
    }),

  updateStage: (token: string, dealId: string, stage: string) =>
    apiClient(`/deals/${dealId}/stage`, {
      method: "PATCH",
      body: JSON.stringify({ stage }),
      token,
    }),
};

export const propertiesApi = {
  getAll: (token: string) => apiClient("/properties", { token }),

  create: (token: string, data: any) =>
    apiClient("/properties", {
      method: "POST",
      body: JSON.stringify(data),
      token,
    }),
};
