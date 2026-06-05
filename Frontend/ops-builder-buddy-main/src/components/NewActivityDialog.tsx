import { useMemo, useState, type FormEvent, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { readSheet, sheetsConfigured, appsScriptConfigured } from "@/lib/sheets";
import { postRow, updateActivity } from "@/lib/sheets-write";

const ACTIVITIES_TAB = "Activity List";
const PROJECTS_TAB = "Project List";

export function NewActivityDialog({
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  initial,
  onSaved,
}: {
  open?: boolean;
  onOpenChange?: (v: boolean) => void;
  initial?: Record<string, string> | null;
  onSaved?: () => void;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [projectId, setProjectId] = useState("");
  const [name, setName] = useState("");
  const [unit, setUnit] = useState("");
  const [qty, setQty] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [clientRate, setClientRate] = useState("");
  const [editing, setEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const projects = useQuery({
    queryKey: ["projects"],
    queryFn: () => readSheet(PROJECTS_TAB),
    enabled: sheetsConfigured() && open,
    refetchOnMount: "always",
  });
  const activities = useQuery({
    queryKey: ["activities"],
    queryFn: () => readSheet(ACTIVITIES_TAB),
    enabled: sheetsConfigured() && open,
    refetchOnMount: "always",
  });

  const getPid = (r: Record<string, string>) => r["Project_ID"] || r["Project ID"] || "";
  const getProjectName = (r: Record<string, string>) => r["Project_Name"] || r["Project Name"] || "";

  const selectedProjectName = useMemo(() => {
    const p = (projects.data ?? []).find((x) => getPid(x) === projectId);
    return p ? getProjectName(p) : "";
  }, [projects.data, projectId]);

  const nextId = useMemo(() => {
    if (!projectId) return "ACT-—";
    const count = (activities.data ?? []).filter(
      (a) => (a["Project Name"] || "") === selectedProjectName,
    ).length;
    const pidShort = projectId.replace(/[^A-Za-z0-9]/g, "");
    return `ACT-${pidShort}-${String(count + 1).padStart(3, "0")}`;
  }, [activities.data, projectId, selectedProjectName]);

  const reset = () => {
    setProjectId(""); setName(""); setUnit(""); setQty(""); setStart(""); setEnd(""); setClientRate("");
    setEditing(false);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!appsScriptConfigured()) { toast.error("Submission URL not configured"); return; }
    if (!projectId || !name || !qty) { toast.error("Please fill all required fields"); return; }
    setSubmitting(true);
    try {
      // Refetch latest activities to compute a unique sequential ID right before write.
      const latest = await readSheet(ACTIVITIES_TAB);
      const count = latest.filter((a) => (a["Project Name"] || "") === selectedProjectName).length;
      const pidShort = projectId.replace(/[^A-Za-z0-9]/g, "");
      const activityId = `ACT-${pidShort}-${String(count + 1).padStart(3, "0")}`;

      await postRow(ACTIVITIES_TAB, {
        "Project Name": selectedProjectName,
        "Activity ID": activityId,
        Activity: name,
        Unit: unit,
        "Planned Qty": Number(qty),
        "Planned Start": start,
        "Planned End": end,
        "Actual Start": "",
        "Actual End": "",
        "Client Rate": clientRate ? Number(clientRate) : 0,
        "Earned Value": 0,
        "Weight %": 0,
        "Total Completed": 0,
        Progress: 0,
        Status: "Not Started",
        "Delay Days": 0,
        "Risk Status": "",
      });
      toast.success("Activity added successfully");
      reset();
      setOpen(false);
      controlledOnOpenChange?.(false);
      onSaved?.();
      await qc.invalidateQueries({ queryKey: ["activities"] });
    } catch (err) {
      toast.error((err as Error).message || "Failed, please retry");
    } finally {
      setSubmitting(false);
    }
  };

  // Controlled open propagation
  useEffect(() => {
    if (typeof controlledOpen === "boolean") setOpen(controlledOpen);
  }, [controlledOpen]);

  // Prefill when initial row is provided. Wait for projects data so we can map Project Name -> Project ID
  useEffect(() => {
    if (!initial) return;
    const pData = projects.data ?? [];
    const matchedPid = pData.find((p) => getProjectName(p) === (initial["Project Name"] || ""));
    if (matchedPid) {
      setProjectId(getPid(matchedPid));
    } else {
      // Fallback: try to use any Project ID-like field in the initial row
      setProjectId(initial["Project ID"] || initial["Project_Id"] || "");
    }
    setName(initial["Activity"] || "");
    setUnit(initial["Unit"] || "");
    setQty(String(initial["Planned Qty"] || ""));
    setStart(initial["Planned Start"] || "");
    setEnd(initial["Planned End"] || "");
    setClientRate(String(initial["Client Rate"] || ""));
    setEditing(true);
    setOpen(true);
  }, [initial, projects.data]);

  const onUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!appsScriptConfigured()) { toast.error("Submission URL not configured"); return; }
    if (!projectId || !name || !qty) { toast.error("Please fill all required fields"); return; }
    setSubmitting(true);
    try {
      const payload: Record<string, string | number> = {
        "Project Name": selectedProjectName,
        "Activity ID": initial?.["Activity ID"] || "",
        Activity: name,
        Unit: unit,
        "Planned Qty": Number(qty),
        "Planned Start": start,
        "Planned End": end,
        "Actual Start": initial?.["Actual Start"] || "",
        "Actual End": initial?.["Actual End"] || "",
        "Client Rate": clientRate ? Number(clientRate) : 0,
        "Earned Value": initial?.["Earned Value"] || 0,
        "Weight %": initial?.["Weight %"] || 0,
        "Total Completed": initial?.["Total Completed"] || 0,
        Progress: initial?.["Progress"] || 0,
        Status: initial?.["Status"] || "Not Started",
        "Delay Days": initial?.["Delay Days"] || 0,
        "Risk Status": initial?.["Risk Status"] || "",
      };

      await updateActivity(payload, initial?.["Activity ID"] || undefined);
      toast.success("Activity updated");
      reset();
      setOpen(false);
      controlledOnOpenChange?.(false);
      onSaved?.();
      await qc.invalidateQueries({ queryKey: ["activities"] });
    } catch (err) {
      toast.error((err as Error).message || "Failed, please retry");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); controlledOnOpenChange?.(v); }}>
      <DialogTrigger asChild>
        {!initial && (
          <Button size="sm" variant="secondary" className="w-full justify-start gap-2">
            <Plus className="h-4 w-4" /> <span>New Activity</span>
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Activity" : "New Activity"}</DialogTitle>
          {!editing && <DialogDescription>Next ID: <span className="font-mono">{nextId}</span></DialogDescription>}
        </DialogHeader>
        <form onSubmit={editing ? onUpdate : onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Project *</Label>
            <Select value={projectId} onValueChange={setProjectId}>
              <SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger>
              <SelectContent>
                {(projects.data ?? []).map((p) => {
                  const id = getPid(p);
                  if (!id) return null;
                  const pname = getProjectName(p) || id;
                  return <SelectItem key={id} value={id}>{pname} ({id})</SelectItem>;
                })}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Activity Name *</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
             <Label>Unit *</Label>

              <Select value={unit} onValueChange={setUnit}>
                <SelectTrigger>
                  <SelectValue placeholder="Select Unit" />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem value="Nos">Nos</SelectItem>
                  <SelectItem value="m">m</SelectItem>
                  <SelectItem value="m²">m²</SelectItem>
                  <SelectItem value="m³">m³</SelectItem>
                  <SelectItem value="Kg">Kg</SelectItem>
                  <SelectItem value="Ton">Ton</SelectItem>
                  <SelectItem value="Ltr">Ltr</SelectItem>
                  <SelectItem value="Sq.ft">Sq.ft</SelectItem>
                  <SelectItem value="Cu.ft">Cu.ft</SelectItem>
                  <SelectItem value="Rmt">Rmt</SelectItem>
                  <SelectItem value="Day">Day</SelectItem>
                  <SelectItem value="Job">Job</SelectItem>
                  <SelectItem value="Set">Set</SelectItem>
                  <SelectItem value="Lot">Lot</SelectItem>
                  <SelectItem value="Bag">Bag</SelectItem>
                  <SelectItem value="Cum">Cum</SelectItem>
                  <SelectItem value="Sqm">Sqm</SelectItem>
                  <SelectItem value="Rft">Rft</SelectItem>
                  <SelectItem value="Hr">Hr</SelectItem>
                  <SelectItem value="Month">Month</SelectItem>
                </SelectContent>
              </Select>

            </div>
            <div className="space-y-1.5">
              <Label>Planned Qty *</Label>
              <Input type="number" min="0" step="any" value={qty} onChange={(e) => setQty(e.target.value)} required />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Client Rate</Label>
              <Input type="number" min="0" step="any" value={clientRate} onChange={(e) => setClientRate(e.target.value)} />
            </div>
            <div />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Planned Start</Label>
              <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Planned End</Label>
              <Input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={submitting}>{submitting ? (editing ? "Saving…" : "Saving…") : (editing ? "Update Activity" : "Save Activity")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
