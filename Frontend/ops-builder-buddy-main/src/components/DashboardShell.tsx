import type { ReactNode } from "react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar, type NavItem } from "./AppSidebar";
import { useAuth } from "@/lib/auth";

export function DashboardShell({
  items,
  label,
  children,
  sidebarExtras,
}: {
  items: NavItem[];
  label: string;
  children: ReactNode;
  sidebarExtras?: ReactNode;
}) {
  const { user } = useAuth();
  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar items={items} label={label} extras={sidebarExtras} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 flex items-center gap-3 border-b bg-card px-4 sticky top-0 z-10">
            <SidebarTrigger />
            <div className="flex-1" />
            <div className="text-sm text-muted-foreground hidden sm:block">
              Signed in as <span className="font-medium text-foreground">{user?.name}</span>
            </div>
          </header>
          <main className="flex-1 p-4 sm:p-6 overflow-auto">{children}</main>
        </div>
      </div>
    </SidebarProvider>
  );
}
