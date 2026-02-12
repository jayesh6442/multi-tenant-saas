"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { invitationsApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type InviteInfo = {
  email: string;
  role: string;
  organization?: {
    name?: string;
  };
  hasExistingAccount?: boolean;
  accountActive?: boolean;
  canDirectLogin?: boolean;
};

export default function AcceptInvitePage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);

  const [inviteInfo, setInviteInfo] = useState<InviteInfo | null>(null);
  const [isValidating, setIsValidating] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"login" | "create">("create");
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    password: "",
  });

  useEffect(() => {
    const currentToken =
      new URLSearchParams(window.location.search).get("token") || "";
    setToken(currentToken);
  }, []);

  useEffect(() => {
    if (token === null) return;

    if (!token) {
      setError("Missing invitation token");
      setIsValidating(false);
      return;
    }

    setError("");
    setIsValidating(true);
    invitationsApi
      .validateToken(token)
      .then((data) => {
        const info = data as InviteInfo;
        setInviteInfo(info);
        setMode(info.hasExistingAccount ? "login" : "create");
      })
      .catch((err: any) =>
        setError(err.message || "Invalid or expired invitation"),
      )
      .finally(() => setIsValidating(false));
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setError("Missing invitation token");
      return;
    }
    setError("");
    setIsSubmitting(true);

    try {
      const isCreateMode = mode === "create" || !inviteInfo?.hasExistingAccount;
      const data = await invitationsApi.accept({
        token,
        password: formData.password,
        firstName: isCreateMode ? formData.firstName || undefined : undefined,
        lastName: isCreateMode ? formData.lastName || undefined : undefined,
      });
      localStorage.setItem("token", data.accessToken);
      localStorage.setItem("refreshToken", data.refreshToken);
      router.push("/dashboard");
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Failed to accept invitation");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isValidating) {
    return <div className="flex h-screen items-center justify-center">Loading...</div>;
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background p-4">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_hsl(var(--primary)/0.12),_transparent_55%)]" />
      <Card className="relative w-full max-w-md border shadow-xl">
        <CardHeader>
          <CardTitle>Accept Invitation</CardTitle>
          <CardDescription>
            Join {inviteInfo?.organization?.name || "organization"} as{" "}
            {inviteInfo?.role || "member"}
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            {error && (
              <p className="rounded-md bg-destructive p-3 text-sm text-white">
                {error}
              </p>
            )}
            <div className="space-y-2">
              <Label>Email</Label>
              <Input value={inviteInfo?.email || ""} disabled />
            </div>

            {inviteInfo?.hasExistingAccount && (
              <div className="grid grid-cols-2 gap-2 rounded-md border p-1">
                <Button
                  type="button"
                  variant={mode === "login" ? "default" : "ghost"}
                  onClick={() => setMode("login")}
                >
                  Login & Join
                </Button>
                <Button
                  type="button"
                  variant={mode === "create" ? "default" : "ghost"}
                  onClick={() => setMode("create")}
                >
                  Update Profile
                </Button>
              </div>
            )}

            {(mode === "create" || !inviteInfo?.hasExistingAccount) && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="firstName">First Name</Label>
                  <Input
                    id="firstName"
                    value={formData.firstName}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, firstName: e.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">Last Name</Label>
                  <Input
                    id="lastName"
                    value={formData.lastName}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, lastName: e.target.value }))
                    }
                  />
                </div>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                minLength={8}
                value={formData.password}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, password: e.target.value }))
                }
                required
              />
            </div>

            {inviteInfo?.hasExistingAccount && mode === "login" && (
              <p className="text-xs text-muted-foreground">
                Use your current account password to join this organization with the
                invited email.
              </p>
            )}

            {!inviteInfo?.hasExistingAccount && (
              <p className="text-xs text-muted-foreground">
                Invited users should complete access here. Regular sign up creates a
                new organization.
              </p>
            )}

            <Button className="w-full" type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? "Joining..."
                : mode === "login" && inviteInfo?.hasExistingAccount
                  ? "Login & Join Organization"
                  : "Accept Invitation"}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              Need standard login instead?{" "}
              <Link href="/login" className="text-primary hover:underline">
                Login
              </Link>
            </p>
          </CardContent>
        </form>
      </Card>
    </div>
  );
}
