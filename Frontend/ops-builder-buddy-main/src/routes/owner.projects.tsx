import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Search, Eye, Pencil } from "lucide-react";
import { readSheet, sheetsConfigured } from "@/lib/sheets";
import { updateProject } from "@/lib/sheets-write";
import { PageHeader } from "@/components/PageHeader";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { projectAggregate, ProgressBar, StatusBadge, enrichActivitiesWithDprs, projectProgressFromList, projectFinalStatus } from "@/lib/calc";

export const Route = createFileRoute("/owner/projects")({ component: Projects });

function Projects() {
  const [editingProject, setEditingProject] = useState<any>(null);
  const [quickView, setQuickView] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [statusF, setStatusF] = useState("all");
  const [sort, setSort] = useState("name");

  const projectsQ = useQuery({ queryKey: ["projects"], queryFn: () => readSheet("Project List"), enabled: sheetsConfigured() });
  const activitiesQ = useQuery({ queryKey: ["activities"], queryFn: () => readSheet("Activity List"), enabled: sheetsConfigured() });
  const dprQ = useQuery({ queryKey: ["dpr-list"], queryFn: () => readSheet("DPR List"), enabled: sheetsConfigured() });

  const enrichedActivities = useMemo(() => enrichActivitiesWithDprs(activitiesQ.data ?? [], dprQ.data ?? []), [activitiesQ.data, dprQ.data]);
  const agg = useMemo(() => projectAggregate(enrichedActivities), [enrichedActivities]);

  const rows = useMemo(() => {
    const list = (projectsQ.data ?? []).map((p) => {
      const name = p["Project Name"] || p["Project_Name"] || "";
      const a = agg.get(name);
      return {
        raw: p,
        name,
        client: p["Client Name"] || "",
        location: p["Project Location"] || "",
        status: projectFinalStatus(p),
        progress: projectProgressFromList(p),
        completed: a?.completed ?? 0,
        pending: (a?.pending ?? 0) + (a?.inProgress ?? 0),
        health: a?.healthScore ?? 100,
      };
    });
    const q = search.trim().toLowerCase();
    const filtered = list.filter((r) =>
      (statusF === "all" || r.status.toLowerCase() === statusF) &&
      (!q || r.name.toLowerCase().includes(q) || r.client.toLowerCase().includes(q) || r.location.toLowerCase().includes(q))
    );
    filtered.sort((a, b) => {
      if (sort === "progress") return b.progress - a.progress;
      if (sort === "health") return b.health - a.health;
      return a.name.localeCompare(b.name);
    });
    return filtered;
  }, [projectsQ.data, agg, search, statusF, sort]);

  return (
    <div className="space-y-4">
      <PageHeader title="Project List" subtitle="All projects with live progress and health." />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search projects, clients, locations…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={statusF} onValueChange={setStatusF}>
          <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="not started">Not Started</SelectItem>
            <SelectItem value="in progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="name">Sort: Name</SelectItem>
            <SelectItem value="progress">Sort: Progress</SelectItem>
            <SelectItem value="health">Sort: Health</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {projectsQ.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {projectsQ.error && <p className="text-sm text-destructive">{(projectsQ.error as Error).message}</p>}

      <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-primary text-primary-foreground">
              <tr>
                {["Project", "Client", "Location", "Status", "Progress", "Done", "Pending", "Health", "Actions"].map((h) => (
                  <th key={h} className="px-3 py-2.5 text-left font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-t hover:bg-muted/40">
                  <td className="px-3 py-2.5 font-medium whitespace-nowrap">{r.name}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{r.client || "—"}</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{r.location || "—"}</td>
                  <td className="px-3 py-2.5"><StatusBadge status={r.status} /></td>
                  <td className="px-3 py-2.5 min-w-[160px]"><ProgressBar value={r.progress} /></td>
                  <td className="px-3 py-2.5 tabular-nums text-success font-medium">{r.completed}</td>
                  <td className="px-3 py-2.5 tabular-nums text-warning font-medium">{r.pending}</td>
                  <td className="px-3 py-2.5">
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                      r.health >= 80 ? "bg-success text-success-foreground" : r.health >= 60 ? "bg-warning text-warning-foreground" : "bg-destructive text-destructive-foreground"
                    }`}>{r.health}</span>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex gap-2">
                      <button onClick={() => setQuickView(r)} className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-muted">
                        <Eye className="h-3 w-3" /> Quick
                      </button>
                      <button onClick={() => setEditingProject(r.raw)} className="inline-flex items-center gap-1 rounded-md bg-primary text-primary-foreground px-2 py-1 text-xs hover:opacity-90">
                        <Pencil className="h-3 w-3" /> Details
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr><td colSpan={9} className="px-3 py-8 text-center text-muted-foreground">No projects match.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {quickView && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setQuickView(null)}>
          <div className="bg-card rounded-xl p-6 w-[420px] max-w-full shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold mb-1">{quickView.name}</h3>
            <p className="text-xs text-muted-foreground mb-4">{quickView.client} · {quickView.location}</p>
            <div className="space-y-3">
              <div><div className="text-xs text-muted-foreground mb-1">Progress</div><ProgressBar value={quickView.progress} /></div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-muted p-2"><div className="text-xs">Completed</div><div className="font-bold text-success">{quickView.completed}</div></div>
                <div className="rounded-lg bg-muted p-2"><div className="text-xs">Pending</div><div className="font-bold text-warning">{quickView.pending}</div></div>
                <div className="rounded-lg bg-muted p-2"><div className="text-xs">Health</div><div className="font-bold">{quickView.health}</div></div>
              </div>
            </div>
            <div className="flex justify-end mt-5">
              <button onClick={() => setQuickView(null)} className="px-4 py-2 border rounded-md text-sm">Close</button>
            </div>
          </div>
        </div>
      )}

      {editingProject && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={() => setEditingProject(null)}>
          <div className="bg-card rounded-xl p-6 w-[500px] max-w-full max-h-[90vh] overflow-y-auto shadow-xl space-y-4" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-semibold">Edit Project</h2>
            {[
              ["Project Name", "text"], ["Client Name", "text"], ["Project Location", "text"],
              ["Start Date", "date"], ["Tentative End Date", "date"],
            ].map(([field, type]) => (
              <div key={field}>
                <label className="text-sm font-medium">{field}</label>
                <input type={type} className="w-full border rounded-md px-3 py-2 mt-1"
                  value={editingProject[field] || ""}
                  onChange={(e) => setEditingProject({ ...editingProject, [field]: e.target.value })} />
              </div>
            ))}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingProject(null)} className="px-4 py-2 border rounded-md">Cancel</button>
              <button type="button" disabled={isSaving}
                className={`px-4 py-2 text-primary-foreground rounded-md ${isSaving ? "bg-primary/50" : "bg-primary hover:opacity-90"}`}
                onClick={async () => {
                  try { setIsSaving(true); await updateProject(editingProject); alert("Project updated"); setEditingProject(null); }
                  catch (e) { alert("Failed: " + (e as Error).message); }
                  finally { setIsSaving(false); }
                }}>
                {isSaving ? "Saving…" : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
