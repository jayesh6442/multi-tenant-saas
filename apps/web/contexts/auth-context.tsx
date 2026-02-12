"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { authApi } from "../lib/api";
import { UserRole } from "../lib/permissions";

interface User {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: UserRole;
  organization: {
    id: string;
    name: string;
    slug: string;
  };
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
}

interface RegisterData {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  organizationName: string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const storedToken = localStorage.getItem("token");
    const storedRefreshToken = localStorage.getItem("refreshToken");

    const initializeAuth = async () => {
      if (!storedToken) {
        setIsLoading(false);
        return;
      }

      setToken(storedToken);
      try {
        const data = await authApi.me(storedToken);
        setUser(data.user);
      } catch {
        if (storedRefreshToken) {
          try {
            const refreshed = await authApi.refresh(storedRefreshToken);
            localStorage.setItem("token", refreshed.accessToken);
            setToken(refreshed.accessToken);
            const me = await authApi.me(refreshed.accessToken);
            setUser(me.user);
          } catch {
            localStorage.removeItem("token");
            localStorage.removeItem("refreshToken");
            setToken(null);
          }
        } else {
          localStorage.removeItem("token");
          setToken(null);
        }
      } finally {
        setIsLoading(false);
      }
    };

    initializeAuth();
  }, []);

  const login = async (email: string, password: string) => {
    const data = await authApi.login(email, password);
    localStorage.setItem("token", data.accessToken);
    localStorage.setItem("refreshToken", data.refreshToken);
    setToken(data.accessToken);
    setUser(data.user);
    router.push("/dashboard");
  };

  const register = async (data: RegisterData) => {
    const response = await authApi.register(data);
    localStorage.setItem("token", response.accessToken);
    localStorage.setItem("refreshToken", response.refreshToken);
    setToken(response.accessToken);
    setUser(response.user);
    router.push("/dashboard");
  };

  const logout = () => {
    const refreshToken = localStorage.getItem("refreshToken");
    authApi.logout(refreshToken || undefined).catch(() => undefined);
    localStorage.removeItem("token");
    localStorage.removeItem("refreshToken");
    setToken(null);
    setUser(null);
    router.push("/login");
  };

  return (
    <AuthContext.Provider
      value={{ user, token, login, register, logout, isLoading }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
