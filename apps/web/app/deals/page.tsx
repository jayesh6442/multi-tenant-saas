"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { dealsApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, DollarSign, User } from "lucide-react";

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
  const { token } = useAuth();
  const [pipeline, setPipeline] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (token) {
      dealsApi
        .getPipeline(token)
        .then((data) => setPipeline(data))
        .finally(() => setIsLoading(false));
    }
  }, [token]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">Loading...</div>
    );
  }

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(value);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Deals Pipeline</h1>
          <p className="text-muted-foreground">
            {pipeline?.stats.totalDeals} deals •{" "}
            {formatCurrency(pipeline?.stats.totalValue || 0)} total value
          </p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Add Deal
        </Button>
      </div>

      {/* Kanban Board */}
      <div className="flex space-x-4 overflow-x-auto pb-4">
        {stages.map((stage) => {
          const stageDeals = pipeline?.pipeline[stage.id] || [];
          const stageValue = stageDeals.reduce(
            (sum: number, deal: any) => sum + deal.value,
            0,
          );

          return (
            <div key={stage.id} className="flex-shrink-0 w-80">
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
