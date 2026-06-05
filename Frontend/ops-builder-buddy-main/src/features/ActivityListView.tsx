import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Search, Pencil } from "lucide-react";
import { readSheet, sheetsConfigured, type SheetRow } from "@/lib/sheets";
import { NewActivityDialog } from "@/components/NewActivityDialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  deriveActivityStatus, activityProgress, activityRemaining, plannedQty, actualQty,
  ProgressBar, StatusBadge, enrichActivitiesWithDprs,
} from "@/lib/calc";

const ACTIVITIES_TAB = "Activity List";

function rowTone(status: string) {
  const s = status.toLowerCase();
  if (s === "completed") return "bg-success/5";
  if (s === "in progress") return "bg-warning/5";
  return "";
}

export function ActivityListView() {
  const [editingRow, setEditingRow] = useState<SheetRow | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [projectF, setProjectF] = useState("all");
  const [statusF, setStatusF] = useState("all");
  const [dateF, setDateF] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["activities"],
    queryFn: () => readSheet(ACTIVITIES_TAB),
    enabled: sheetsConfigured(),
    refetchOnMount: "always",
  });

  const dprsQ = useQuery({
    queryKey: ["dpr-list"],
    queryFn: () => readSheet("DPR List"),
    enabled: sheetsConfigured(),
    refetchOnMount: "always",
  });

  const enrichedActivities = useMemo(() => enrichActivitiesWithDprs(data ?? [], dprsQ.data ?? []), [data, dprsQ.data]);

  const projects = useMemo(() => {
    const s = new Set<string>();
    for (const r of enrichedActivities) {
      const p = r["Project Name"] || r["Project_Name"];
      if (p) s.add(p);
    }
    return [...s];
  }, [enrichedActivities]);

  const rows = useMemo(() => {
    const all = enrichedActivities.map((r) => ({
      raw: r,
      activity: r["Activity"] || "",
      project: r["Project Name"] || r["Project_Name"] || "",
      planned: plannedQty(r),
      actual: actualQty(r),
      remaining: activityRemaining(r),
      progress: activityProgress(r),
      status: deriveActivityStatus(r),
      plannedStart: r["Planned Start"] || "",
    }));
    const q = search.trim().toLowerCase();
    return all.filter((r) =>
      (projectF === "all" || r.project === projectF) &&
      (statusF === "all" || r.status === statusF) &&
      (!dateF || r.plannedStart >= dateF) &&
      (!q || r.activity.toLowerCase().includes(q) || r.project.toLowerCase().includes(q))
    );
  }, [enrichedActivities, search, projectF, statusF, dateF]);

  if (!sheetsConfigured()) return <p className="text-sm text-muted-foreground">Configure Google Sheets credentials in <code>.env</code>.</p>;
  if (isLoading || dprsQ.isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (error || dprsQ.error) return <p className="text-sm text-destructive">{(error || dprsQ.error as Error).message}</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search activities…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={projectF} onValueChange={setProjectF}>
          <SelectTrigger className="w-[180px]"><SelectValue placeholder="Project" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All projects</SelectItem>
            {projects.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusF} onValueChange={setStatusF}>
          <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="Not Started">Not Started</SelectItem>
            <SelectItem value="In Progress">In Progress</SelectItem>
            <SelectItem value="Completed">Completed</SelectItem>
          </SelectContent>
        </Select>
        <Input type="date" className="w-[160px]" value={dateF} onChange={(e) => setDateF(e.target.value)} title="From planned start" />
      </div>

      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-primary text-primary-foreground">
              <tr>
                {["Activity", "Project", "Planned", "Actual", "Remaining", "Progress", "Status", ""].map((h) => (
                  <th key={h} className="px-3 py-2.5 text-left font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className={`border-t hover:bg-muted/40 ${rowTone(r.status)}`}>
                  <td className="px-3 py-2.5 font-medium">{r.activity}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{r.project}</td>
                  <td className="px-3 py-2.5 tabular-nums">{r.planned}</td>
                  <td className="px-3 py-2.5 tabular-nums">{r.actual}</td>
                  <td className="px-3 py-2.5 tabular-nums">{r.remaining}</td>
                  <td className="px-3 py-2.5 min-w-[160px]"><ProgressBar value={r.progress} /></td>
                  <td className="px-3 py-2.5"><StatusBadge status={r.status} /></td>
                  <td className="px-3 py-2.5">
                    <button onClick={() => { setEditingRow(r.raw); setDialogOpen(true); }}
                      className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-muted">
                      <Pencil className="h-3 w-3" /> Edit
                    </button>
                  </td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={8} className="px-3 py-8 text-center text-muted-foreground">No activities match.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <NewActivityDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initial={editingRow}
        onSaved={() => setEditingRow(null)}
      />
    </div>
  );
}
