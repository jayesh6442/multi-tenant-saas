"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { propertiesApi } from "@/lib/api";
import { canWriteCrm } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Plus, Search, MapPin, Bed, Bath, Trash2 } from "lucide-react";

export default function PropertiesPage() {
  const { token, user } = useAuth();
  const hasWriteAccess = canWriteCrm(user?.role);
  const [properties, setProperties] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [formData, setFormData] = useState({
    address: "",
    city: "",
    state: "",
    zipCode: "",
    type: "SINGLE_FAMILY",
    status: "ACTIVE",
    price: "",
    beds: "",
    baths: "",
    sqft: "",
    description: "",
  });

  const loadProperties = async (searchValue = search) => {
    if (!token) return;
    const data = await propertiesApi.getAll(token, {
      search: searchValue || undefined,
    });
    setProperties(data.properties);
  };

  useEffect(() => {
    if (token) {
      loadProperties()
        .catch((err: any) => setError(err.message || "Failed to load properties"))
        .finally(() => setIsLoading(false));
    } else {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const filteredProperties = properties.filter((property) =>
    `${property.address} ${property.city}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !hasWriteAccess) return;
    setError("");
    setIsSaving(true);

    try {
      await propertiesApi.create(token, {
        address: formData.address,
        city: formData.city,
        state: formData.state,
        zipCode: formData.zipCode,
        type: formData.type,
        status: formData.status,
        price: Number(formData.price),
        beds: formData.beds ? Number(formData.beds) : undefined,
        baths: formData.baths ? Number(formData.baths) : undefined,
        sqft: formData.sqft ? Number(formData.sqft) : undefined,
        description: formData.description || undefined,
      });

      setFormData({
        address: "",
        city: "",
        state: "",
        zipCode: "",
        type: "SINGLE_FAMILY",
        status: "ACTIVE",
        price: "",
        beds: "",
        baths: "",
        sqft: "",
        description: "",
      });
      setIsCreateOpen(false);
      await loadProperties();
    } catch (err: any) {
      setError(err.message || "Failed to create property");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (propertyId: string) => {
    if (!token || !hasWriteAccess) return;
    setError("");
    try {
      await propertiesApi.remove(token, propertyId);
      await loadProperties();
    } catch (err: any) {
      setError(err.message || "Failed to remove property");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">Loading...</div>
    );
  }

  if (!token) {
    return <div className="p-8 text-muted-foreground">Please log in to view properties.</div>;
  }

  const formatPrice = (price: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(price);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Properties</h1>
          <p className="text-muted-foreground">Manage your property listings</p>
        </div>
        {hasWriteAccess && (
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Property
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create Property</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="address">Address</Label>
                  <Input
                    id="address"
                    value={formData.address}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        address: e.target.value,
                      }))
                    }
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="city">City</Label>
                    <Input
                      id="city"
                      value={formData.city}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, city: e.target.value }))
                      }
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="state">State</Label>
                    <Input
                      id="state"
                      value={formData.state}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, state: e.target.value }))
                      }
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="zipCode">Zip Code</Label>
                    <Input
                      id="zipCode"
                      value={formData.zipCode}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          zipCode: e.target.value,
                        }))
                      }
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="price">Price</Label>
                    <Input
                      id="price"
                      type="number"
                      min="0"
                      value={formData.price}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, price: e.target.value }))
                      }
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="beds">Beds</Label>
                    <Input
                      id="beds"
                      type="number"
                      min="0"
                      value={formData.beds}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, beds: e.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="baths">Baths</Label>
                    <Input
                      id="baths"
                      type="number"
                      min="0"
                      step="0.5"
                      value={formData.baths}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, baths: e.target.value }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="sqft">Sq Ft</Label>
                    <Input
                      id="sqft"
                      type="number"
                      min="0"
                      value={formData.sqft}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, sqft: e.target.value }))
                      }
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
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
                      <option value="SINGLE_FAMILY">Single Family</option>
                      <option value="CONDO">Condo</option>
                      <option value="TOWNHOUSE">Townhouse</option>
                      <option value="MULTI_FAMILY">Multi Family</option>
                      <option value="LAND">Land</option>
                      <option value="COMMERCIAL">Commercial</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="status">Status</Label>
                    <select
                      id="status"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      value={formData.status}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, status: e.target.value }))
                      }
                    >
                      <option value="ACTIVE">Active</option>
                      <option value="PENDING">Pending</option>
                      <option value="SOLD">Sold</option>
                      <option value="OFF_MARKET">Off Market</option>
                      <option value="COMING_SOON">Coming Soon</option>
                    </select>
                  </div>
                </div>
                <Button type="submit" className="w-full" disabled={isSaving}>
                  {isSaving ? "Creating..." : "Create Property"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {!hasWriteAccess && (
        <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
          Read-only access: your role can view properties but cannot create, edit, or delete them.
        </p>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Search className="h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search properties..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full sm:max-w-sm"
            />
            <Button
              variant="outline"
              onClick={() => loadProperties(search).catch(() => undefined)}
            >
              Search
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {error && (
            <p className="mb-4 rounded-md bg-destructive p-3 text-sm text-white">
              {error}
            </p>
          )}
          {filteredProperties.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No properties found
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredProperties.map((property) => (
                <Card key={property.id} className="overflow-hidden">
                  <div className="aspect-video bg-muted relative">
                    {property.images?.[0] ? (
                      <img
                        src={property.images[0]}
                        alt={property.address}
                        className="object-cover w-full h-full"
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full text-muted-foreground">
                        <MapPin className="h-8 w-8" />
                      </div>
                    )}
                    <div
                      className={`absolute top-2 right-2 px-2 py-1 rounded-full text-xs font-medium ${
                        property.status === "ACTIVE"
                          ? "bg-green-100 text-green-800"
                          : property.status === "PENDING"
                            ? "bg-yellow-100 text-yellow-800"
                            : property.status === "SOLD"
                              ? "bg-blue-100 text-blue-800"
                              : "bg-gray-100 text-gray-800"
                      }`}
                    >
                      {property.status}
                    </div>
                  </div>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-lg">
                        {formatPrice(property.price)}
                      </p>
                      {hasWriteAccess && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(property.id)}
                        >
                          <Trash2 className="h-4 w-4 text-muted-foreground" />
                        </Button>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-1">
                      {property.address}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {property.city}, {property.state} {property.zipCode}
                    </p>
                    <div className="flex items-center space-x-4 mt-3 text-sm text-muted-foreground">
                      {property.beds && (
                        <span className="flex items-center">
                          <Bed className="h-4 w-4 mr-1" />
                          {property.beds} bd
                        </span>
                      )}
                      {property.baths && (
                        <span className="flex items-center">
                          <Bath className="h-4 w-4 mr-1" />
                          {property.baths} ba
                        </span>
                      )}
                      {property.sqft && (
                        <span>{property.sqft.toLocaleString()} sqft</span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
