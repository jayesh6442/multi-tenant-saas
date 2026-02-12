"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { contactsApi, dealsApi, propertiesApi } from "@/lib/api";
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
import { Plus, User } from "lucide-react";

const stages = [
  { id: "NEW_LEAD", name: "New Lead", color: "bg-gray-100" },
  { id: "QUALIFIED", name: "Qualified", color: "bg-blue-100" },
  { id: "SHOWING", name: "Showing", color: "bg-yellow-100" },
  { id: "OFFER", name: "Offer", color: "bg-purple-100" },
  { id: "UNDER_CONTRACT", name: "Under Contract", color: "bg-orange-100" },
  { id: "CLOSED", name: "Closed", color: "bg-green-100" },
  { id: "LOST", name: "Lost", color: "bg-red-100" },
];

export default function DealsPage() {
  const { token, user } = useAuth();
  const hasWriteAccess = canWriteCrm(user?.role);
  const [pipeline, setPipeline] = useState<any>(null);
  const [contacts, setContacts] = useState<any[]>([]);
  const [properties, setProperties] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    value: "",
    contactId: "",
    propertyId: "",
    type: "BUYER_REP",
  });

  const loadPipeline = async () => {
    if (!token) return;
    const data = await dealsApi.getPipeline(token);
    setPipeline(data);
  };

  useEffect(() => {
    if (token) {
      Promise.all([
        loadPipeline(),
        contactsApi.getAll(token),
        propertiesApi.getAll(token),
      ])
        .then(([_, contactsData, propertiesData]) => {
          setContacts(contactsData.contacts || []);
          setProperties(propertiesData.properties || []);
        })
        .catch((err: any) => setError(err.message || "Failed to load deals"))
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
    return <div className="p-8 text-muted-foreground">Please log in to view deals.</div>;
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !hasWriteAccess) return;

    setError("");
    setIsSaving(true);

    try {
      await dealsApi.create(token, {
        title: formData.title,
        value: Number(formData.value),
        contactId: formData.contactId,
        propertyId: formData.propertyId || undefined,
        type: formData.type,
      });
      setFormData({
        title: "",
        value: "",
        contactId: "",
        propertyId: "",
        type: "BUYER_REP",
      });
      setIsCreateOpen(false);
      await loadPipeline();
    } catch (err: any) {
      setError(err.message || "Failed to create deal");
    } finally {
      setIsSaving(false);
    }
  };

  const handleStageChange = async (dealId: string, stage: string) => {
    if (!token || !hasWriteAccess) return;
    setError("");
    try {
      await dealsApi.updateStage(token, dealId, stage);
      await loadPipeline();
    } catch (err: any) {
      setError(err.message || "Failed to move deal");
    }
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(value);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Deals Pipeline</h1>
          <p className="text-muted-foreground">
            {pipeline?.stats.totalDeals} deals •{" "}
            {formatCurrency(pipeline?.stats.totalValue || 0)} total value
          </p>
        </div>
        {hasWriteAccess && (
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Deal
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Deal</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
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
                  <Label htmlFor="value">Value</Label>
                  <Input
                    id="value"
                    type="number"
                    min="0"
                    value={formData.value}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, value: e.target.value }))
                    }
                    required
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
                    required
                  >
                    <option value="">Select contact</option>
                    {contacts.map((contact) => (
                      <option key={contact.id} value={contact.id}>
                        {contact.firstName} {contact.lastName}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="propertyId">Property (optional)</Label>
                  <select
                    id="propertyId"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={formData.propertyId}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        propertyId: e.target.value,
                      }))
                    }
                  >
                    <option value="">No property</option>
                    {properties.map((property) => (
                      <option key={property.id} value={property.id}>
                        {property.address}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="type">Deal Type</Label>
                  <select
                    id="type"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={formData.type}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, type: e.target.value }))
                    }
                  >
                    <option value="BUYER_REP">Buyer Rep</option>
                    <option value="SELLER_REP">Seller Rep</option>
                    <option value="DUAL_AGENT">Dual Agent</option>
                    <option value="REFERRAL">Referral</option>
                  </select>
                </div>
                <Button type="submit" className="w-full" disabled={isSaving}>
                  {isSaving ? "Creating..." : "Create Deal"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {!hasWriteAccess && (
        <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
          Read-only access: your role can view deals but cannot create or move them across stages.
        </p>
      )}

      {error && (
        <p className="rounded-md bg-destructive p-3 text-sm text-white">{error}</p>
      )}

      {/* Pipeline Grid (no horizontal scroll) */}
      <div className="grid grid-cols-1 gap-4 pb-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {stages.map((stage) => {
          const stageDeals = pipeline?.pipeline[stage.id] || [];
          const stageValue = stageDeals.reduce(
            (sum: number, deal: any) => sum + deal.value,
            0,
          );

          return (
            <div key={stage.id} className="min-w-0">
              <Card className="h-full">
                <CardHeader className={`${stage.color} py-3`}>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-semibold">
                      {stage.name}
                    </CardTitle>
                    <span className="bg-white px-2 py-0.5 rounded-full text-xs font-medium">
                      {stageDeals.length}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {formatCurrency(stageValue)}
                  </p>
                </CardHeader>
                <CardContent className="p-3 space-y-3">
                  {stageDeals.map((deal: any) => (
                    <Card
                      key={deal.id}
                      className="cursor-pointer hover:shadow-md transition-shadow"
                    >
                      <CardContent className="p-4">
                        <p className="font-medium text-sm">{deal.title}</p>
                        <div className="flex items-center mt-2 text-xs text-muted-foreground">
                          <User className="h-3 w-3 mr-1" />
                          {deal.contact.firstName} {deal.contact.lastName}
                        </div>
                        <div className="flex items-center justify-between mt-3">
                          <span className="text-sm font-semibold">
                            {formatCurrency(deal.value)}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {deal.probability}%
                          </span>
                        </div>
                        {hasWriteAccess && (
                          <select
                            className="mt-3 flex h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                            value={deal.stage}
                            onChange={(e) =>
                              handleStageChange(deal.id, e.target.value).catch(() => undefined)
                            }
                          >
                            {stages.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.name}
                              </option>
                            ))}
                          </select>
                        )}
                        {deal.property && (
                          <p className="text-xs text-muted-foreground mt-2 truncate">
                            {deal.property.address}
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </CardContent>
              </Card>
            </div>
          );
        })}
      </div>
    </div>
  );
}
