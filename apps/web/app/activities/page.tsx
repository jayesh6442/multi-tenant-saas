"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { activitiesApi, contactsApi, dealsApi } from "@/lib/api";
import { canWriteCrm } from "@/lib/permissions";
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
import {
  Plus,
  Calendar,
  CheckCircle2,
  Clock,
  Phone,
  Mail,
  MapPin,
} from "lucide-react";

const activityIcons: Record<string, any> = {
  CALL: Phone,
  EMAIL: Mail,
  MEETING: Calendar,
  SHOWING: MapPin,
  TASK: CheckCircle2,
};

export default function ActivitiesPage() {
  const { token, user } = useAuth();
  const hasWriteAccess = canWriteCrm(user?.role);
  const [activities, setActivities] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [deals, setDeals] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [formData, setFormData] = useState({
    type: "TASK",
    title: "",
    description: "",
    scheduledAt: "",
    contactId: "",
    dealId: "",
  });

  const loadActivities = async () => {
    if (!token) return;
    const data = await activitiesApi.getAll(token);
    setActivities(data.activities || []);
  };

  useEffect(() => {
    if (token) {
      Promise.all([loadActivities(), contactsApi.getAll(token), dealsApi.getAll(token)])
        .then(([_, contactsData, dealsData]) => {
          setContacts(contactsData.contacts || []);
          setDeals(dealsData.deals || []);
        })
        .catch((err: any) =>
          setError(err.message || "Failed to load activities"),
        )
        .finally(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">Loading...</div>
    );
  }

  if (!token) {
    return <div className="p-8 text-muted-foreground">Please log in to view activities.</div>;
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !hasWriteAccess) return;

    setError("");
    setIsSaving(true);

    try {
      await activitiesApi.create(token, {
        type: formData.type,
        title: formData.title,
        description: formData.description || undefined,
        scheduledAt: formData.scheduledAt
          ? new Date(formData.scheduledAt).toISOString()
          : undefined,
        contactId: formData.contactId || undefined,
        dealId: formData.dealId || undefined,
      });

      setFormData({
        type: "TASK",
        title: "",
        description: "",
        scheduledAt: "",
        contactId: "",
        dealId: "",
      });
      setIsCreateOpen(false);
      await loadActivities();
    } catch (err: any) {
      setError(err.message || "Failed to create activity");
    } finally {
      setIsSaving(false);
    }
  };

  const handleComplete = async (activityId: string) => {
    if (!token || !hasWriteAccess) return;
    setError("");
    try {
      await activitiesApi.complete(token, activityId);
      await loadActivities();
    } catch (err: any) {
      setError(err.message || "Failed to complete activity");
    }
  };

  const upcomingActivities = activities.filter(
    (a) => !a.completedAt && a.scheduledAt,
  );
  const completedActivities = activities.filter((a) => a.completedAt);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Activities</h1>
          <p className="text-muted-foreground">
            Track calls, meetings, and tasks
          </p>
        </div>
        {hasWriteAccess && (
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Activity
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Activity</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="type">Type</Label>
                  <select
                    id="type"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={formData.type}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, type: e.target.value }))
                    }
                  >
                    <option value="TASK">Task</option>
                    <option value="CALL">Call</option>
                    <option value="EMAIL">Email</option>
                    <option value="MEETING">Meeting</option>
                    <option value="SHOWING">Showing</option>
                    <option value="OPEN_HOUSE">Open House</option>
                    <option value="NOTE">Note</option>
                    <option value="TEXT">Text</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="title">Title</Label>
                  <Input
                    id="title"
                    value={formData.title}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, title: e.target.value }))
                    }
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Input
                    id="description"
                    value={formData.description}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="scheduledAt">Scheduled At</Label>
                  <Input
                    id="scheduledAt"
                    type="datetime-local"
                    value={formData.scheduledAt}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        scheduledAt: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contactId">Contact</Label>
                  <select
                    id="contactId"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={formData.contactId}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, contactId: e.target.value }))
                    }
                  >
                    <option value="">No contact</option>
                    {contacts.map((contact) => (
                      <option key={contact.id} value={contact.id}>
                        {contact.firstName} {contact.lastName}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="dealId">Deal</Label>
                  <select
                    id="dealId"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={formData.dealId}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, dealId: e.target.value }))
                    }
                  >
                    <option value="">No deal</option>
                    {deals.map((deal) => (
                      <option key={deal.id} value={deal.id}>
                        {deal.title}
                      </option>
                    ))}
                  </select>
                </div>
                <Button type="submit" className="w-full" disabled={isSaving}>
                  {isSaving ? "Creating..." : "Create Activity"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {!hasWriteAccess && (
        <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
          Read-only access: your role can view activities but cannot create or complete them.
        </p>
      )}

      {error && (
        <p className="rounded-md bg-destructive p-3 text-sm text-white">{error}</p>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Clock className="h-5 w-5 mr-2" />
              Upcoming
            </CardTitle>
          </CardHeader>
          <CardContent>
            {upcomingActivities.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No upcoming activities
              </p>
            ) : (
              <div className="space-y-4">
                {upcomingActivities.map((activity) => {
                  const Icon = activityIcons[activity.type] || Calendar;
                  return (
                    <div
                      key={activity.id}
                      className="flex items-start space-x-3 p-3 rounded-lg border"
                    >
                      <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="flex-1">
                        <p className="font-medium">{activity.title}</p>
                        {activity.description && (
                          <p className="text-sm text-muted-foreground">
                            {activity.description}
                          </p>
                        )}
                        <div className="flex items-center space-x-4 mt-2 text-xs text-muted-foreground">
                          <span>{activity.type}</span>
                          {activity.scheduledAt && (
                            <span>
                              {new Date(activity.scheduledAt).toLocaleString()}
                            </span>
                          )}
                          {activity.contact && (
                            <span>
                              with {activity.contact.firstName}{" "}
                              {activity.contact.lastName}
                            </span>
                          )}
                        </div>
                        {hasWriteAccess && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="mt-3"
                            onClick={() =>
                              handleComplete(activity.id).catch(() => undefined)
                            }
                          >
                            Mark complete
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <CheckCircle2 className="h-5 w-5 mr-2" />
              Completed
            </CardTitle>
          </CardHeader>
          <CardContent>
            {completedActivities.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No completed activities
              </p>
            ) : (
              <div className="space-y-4">
                {completedActivities.slice(0, 10).map((activity) => {
                  const Icon = activityIcons[activity.type] || Calendar;
                  return (
                    <div
                      key={activity.id}
                      className="flex items-start space-x-3 p-3 rounded-lg border opacity-60"
                    >
                      <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="flex-1">
                        <p className="font-medium line-through">
                          {activity.title}
                        </p>
                        {activity.outcome && (
                          <p className="text-sm text-muted-foreground">
                            {activity.outcome}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground mt-1">
                          Completed{" "}
                          {activity.completedAt &&
                            new Date(activity.completedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
