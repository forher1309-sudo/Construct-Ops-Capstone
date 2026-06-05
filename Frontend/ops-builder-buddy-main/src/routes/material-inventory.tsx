import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, Download, Boxes, AlertTriangle, AlertOctagon, CheckCircle2 } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { PageHeader } from "@/components/PageHeader";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/lib/auth";
import { navItemsFor, sidebarLabelFor } from "@/lib/nav";
import { readSheet, sheetsConfigured, type SheetRow } from "@/lib/sheets";
import type { InventorySummary } from "@/lib/inventory";
import { InventoryDetailModal } from "@/components/InventoryDetailModal";
import { exportToCSV, StatusBadge, toNum, fmtQty, properCase } from "@/lib/calc";

export const Route = createFileRoute("/material-inventory")({ component: InventoryPage });

function InventoryPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (!user) navigate({ to: "/login" }); }, [user, navigate]);
  if (!user) return null;
  return (
    <DashboardShell items={navItemsFor(user.role)} label={sidebarLabelFor(user.role)}>
      <InventoryView />
    </DashboardShell>
  );
}

function stockStatus(available: number, totalIn: number): "Healthy" | "Low" | "Out of Stock" {
  if (available <= 0) return "Out of Stock";
  if (totalIn > 0 && available / totalIn < 0.2) return "Low";
  return "Healthy";
}

function statusIconClass(s: string) {
  if (s === "Healthy") return "bg-success";
  if (s === "Low") return "bg-warning";
  return "bg-destructive";
}

