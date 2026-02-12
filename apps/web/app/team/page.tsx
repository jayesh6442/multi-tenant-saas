"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { invitationsApi, membersApi } from "@/lib/api";
import { canManageTeam } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Plus, Trash2 } from "lucide-react";

type InviteRole = "ADMIN" | "MEMBER" | "VIEWER";

export default function TeamPage() {
  const { token, user, logout } = useAuth();
  const [members, setMembers] = useState<any[]>([]);
  const [invitations, setInvitations] = useState<any[]>([]);
  const [latestInviteLink, setLatestInviteLink] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState<{
    email: string;
    role: InviteRole;
  }>({
    email: "",
    role: "MEMBER",
  });

  const hasTeamManageAccess = canManageTeam(user?.role);
  const isOwner = user?.role === "OWNER";

  const loadTeam = async () => {
    if (!token) return;

    const membersData = await membersApi.getAll(token);
    setMembers(membersData.members || []);

    if (hasTeamManageAccess) {
      const invitationData = await invitationsApi.getAll(token);
      setInvitations(invitationData.invitations || []);
    } else {
      setInvitations([]);
    }
  };

  useEffect(() => {
    if (token) {
      loadTeam()
        .catch((err: any) => setError(err.message || "Failed to load team"))
        .finally(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, hasTeamManageAccess]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    setError("");
    setIsSaving(true);

    try {
      const response = await invitationsApi.create(token, inviteForm);
      setInviteForm({ email: "", role: "MEMBER" });
      setIsInviteOpen(false);
      const devInvitationLink =
        response?.invitationLink ||
        (response?.token && typeof window !== "undefined"
          ? `${window.location.origin}/invite/accept?token=${response.token}`
          : "");

      if (devInvitationLink) {
        const inviteLink = devInvitationLink;
        setLatestInviteLink(inviteLink);
      } else {
        setLatestInviteLink("");
      }
      await loadTeam();
    } catch (err: any) {
      setError(err.message || "Failed to send invitation");
    } finally {
      setIsSaving(false);
    }
  };

  const handleRoleChange = async (memberId: string, role: string) => {
    if (!token) return;
    setError("");
    try {
      await membersApi.updateRole(token, memberId, role);
      await loadTeam();
    } catch (err: any) {
      setError(err.message || "Failed to update role");
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!token) return;
    setError("");
    try {
      await membersApi.remove(token, memberId);
      await loadTeam();
    } catch (err: any) {
      setError(err.message || "Failed to remove member");
    }
  };

  const handleCancelInvite = async (invitationId: string) => {
    if (!token) return;
    setError("");
    try {
      await invitationsApi.cancel(token, invitationId);
      await loadTeam();
    } catch (err: any) {
      setError(err.message || "Failed to cancel invitation");
    }
  };

  const handleCopyInviteLink = async () => {
    if (!latestInviteLink) return;
    try {
      await navigator.clipboard.writeText(latestInviteLink);
    } catch {
      // no-op: showing the link is enough fallback
    }
  };

  const handleLeave = async () => {
    if (!token) return;
    setError("");
    try {
      await membersApi.leave(token);
      logout();
    } catch (err: any) {
      setError(err.message || "Failed to leave organization");
    }
  };

  if (isLoading) {
    return <div className="flex h-96 items-center justify-center">Loading...</div>;
  }

  if (!token) {
    return <div className="p-8 text-muted-foreground">Please log in to view team settings.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Team</h1>
          <p className="text-muted-foreground">
            Manage members and invitations for your organization
          </p>
        </div>
        {hasTeamManageAccess && (
          <Dialog open={isInviteOpen} onOpenChange={setIsInviteOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Invite Member
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Invite Member</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleInvite} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="invite-email">Email</Label>
                  <Input
                    id="invite-email"
                    type="email"
                    value={inviteForm.email}
                    onChange={(e) =>
                      setInviteForm((prev) => ({ ...prev, email: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="invite-role">Role</Label>
                  <select
                    id="invite-role"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={inviteForm.role}
                    onChange={(e) =>
                      setInviteForm((prev) => ({
                        ...prev,
                        role: e.target.value as InviteRole,
                      }))
                    }
                  >
                    <option value="ADMIN">Admin</option>
                    <option value="MEMBER">Member</option>
                    <option value="VIEWER">Viewer</option>
                  </select>
                </div>
                <Button className="w-full" type="submit" disabled={isSaving}>
                  {isSaving ? "Sending..." : "Send Invitation"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {error && (
        <p className="rounded-md bg-destructive p-3 text-sm text-white">{error}</p>
      )}

      {latestInviteLink && (
        <div className="flex flex-col gap-2 rounded-md border bg-muted/30 p-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="break-all text-sm">
            Invite link (share with the invited user): {latestInviteLink}
          </p>
          <Button type="button" variant="outline" onClick={handleCopyInviteLink}>
            Copy Link
          </Button>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Members</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {members.length === 0 ? (
            <p className="text-muted-foreground">No members found.</p>
          ) : (
            members.map((member) => (
              <div
                key={member.id}
                className="flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium">
                    {member.firstName || "-"} {member.lastName || ""}
                  </p>
                  <p className="text-sm text-muted-foreground">{member.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  {hasTeamManageAccess ? (
                    <select
                      className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                      value={member.role}
                      onChange={(e) =>
                        handleRoleChange(member.id, e.target.value).catch(
                          () => undefined,
                        )
                      }
                      disabled={
                        member.id === user?.id || (!isOwner && member.role === "OWNER")
                      }
                    >
                      {isOwner && <option value="OWNER">Owner</option>}
                      <option value="ADMIN">Admin</option>
                      <option value="MEMBER">Member</option>
                      <option value="VIEWER">Viewer</option>
                    </select>
                  ) : (
                    <span className="text-sm text-muted-foreground">{member.role}</span>
                  )}
                  {hasTeamManageAccess &&
                    member.id !== user?.id &&
                    member.role !== "OWNER" &&
                    (isOwner || member.role !== "ADMIN") && (
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleRemoveMember(member.id).catch(() => undefined)}
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                    )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {!hasTeamManageAccess && (
        <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
          Read-only access: only owners and admins can manage invitations and roles.
        </p>
      )}

      {hasTeamManageAccess && (
        <Card>
          <CardHeader>
            <CardTitle>Pending Invitations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {invitations.length === 0 ? (
              <p className="text-muted-foreground">No pending invitations.</p>
            ) : (
              invitations.map((invite) => (
                <div
                  key={invite.id}
                  className="flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-medium">{invite.email}</p>
                    <p className="text-sm text-muted-foreground">
                      {invite.role} • Expires{" "}
                      {new Date(invite.expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => handleCancelInvite(invite.id).catch(() => undefined)}
                  >
                    <Trash2 className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {user?.role !== "OWNER" && (
        <Card>
          <CardHeader>
            <CardTitle>Leave Organization</CardTitle>
          </CardHeader>
          <CardContent>
            <Button variant="destructive" onClick={() => handleLeave().catch(() => undefined)}>
              Leave Organization
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
