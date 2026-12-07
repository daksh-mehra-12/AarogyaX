import * as React from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Activity, Heart, Droplet, CheckCircle2, AlertTriangle, TrendingUp } from "lucide-react";
import { buildVitalSignsTimeline, VitalSignsTimelinePoint } from "@/lib/patient-vitals";

export interface VitalSignsChartProps {
  vitals?: Array<{
    id?: number;
    bloodPressure?: string;
    systolic?: number | null;
    diastolic?: number | null;
    heartRate?: number | string;
    temperature?: number | string;
    createdAt?: string;
  }>;
  patientName?: string;
}

type ChartMode = "combined" | "bloodPressure" | "heartRate";

export function VitalSignsChart({ vitals = [], patientName }: VitalSignsChartProps) {
  const [chartMode, setChartMode] = React.useState<ChartMode>("combined");

  const timeline = React.useMemo(() => buildVitalSignsTimeline(vitals), [vitals]);

  return (
    <Card data-testid="vital-signs-chart" className="border-border shadow-xs">
      <CardHeader className="pb-3 border-b border-border/60 bg-muted/15">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                VitalSignsChart — Historical Blood Pressure &amp; Heart Rate Timeline
              </CardTitle>
              {timeline.latestStatus === "Unstable" ? (
                <Badge
                  variant="outline"
                  data-testid="vital-chart-stability-badge"
                  className="text-[11px] font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30 gap-1"
                >
                  <AlertTriangle className="h-3 w-3" /> Instability Detected
                </Badge>
              ) : timeline.latestStatus === "Stable" ? (
                <Badge
                  variant="outline"
                  data-testid="vital-chart-stability-badge"
                  className="text-[11px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 gap-1"
                >
                  <CheckCircle2 className="h-3 w-3" /> Clinically Stable
                </Badge>
              ) : null}
            </div>
            <CardDescription className="text-xs mt-0.5">
              Visual timeline of clinical stability across {timeline.totalReadings} recorded bedside readings
              {patientName ? ` for ${patientName}` : ""}
            </CardDescription>
          </div>

          <div className="flex items-center gap-1 bg-muted/50 p-1 rounded-lg border border-border/70 self-start sm:self-auto">
            <Button
              type="button"
              size="sm"
              variant={chartMode === "combined" ? "default" : "ghost"}
              onClick={() => setChartMode("combined")}
              data-testid="vital-chart-mode-combined"
              className="h-7 px-2.5 text-[11px] font-semibold"
            >
              <Activity className="h-3 w-3 mr-1" /> Combined Timeline
            </Button>
            <Button
              type="button"
              size="sm"
              variant={chartMode === "bloodPressure" ? "default" : "ghost"}
              onClick={() => setChartMode("bloodPressure")}
              data-testid="vital-chart-mode-bp"
              className="h-7 px-2.5 text-[11px] font-semibold"
            >
              <Droplet className="h-3 w-3 mr-1" /> Blood Pressure
            </Button>
            <Button
              type="button"
              size="sm"
              variant={chartMode === "heartRate" ? "default" : "ghost"}
              onClick={() => setChartMode("heartRate")}
              data-testid="vital-chart-mode-hr"
              className="h-7 px-2.5 text-[11px] font-semibold"
            >
              <Heart className="h-3 w-3 mr-1" /> Heart Rate
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-4 space-y-4">
        {timeline.points.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted-foreground border border-dashed border-border rounded-lg">
            No historical vital sign readings recorded yet. Use the <strong>Patient Vitals</strong> form above to log the first blood pressure and heart rate reading.
          </div>
        ) : (
          <>
            {/* Summary Metric Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="p-2.5 rounded-lg border border-border/70 bg-muted/20">
                <span className="text-muted-foreground text-[11px]">Avg Blood Pressure</span>
                <p className="font-bold text-sm text-foreground mt-0.5 font-mono tabular-nums">
                  {timeline.avgSystolic}/{timeline.avgDiastolic}{" "}
                  <span className="text-[10px] font-normal text-muted-foreground">mmHg</span>
                </p>
              </div>
              <div className="p-2.5 rounded-lg border border-border/70 bg-muted/20">
                <span className="text-muted-foreground text-[11px]">Avg Heart Rate</span>
                <p className="font-bold text-sm text-foreground mt-0.5 font-mono tabular-nums">
                  {timeline.avgHeartRate}{" "}
                  <span className="text-[10px] font-normal text-muted-foreground">bpm</span>
                </p>
              </div>
              <div className="p-2.5 rounded-lg border border-border/70 bg-muted/20">
                <span className="text-muted-foreground text-[11px]">Stable Readings</span>
                <p className="font-bold text-sm text-emerald-600 dark:text-emerald-400 mt-0.5 font-mono tabular-nums">
                  {timeline.stableCount} / {timeline.totalReadings}
                </p>
              </div>
              <div className="p-2.5 rounded-lg border border-border/70 bg-muted/20">
                <span className="text-muted-foreground text-[11px]">Instability Alerts</span>
                <p
                  className={`font-bold text-sm mt-0.5 font-mono tabular-nums ${
                    timeline.unstableCount > 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-muted-foreground"
                  }`}
                >
                  {timeline.unstableCount} flagged
                </p>
              </div>
            </div>

            {/* Recharts Historical Trend Chart */}
            <div className="h-64 w-full pt-1" data-testid="vital-signs-recharts-container">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={timeline.points}
                  margin={{ top: 10, right: 16, left: 0, bottom: 4 }}
                >
                  <defs>
                    <linearGradient id="bpSystolicFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0d9488" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#0d9488" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="hrFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#e11d48" stopOpacity={0.18} />
                      <stop offset="95%" stopColor="#e11d48" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border/50" />
                  <XAxis
                    dataKey="timestampLabel"
                    tick={{ fontSize: 11 }}
                    stroke="currentColor"
                    className="text-muted-foreground"
                  />
                  <YAxis
                    domain={[45, 190]}
                    tick={{ fontSize: 11 }}
                    stroke="currentColor"
                    className="text-muted-foreground"
                    width={36}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const pt = payload[0].payload as VitalSignsTimelinePoint;
                      return (
                        <div className="rounded-lg border border-border bg-card p-3 shadow-md text-xs space-y-1.5">
                          <div className="flex items-center justify-between gap-4 border-b border-border/60 pb-1">
                            <span className="font-mono font-bold text-foreground">
                              Reading #{pt.index} ({pt.timestampLabel})
                            </span>
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-bold ${
                                pt.isStable
                                  ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                                  : "bg-rose-500/10 text-rose-600 border-rose-500/30"
                              }`}
                            >
                              {pt.stabilityStatus}
                            </Badge>
                          </div>
                          <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11px]">
                            <span className="text-muted-foreground font-sans">Blood Pressure:</span>
                            <span className={pt.bpAbnormal ? "font-bold text-rose-500" : "font-bold text-teal-600 dark:text-teal-400"}>
                              {pt.bloodPressure} mmHg (MAP {pt.map})
                            </span>
                            <span className="text-muted-foreground font-sans">Heart Rate:</span>
                            <span className={pt.hrAbnormal ? "font-bold text-rose-500" : "font-bold text-foreground"}>
                              {pt.heartRate} bpm
                            </span>
                            <span className="text-muted-foreground font-sans">Temperature:</span>
                            <span className={pt.tempAbnormal ? "font-bold text-amber-500" : "text-foreground"}>
                              {pt.temperature.toFixed(1)} °C
                            </span>
                          </div>
                          {pt.abnormalReasons.length > 0 && (
                            <p className="text-[10px] text-rose-500 font-medium pt-0.5">
                              {pt.abnormalReasons.join(" • ")}
                            </p>
                          )}
                        </div>
                      );
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px", paddingTop: "6px" }} />

                  {(chartMode === "combined" || chartMode === "bloodPressure") && (
                    <ReferenceLine
                      y={130}
                      stroke="#d97706"
                      strokeDasharray="4 4"
                      label={{ value: "Sys HTN (130)", position: "insideTopRight", fontSize: 10, fill: "#d97706" }}
                    />
                  )}
                  {(chartMode === "combined" || chartMode === "heartRate") && (
                    <ReferenceLine
                      y={100}
                      stroke="#e11d48"
                      strokeDasharray="3 3"
                      label={{ value: "Tachycardia (100)", position: "insideBottomRight", fontSize: 10, fill: "#e11d48" }}
                    />
                  )}

                  {(chartMode === "combined" || chartMode === "bloodPressure") && (
                    <>
                      <Area
                        type="monotone"
                        dataKey="systolic"
                        name="Systolic BP (mmHg)"
                        stroke="#0d9488"
                        strokeWidth={2.2}
                        fill="url(#bpSystolicFill)"
                        dot={{ r: 4, strokeWidth: 2, fill: "#0d9488" }}
                        activeDot={{ r: 5 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="diastolic"
                        name="Diastolic BP (mmHg)"
                        stroke="#0284c7"
                        strokeWidth={2}
                        strokeDasharray="4 2"
                        dot={{ r: 3.5, strokeWidth: 1.5, fill: "#0284c7" }}
                      />
                    </>
                  )}

                  {(chartMode === "combined" || chartMode === "heartRate") && (
                    <Line
                      type="monotone"
                      dataKey="heartRate"
                      name="Heart Rate (bpm)"
                      stroke="#e11d48"
                      strokeWidth={2.2}
                      dot={{ r: 4, strokeWidth: 2, fill: "#e11d48" }}
                      activeDot={{ r: 5 }}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            </div>

            {/* Clinical Stability Timeline Strip */}
            <div className="pt-2 border-t border-border/60">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Chronological Clinical Stability Log (Oldest &rarr; Latest)
                </span>
                <span className="text-[11px] text-muted-foreground font-mono tabular-nums">
                  {timeline.points.length} checkpoint{timeline.points.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {timeline.points.slice(-4).map((pt) => (
                  <div
                    key={`${pt.index}-${pt.fullTimestamp}`}
                    data-testid={`vital-timeline-checkpoint-${pt.index}`}
                    className={`p-2.5 rounded-lg border text-xs ${
                      pt.isStable
                        ? "border-emerald-500/30 bg-emerald-500/[0.04]"
                        : "border-rose-500/40 bg-rose-500/[0.06]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {pt.timestampLabel}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase ${
                          pt.isStable
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {pt.stabilityStatus}
                      </span>
                    </div>
                    <div className="mt-1 font-mono font-semibold text-foreground tabular-nums">
                      BP {pt.bloodPressure} • HR {pt.heartRate}
                    </div>
                    <div className="text-[10px] text-muted-foreground truncate mt-0.5">
                      {pt.abnormalReasons.length > 0
                        ? pt.abnormalReasons.join(", ")
                        : `MAP ${pt.map} mmHg • ${pt.temperature.toFixed(1)}°C`}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
