import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { HardHat, LogOut } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { useAuth } from "@/lib/auth";
import { NewProjectDialog } from "@/components/NewProjectDialog";
import { NewActivityDialog } from "@/components/NewActivityDialog";
import type { LucideIcon } from "lucide-react";

export type NavItem = { title: string; to: string; icon: LucideIcon };

export function AppSidebar({ items, label, extras }: { items: NavItem[]; label: string; extras?: React.ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-accent text-accent-foreground">
            <HardHat className="h-5 w-5" />
          </div>
          <div className="flex flex-col leading-tight group-data-[collapsible=icon]:hidden">
            <span className="text-sm font-bold text-sidebar-foreground">ConstructOps</span>
            <span className="text-xs text-sidebar-foreground/70 capitalize">{user?.role}</span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{label}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => {
                const active = path === item.to;
                return (
                  <SidebarMenuItem key={item.to} className="relative">
                    {active && (
                      <div className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-md bg-[#F4B400] z-20" />
                    )}
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      tooltip={item.title}
                      className="hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-sidebar-accent/50 data-[active=true]:text-white transition-all duration-200"
                    >
                      <Link to={item.to} className="flex items-center gap-3 pl-3 w-full transition-transform duration-200 ease-in-out group-hover/menu-item:translate-x-0.5">
                        <item.icon className={`h-4 w-4 shrink-0 transition-colors ${active ? 'text-[#F4B400]' : 'text-sidebar-foreground/75 group-hover/menu-item:text-sidebar-foreground'}`} />
                        <span className={`transition-colors ${active ? 'font-semibold text-white' : 'text-sidebar-foreground/80 group-hover/menu-item:text-sidebar-foreground'}`}>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {user?.role === "owner" && (
          <div className="px-2 pt-2 space-y-2 group-data-[collapsible=icon]:hidden">
            <NewProjectDialog />
            <NewActivityDialog />
          </div>
        )}
        {extras && <div className="mt-2">{extras}</div>}
      </SidebarContent>


      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Log out"
              onClick={() => { logout(); navigate({ to: "/login" }); }}
              className="hover:bg-destructive/10 hover:text-destructive-foreground transition-all duration-200"
            >
              <LogOut className="h-4 w-4 shrink-0 text-sidebar-foreground/75 group-hover/menu-item:text-destructive" />
              <span>Log out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
