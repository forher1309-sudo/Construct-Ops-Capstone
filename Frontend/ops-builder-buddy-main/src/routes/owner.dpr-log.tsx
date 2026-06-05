import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { readSheet, sheetsConfigured } from "@/lib/sheets";
import { DataTable } from "@/components/DataTable";
import { PageHeader } from "@/components/PageHeader";

const COLUMNS = [
  "DPR ID",
  "Date",
  "Project ID",
  "Project Name",
  "Activity",
  "Work Done Today",
  "Unit",
  "Manpower",
  "Remarks",
  "Logged By",
];

export const Route = createFileRoute("/owner/dpr-log")({
  component: DprLog,
});

function DprLog() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["dpr-list"],
    queryFn: () => readSheet("DPR List"),
    enabled: sheetsConfigured(),
  });

  return (
    <div>
      <PageHeader title="DPR Log" subtitle="All daily progress report submissions." />
      {!sheetsConfigured() && <p className="text-sm text-muted-foreground">Configure Google Sheets credentials in <code>.env</code>.</p>}
      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {error && <p className="text-sm text-destructive">{(error as Error).message}</p>}
      {data && <DataTable rows={data} columns={COLUMNS} empty="No DPR submissions yet." />}
    </div>
  );
}
