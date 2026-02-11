"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  const { token } = useAuth();
  const [activities, setActivities] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (token) {
      fetch(`${process.env.NEXT_PUBLIC_API_URL}/activities`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((res) => res.json())
        .then((data) => setActivities(data.activities))
        .finally(() => setIsLoading(false));
    }
  }, [token]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">Loading...</div>
    );
  }

  const upcomingActivities = activities.filter(
    (a) => !a.completedAt && a.scheduledAt,
  );
  const completedActivities = activities.filter((a) => a.completedAt);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Activities</h1>
          <p className="text-muted-foreground">
            Track calls, meetings, and tasks
          </p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" />
          Add Activity
        </Button>
      </div>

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
