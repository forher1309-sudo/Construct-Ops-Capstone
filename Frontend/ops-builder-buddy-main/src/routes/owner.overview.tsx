import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import {
  Building2, HardHat, Percent, AlertCircle, MapPin, Boxes, FileText,
  CheckCircle2, Wallet, TrendingUp, AlertTriangle
} from "lucide-react";
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from "recharts";
import { readSheet, sheetsConfigured } from "@/lib/sheets";
import { PageHeader } from "@/components/PageHeader";
import {
  deriveActivityStatus, projectAggregate, toNum, enrichActivitiesWithDprs,
  projectProgressFromList, projectFinalStatus,
} from "@/lib/calc";

export const Route = createFileRoute("/owner/overview")({ component: Overview });

function CircularProgress({ value, size = 52, strokeWidth = 5, statusColor }: { value: number; size?: number; strokeWidth?: number; statusColor: string }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (value / 100) * circumference;

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg className="transform -rotate-90 w-full h-full">
        <circle
          className="stroke-slate-100"
          strokeWidth={strokeWidth}
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
        />
        <circle
          stroke={statusColor}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          fill="transparent"
          r={radius}
          cx={size / 2}
          cy={size / 2}
          className="transition-all duration-300 ease-in-out"
        />
      </svg>
      <span className="absolute text-[10px] font-bold tabular-nums text-[#18324B]">
        {Math.round(value)}%
      </span>
    </div>
  );
}

function getProjectStatusDetails(status: string, healthScore: number) {
  if (status === "Completed") return { label: "Completed", color: "#22C55E", textClass: "text-green-600 bg-green-50 border-green-200" };
  if (healthScore < 60 && status !== "Completed") return { label: "Delayed", color: "#EF4444", textClass: "text-red-600 bg-red-50 border-red-200" };
  if (status === "In Progress") return { label: "In Progress", color: "#F59E0B", textClass: "text-amber-600 bg-amber-50 border-amber-200" };
  return { label: "Not Started", color: "#94A3B8", textClass: "text-gray-600 bg-gray-50 border-gray-200" };
}

