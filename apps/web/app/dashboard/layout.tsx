"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  Users,
  Home,
  HandshakeIcon,
  CheckSquare,
  LayoutDashboard,
  Shield,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "../../contexts/auth-context";
import { Button } from "../../components/ui/button";

const navigation = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Contacts", href: "/contacts", icon: Users },
  { name: "Properties", href: "/properties", icon: Home },
  { name: "Deals", href: "/deals", icon: HandshakeIcon },
  { name: "Activities", href: "/activities", icon: CheckSquare },
  { name: "Team", href: "/team", icon: Shield },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, token, logout, isLoading } = useAuth();
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && !token) {
      router.replace("/login");
    }
  }, [isLoading, token, router]);

  useEffect(() => {
    setIsMobileNavOpen(false);
  }, [pathname]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        Loading workspace...
      </div>
    );
  }

  if (!token) return null;

  return (
    <div className="min-h-screen bg-muted/20">
      <div className="flex min-h-screen overflow-hidden">
        {/* Desktop Sidebar */}
        <div className="hidden w-64 shrink-0 border-r bg-card md:flex md:flex-col">
          <div className="border-b p-6">
            <Link href="/dashboard" className="flex items-center space-x-2">
              <Building2 className="h-6 w-6" />
              <span className="text-lg font-bold">Real Estate CRM</span>
            </Link>
          </div>

          <nav className="flex-1 space-y-1 p-4">
            {navigation.map((item) => {
              const isActive =
                pathname === item.href || pathname?.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`flex items-center space-x-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  }`}
                >
                  <item.icon className="h-5 w-5" />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </nav>

          <div className="border-t p-4">
            <div className="mb-4 px-3">
              <p className="text-sm font-medium">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="text-xs text-muted-foreground">
                {user?.organization.name}
              </p>
            </div>
            <Button variant="outline" className="w-full" onClick={logout}>
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </Button>
          </div>
        </div>

        {/* Main */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile Top Bar */}
          <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background/95 px-4 backdrop-blur md:hidden">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsMobileNavOpen((prev) => !prev)}
            >
              {isMobileNavOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </Button>
            <Link href="/dashboard" className="font-semibold">
              Real Estate CRM
            </Link>
            <Button variant="ghost" size="sm" onClick={logout}>
              Logout
            </Button>
          </div>

          <main className="flex-1 overflow-auto">
            <div className="mx-auto w-full max-w-[1400px] p-4 md:p-8">
              {children}
            </div>
          </main>
        </div>
      </div>

      {/* Mobile Drawer */}
      {isMobileNavOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            aria-label="Close navigation"
            className="absolute inset-0 bg-black/40"
            onClick={() => setIsMobileNavOpen(false)}
          />
          <div className="absolute left-0 top-0 h-full w-72 border-r bg-card p-4">
            <div className="mb-4 border-b pb-4">
              <Link href="/dashboard" className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                <span className="font-semibold">Real Estate CRM</span>
              </Link>
            </div>
            <nav className="space-y-1">
              {navigation.map((item) => {
                const isActive =
                  pathname === item.href || pathname?.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={`flex items-center space-x-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                    }`}
                  >
                    <item.icon className="h-5 w-5" />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="mt-6 border-t pt-4">
              <p className="px-3 text-sm font-medium">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="px-3 text-xs text-muted-foreground">
                {user?.organization.name}
              </p>
              <Button
                variant="outline"
                className="mt-3 w-full"
                onClick={logout}
              >
                <LogOut className="mr-2 h-4 w-4" />
                Logout
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
