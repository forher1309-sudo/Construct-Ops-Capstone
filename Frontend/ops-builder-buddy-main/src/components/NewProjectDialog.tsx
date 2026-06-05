import { useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { readSheet, sheetsConfigured, appsScriptConfigured } from "@/lib/sheets";
import { postRow } from "@/lib/sheets-write";

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function NewProjectDialog() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [client, setClient] = useState("");
  const [location, setLocation] = useState("");
  const [start, setStart] = useState(todayStr());
  const [delivery, setDelivery] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const projects = useQuery({
    queryKey: ["projects"],
    queryFn: () => readSheet("Project List"),
    enabled: sheetsConfigured() && open,
  });

  const nextId = useMemo(() => {
    const n = (projects.data?.length ?? 0) + 1;
    return `PRJ-${String(n).padStart(3, "0")}`;
  }, [projects.data]);

  const reset = () => {
    setProjectName(""); setClient(""); setLocation(""); setStart(todayStr()); setDelivery("");
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!appsScriptConfigured()) { toast.error("Submission URL not configured"); return; }
    if (!projectName || !client || !location || !start) { toast.error("Please fill all required fields"); return; }
    setSubmitting(true);
    try {
      await postRow("Project List", {
        Project_ID: nextId,
        Project_Name: projectName,
        Client_Name: client,
        Site_Location: location,
        Start_Date: start,
        Delivery_Date: delivery,
      });
      toast.success("Project added successfully");
      reset();
      setOpen(false);
      await qc.invalidateQueries({ queryKey: ["projects"] });
    } catch (err) {
      toast.error((err as Error).message || "Failed, please retry");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="secondary" className="w-full justify-start gap-2">
          <Plus className="h-4 w-4" /> <span>New Project</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New Project</DialogTitle>
          <DialogDescription>Next ID: <span className="font-mono">{nextId}</span></DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Project Name *</Label>
            <Input value={projectName} onChange={(e) => setProjectName(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label>Client Name *</Label>
            <Input value={client} onChange={(e) => setClient(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label>Site Location *</Label>
            <Input value={location} onChange={(e) => setLocation(e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Start Date *</Label>
              <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label>Delivery Date</Label>
              <Input type="date" value={delivery} onChange={(e) => setDelivery(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={submitting}>{submitting ? "Saving…" : "Save Project"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
