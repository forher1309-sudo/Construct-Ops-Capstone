import React, { useMemo, useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/DataTable";
import type { SheetRow } from "@/lib/sheets";
import { updateMaterialEntry, deleteMaterialEntry } from "@/lib/sheets-write";
import type { InventorySummary, MaterialInward, MaterialOutward } from "@/lib/inventory";
import { fmtQty, toNum, properCase } from "@/lib/calc";
import { toast } from "sonner";

export function InventoryDetailModal({
  open,
  summary,
  onOpenChange,
  inwardRows,
  outwardRows,
  onRefresh,
}: {
  open: boolean;
  summary: InventorySummary | null;
  onOpenChange: (v: boolean) => void;
  inwardRows: SheetRow[];
  outwardRows: SheetRow[];
  onRefresh: () => void;
}) {
  const [editingEntry, setEditingEntry] = useState<null | { tab: string; row: SheetRow }>(null);
  const [formState, setFormState] = useState<Record<string, any>>({});
  const [isSaving, setIsSaving] = useState(false);

  const inward = useMemo(() => {
  if (!summary) return [] as SheetRow[];

  return (inwardRows ?? []).filter((r) => {
    const pid = String(r["Project_ID"] || r["Project ID"] || "").trim();

    const pname = String(
      r["Project_Name"] || r["Project Name"] || ""
    ).trim();

    const mat = String(
      r["Material_Name"] || r["Material Name"] || ""
    ).trim().toLowerCase();

    const unit = String(
      r["Unit"] || ""
    ).trim().toLowerCase();

    return (
      (pid === summary.projectId || pname === summary.projectName) &&
      mat === String(summary.material).trim().toLowerCase() &&
      unit === String(summary.unit).trim().toLowerCase()
    );
  });
}, [summary, inwardRows]);

const outward = useMemo(() => {
  if (!summary) return [] as SheetRow[];

  return (outwardRows ?? []).filter((r) => {
    const pid = String(r["Project_ID"] || r["Project ID"] || "").trim();

    const pname = String(
      r["Project_Name"] || r["Project Name"] || ""
    ).trim();

    const mat = String(
      r["Material_Name"] || r["Material Name"] || ""
    ).trim().toLowerCase();

    const unit = String(
      r["Unit"] || ""
    ).trim().toLowerCase();

    return (
      (pid === summary.projectId || pname === summary.projectName) &&
      mat === String(summary.material).trim().toLowerCase() &&
      unit === String(summary.unit).trim().toLowerCase()
    );
  });
}, [summary, outwardRows]);

  const onDelete = async (tab: string, id: string) => {
    if (!confirm("Delete this entry?")) return;
    try {
      await deleteMaterialEntry(tab, id);
      toast.success("Deleted");
      onRefresh();
    } catch (err) {
      toast.error((err as Error).message || "Failed to delete");
    }
  };

  useEffect(() => {
    if (!editingEntry) return setFormState({});
    // Initialize form state from the row
    const r = editingEntry.row;
  console.debug("Editing row raw:", r);
    setFormState({
  Entry_ID: r["Entry_ID"] || r["Entry Id"] || r["Entry Id"] || "",
  Project_ID: r["Project_ID"] || r["Project Id"] || r["Project ID"] || r["Project_Name"] || r["Project Name"] || "",
      Material_Name: r["Material_Name"] || r["Material Name"] || "",
      Quantity: r["Quantity"] || "",
      Unit: r["Unit"] || "",
      Challan_Number: r["Challan_Number"] || r["Challan No"] || r["Challan No"] || "",
      Vendor: r["Vendor"] || "",
      Entry_Date: r["Entry_Date"] || r["Entry Date"] || "",
      Remarks: r["Remarks"] || "",
      Used_For: r["Used_For"] || r["Used For"] || "",
    });
  }, [editingEntry]);

  const handleSave = async () => {
    if (!editingEntry) return;
    setIsSaving(true);
    try {
      const tab = editingEntry.tab;
      const originalEntryId = editingEntry.row["Entry_ID"] || editingEntry.row["Entry Id"];

      // Build payload matching Apps Script expectations
      const entryPayload: Record<string, any> = {};
      if (tab === "Material_Inward") {
        entryPayload.Entry_ID = formState.Entry_ID;
        entryPayload.Project_ID = formState.Project_ID;
        entryPayload.Material_Name = formState.Material_Name;
        entryPayload.Quantity = formState.Quantity;
        entryPayload.Unit = formState.Unit;
        entryPayload.Challan_Number = formState.Challan_Number;
        entryPayload.Vendor = formState.Vendor;
        entryPayload.Entry_Date = formState.Entry_Date;
        entryPayload.Remarks = formState.Remarks;
      } else {
        entryPayload.Entry_ID = formState.Entry_ID;
        entryPayload.Project_ID = formState.Project_ID;
        entryPayload.Material_Name = formState.Material_Name;
        entryPayload.Quantity = formState.Quantity;
        entryPayload.Unit = formState.Unit;
        entryPayload.Used_For = formState.Used_For;
        entryPayload.Entry_Date = formState.Entry_Date;
        entryPayload.Remarks = formState.Remarks;
      }

      await updateMaterialEntry(editingEntry.tab, entryPayload, originalEntryId);
      toast.success("Updated entry");
      setEditingEntry(null);
      onRefresh();
    } catch (err) {
      toast.error((err as Error).message || "Failed to update");
    } finally {
      setIsSaving(false);
    }
  };

  // minimal renderers for the two tables
  const inwardCols = ["Entry Date", "Quantity", "Unit", "Challan No", "Vendor", "Remarks", "Actions"];
  const outwardCols = ["Entry Date", "Quantity", "Unit", "Used For", "Remarks", "Actions"];

  const renderInwardCell = (row: SheetRow, col: string) => {
    switch (col) {
      case "Entry Date": return row["Entry_Date"] || row["Entry Date"] || "";
      case "Quantity": return fmtQty(toNum(row["Quantity"]));
      case "Unit": return row["Unit"] || "";
      case "Challan No": return row["Challan_Number"] || row["Challan No"] || "";
      case "Vendor": return row["Vendor"] || "";
      case "Remarks": return row["Remarks"] || "";
      case "Actions": return (
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={() => setEditingEntry({ tab: "Material_Inward", row })}>Edit</Button>
          <Button size="sm" variant="destructive" onClick={() => onDelete("Material_Inward", row["Entry_ID"] || row["Entry Id"])}>Delete</Button>
        </div>
      );
      default: return row[col] ?? "";
    }
  };

  const renderOutwardCell = (row: SheetRow, col: string) => {
    switch (col) {
      case "Entry Date": return row["Entry_Date"] || row["Entry Date"] || "";
      case "Quantity": return fmtQty(toNum(row["Quantity"]));
      case "Unit": return row["Unit"] || "";
      case "Used For": return row["Used_For"] || row["Used For"] || "";
      case "Remarks": return row["Remarks"] || "";
      case "Actions": return (
        <div className="flex gap-2">
          <Button size="sm" variant="ghost" onClick={() => setEditingEntry({ tab: "Material_Outward", row })}>Edit</Button>
          <Button size="sm" variant="destructive" onClick={() => onDelete("Material_Outward", row["Entry_ID"] || row["Entry Id"])}>Delete</Button>
        </div>
      );
      default: return row[col] ?? "";
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>{summary ? `${properCase(summary.material)} — ${summary.projectName || summary.projectId}` : "Inventory"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm text-muted-foreground">Current Stock</div>
              <div className="text-2xl font-semibold tabular-nums">{summary ? fmtQty(summary.availableStock) : "0"}</div>
            </div>
            <div />
          </div>
          {editingEntry ? (
            <div className="p-4 border rounded-md bg-muted">
              <div className="flex items-center justify-between mb-2">
                <div className="font-medium">Editing {editingEntry.tab === 'Material_Inward' ? 'Inward' : 'Outward'} Entry</div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setEditingEntry(null)}>Cancel</Button>
                  <Button size="sm" onClick={handleSave} disabled={isSaving}>{isSaving ? 'Saving...' : 'Save'}</Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col">
                  <span className="text-xs text-muted-foreground">Entry ID</span>
                  <input value={formState.Entry_ID || ''} onChange={(e) => setFormState(s => ({ ...s, Entry_ID: e.target.value }))} className="input" />
                </label>

                <label className="flex flex-col">
                  <span className="text-xs text-muted-foreground">Project ID</span>
                  <input value={formState.Project_ID || ''} onChange={(e) => setFormState(s => ({ ...s, Project_ID: e.target.value }))} className="input" />
                </label>

                <label className="flex flex-col">
                  <span className="text-xs text-muted-foreground">Material</span>
                  <input value={formState.Material_Name || ''} onChange={(e) => setFormState(s => ({ ...s, Material_Name: e.target.value }))} className="input" />
                </label>

                <label className="flex flex-col">
                  <span className="text-xs text-muted-foreground">Quantity</span>
                  <input value={formState.Quantity || ''} onChange={(e) => setFormState(s => ({ ...s, Quantity: e.target.value }))} className="input" />
                </label>

                <label className="flex flex-col">
                  <span className="text-xs text-muted-foreground">Unit</span>
                  <input value={formState.Unit || ''} onChange={(e) => setFormState(s => ({ ...s, Unit: e.target.value }))} className="input" />
                </label>

                {editingEntry.tab === 'Material_Inward' ? (
                  <>
                    <label className="flex flex-col">
                      <span className="text-xs text-muted-foreground">Challan No</span>
                      <input value={formState.Challan_Number || ''} onChange={(e) => setFormState(s => ({ ...s, Challan_Number: e.target.value }))} className="input" />
                    </label>

                    <label className="flex flex-col">
                      <span className="text-xs text-muted-foreground">Vendor</span>
                      <input value={formState.Vendor || ''} onChange={(e) => setFormState(s => ({ ...s, Vendor: e.target.value }))} className="input" />
                    </label>
                  </>
                ) : (
                  <label className="flex flex-col">
                    <span className="text-xs text-muted-foreground">Used For</span>
                    <input value={formState.Used_For || formState.UsedFor || ''} onChange={(e) => setFormState(s => ({ ...s, Used_For: e.target.value }))} className="input" />
                  </label>
                )}

                <label className="flex flex-col col-span-2">
                  <span className="text-xs text-muted-foreground">Entry Date</span>
                  <input value={formState.Entry_Date || ''} onChange={(e) => setFormState(s => ({ ...s, Entry_Date: e.target.value }))} className="input" />
                </label>

                <label className="flex flex-col col-span-2">
                  <span className="text-xs text-muted-foreground">Remarks</span>
                  <input value={formState.Remarks || ''} onChange={(e) => setFormState(s => ({ ...s, Remarks: e.target.value }))} className="input" />
                </label>
              </div>
            </div>
          ) : null}

          <Tabs defaultValue="inward">
            <TabsList>
              <TabsTrigger value="inward">Inward History</TabsTrigger>
              <TabsTrigger value="outward">Outward History</TabsTrigger>
            </TabsList>

            <TabsContent value="inward">
              <DataTable rows={inward} columns={inwardCols} renderCell={renderInwardCell} empty="No inward records." />
            </TabsContent>

            <TabsContent value="outward">
              <DataTable rows={outward} columns={outwardCols} renderCell={renderOutwardCell} empty="No outward records." />
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default InventoryDetailModal;
