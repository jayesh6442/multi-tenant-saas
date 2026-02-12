import type { ReactNode } from "react";
import DashboardLayout from "../dashboard/layout";

export default function DealsLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <DashboardLayout>
      <div className="min-w-0 w-full overflow-x-hidden">{children}</div>
    </DashboardLayout>
  );
}
