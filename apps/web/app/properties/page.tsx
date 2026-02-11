"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { propertiesApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Plus, Search, MapPin, Bed, Bath } from "lucide-react";

export default function PropertiesPage() {
  const { token } = useAuth();
  const [properties, setProperties] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (token) {
      propertiesApi
        .getAll(token)
        .then((data) => setProperties(data.properties))
        .finally(() => setIsLoading(false));
    }
  }, [token]);

  const filteredProperties = properties.filter((property) =>
    `${property.address} ${property.city}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">Loading...</div>
    );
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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Properties</h1>
          <p className="text-muted-foreground">Manage your property listings</p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Add Property
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center space-x-2">
            <Search className="h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search properties..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="max-w-sm"
            />
          </div>
        </CardHeader>
        <CardContent>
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
                    <p className="font-semibold text-lg">
                      {formatPrice(property.price)}
                    </p>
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
