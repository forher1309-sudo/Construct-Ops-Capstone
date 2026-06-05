import { LayoutDashboard, Folders, ListChecks, FileText, FilePlus2, PackagePlus, Boxes, Sparkles } from "lucide-react";
import type { NavItem } from "@/components/AppSidebar";
import type { Role } from "@/lib/auth";

export function navItemsFor(role: Role): NavItem[] {
  if (role === "owner") {
    return [
      { title: "Dashboard", to: "/owner/overview", icon: LayoutDashboard },
      { title: "Project List", to: "/owner/projects", icon: Folders },
      { title: "Activity List", to: "/owner/activities", icon: ListChecks },
      { title: "DPR Log", to: "/owner/dpr-log", icon: FileText },
      { title: "Material Inward", to: "/material-inward", icon: PackagePlus },
      { title: "Inventory", to: "/material-inventory", icon: Boxes },
      { title: "AI Reporting", to: "/owner/ai-reporting", icon: Sparkles },
    ];
  }
  return [
    { title: "Submit DPR", to: "/supervisor/submit-dpr", icon: FilePlus2 },
    { title: "Activity List", to: "/supervisor/activities", icon: ListChecks },
    { title: "Material Inward", to: "/material-inward", icon: PackagePlus },
    { title: "Inventory", to: "/material-inventory", icon: Boxes },
  ];
}

export function sidebarLabelFor(role: Role) {
  return role === "owner" ? "Owner" : "Supervisor";
}
