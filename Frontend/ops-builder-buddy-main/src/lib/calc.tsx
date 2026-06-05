import type { SheetRow } from "@/lib/sheets";

export type ActivityStatus = "Not Started" | "In Progress" | "Completed";

export function toNum(v: unknown): number {
  if (v == null || v === "") return 0;
  const n = parseFloat(String(v).replace(/[%,\s]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

export function fmtQty(n: number): string {
  if (!Number.isFinite(n)) return "0";
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function properCase(s: unknown): string {
  const str = String(s ?? "").trim();
  if (!str) return "";
  return str.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
}

export function actualQty(row: SheetRow): number {
  return toNum(row["Total Completed"] ?? row["Actual Qty"] ?? row["Executed_Qty"]);
}

export function plannedQty(row: SheetRow): number {
  return toNum(row["Planned Qty"]);
}

export function deriveActivityStatus(row: SheetRow): ActivityStatus {
  const planned = plannedQty(row);
  const actual = actualQty(row);
  if (actual <= 0) return "Not Started";
  if (planned > 0 && actual >= planned) return "Completed";
  return "In Progress";
}

export function activityProgress(row: SheetRow): number {
  const planned = plannedQty(row);
  const actual = actualQty(row);
  if (planned <= 0) return 0;
  return Math.max(0, Math.min(100, (actual / planned) * 100));
}

export function activityRemaining(row: SheetRow): number {
  return Math.max(0, plannedQty(row) - actualQty(row));
}

/**
 * SINGLE SOURCE OF TRUTH for project progress.
 * Reads "Progress Percentage" directly from the Project List sheet — never
 * recalculated from activities/DPRs.
 */
export function projectProgressFromList(row: SheetRow): number {
  const raw =
    row["Progress Percentage"] ??
    row["Progress_Percentage"] ??
    row["Progress %"] ??
    row["Progress"] ??
    row["Completion %"];
  const n = toNum(raw);
  return Math.max(0, Math.min(100, n));
}

/**
 * SINGLE SOURCE OF TRUTH for project status. Reads "Final Status" from the
 * Project List sheet. Normalizes common variants.
 */
export function projectFinalStatus(row: SheetRow): "Not Started" | "In Progress" | "Completed" {
  const raw = String(
    row["Final Status"] ?? row["Final_Status"] ?? row["Status"] ?? ""
  ).trim().toLowerCase();
  if (raw === "completed" || raw === "complete" || raw === "done") return "Completed";
  if (raw === "not started" || raw === "not-started" || raw === "pending" || raw === "" ) {
    // Default to Not Started only when there's no recognizable value
    if (raw === "") return "Not Started";
    return "Not Started";
  }
  return "In Progress";
}

export interface ProjectAgg {
  name: string;
  progress: number;
  completed: number;
  pending: number;
  inProgress: number;
  totalActivities: number;
  status: "Not Started" | "In Progress" | "Completed";
  healthScore: number;
}

export function projectAggregate(activities: SheetRow[]): Map<string, ProjectAgg> {
  const byProject = new Map<string, { total: number; done: number; completed: number; pending: number; inProgress: number; activities: SheetRow[] }>();
  for (const a of activities) {
    const key = (a["Project Name"] || a["Project_Name"] || "Unassigned").toString();
    const cur = byProject.get(key) ?? { total: 0, done: 0, completed: 0, pending: 0, inProgress: 0, activities: [] };
    cur.total += plannedQty(a);
    cur.done += actualQty(a);
    cur.activities.push(a);
    const s = deriveActivityStatus(a);
    if (s === "Completed") cur.completed++;
    else if (s === "In Progress") cur.inProgress++;
    else cur.pending++;
    byProject.set(key, cur);
  }
  const out = new Map<string, ProjectAgg>();
  for (const [name, v] of byProject) {
    const status: ProjectAgg["status"] =
      v.activities.length > 0 && v.completed === v.activities.length ? "Completed"
        : v.inProgress > 0 || v.completed > 0 ? "In Progress"
        : "Not Started";
    let health = 100;
    for (const a of v.activities) {
      const delay = toNum(a["Delay Days"]);
      if (delay > 0) health -= Math.min(15, delay);
    }
    out.set(name, {
      name,
      progress: v.total > 0 ? Math.max(0, Math.min(100, (v.done / v.total) * 100)) : 0,
      completed: v.completed,
      pending: v.pending,
      inProgress: v.inProgress,
      totalActivities: v.activities.length,
      status,
      healthScore: Math.max(0, Math.min(100, Math.round(health))),
    });
  }
  return out;
}

export function enrichActivitiesWithDprs(activities: SheetRow[], dprs: SheetRow[]): SheetRow[] {
  if (!dprs || dprs.length === 0) return activities;
  
  const dprMap = new Map<string, number>();
  for (const d of dprs) {
    const projName = d["Project Name"] || d["Project_Name"] || "";
    const actName = d["Activity"] || "";
    const qty = toNum(d["Work Done Today"] || d["Work_Done_Today"] || d["Quantity"]);
    const key = `${projName.trim().toLowerCase()}||${actName.trim().toLowerCase()}`;
    dprMap.set(key, (dprMap.get(key) ?? 0) + qty);
  }

  return activities.map((a) => {
    const projName = a["Project Name"] || a["Project_Name"] || "";
    const actName = a["Activity"] || "";
    const key = `${projName.trim().toLowerCase()}||${actName.trim().toLowerCase()}`;
    const dprQty = dprMap.get(key);
    if (dprQty !== undefined) {
      return {
        ...a,
        "Total Completed": String(dprQty),
        "Actual Qty": String(dprQty),
        "Executed_Qty": String(dprQty),
      };
    }
    return a;
  });
}

export function statusBadgeClass(status: string): string {
  const s = (status || "").toLowerCase();
  if (s === "completed") return "bg-success text-success-foreground";
  if (s === "in progress") return "bg-warning text-warning-foreground";
  if (s === "delayed" || s === "critical" || s === "out of stock") return "bg-destructive text-destructive-foreground";
  if (s === "low" || s === "low stock") return "bg-warning text-warning-foreground";
  if (s === "healthy" || s === "available") return "bg-success text-success-foreground";
  return "bg-muted text-muted-foreground";
}

export function StatusBadge({ status }: { status: string }) {
  const cls = statusBadgeClass(status);
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>
      {status || "—"}
    </span>
  );
}

export function ProgressBar({ value }: { value: number }) {
  const v = Math.max(0, Math.min(100, value || 0));
  const color = v >= 100 ? "bg-success" : v >= 50 ? "bg-accent" : v > 0 ? "bg-warning" : "bg-muted";
  return (
    <div className="flex items-center gap-2 min-w-[120px]">
      <div className="h-2 flex-1 rounded-full bg-muted overflow-hidden">
        <div className={`h-full ${color}`} style={{ width: `${v}%` }} />
      </div>
      <span className="text-xs tabular-nums w-10 text-right">{v.toFixed(0)}%</span>
    </div>
  );
}

export function exportToCSV(filename: string, rows: Record<string, any>[]) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const esc = (v: any) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
