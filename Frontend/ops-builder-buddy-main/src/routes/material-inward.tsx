import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ExternalLink, Pencil } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DataTable } from "@/components/DataTable";
import { useAuth } from "@/lib/auth";
import { navItemsFor, sidebarLabelFor } from "@/lib/nav";
import { readSheet, sheetsConfigured, appsScriptConfigured, type SheetRow } from "@/lib/sheets";
import { postRow, patchMaterialInward } from "@/lib/sheets-write";
import { uploadChallanImage } from "@/lib/upload";
import { properCase } from "@/lib/calc";

export const Route = createFileRoute("/material-inward")({
  component: MaterialInwardPage,
});

const MATERIALS = ["Bricks", "Cement", "Sand", "Aggregate", "Crush Sand"];
const UNITS = ["CUM", "Brass", "Nos", "Kg", "Ton"];

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function MaterialInwardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  useEffect(() => { if (!user) navigate({ to: "/login" }); }, [user, navigate]);
  if (!user) return null;

  return (
    <DashboardShell items={navItemsFor(user.role)} label={sidebarLabelFor(user.role)}>
      <MaterialInwardView />
    </DashboardShell>
  );
}

function MaterialInwardView() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const isSupervisor = user?.role === "supervisor";

  const projects = useQuery({ queryKey: ["projects"], queryFn: () => readSheet("Project List"), enabled: sheetsConfigured() });
  const inward = useQuery({
    queryKey: ["material-inward"],
    queryFn: () => readSheet("Material_Inward"),
    enabled: sheetsConfigured(),
    staleTime: 0,
    refetchOnMount: "always",
  });

  const [projectId, setProjectId] = useState("");
  const [material, setMaterial] = useState("");
  const [entryDate, setEntryDate] = useState(todayStr());
  const [challanDate, setChallanDate] = useState(todayStr());
  const [challanNo, setChallanNo] = useState("");
  const [challanFile, setChallanFile] = useState<File | null>(null);
  const [qty, setQty] = useState("");
  const [unit, setUnit] = useState("");
  const [rate, setRate] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // filters
  const [fProject, setFProject] = useState("all");
  const [fMaterial, setFMaterial] = useState("all");
  const [fFrom, setFFrom] = useState("");
  const [fTo, setFTo] = useState("");

  const projectOptions = useMemo(
    () => (projects.data ?? [])
      .map((p) => ({ id: String(p["Project ID"] || p["Project_ID"] || p["ProjectId"] || p["Project Id"] || ""), name: String(p["Project Name"] || p["Project_Name"] || p["ProjectName"] || "") }))
      // Only include projects that have an ID to enforce clean data for new entries
      .filter((p) => p.id && p.id.trim()),
    [projects.data],
  );

  const projectName = useMemo(
    () => projectOptions.find((p) => p.id === projectId)?.name ?? "",
    [projectOptions, projectId],
  );

  const entryId = useMemo(() => {
    // Format: INW-YYYYMMDD-XXX
    const y = entryDate.slice(0, 4);
    const m = entryDate.slice(5, 7);
    const d = entryDate.slice(8, 10);
    const ymd = `${y}${m}${d}`;

    const rows = inward.data ?? [];
    const nextNumber = rows.length + 1;

    return `INW-${ymd}-${String(nextNumber).padStart(3, "0")}`;
  }, [inward.data, entryDate]);

  const reset = () => {
    setProjectId(""); setMaterial(""); setEntryDate(todayStr()); setChallanDate(todayStr());
    setChallanNo(""); setChallanFile(null); setQty(""); setUnit(""); setRate("");
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!appsScriptConfigured()) { toast.error("Submission URL not configured"); return; }
    // Strict validation for new records
    if (!projectId || !projectId.trim()) {
      toast.error("Please select a valid project."); return;
    }
    if (!material || !entryDate || !challanDate || !challanNo || !qty || !unit) {
      toast.error("Please fill all required fields"); return;
    }
    if (Number(qty) <= 0) { toast.error("Quantity must be positive"); return; }
    setSubmitting(true);
    try {
      let challanUrl = "";
      if (challanFile) {
        challanUrl = await uploadChallanImage(challanFile);
      }
      const qtyNum = Number(qty);
      const rateNum = isSupervisor ? 0 : (rate ? Number(rate) : 0);
      const total = qtyNum * rateNum;

      // For new records, do not allow missing Project_ID
      const finalProjectId = projectId;

      const payload = {
        // include both legacy header keys and clean camelCase keys
        Entry_ID: entryId,
        entryId,
        Project_ID: finalProjectId,
        projectId: finalProjectId,
        Project_Name: projectName,
        projectName: projectName,
        Material_Name: material,
        materialName: material,
        Entry_Date: entryDate,
        entryDate: entryDate,
        Challan_Date: challanDate,
        Challan_Number: challanNo,
        challanNo: challanNo,
        Challan_Image_URL: challanUrl,
        Quantity: qtyNum,
        quantity: qtyNum,
        Unit: unit,
        unit: unit,
        Rate_Per_Unit: rateNum,
        Total_Amount: total,
        Submitted_By: user?.name ?? "",
        Submission_Timestamp: new Date().toISOString(),
      };

      console.debug("Material Inward payload (clean):", payload);

      // Block writes without projectId as final guard
      if (!payload.projectId) throw new Error("Project ID missing");

      await postRow("Material_Inward", payload);
      toast.success("Material entry added");
      reset();
      await qc.invalidateQueries({ queryKey: ["material-inward"] });
    } catch (err) {
      toast.error((err as Error).message || "Failed, please retry");
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = useMemo(() => {
    let rows = inward.data ?? [];
    if (fProject !== "all") rows = rows.filter((r) => (r["Project_ID"] || r["Project ID"]) === fProject);
    if (fMaterial !== "all") rows = rows.filter((r) => (r["Material_Name"] || r["Material Name"]) === fMaterial);
    if (fFrom) rows = rows.filter((r) => (r["Entry_Date"] || r["Entry Date"] || "") >= fFrom);
    if (fTo) rows = rows.filter((r) => (r["Entry_Date"] || r["Entry Date"] || "") <= fTo);
    return rows;
  }, [inward.data, fProject, fMaterial, fFrom, fTo]);

  const canEdit = user?.role === "owner" || user?.role === "supervisor";
  const [editRow, setEditRow] = useState<SheetRow | null>(null);

  const baseCols = ["Entry Date", "Material Name", "Challan No", "Challan", "Quantity", "Unit"];
  const projectCol = ["Project"];
  const moneyCols = isSupervisor ? [] : ["Rate per Unit", "Total Amount"];
  const cols = [
    ...baseCols.slice(0, 1),
    ...projectCol,
    ...baseCols.slice(1),
    ...moneyCols,
    "Submitted By",
    ...(canEdit ? ["Actions"] : []),
  ];

  const get = (row: SheetRow, ...keys: string[]) => {
    for (const k of keys) if (row[k]) return row[k];
    return "";
  };

  const renderCell = (row: SheetRow, col: string) => {
    switch (col) {
  case "Project": return get(row, "Project_Name", "Project Name", "ProjectName", "Project_ID", "Project ID");
      case "Entry Date": return get(row, "Entry_Date", "Entry Date");
      case "Material Name": return properCase(get(row, "Material_Name", "Material Name"));
      case "Challan No": return get(row, "Challan_Number", "Challan Number", "Challan No");
      case "Challan": {
        const url = get(row, "Challan_Image_URL", "Challan Image URL");
        if (!url) return <span className="text-muted-foreground text-xs">—</span>;
        return (
          <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
            View Challan <ExternalLink className="h-3 w-3" />
          </a>
        );
      }
      case "Quantity": return get(row, "Quantity");
      case "Unit": return get(row, "Unit");
      case "Rate per Unit": return get(row, "Rate_Per_Unit", "Rate per Unit");
      case "Total Amount": {
        const rate = Number(get(row, "Rate_Per_Unit", "Rate per Unit")) || 0;
        const qty = Number(get(row, "Quantity")) || 0;
        const stored = Number(get(row, "Total_Amount", "Total Amount")) || 0;
        return stored > 0 ? stored : qty * rate;
      }

      case "Submitted By": return get(row, "Submitted_By", "Submitted By");
      case "Actions":
        return (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setEditRow(row)}
            className="h-7 px-2"
          >
            <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
          </Button>
        );
      default: return row[col] ?? "";
    }
  };

  return (
    <div>
      <PageHeader title="Material Inward" subtitle="Record incoming materials by project." />

      <form onSubmit={onSubmit} className="rounded-lg border bg-card p-6 max-w-4xl space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Entry ID">
            <Input value={entryId} readOnly className="bg-muted" />
          </Field>
          <Field label="Project *">
            <Select value={projectId} onValueChange={setProjectId}>
              <SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger>
              <SelectContent>
                {projectOptions.length === 0 && <div className="px-2 py-1.5 text-xs text-muted-foreground">No projects</div>}
                {projectOptions.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>

          <Field label="Material Name *">
            <Select value={material} onValueChange={setMaterial}>
              <SelectTrigger><SelectValue placeholder="Select material" /></SelectTrigger>
              <SelectContent>
                {MATERIALS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Entry Date *">
            <Input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} required />
          </Field>

          <Field label="Challan Date *">
            <Input type="date" value={challanDate} onChange={(e) => setChallanDate(e.target.value)} required />
          </Field>
          <Field label="Challan Number *">
            <Input value={challanNo} onChange={(e) => setChallanNo(e.target.value)} required />
          </Field>

          <Field label="Challan Image">
            <Input type="file" accept="image/*" onChange={(e) => setChallanFile(e.target.files?.[0] ?? null)} />
          </Field>
          <Field label="Quantity *">
            <Input type="number" min="0" step="any" value={qty} onChange={(e) => setQty(e.target.value)} required />
          </Field>

          <Field label="Unit *">
            <Select value={unit} onValueChange={setUnit}>
              <SelectTrigger><SelectValue placeholder="Select unit" /></SelectTrigger>
              <SelectContent>
                {UNITS.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          {!isSupervisor && (
            <Field label="Rate per Unit">
              <Input type="number" min="0" step="any" value={rate} onChange={(e) => setRate(e.target.value)} />
            </Field>
          )}
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={submitting} className="min-w-32">
            {submitting ? "Submitting…" : "Add Entry"}
          </Button>
        </div>
      </form>

      <div className="mt-10">
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <div className="space-y-1.5 min-w-[180px]">
            <Label className="text-xs">Project</Label>
            <Select value={fProject} onValueChange={setFProject}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All projects</SelectItem>
                {projectOptions.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 min-w-[160px]">
            <Label className="text-xs">Material</Label>
            <Select value={fMaterial} onValueChange={setFMaterial}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All materials</SelectItem>
                {MATERIALS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">From</Label>
            <Input type="date" value={fFrom} onChange={(e) => setFFrom(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">To</Label>
            <Input type="date" value={fTo} onChange={(e) => setFTo(e.target.value)} />
          </div>
          <Button variant="outline" type="button" onClick={() => { setFProject("all"); setFMaterial("all"); setFFrom(""); setFTo(""); }}>
            Reset
          </Button>
        </div>

        {!sheetsConfigured() && <p className="text-sm text-muted-foreground">Configure Google Sheets in <code>.env</code>.</p>}
        {inward.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {inward.error && <p className="text-sm text-destructive">{(inward.error as Error).message}</p>}
        {inward.data && (
          <DataTable rows={filtered} columns={cols} renderCell={renderCell} empty="No material entries yet." />
        )}
      </div>

      <EditInwardDialog
        row={editRow}
        onClose={() => setEditRow(null)}
        onSaved={async () => {
          setEditRow(null);
          await qc.invalidateQueries({ queryKey: ["material-inward"] });
        }}
        updatedBy={user?.name ?? ""}
      />
    </div>
  );
}

function EditInwardDialog({
  row,
  onClose,
  onSaved,
  updatedBy,
}: {
  row: SheetRow | null;
  onClose: () => void;
  onSaved: () => void;
  updatedBy: string;
}) {
  const open = !!row;
  const qty = Number(row?.["Quantity"] ?? 0) || 0;
  const initialRate = String(row?.["Rate_Per_Unit"] ?? row?.["Rate per Unit"] ?? "");
  const initialChallan = String(row?.["Challan_Number"] ?? row?.["Challan Number"] ?? row?.["Challan No"] ?? "");
  const initialChallanUrl = String(row?.["Challan_Image_URL"] ?? row?.["Challan Image URL"] ?? "");

  const [rate, setRate] = useState(initialRate);
  const [challanNo, setChallanNo] = useState(initialChallan);
  const [challanFile, setChallanFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!row) return;
    setRate(String(row["Rate_Per_Unit"] ?? row["Rate per Unit"] ?? ""));
    setChallanNo(String(row["Challan_Number"] ?? row["Challan Number"] ?? row["Challan No"] ?? ""));
    setChallanFile(null);
  }, [row]);

  const rateNum = rate === "" ? 0 : Number(rate);
  const total = rate === "" || !isFinite(rateNum) ? 0 : qty * rateNum;

  const handleSave = async () => {
    if (!row) return;
    const entryId = String(row["Entry_ID"] ?? row["Entry Id"] ?? row["Entry ID"] ?? "");
    if (!entryId) { toast.error("Missing Entry ID"); return; }
    setSaving(true);
    try {
      let challanUrl = initialChallanUrl;
      if (challanFile) {
        challanUrl = await uploadChallanImage(challanFile);
      }
      const fields: Record<string, string | number> = {
        Rate_Per_Unit: rateNum,
        Total_Amount: total,
        Challan_Number: challanNo,
        Last_Updated_By: updatedBy,
        Last_Updated_Date: new Date().toISOString(),
      };
      if (challanFile) fields.Challan_Image_URL = challanUrl;
      await patchMaterialInward(entryId, fields);
      toast.success("Entry updated");
      onSaved();
    } catch (err) {
      toast.error((err as Error).message || "Failed to update");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit Material Inward</DialogTitle>
        </DialogHeader>
        {row && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <ReadField label="Entry ID" value={String(row["Entry_ID"] ?? "")} />
              <ReadField label="Entry Date" value={String(row["Entry_Date"] ?? row["Entry Date"] ?? "")} />
              <ReadField label="Project" value={String(row["Project_Name"] ?? row["Project Name"] ?? row["Project_ID"] ?? "")} />
              <ReadField label="Material" value={String(row["Material_Name"] ?? row["Material Name"] ?? "")} />
              <ReadField label="Quantity" value={String(qty)} />
              <ReadField label="Unit" value={String(row["Unit"] ?? "")} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Rate per Unit">
                <Input
                  type="number"
                  min="0"
                  step="any"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                />
              </Field>
              <Field label="Total Amount">
                <Input value={String(total)} readOnly className="bg-muted" />
              </Field>
              <Field label="Challan No">
                <Input value={challanNo} onChange={(e) => setChallanNo(e.target.value)} />
              </Field>
              <Field label="Challan Upload">
                <Input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setChallanFile(e.target.files?.[0] ?? null)}
                />
              </Field>
            </div>

            {initialChallanUrl && !challanFile && (
              <a href={initialChallanUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
                Current challan <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? "Saving…" : "Save Changes"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReadField({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-0.5">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-medium">{value || "—"}</div>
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
