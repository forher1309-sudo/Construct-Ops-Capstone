import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { useAuth } from "@/lib/auth";
import { navItemsFor, sidebarLabelFor } from "@/lib/nav";

export const Route = createFileRoute("/supervisor")({
  component: SupervisorLayout,
});

function SupervisorLayout() {
  const { user } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!user) navigate({ to: "/login" });
    else if (user.role !== "supervisor") navigate({ to: "/owner/overview" });
  }, [user, navigate]);

  if (!user || user.role !== "supervisor") return null;

  return (
    <DashboardShell items={navItemsFor("supervisor")} label={sidebarLabelFor("supervisor")}>
      <Outlet />
    </DashboardShell>
  );
}
