import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Sparkles, Loader2, Save, Share2, Download, RefreshCw, Calendar as CalIcon,
  MessageCircle, Mail, Link as LinkIcon, ChevronDown, AlertTriangle,
} from "lucide-react";
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis,
  Tooltip, CartesianGrid, ResponsiveContainer, Legend,
} from "recharts";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { readSheet, sheetsConfigured } from "@/lib/sheets";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/owner/ai-reporting")({
  component: AIReporting,
});

const WEBHOOK = import.meta.env.VITE_N8N_REPORT_WEBHOOK as string | undefined;

type ReportType = "full" | "7" | "15" | "30" | "custom";

type AIReport = {
  executiveSummary?: string;
  workCompleted?: string;
  pendingActivities?: string;
  delays?: string;
  materialAnalysis?: string;
  financialSummary?: string;
  risks?: string;
  recommendedActions?: string;
  completionForecast?: string;
  healthScore?: number;
  charts?: {
    progressTrend?: { date: string; value: number }[];
    materialUsage?: { name: string; value: number }[];
    completedVsPending?: { name: string; value: number }[];
  };
  [k: string]: unknown;
};

function parseDate(s?: string): Date | null {
  if (!s) return null;
  const d = new Date(s);
  if (!isNaN(d.getTime())) return d;
  // try dd/mm/yyyy or dd-mm-yyyy
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (m) {
    const yyyy = m[3].length === 2 ? `20${m[3]}` : m[3];
    const d2 = new Date(`${yyyy}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`);
    if (!isNaN(d2.getTime())) return d2;
  }
  return null;
}