function InventoryView() {
  const inwardQ = useQuery({ queryKey: ["material-inward"], queryFn: () => readSheet("Material_Inward"), enabled: sheetsConfigured(), refetchOnMount: "always" });
  const outwardQ = useQuery({ queryKey: ["material-outward"], queryFn: () => readSheet("Material_Outward"), enabled: sheetsConfigured(), refetchOnMount: "always" });
  const projectListQ = useQuery({ queryKey: ["project-list"], queryFn: () => readSheet("Project List"), enabled: sheetsConfigured() });

  const [fProject, setFProject] = useState("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("material");
  const [openSummary, setOpenSummary] = useState<InventorySummary | null>(null);

  const projects = useMemo(() => {
    const seen = new Map<string, string>();
    for (const r of projectListQ.data ?? []) {
      const id = r["Project_ID"] || r["Project ID"] || "";
      const name = r["Project_Name"] || r["Project Name"] || "";
      if (id) seen.set(String(id), String(name || id));
    }
    return [...seen.entries()].map(([id, name]) => ({ id, name }));
  }, [projectListQ.data]);

  const projectsMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of projects) m.set(p.id, p.name);
    return m;
  }, [projects]);

  const summaries = useMemo((): InventorySummary[] => {
    const map = new Map<string, any>();
    const upsert = (row: SheetRow, qtyField: "totalInward" | "totalOutward") => {
      const pid = String(row["Project_ID"] || row["Project ID"] || "").trim();
      const material = String(row["Material_Name"] || row["Material Name"] || "").trim().toLowerCase();
      const unit = String(row["Unit"] || "").trim().toLowerCase();
      if (!material) return;
      const key = `${pid}||${material}||${unit}`;
      const qty = toNum(row["Quantity"]);
      const ts = row["Entry_Date"] || row["Entry Date"] || "";
      const name = projectsMap.get(pid) || row["Project_Name"] || row["Project Name"] || pid || "";
      if (!map.has(key)) map.set(key, { projectId: pid, projectName: name, material, unit, totalInward: 0, totalOutward: 0, lastUpdated: ts });
      const v = map.get(key);
      v[qtyField] += qty;
      if (ts && (!v.lastUpdated || ts > v.lastUpdated)) v.lastUpdated = ts;
    };
    for (const r of inwardQ.data ?? []) upsert(r, "totalInward");
    for (const r of outwardQ.data ?? []) upsert(r, "totalOutward");
    return [...map.values()].map((v) => ({ ...v, availableStock: v.totalInward - v.totalOutward }));
  }, [inwardQ.data, outwardQ.data, projectsMap]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = summaries.filter((s) =>
      (fProject === "all" || s.projectId === fProject) &&
      (!q || s.material.toLowerCase().includes(q) || (s.projectName ?? "").toLowerCase().includes(q))
    );
    list.sort((a, b) => {
      if (sort === "stock") return b.availableStock - a.availableStock;
      if (sort === "consumed") {
        const ca = a.totalInward > 0 ? a.totalOutward / a.totalInward : 0;
        const cb = b.totalInward > 0 ? b.totalOutward / b.totalInward : 0;
        return cb - ca;
      }
      return a.material.localeCompare(b.material);
    });
    return list;
  }, [summaries, fProject, search, sort]);

  const stats = useMemo(() => {
    let low = 0, out = 0, available = 0;
    for (const s of summaries) {
      available += Math.max(0, s.availableStock);
      const st = stockStatus(s.availableStock, s.totalInward);
      if (st === "Low") low++;
      if (st === "Out of Stock") out++;
    }
    return { total: summaries.length, available, low, out };
  }, [summaries]);

  const onExport = () => {
    exportToCSV("inventory.csv", filtered.map((s) => ({
      Material: s.material,
      Project: s.projectName,
      Unit: s.unit,
      Available: s.availableStock,
      Inward: s.totalInward,
      Outward: s.totalOutward,
      "Consumption %": s.totalInward > 0 ? ((s.totalOutward / s.totalInward) * 100).toFixed(1) : "0",
      "Last Updated": s.lastUpdated,
      Status: stockStatus(s.availableStock, s.totalInward),
    })));
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Inventory" subtitle="Material stock by project." />

      {/* Summary cards */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <SummaryCard icon={Boxes} label="Total Materials" value={stats.total} tone="primary" />
        <SummaryCard icon={CheckCircle2} label="Available Stock" value={fmtQty(stats.available)} tone="success" />
        <SummaryCard icon={AlertTriangle} label="Low Stock" value={stats.low} tone="warning" />
        <SummaryCard icon={AlertOctagon} label="Out of Stock" value={stats.out} tone="danger" />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search material or project…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={fProject} onValueChange={setFProject}>
          <SelectTrigger className="w-[200px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All projects</SelectItem>
            {projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name || p.id}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="w-[170px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="material">Sort: Material</SelectItem>
            <SelectItem value="stock">Sort: Available Stock</SelectItem>
            <SelectItem value="consumed">Sort: % Consumed</SelectItem>
          </SelectContent>
        </Select>
        <button onClick={onExport} className="inline-flex items-center gap-2 rounded-md bg-accent text-accent-foreground px-3 py-2 text-sm font-medium hover:opacity-90">
          <Download className="h-4 w-4" /> Export
        </button>
      </div>

      {(inwardQ.isLoading || outwardQ.isLoading) && <p className="text-sm text-muted-foreground">Loading…</p>}

      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-primary text-primary-foreground">
              <tr>
                {["Material", "Project", "Unit", "Available", "Inward", "Outward", "Consumption %", "Last Updated", "Status"].map((h) => (
                  <th key={h} className="px-3 py-2.5 text-left font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((s, i) => {
                const status = stockStatus(s.availableStock, s.totalInward);
                const consumed = s.totalInward > 0 ? (s.totalOutward / s.totalInward) * 100 : 0;
                return (
                  <tr key={i} className="border-t hover:bg-muted/40 cursor-pointer" onClick={() => setOpenSummary(s)}>
                    <td className="px-3 py-2.5 font-medium flex items-center gap-2">
                      <span className={`h-2 w-2 rounded-full ${statusIconClass(status)}`} />
                      {properCase(s.material)}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{s.projectName || s.projectId}</td>
                    <td className="px-3 py-2.5">{s.unit}</td>
                    <td className="px-3 py-2.5 tabular-nums font-semibold">{fmtQty(s.availableStock)}</td>
                    <td className="px-3 py-2.5 tabular-nums">{fmtQty(s.totalInward)}</td>
                    <td className="px-3 py-2.5 tabular-nums">{fmtQty(s.totalOutward)}</td>
                    <td className="px-3 py-2.5 tabular-nums">{consumed.toFixed(0)}%</td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground">{s.lastUpdated || "—"}</td>
                    <td className="px-3 py-2.5"><StatusBadge status={status} /></td>
                  </tr>
                );
              })}
              {!filtered.length && <tr><td colSpan={9} className="px-3 py-8 text-center text-muted-foreground">No inventory.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <InventoryDetailModal
        open={Boolean(openSummary)}
        summary={openSummary}
        onOpenChange={(v: boolean) => { if (!v) setOpenSummary(null); }}
        inwardRows={inwardQ.data ?? []}
        outwardRows={outwardQ.data ?? []}
        onRefresh={() => { inwardQ.refetch(); outwardQ.refetch(); }}
      />
    </div>
  );
}

function SummaryCard({ icon: Icon, label, value, tone }: { icon: any; label: string; value: any; tone: "primary" | "success" | "warning" | "danger" }) {
  const tones: Record<string, string> = {
    primary: "bg-primary text-primary-foreground",
    success: "bg-success text-success-foreground",
    warning: "bg-warning text-warning-foreground",
    danger: "bg-destructive text-destructive-foreground",
  };
  return (
    <div className="rounded-xl border bg-card p-4 flex items-center gap-3 shadow-sm">
      <div className={`h-11 w-11 rounded-lg flex items-center justify-center ${tones[tone]}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</div>
        <div className="text-xl font-bold tabular-nums">{value}</div>
      </div>
    </div>
  );
}