function Overview() {
  const projectsQ = useQuery({ queryKey: ["projects"], queryFn: () => readSheet("Project List"), enabled: sheetsConfigured() });
  const activitiesQ = useQuery({ queryKey: ["activities"], queryFn: () => readSheet("Activity List"), enabled: sheetsConfigured() });
  const dprQ = useQuery({ queryKey: ["dpr-list"], queryFn: () => readSheet("DPR List"), enabled: sheetsConfigured() });
  const inwardQ = useQuery({ queryKey: ["material-inward"], queryFn: () => readSheet("Material_Inward"), enabled: sheetsConfigured() });
  const outwardQ = useQuery({ queryKey: ["material-outward"], queryFn: () => readSheet("Material_Outward"), enabled: sheetsConfigured() });

  const projects = projectsQ.data ?? [];
  const activities = activitiesQ.data ?? [];
  const dprs = dprQ.data ?? [];
  const inward = inwardQ.data ?? [];
  const outward = outwardQ.data ?? [];

  const enrichedActivities = useMemo(() => enrichActivitiesWithDprs(activities, dprs), [activities, dprs]);
  const agg = useMemo(() => projectAggregate(enrichedActivities), [enrichedActivities]);

  const stats = useMemo(() => {
    // Project status + progress come from Project List (single source of truth)
    let completedProjects = 0, activeProjects = 0, delayedProjects = 0;
    let progressSum = 0;
    for (const p of projects) {
      const status = projectFinalStatus(p);
      if (status === "Completed") completedProjects++;
      else if (status === "In Progress") activeProjects++;
      progressSum += projectProgressFromList(p);
    }
    // Health remains activity-derived (delay-based)
    for (const a of agg.values()) {
      if (a.healthScore < 60) delayedProjects++;
    }
    const statuses = enrichedActivities.map(deriveActivityStatus);
    const completedActs = statuses.filter((s) => s === "Completed").length;
    const inProgressActs = statuses.filter((s) => s === "In Progress").length;
    const pendingActs = statuses.filter((s) => s === "Not Started").length;
    const today = new Date().toISOString().slice(0, 10);
    const dprToday = dprs.filter((d) => (d["Date"] || "").slice(0, 10) === today).length;
    const materialTypes = new Set(inward.map((r) => r["Material_Name"] || r["Material Name"])).size;
    let invValue = 0;
    for (const r of inward) invValue += toNum(r["Quantity"]) * toNum(r["Rate"] ?? r["Unit Price"]);
    const avgPct = projects.length > 0 ? Math.round(progressSum / projects.length) : 0;
    return {
      totalProjects: projects.length,
      activeProjects,
      completedProjects,
      delayedProjects,
      totalActs: enrichedActivities.length,
      completedActs,
      inProgressActs,
      pendingActs,
      materialTypes,
      invValue,
      dprToday,
      avgPct,
    };
  }, [projects, enrichedActivities, dprs, inward, agg]);

  const statusDonut = [
    { name: "Completed", value: stats.completedActs, color: "#22C55E" },
    { name: "In Progress", value: stats.inProgressActs, color: "#F59E0B" },
    { name: "Pending", value: stats.pendingActs, color: "#94A3B8" },
  ].filter((d) => d.value > 0);

  // Project Progress Comparison chart — reads Progress Percentage from Project List.
  // Includes projects with 0% so they remain visible.
  const chartData = useMemo(() => {
    return projects.map((p) => {
      const name = String(p["Project Name"] || p["Project_Name"] || "Unnamed");
      return {
        name: name.length > 18 ? name.slice(0, 18) + "…" : name,
        fullName: name,
        "Completion %": Math.round(projectProgressFromList(p)),
      };
    });
  }, [projects]);

  const topMaterials = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of outward) {
      const key = r["Material_Name"] || r["Material Name"] || "";
      if (!key) continue;
      m.set(key, (m.get(key) ?? 0) + toNum(r["Quantity"]));
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, value]) => ({ name, value }));
  }, [outward]);

  // Cost tracking by Project ID — Material Cost = sum of Total Amount from Material_Inward
  const costByProjectId = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of inward) {
      const pid = String(r["Project_ID"] || r["Project ID"] || "").trim();
      if (!pid) continue;
      let total = toNum(r["Total_Amount"] ?? r["Total Amount"]);
      if (!total) {
        total = toNum(r["Quantity"]) * toNum(r["Rate_Per_Unit"] ?? r["Rate per Unit"]);
      }
      m.set(pid, (m.get(pid) ?? 0) + total);
    }
    return m;
  }, [inward]);



  const fmtINR = (n: number) =>
    new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(Math.round(n));

  const materialStats = useMemo(() => {
    const map = new Map<string, { totalInward: number; totalOutward: number }>();
    for (const r of inward) {
      const material = r["Material_Name"] || r["Material Name"] || "";
      if (!material) continue;
      const cur = map.get(material) ?? { totalInward: 0, totalOutward: 0 };
      cur.totalInward += toNum(r["Quantity"]);
      map.set(material, cur);
    }
    for (const r of outward) {
      const material = r["Material_Name"] || r["Material Name"] || "";
      if (!material) continue;
      const cur = map.get(material) ?? { totalInward: 0, totalOutward: 0 };
      cur.totalOutward += toNum(r["Quantity"]);
      map.set(material, cur);
    }
    let lowStockCount = 0;
    for (const [_, v] of map.entries()) {
      const available = v.totalInward - v.totalOutward;
      const status = available <= 0 ? "Out of Stock" : (v.totalInward > 0 && available / v.totalInward < 0.2) ? "Low" : "Healthy";
      if (status === "Low") {
        lowStockCount++;
      }
    }
    return {
      totalMaterials: map.size,
      lowStockItems: lowStockCount,
      topConsumedMaterial: topMaterials[0]?.name ?? "—",
    };
  }, [inward, outward, topMaterials]);

  const timelineFeed = useMemo(() => {
    const items: { date: string; title: string; desc: string; type: "dpr" | "material" | "activity" | "project" }[] = [];

    // 1. DPR Submitted
    for (const d of dprs) {
      const date = d["Date"] || "";
      if (date) {
        items.push({
          date: String(date).slice(0, 10),
          title: "DPR Submitted",
          desc: `${d["Activity"] || "Daily log"} reported on "${d["Project Name"] || d["Project_Name"] || "Project"}"`,
          type: "dpr",
        });
      }
    }

    // 2. Material Added (Material_Inward)
    for (const m of inward) {
      const date = m["Entry_Date"] || m["Entry Date"] || "";
      if (date) {
        items.push({
          date: String(date).slice(0, 10),
          title: "Material Added",
          desc: `Received ${m["Quantity"]} ${m["Unit"] || ""} of "${m["Material_Name"] || m["Material Name"]}"`,
          type: "material",
        });
      }
    }

    // 3. Activity Completed
    for (const a of enrichedActivities) {
      const date = a["Actual End"] || a["Actual End Date"] || "";
      if (date && deriveActivityStatus(a) === "Completed") {
        items.push({
          date: String(date).slice(0, 10),
          title: "Activity Completed",
          desc: `"${a["Activity"]}" marked completed for "${a["Project Name"] || a["Project_Name"] || "Project"}"`,
          type: "activity",
        });
      }
    }

    // 4. Project Created
    for (const p of projects) {
      const date = p["Start Date"] || "";
      if (date) {
        items.push({
          date: String(date).slice(0, 10),
          title: "Project Created",
          desc: `New project "${p["Project Name"] || p["Project_Name"]}" initialized`,
          type: "project",
        });
      }
    }

    // 5. Inventory Updated (Material_Outward)
    for (const o of outward) {
      const date = o["Entry_Date"] || o["Entry Date"] || o["Date"] || "";
      if (date) {
        items.push({
          date: String(date).slice(0, 10),
          title: "Inventory Updated",
          desc: `Consumed ${o["Quantity"]} ${o["Unit"] || ""} of "${o["Material_Name"] || o["Material Name"]}"`,
          type: "material",
        });
      }
    }

    return items
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 10);
  }, [dprs, inward, enrichedActivities, projects, outward]);

  const defaultDonutData = [{ name: "Pending", value: 1, color: "#E2E8F0" }];

  return (
    <div className="space-y-8 max-w-[1600px] mx-auto">
      <PageHeader title="Executive Dashboard" subtitle="Construction portfolio overview and health metrics." />

      {!sheetsConfigured() && (
        <div className="rounded-xl border border-warning bg-warning/10 p-4 text-sm text-warning-foreground">
          Configure Google Sheets in <code>.env</code> to load live data.
        </div>
      )}

      {/* KPI Section */}
      <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Projects */}
        <div className="rounded-xl border bg-card p-6 shadow-sm hover:shadow-md transition duration-200 flex items-center justify-between h-32">
          <div className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80">Total Projects</span>
            <div className="text-3xl font-extrabold text-[#18324B] tabular-nums">{stats.totalProjects}</div>
            <p className="text-[10px] text-muted-foreground font-medium flex items-center gap-1">
              <TrendingUp className="h-3 w-3 text-emerald-500" />
              All-time portfolio
            </p>
          </div>
          <div className="h-12 w-12 rounded-lg bg-[#18324B]/10 flex items-center justify-center text-[#18324B] shrink-0">
            <Building2 className="h-6 w-6" />
          </div>
        </div>

        {/* Active Projects */}
        <div className="rounded-xl border bg-card p-6 shadow-sm hover:shadow-md transition duration-200 flex items-center justify-between h-32">
          <div className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80">Active Projects</span>
            <div className="text-3xl font-extrabold text-[#18324B] tabular-nums">{stats.activeProjects}</div>
            <p className="text-[10px] text-muted-foreground font-medium">
              Currently in execution
            </p>
          </div>
          <div className="h-12 w-12 rounded-lg bg-amber-50 flex items-center justify-center text-amber-500 shrink-0">
            <HardHat className="h-6 w-6" />
          </div>
        </div>

        {/* Overall Completion % */}
        <div className="rounded-xl border bg-card p-6 shadow-sm hover:shadow-md transition duration-200 flex items-center justify-between h-32">
          <div className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80">Overall Completion</span>
            <div className="text-3xl font-extrabold text-[#18324B] tabular-nums">{stats.avgPct}%</div>
            <p className="text-[10px] text-muted-foreground font-medium">
              Average across all projects
            </p>
          </div>
          <div className="h-12 w-12 rounded-lg bg-emerald-50 flex items-center justify-center text-emerald-500 shrink-0">
            <Percent className="h-5 w-5" />
          </div>
        </div>

        {/* Delayed Projects */}
        <div className="rounded-xl border bg-card p-6 shadow-sm hover:shadow-md transition duration-200 flex items-center justify-between h-32">
          <div className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground/80">Delayed Projects</span>
            <div className="text-3xl font-extrabold text-[#18324B] tabular-nums">{stats.delayedProjects}</div>
            <p className="text-[10px] font-medium flex items-center gap-1">
              <span className={`inline-block h-2 w-2 rounded-full ${stats.delayedProjects > 0 ? "bg-red-500 animate-pulse" : "bg-emerald-500"}`} />
              <span className={stats.delayedProjects > 0 ? "text-red-500" : "text-muted-foreground"}>
                {stats.delayedProjects > 0 ? "Requires attention" : "On track"}
              </span>
            </p>
          </div>
          <div className={`h-12 w-12 rounded-lg flex items-center justify-center shrink-0 ${stats.delayedProjects > 0 ? "bg-red-50 text-red-500" : "bg-slate-50 text-slate-400"}`}>
            <AlertCircle className="h-6 w-6" />
          </div>
        </div>
      </div>

      {/* Main Performance Chart */}
      <section className="rounded-xl border bg-card p-6 shadow-sm">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-semibold text-[#18324B]">Project Progress Comparison</h2>
            <p className="text-xs text-muted-foreground">Completion percentage by project across active portfolio</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-3 w-3 bg-[#18324B] rounded-sm" />
            <span className="text-xs text-muted-foreground font-medium">Completion %</span>
          </div>
        </div>
        <div className="h-[350px] w-full">
          {chartData.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                <defs>
                  <linearGradient id="chartNavyGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#18324B" stopOpacity={0.95} />
                    <stop offset="95%" stopColor="#18324B" stopOpacity={0.65} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis 
                  dataKey="name" 
                  fontSize={11} 
                  tickLine={false} 
                  axisLine={false} 
                  stroke="#64748B" 
                  dy={8}
                />
                <YAxis 
                  fontSize={11} 
                  tickLine={false} 
                  axisLine={false} 
                  stroke="#64748B" 
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip 
                  cursor={{ fill: '#F1F5F9', opacity: 0.5 }}
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-white border rounded-lg p-3 shadow-lg text-xs leading-normal">
                          <p className="font-semibold text-foreground">{data.fullName}</p>
                          <p className="text-[#18324B] font-bold mt-1">
                            Completion: <span className="text-base">{data["Completion %"]}%</span>
                          </p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar 
                  dataKey="Completion %" 
                  fill="url(#chartNavyGradient)" 
                  radius={[6, 6, 0, 0]} 
                  maxBarSize={45} 
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
              No project progress data to show.
            </div>
          )}
        </div>
      </section>

      {/* Project Health Portfolio */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-[#18324B]">Project Health Portfolio</h2>
          <p className="text-xs text-muted-foreground">Portfolio-wide health scoring and activity execution</p>
        </div>
        <div className="grid gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((p, i) => {
            const name = p["Project Name"] || p["Project_Name"] || "";
            const projectId = String(p["Project_ID"] || p["Project ID"] || "").trim();
            const a = agg.get(name);
            const progress = projectProgressFromList(p);
            const status = projectFinalStatus(p);
            const health = a?.healthScore ?? 100;
            const details = getProjectStatusDetails(status, health);
            const projectCost = toNum(p["Project Cost"] ?? p["Project Cost "] ?? p["Project_Cost"] ?? p["ProjectCost"]);
            const materialCost = costByProjectId.get(projectId) ?? 0;
            const variance = projectCost - materialCost;

            return (
              <div key={i} className="rounded-xl border bg-card p-5 shadow-sm hover:shadow-md transition duration-200 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-base text-foreground leading-snug truncate" title={name}>
                        {name}
                      </h3>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        {p["Client Name"] || "No Client"}
                      </p>
                      <div className="flex items-center gap-1 text-[11px] text-muted-foreground mt-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{p["Project Location"] || p["Location"] || "Not Specified"}</span>
                      </div>
                    </div>
                    <CircularProgress value={progress} statusColor={details.color} />
                  </div>

                  <div className="mb-4">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold border ${details.textClass}`}>
                      {details.label}
                    </span>
                  </div>
                </div>

                <div className="pt-4 border-t grid grid-cols-3 gap-2 mb-3">
                  <div className="rounded-lg bg-slate-50 border p-2">
                    <span className="block text-[9px] uppercase tracking-wider text-muted-foreground/70 font-semibold">Project Cost</span>
                    <span className="text-[12px] font-bold text-[#18324B] tabular-nums">₹{fmtINR(projectCost)}</span>
                  </div>
                  <div className="rounded-lg bg-slate-50 border p-2">
                    <span className="block text-[9px] uppercase tracking-wider text-muted-foreground/70 font-semibold">Material Cost</span>
                    <span className="text-[12px] font-bold text-[#18324B] tabular-nums">₹{fmtINR(materialCost)}</span>
                  </div>
                  <div className={`rounded-lg border p-2 ${variance < 0 ? "bg-red-50 border-red-200" : "bg-emerald-50 border-emerald-200"}`}>
                    <span className="block text-[9px] uppercase tracking-wider text-muted-foreground/70 font-semibold">Variance</span>
                    <span className={`text-[12px] font-bold tabular-nums ${variance < 0 ? "text-red-600" : "text-emerald-600"}`}>₹{fmtINR(variance)}</span>
                  </div>
                </div>

                <div className="pt-4 border-t grid grid-cols-2 gap-y-3 gap-x-4 text-[11px] text-muted-foreground">
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-muted-foreground/60">Start Date</span>
                    <span className="text-foreground font-medium">{p["Start Date"] || "—"}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-muted-foreground/60">Target End</span>
                    <span className="text-foreground font-medium">{p["Tentative End Date"] || "—"}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-muted-foreground/60">Completed Acts</span>
                    <span className="text-green-600 font-semibold">{a?.completed ?? 0}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] uppercase tracking-wider text-muted-foreground/60">Remaining Acts</span>
                    <span className="text-amber-600 font-semibold">{(a?.pending ?? 0) + (a?.inProgress ?? 0)}</span>
                  </div>
                </div>
              </div>
            );
          })}
          {!projects.length && (
            <div className="col-span-full border border-dashed rounded-xl p-8 text-center text-sm text-muted-foreground">
              No projects configured yet.
            </div>
          )}
        </div>
      </section>

      {/* Grid for Bottom Widgets */}
      <section className="grid gap-6 grid-cols-1 lg:grid-cols-3">
        {/* Activity Summary (Donut Chart) */}
        <div className="rounded-xl border bg-card p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="font-semibold text-base text-[#18324B]">Activity Summary</h3>
            <p className="text-xs text-muted-foreground mb-4">Breakdown of active task completion statuses</p>
          </div>
          
          <div className="relative flex items-center justify-center h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusDonut.length ? statusDonut : defaultDonutData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={statusDonut.length ? 3 : 0}
                >
                  {(statusDonut.length ? statusDonut : defaultDonutData).map((entry, idx) => (
                    <Cell key={idx} fill={entry.color || "#94A3B8"} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="text-3xl font-extrabold text-[#18324B] tracking-tight">{stats.totalActs}</span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Activities</span>
            </div>
          </div>
          
          <div className="mt-4 grid grid-cols-3 gap-2 border-t pt-4">
            <div className="text-center">
              <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground font-medium">
                <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
                Completed
              </div>
              <div className="text-base font-bold text-foreground mt-0.5 tabular-nums">{stats.completedActs}</div>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground font-medium">
                <span className="h-2 w-2 rounded-full bg-[#F59E0B]" />
                In Progress
              </div>
              <div className="text-base font-bold text-foreground mt-0.5 tabular-nums">{stats.inProgressActs}</div>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground font-medium">
                <span className="h-2 w-2 rounded-full bg-[#94A3B8]" />
                Pending
              </div>
              <div className="text-base font-bold text-foreground mt-0.5 tabular-nums">{stats.pendingActs}</div>
            </div>
          </div>
        </div>

        {/* Material Overview (Summary Widget) */}
        <div className="rounded-xl border bg-card p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="font-semibold text-base text-[#18324B]">Material Inventory Overview</h3>
            <p className="text-xs text-muted-foreground mb-4">Consolidated key metrics from stock outward logs</p>
          </div>

          <div className="space-y-4 py-1">
            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border hover:bg-slate-100/75 transition duration-150">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-md bg-[#18324B]/10 flex items-center justify-center text-[#18324B]">
                  <Boxes className="h-4 w-4" />
                </div>
                <div>
                  <span className="block text-[11px] uppercase tracking-wider text-muted-foreground/80 font-medium">Total Materials</span>
                  <span className="text-[10px] text-muted-foreground">Unique items in stock</span>
                </div>
              </div>
              <div className="text-base font-bold text-foreground tabular-nums">
                {materialStats.totalMaterials}
              </div>
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border hover:bg-slate-100/75 transition duration-150">
              <div className="flex items-center gap-3">
                <div className={`h-8 w-8 rounded-md flex items-center justify-center ${materialStats.lowStockItems > 0 ? "bg-red-50 text-red-600" : "bg-green-50 text-green-600"}`}>
                  <AlertTriangle className="h-4 w-4" />
                </div>
                <div>
                  <span className="block text-[11px] uppercase tracking-wider text-muted-foreground/80 font-medium">Low Stock Items</span>
                  <span className="text-[10px] text-muted-foreground">Needs replenishment</span>
                </div>
              </div>
              <div className={`text-base font-bold tabular-nums ${materialStats.lowStockItems > 0 ? "text-red-600 animate-pulse" : "text-green-600"}`}>
                {materialStats.lowStockItems}
              </div>
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border hover:bg-slate-100/75 transition duration-150">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-md bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Wallet className="h-4 w-4" />
                </div>
                <div>
                  <span className="block text-[11px] uppercase tracking-wider text-muted-foreground/80 font-medium">Inventory Value</span>
                  <span className="text-[10px] text-muted-foreground">Total stock worth</span>
                </div>
              </div>
              <div className="text-base font-bold text-foreground tabular-nums">
                ₹{stats.invValue.toLocaleString()}
              </div>
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border hover:bg-slate-100/75 transition duration-150">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="h-8 w-8 rounded-md bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <TrendingUp className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="block text-[11px] uppercase tracking-wider text-muted-foreground/80 font-medium">Top Consumed</span>
                  <span className="text-[10px] text-muted-foreground block truncate">Highest outward volume</span>
                </div>
              </div>
              <div className="text-xs font-semibold text-foreground truncate max-w-[130px] pl-2 text-right" title={materialStats.topConsumedMaterial}>
                {materialStats.topConsumedMaterial}
              </div>
            </div>
          </div>
        </div>

        {/* Recent Activity Panel */}
        <div className="rounded-xl border bg-card p-6 shadow-sm flex flex-col justify-between max-h-[440px]">
          <div>
            <h3 className="font-semibold text-base text-[#18324B]">Recent Activity</h3>
            <p className="text-xs text-muted-foreground mb-4">Latest updates across materials, activities and projects</p>
          </div>

          <div className="overflow-y-auto pr-1 flex-1 h-[320px] scrollbar-thin">
            <div className="relative border-l border-slate-200 ml-3 pl-5 space-y-4 py-1">
              {timelineFeed.map((item, idx) => {
                let color = "bg-blue-500 border-blue-100";
                let Icon = FileText;
                
                if (item.title === "DPR Submitted") {
                  color = "bg-[#18324B]"; // Navy
                  Icon = FileText;
                } else if (item.title === "Material Added") {
                  color = "bg-[#F4B400]"; // Yellow
                  Icon = Boxes;
                } else if (item.title === "Activity Completed") {
                  color = "bg-emerald-500"; // Green
                  Icon = CheckCircle2;
                } else if (item.title === "Project Created") {
                  color = "bg-indigo-500";
                  Icon = Building2;
                } else if (item.title === "Inventory Updated") {
                  color = "bg-slate-500";
                  Icon = TrendingUp;
                }

                return (
                  <div key={idx} className="relative group">
                    <div className={`absolute -left-[28px] top-0.5 h-4.5 w-4.5 rounded-full flex items-center justify-center text-white ${color} shadow-sm ring-4 ring-white transition-transform duration-200 group-hover:scale-110 shrink-0`}>
                      <Icon className="h-2.5 w-2.5" />
                    </div>
                    <div className="flex flex-col">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-xs text-[#18324B]">{item.title}</span>
                        <span className="text-[10px] text-muted-foreground font-medium tabular-nums">{item.date}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
              {timelineFeed.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-8">No recent activity found.</p>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
