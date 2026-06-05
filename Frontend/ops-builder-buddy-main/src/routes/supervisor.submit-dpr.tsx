import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, type FormEvent, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/PageHeader";
import { readSheet, sheetsConfigured, appsScriptConfigured } from "@/lib/sheets";

const APPS_SCRIPT_URL = import.meta.env.VITE_APPS_SCRIPT_URL as string | undefined;
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/supervisor/submit-dpr")({
  component: SubmitDpr,
});

function todayStr() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function SubmitDpr() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const projects = useQuery({ queryKey: ["projects"], queryFn: () => readSheet("Project List"), enabled: sheetsConfigured() });
  const activities = useQuery({ queryKey: ["activities"], queryFn: () => readSheet("Activity List"), enabled: sheetsConfigured() });
  const dprLog = useQuery({
    queryKey: ["dpr-list"],
    queryFn: () => readSheet("DPR List"),
    enabled: sheetsConfigured(),
    staleTime: 0,
    refetchOnMount: "always",
  });

  const [date, setDate] = useState(todayStr());
  const [projectId, setProjectId] = useState("");
  const [projectName, setProjectName] = useState("");
  const [activityId, setActivityId] = useState("");
  const [workDone, setWorkDone] = useState("");
  const [manpower, setManpower] = useState("");
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const projectOptions = useMemo(() => {
    const seen = new Set<string>();
    const out: { project_id: string; project_name: string }[] = [];
    for (const p of projects.data ?? []) {
      const project_id = String(p["Project_ID"] || p["Project ID"] || p["Project Id"] || p["ProjectId"] || "").trim();
      const project_name = String(p["Project Name"] || p["Project_Name"] || p["ProjectName"] || "").trim();
      if (!project_id || !project_name) continue;
      if (seen.has(project_id)) continue;
      seen.add(project_id);
      out.push({ project_id, project_name });
    }
    return out;
  }, [projects.data]);

  const filteredActivities = useMemo(() => {
    const all = activities.data ?? [];
    if (!projectName) return [];
    return all.filter((a) => !a["Project Name"] || a["Project Name"] === projectName);
  }, [activities.data, projectName]);

  useEffect(() => { setActivityId(""); }, [projectName]);

  const handleProjectChange = (pid: string) => {
    setProjectId(pid);
    const found = projectOptions.find((p) => p.project_id === pid);
    setProjectName(found?.project_name ?? "");
  };

  const selectedActivity = useMemo(
    () => filteredActivities.find((a) => a["Activity ID"] === activityId),
    [filteredActivities, activityId],
  );
  const unit = selectedActivity?.["Unit"] ?? "";

  const dprId = useMemo(() => {
    const n = (dprLog.data?.length ?? 0) + 1;
    return `D${String(n).padStart(3, "0")}`;
  }, [dprLog.data]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!sheetsConfigured()) { toast.error("Google Sheets not configured."); return; }
    if (!appsScriptConfigured()) { toast.error("Submission URL not configured"); return; }
    if (!projectName || !activityId || !workDone || !manpower) {
      toast.error("Please fill all required fields."); return;
    }
    setSubmitting(true);
    try {
      await fetch(APPS_SCRIPT_URL!, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({
          DPR_ID: dprId,
          Date: date,
          Project_ID: projectId,
          Project_Name: projectName,
          Activity: selectedActivity?.["Activity"] ?? "",
          Activity_ID: activityId,
          Work_Done_Today: Number(workDone),
          Unit: unit,
          Manpower: Number(manpower),
          Remarks: remarks,
          Logged_By: user?.name ?? "",
          tab: "DPR List",
        }),
      });
      toast.success(`DPR ${dprId} submitted successfully`);
      setWorkDone(""); setManpower(""); setRemarks("");
      // Re-fetch the DPR Log so the next auto-generated ID increments.
      await qc.invalidateQueries({ queryKey: ["dpr-list"] });
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader title="Submit DPR" subtitle="Log today's progress on a project activity." />

      {!sheetsConfigured() && (
        <div className="mb-6 rounded-md border border-warning bg-warning/10 p-4 text-sm">
          Add <code>VITE_GOOGLE_SHEETS_API_KEY</code> and <code>VITE_SPREADSHEET_ID</code> to your <code>.env</code>.
        </div>
      )}
      {sheetsConfigured() && !appsScriptConfigured() && (
        <div className="mb-6 rounded-md border border-warning bg-warning/10 p-4 text-sm">
          Submissions need <code>VITE_APPS_SCRIPT_URL</code> in <code>.env</code> — deploy the Apps Script web app (Execute as: Me, Access: Anyone) and paste the <code>/exec</code> URL.
        </div>
      )}

      <form onSubmit={onSubmit} className="rounded-lg border bg-card p-6 max-w-3xl space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="DPR ID">
            <Input value={dprId} readOnly className="bg-muted" />
          </Field>
          <Field label="Date">
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>

          <Field label="Project ID">
            <Input value={projectId} readOnly disabled className="bg-muted" placeholder="Auto-filled" />
          </Field>

          <Field label="Project Name *">
            <Select value={projectId} onValueChange={handleProjectChange}>
              <SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger>
              <SelectContent>
                {projectOptions.length === 0 && <div className="px-2 py-1.5 text-xs text-muted-foreground">No projects</div>}
                {projectOptions.map((p) => (
                  <SelectItem key={p.project_id} value={p.project_id}>{p.project_name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field label="Activity *">
            <Select value={activityId} onValueChange={setActivityId} disabled={!projectName}>
              <SelectTrigger><SelectValue placeholder={projectName ? "Select activity" : "Select project first"} /></SelectTrigger>
              <SelectContent>
                {filteredActivities.length === 0 && <div className="px-2 py-1.5 text-xs text-muted-foreground">No activities</div>}
                {filteredActivities.map((a) => (
                  <SelectItem key={a["Activity ID"]} value={a["Activity ID"]}>
                    {a["Activity ID"]} — {a["Activity"]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field label="Unit">
            <Input value={unit} readOnly className="bg-muted" placeholder="Auto-filled" />
          </Field>
          <Field label="Logged By">
            <Input value={user?.name ?? ""} readOnly className="bg-muted" />
          </Field>

          <Field label="Work Done Today *">
            <Input type="number" min="0" step="any" value={workDone} onChange={(e) => setWorkDone(e.target.value)} required />
          </Field>
          <Field label="Manpower *">
            <Input type="number" min="0" step="1" value={manpower} onChange={(e) => setManpower(e.target.value)} required />
          </Field>
        </div>

        <Field label="Remarks">
          <Textarea rows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Notes about today's work…" />
        </Field>

        <div className="flex justify-end">
          <Button type="submit" disabled={submitting} className="min-w-32">
            {submitting ? "Submitting…" : "Submit DPR"}
          </Button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm">{label}</Label>
      {children}
    </div>
  );
}