function toISO(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function AIReporting() {
  const { user } = useAuth();

  const projectsQ = useQuery({
    queryKey: ["projects"],
    queryFn: () => readSheet("Project List"),
    enabled: sheetsConfigured(),
  });
  const dprsQ = useQuery({
    queryKey: ["dpr-list"],
    queryFn: () => readSheet("DPR List"),
    enabled: sheetsConfigured(),
  });
  const activitiesQ = useQuery({
    queryKey: ["activities"],
    queryFn: () => readSheet("Activity List"),
    enabled: sheetsConfigured(),
  });
  const inwardQ = useQuery({
  queryKey: ["material-inward"],
  queryFn: () => readSheet("Material_Inward"),
  enabled: sheetsConfigured(),
});

const outwardQ = useQuery({
  queryKey: ["material-outward"],
  queryFn: () => readSheet("Material_Outward"),
  enabled: sheetsConfigured(),
});

  const [projectId, setProjectId] = useState<string>("");
  const [reportType, setReportType] = useState<ReportType>("full");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  const projects = projectsQ.data ?? [];
  const selectedProject = useMemo(
    () => projects.find((p) => (p["Project_ID"] || p["Project ID"]) === projectId),
    [projects, projectId],
  );
  const projectName = selectedProject?.["Project_Name"] || selectedProject?.["Project Name"] || "";

  // DPRs for this project — match by Project Name (sheet stores it) OR Project_ID if present
  const projectDprs = useMemo(() => {
    if (!projectId) return [];
    const rows = dprsQ.data ?? [];
    return rows.filter((r) => {
      const pid = r["Project_ID"] || r["Project ID"];
      const pname = r["Project Name"] || r["Project_Name"];
      return (pid && pid === projectId) || (pname && pname === projectName);
    });
  }, [dprsQ.data, projectId, projectName]);

  const dprDates = useMemo(() => {
    return projectDprs
      .map((r) => parseDate(r["Date"]))
      .filter((d): d is Date => !!d)
      .sort((a, b) => a.getTime() - b.getTime());
  }, [projectDprs]);

  const firstDpr = dprDates[0];
  const lastDpr = dprDates[dprDates.length - 1];

  // Auto-set dates when project / report type changes
  useEffect(() => {
    if (!firstDpr || !lastDpr) {
      setStartDate("");
      setEndDate("");
      return;
    }
    if (reportType === "custom") return;
    const end = lastDpr;
    let start = firstDpr;
    if (reportType !== "full") {
      const days = Number(reportType);
      start = new Date(end);
      start.setDate(start.getDate() - days);
      if (start < firstDpr) start = firstDpr;
    }
    setStartDate(toISO(start));
    setEndDate(toISO(end));
  }, [projectId, reportType, firstDpr?.getTime(), lastDpr?.getTime()]);

  // Filtered DPRs within range
  const rangeDprs = useMemo(() => {
    if (!startDate || !endDate) return projectDprs;
    const s = new Date(startDate).getTime();
    const e = new Date(endDate).getTime() + 86400000 - 1;
    return projectDprs.filter((r) => {
      const d = parseDate(r["Date"]);
      return d && d.getTime() >= s && d.getTime() <= e;
    });
  }, [projectDprs, startDate, endDate]);

  // Activities for project + pending count
  const projectActivities = useMemo(() => {
    if (!projectId) return [];
    return (activitiesQ.data ?? []).filter((a) => {
      const pid = a["Project_ID"] || a["Project ID"];
      const pname = a["Project Name"] || a["Project_Name"];
      return (pid && pid === projectId) || (pname && pname === projectName);
    });

    
  }, [activitiesQ.data, projectId, projectName]);
  // Project Inward

  const projectInward = useMemo(() => {
    if (!projectId) return [];
    return (inwardQ.data ?? []).filter((r) => {
      const pid = r["Project_ID"] || r["Project ID"];
      const pname = r["Project_Name"] || r["Project Name"];
      return (pid && pid === projectId) || (pname && pname === projectName);
    });
  }, [inwardQ.data, projectId, projectName]);
  
  // Project Outward
  
  const projectOutward = useMemo(() => {
    if (!projectId) return [];
    return (outwardQ.data ?? []).filter((r) => {
      const pid = r["Project_ID"] || r["Project ID"];
    return pid === projectId;
  });
}, [outwardQ.data, projectId]);

  const pendingActivities = useMemo(
    () => projectActivities.filter((a) => {
      const s = (a["Status"] || "").toLowerCase();
      return s && s !== "completed" && s !== "done";
    }).length,
    [projectActivities],
  );

  const workingDays = useMemo(() => {
    const set = new Set(rangeDprs.map((r) => r["Date"]).filter(Boolean));
    return set.size;
  }, [rangeDprs]);

  // ===== AI report state =====
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<AIReport | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  async function generate() {
    if (!projectId) { toast.error("Select a project"); return; }
    if (!startDate || !endDate) { toast.error("Invalid date range"); return; }
    if (new Date(startDate) > new Date(endDate)) { toast.error("Start date is after end date"); return; }
    if (rangeDprs.length === 0) { toast.error("No DPR records in selected range"); return; }
    if (!WEBHOOK) { toast.error("Webhook not configured"); return; }

    setLoading(true);
    setErrorMsg(null);
    setReport(null);
    try {
      const res = await fetch(WEBHOOK, {
  method: "POST",
  headers: {
     "Content-Type": "text/plain",  // keep as text/plain - avoids preflight
    // Remove: "ngrok-skip-browser-warning": "true"  ← DELETE THIS LINE
  },
  body: JSON.stringify({
  projectId,
  projectName,
  reportType,
  startDate,
  endDate,
  dprs: rangeDprs,
  activities: projectActivities,
  inward: projectInward,
  outward: projectOutward,
}),

})

    if (!res.ok) throw new Error(`Webhook returned ${res.status}`);
    const text = await res.text();
    let data: any = {};
    try { data = text ? JSON.parse(text) : {}; } catch { data = { executiveSummary: text }; }
    // unwrap common n8n shapes
      if (Array.isArray(data) && data.length) data = data[0];
      if (data?.output) data = data.output;
      if (data?.report) data = data.report;
      setReport(data as AIReport);
      toast.success("Report generated");
    } catch (e) {
      const msg = (e as Error).message || "Failed to generate report";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function saveReport() {
    if (!report) return;
    if (!WEBHOOK) { toast.error("Webhook not configured"); return; }
    try {
      await fetch(WEBHOOK, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          projectId, projectName, reportType, startDate, endDate,
          generatedBy: user?.email ?? "",
          report,
        }),
      });
      toast.success("Report saved");
    } catch (e) {
      toast.error((e as Error).message || "Failed to save");
    }
  }

  async function downloadPDF() {
    if (!reportRef.current) return;
    try {
      const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
        import("html2canvas-pro"),
        import("jspdf"),
      ]);
      const canvas = await html2canvas(reportRef.current, { scale: 2, backgroundColor: "#ffffff" });
      const img = canvas.toDataURL("image/png");
      const pdf = new jsPDF("p", "mm", "a4");
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const imgH = (canvas.height * pageW) / canvas.width;
      let heightLeft = imgH;
      let position = 0;
      pdf.addImage(img, "PNG", 0, position, pageW, imgH);
      heightLeft -= pageH;
      while (heightLeft > 0) {
        position = heightLeft - imgH;
        pdf.addPage();
        pdf.addImage(img, "PNG", 0, position, pageW, imgH);
        heightLeft -= pageH;
      }
      pdf.save(`${projectName || "report"}-${startDate}-to-${endDate}.pdf`);
    } catch (e) {
      toast.error("Failed to build PDF: " + (e as Error).message);
    }
  }

  function shareWhatsApp() {
    const text = encodeURIComponent(`Project Report: ${projectName}\n${startDate} – ${endDate}\n\n${report?.executiveSummary ?? ""}`);
    window.open(`https://wa.me/?text=${text}`, "_blank");
  }
  function shareEmail() {
    const subject = encodeURIComponent(`Project Report: ${projectName}`);
    const body = encodeURIComponent(`${startDate} – ${endDate}\n\n${report?.executiveSummary ?? ""}`);
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  }
  function copyLink() {
    navigator.clipboard.writeText(window.location.href);
    toast.success("Link copied");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Project Reporting"
        subtitle="Generate AI-powered insights from your DPR data."
      />

      {/* Filters */}
      <Card>
        <CardHeader><CardTitle className="text-base">Filters</CardTitle></CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-4">
          <div className="space-y-1.5">
            <Label>Project</Label>
            <Select value={projectId} onValueChange={setProjectId}>
              <SelectTrigger><SelectValue placeholder="Select project" /></SelectTrigger>
              <SelectContent>
                {projects.map((p) => {
                  const id = p["Project_ID"] || p["Project ID"] || "";
                  const name = p["Project_Name"] || p["Project Name"] || id;
                  if (!id) return null;
                  return <SelectItem key={id} value={id}>{name}</SelectItem>;
                })}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Report Type</Label>
            <Select value={reportType} onValueChange={(v) => setReportType(v as ReportType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="full">Full Project</SelectItem>
                <SelectItem value="7">Last 7 Days</SelectItem>
                <SelectItem value="15">Last 15 Days</SelectItem>
                <SelectItem value="30">Last 30 Days</SelectItem>
                <SelectItem value="custom">Custom</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Start Date</Label>
            <Input type="date" value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              disabled={reportType !== "custom"} />
          </div>
          <div className="space-y-1.5">
            <Label>End Date</Label>
            <Input type="date" value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              disabled={reportType !== "custom"} />
          </div>
        </CardContent>
      </Card>

      {/* Summary cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <SummaryCard label="Total DPRs" value={rangeDprs.length} />
        <SummaryCard label="Project Start" value={firstDpr ? toISO(firstDpr) : "—"} />
        <SummaryCard label="Latest DPR" value={lastDpr ? toISO(lastDpr) : "—"} />
        <SummaryCard label="Working Days" value={workingDays} />
        <SummaryCard label="Pending Activities" value={pendingActivities} />
        <SummaryCard label="AI Health Score" value={report?.healthScore != null ? `${report.healthScore}/100` : "—"} />
      </div>

      {/* Generate */}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={generate} disabled={loading || !projectId} className="gap-2">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {loading ? "AI is generating report..." : "Generate AI Report"}
        </Button>
        {errorMsg && (
          <Button variant="outline" onClick={generate} className="gap-2">
            <RefreshCw className="h-4 w-4" /> Retry
          </Button>
        )}
        {errorMsg && (
          <span className="text-sm text-destructive flex items-center gap-1">
            <AlertTriangle className="h-4 w-4" /> {errorMsg}
          </span>
        )}
      </div>

      {/* Loading state */}
      {loading && (
        <Card><CardContent className="py-12 text-center text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
          AI is generating report...
        </CardContent></Card>
      )}

      {/* Report */}
      {report && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 justify-end">
            <Button variant="outline" size="sm" onClick={saveReport} className="gap-2"><Save className="h-4 w-4" /> Save</Button>
            <Button variant="outline" size="sm" onClick={shareWhatsApp} className="gap-2"><MessageCircle className="h-4 w-4" /> WhatsApp</Button>
            <Button variant="outline" size="sm" onClick={shareEmail} className="gap-2"><Mail className="h-4 w-4" /> Email</Button>
            <Button variant="outline" size="sm" onClick={copyLink} className="gap-2"><LinkIcon className="h-4 w-4" /> Copy Link</Button>
            <Button size="sm" onClick={downloadPDF} className="gap-2"><Download className="h-4 w-4" /> PDF</Button>
          </div>

          <div ref={reportRef} className="bg-background p-2 rounded">
            <ReportHeader
              projectName={projectName}
              startDate={startDate}
              endDate={endDate}
            />
            <Card className="mt-4">
              <CardContent className="pt-6">
                <Section title="Executive Summary" body={report.executiveSummary} />
                <Section title="Work Completed" body={report.workCompleted} />
                <Section title="Pending Activities" body={report.pendingActivities} />
                <Section title="Delays" body={report.delays} />
                <Section title="Material Analysis" body={report.materialAnalysis} />
                <Section title="Financial Summary" body={report.financialSummary} />
                <Section title="Risks" body={report.risks} />
                <Section title="Recommended Actions" body={report.recommendedActions} />
                <Section title="Completion Forecast" body={report.completionForecast} />
              </CardContent>
            </Card>

            {report.charts && (
              <div className="grid gap-4 md:grid-cols-2">
                {report.charts.progressTrend?.length ? (
                  <ChartCard title="Progress Trend">
                    <ResponsiveContainer width="100%" height={240}>
                      <LineChart data={report.charts.progressTrend}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" />
                        <YAxis />
                        <Tooltip />
                        <Line type="monotone" dataKey="value" stroke="hsl(var(--primary))" />
                      </LineChart>
                    </ResponsiveContainer>
                  </ChartCard>
                ) : null}
                {report.charts.materialUsage?.length ? (
                  <ChartCard title="Material Usage">
                    <ResponsiveContainer width="100%" height={240}>
                      <BarChart data={report.charts.materialUsage}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis />
                        <Tooltip />
                        <Bar dataKey="value" fill="hsl(var(--primary))" />
                      </BarChart>
                    </ResponsiveContainer>
                  </ChartCard>
                ) : null}
                {report.charts.completedVsPending?.length ? (
                  <ChartCard title="Completed vs Pending">
                    <ResponsiveContainer width="100%" height={240}>
                      <PieChart>
                        <Pie data={report.charts.completedVsPending} dataKey="value" nameKey="name" outerRadius={80} label>
                          {report.charts.completedVsPending.map((_, i) => (
                            <Cell key={i} fill={["hsl(var(--primary))", "hsl(var(--muted-foreground))"][i % 2]} />
                          ))}
                        </Pie>
                        <Legend />
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </ChartCard>
                ) : null}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: string | number }) {
  return (
    <Card>
      <CardContent className="pt-4">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="text-xl font-semibold mt-1">{value}</div>
      </CardContent>
    </Card>
  );
}

function ReportHeader({ projectName, startDate, endDate }: { projectName: string; startDate: string; endDate: string }) {
  return (
    <div className="border rounded-lg p-4 bg-card">
      <div className="text-lg font-semibold">{projectName || "Project Report"}</div>
      <div className="text-sm text-muted-foreground flex items-center gap-2 mt-1">
        <CalIcon className="h-4 w-4" /> {startDate} – {endDate}
      </div>
    </div>
  );
}

function Section({ title, body }: { title: string; body?: string; defaultOpen?: boolean }) {
  if (!body) return null;
  return (
    <div className="mb-6">
      <h2 className="text-base font-semibold mb-2">{title}</h2>
      <p className="text-sm whitespace-pre-wrap text-muted-foreground leading-relaxed">{body}</p>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader><CardTitle className="text-sm">{title}</CardTitle></CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
