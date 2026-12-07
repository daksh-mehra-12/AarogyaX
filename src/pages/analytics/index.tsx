import { 
  useGetResistanceTrends, 
  useGetDrugUsageStats, 
  useGetOrganismFrequency 
} from "@/api";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { TrendingUp, Pill, Microscope } from "lucide-react";
import { 
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell
} from "recharts";

const COLORS = {
  highRisk: "hsl(var(--destructive))",
  mediumRisk: "hsl(30 80% 55%)",
  lowRisk: "hsl(160 84% 39%)",
  primary: "hsl(var(--primary))",
  secondary: "hsl(var(--accent))",
};

export default function Analytics() {
  const { data: trends, isLoading: loadTrends, isError: errTrends, refetch: refetchTrends } = useGetResistanceTrends();
  const { data: usage, isLoading: loadUsage, isError: errUsage, refetch: refetchUsage } = useGetDrugUsageStats();
  const { data: organisms, isLoading: loadOrgs, isError: errOrgs, refetch: refetchOrgs } = useGetOrganismFrequency();

  const trendRows = trends?.trends ?? [];
  const drugRows = usage?.drugs ?? [];
  const organismRows = organisms?.organisms ?? [];

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: "Clinical Analytics" }]} />

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Clinical Analytics</h1>
        <p className="text-xs text-muted-foreground mt-0.5">Live insights into resistance patterns and prescribing habits from your clinical records</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="col-span-1 lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base font-bold">AMR Risk Trends</CardTitle>
            <CardDescription className="text-xs text-muted-foreground">Monthly distribution of identified resistance risks</CardDescription>
          </CardHeader>
          <CardContent className="h-[380px] flex items-center justify-center">
            {errTrends ? (
              <ErrorState title="Failed to load resistance trends" onRetry={refetchTrends} />
            ) : loadTrends ? (
              <Skeleton className="w-full h-full rounded-md" />
            ) : trendRows.length === 0 ? (
              <EmptyState
                icon={TrendingUp}
                title="No Resistance Trend Data Yet"
                description="Log clinical cases or laboratory AMR evaluations to visualize monthly antimicrobial resistance risk trends."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendRows} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", borderRadius: "8px" }}
                    itemStyle={{ color: "hsl(var(--foreground))" }}
                  />
                  <Legend iconType="circle" wrapperStyle={{ paddingTop: '20px' }}/>
                  <Line type="monotone" name="High/Critical Risk" dataKey="highRisk" stroke={COLORS.highRisk} strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} isAnimationActive={false} />
                  <Line type="monotone" name="Medium Risk" dataKey="mediumRisk" stroke={COLORS.mediumRisk} strokeWidth={2} isAnimationActive={false} />
                  <Line type="monotone" name="Low Risk" dataKey="lowRisk" stroke={COLORS.lowRisk} strokeWidth={2} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base font-bold">Top Prescribed Drugs</CardTitle>
            <CardDescription className="text-xs text-muted-foreground">By volume and susceptible laboratory isolates</CardDescription>
          </CardHeader>
          <CardContent className="h-[320px] flex items-center justify-center">
            {errUsage ? (
              <ErrorState title="Failed to load drug statistics" onRetry={refetchUsage} />
            ) : loadUsage ? (
              <Skeleton className="w-full h-full rounded-md" />
            ) : drugRows.length === 0 ? (
              <EmptyState
                icon={Pill}
                title="No Prescribing Data Yet"
                description="Antimicrobial prescribing volume will populate here once clinical cases or AMR susceptibility panels are saved."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={drugRows} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={true} vertical={false} />
                  <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis dataKey="name" type="category" stroke="hsl(var(--foreground))" fontSize={12} tickLine={false} axisLine={false} width={110} />
                  <Tooltip cursor={{fill: "hsl(var(--muted))"}} contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", borderRadius: "8px" }}/>
                  <Bar dataKey="count" name="Susceptible Isolates / Prescriptions" fill={COLORS.primary} radius={[0, 4, 4, 0]} barSize={24} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base font-bold">Pathogen Frequency</CardTitle>
            <CardDescription className="text-xs text-muted-foreground">Most commonly isolated organisms</CardDescription>
          </CardHeader>
          <CardContent className="h-[320px] flex items-center justify-center">
            {errOrgs ? (
              <ErrorState title="Failed to load pathogen data" onRetry={refetchOrgs} />
            ) : loadOrgs ? (
              <Skeleton className="w-full h-full rounded-md" />
            ) : organismRows.length === 0 ? (
              <EmptyState
                icon={Microscope}
                title="No Pathogen Isolates Yet"
                description="Isolated organism frequencies will appear here once microbiology results or clinical cases are entered."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={organismRows}
                    cx="50%"
                    cy="50%"
                    innerRadius={70}
                    outerRadius={100}
                    paddingAngle={2}
                    dataKey="count"
                    nameKey="name"
                    stroke="none"
                    isAnimationActive={false}
                  >
                    {organismRows.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={[COLORS.primary, COLORS.secondary, COLORS.highRisk, COLORS.mediumRisk, COLORS.lowRisk][index % 5]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", borderRadius: '8px' }} />
                  <Legend layout="vertical" verticalAlign="middle" align="right" />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
