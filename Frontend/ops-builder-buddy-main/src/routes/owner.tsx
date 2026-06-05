import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { DashboardShell } from "@/components/DashboardShell";
import { useAuth } from "@/lib/auth";
import { navItemsFor, sidebarLabelFor } from "@/lib/nav";
import { NewProjectDialog } from "@/components/NewProjectDialog";
import { NewActivityDialog } from "@/components/NewActivityDialog";

export const Route = createFileRoute("/owner")({
  component: OwnerLayout,
});

function OwnerLayout() {
  const { user } = useAuth();
  const navigate = useNavigate();
  useEffect(() => {
    if (!user) navigate({ to: "/login" });
    else if (user.role !== "owner") navigate({ to: "/supervisor/submit-dpr" });
  }, [user, navigate]);

  if (!user || user.role !== "owner") return null;

  return (
    <DashboardShell
      items={navItemsFor("owner")}
      label={sidebarLabelFor("owner")}
    >
      <Outlet />
    </DashboardShell>
  );
}

