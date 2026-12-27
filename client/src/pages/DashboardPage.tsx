import { useQuery } from '@tanstack/react-query';
import {
  BriefcaseBusiness,
  TrendingUp,
  Target,
  ChartNoAxesCombined,
  CircleDollarSign,
  Users,
  Clock3,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

type DashboardData = {
  leadCount: number;
  contactCount: number;
  companyCount: number;
  openTasks: number;
  openAmounts: Record<string, number>;
  pipeline: Record<string, { count: number; amounts: Record<string, number> }>;
  recentActivities: Array<{
    id: string;
    action: string;
    summary: string;
    createdAt: string;
    actor?: { name: string };
  }>;
  dailyActivity: Array<{ date: string; count: number }>;
  scope: 'PERSONAL' | 'ORGANIZATION';
  analytics?: {
    leadSources: Record<string, number>;
    leadStatuses: Record<string, number>;
    taskBreakdown: { pending: number; inProgress: number; done: number; overdue: number; cancelled: number };
    monthlyIntake: Array<{ month: string; leads: number; deals: number }>;
  };
};

export const money = (amounts: Record<string, number> = {}) =>
  Object.entries(amounts)
    .map(([currency, value]) =>
      /^[A-Za-z]{3}$/.test(currency)
        ? new Intl.NumberFormat('en-IN', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(value)
        : `${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(value)} ${currency}`,
    )
    .join(' · ') || '₹0';

export function activityChartData(rows: DashboardData['dailyActivity']) {
  const formatter = new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  });
  return rows.map(({ date, count }) => ({
    name: formatter.format(new Date(date + 'T00:00:00Z')),
    value: count,
  }));
}
const tone = {
  green: '#3D7669', sage: '#83ADA0', mint: '#B7D3C5', amber: '#C88C4D', rose: '#C3777B', grey: '#A3ADA8',
};
const tooltipStyle = { border: '1px solid #D1DDD8', borderRadius: 12, fontSize: 12 };
const axisTick = { fill: '#647972', fontSize: 11 };
const percent = (value: number) => new Intl.NumberFormat('en-IN', { style: 'percent', maximumFractionDigits: 1 }).format(value / 100);
const monthlyFormatter = new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' });

export function chartMetrics(data?: DashboardData) {
  const won = data?.pipeline?.WON?.count ?? 0;
  const lost = data?.pipeline?.LOST?.count ?? 0;
  const open = ['QUALIFICATION', 'PROPOSAL', 'NEGOTIATION'].reduce((sum, key) => sum + (data?.pipeline?.[key]?.count ?? 0), 0);
  const converted = data?.analytics?.leadStatuses?.CONVERTED ?? 0;
  const conversion = data?.analytics && data.leadCount > 0 ? 100 * converted / data.leadCount : null;
  return { won, lost, open, converted, conversion };
}
const Card = ({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) => (
  <section className="min-w-0 rounded-[20px] border border-[#DFE9E2] bg-white p-5 shadow-soft md:p-6">
    <h3 className="font-display text-base font-extrabold tracking-tight">{title}</h3>
    <p className="mt-1 text-xs leading-relaxed text-muted">{hint}</p>
    {children}
  </section>
);
const EmptyChart = ({ label }: { label: string }) => (
  <div className="flex h-[220px] flex-col items-center justify-center rounded-2xl bg-[#F5F8F6] text-center text-xs text-muted">
    <ChartNoAxesCombined className="mb-2 text-sage-700" size={25} strokeWidth={1.5} />{label}
  </div>
);
const Swatch = ({ label, color, value }: { label: string; color: string; value?: number }) => (
  <div className="flex items-center justify-between gap-2 text-xs text-muted">
    <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{backgroundColor:color}} />{label}</span>
    {value !== undefined && <span className="font-bold tabular-nums text-ink">{value}</span>}
  </div>
);
export function DashboardPage() {
  const { user } = useAuth();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard', user?.orgId, user?.id],
    queryFn: async ({ signal }) =>
      (await api.get('/dashboard', { signal })).data.data as DashboardData,
  });
  if (isError)
    return (
      <p role="alert" className="p-4 text-red-700">
        Unable to load the dashboard. Refresh to retry.
      </p>
    );
  const metrics = chartMetrics(data);
  const stats = [
    { label: 'Total leads', value: data?.leadCount ?? 0, icon: Users, sub: data?.scope === 'PERSONAL' ? 'Assigned to you' : 'Active workspace leads' },
    { label: 'Won deal value', value: money(data?.pipeline?.WON?.amounts), icon: TrendingUp, sub: `${metrics.won} won deals · not payments received` },
    { label: 'Open pipeline', value: money(data?.openAmounts), icon: CircleDollarSign, sub: `${metrics.open} open opportunities` },
    { label: 'Lead conversion', value: metrics.conversion === null ? '—' : percent(metrics.conversion), icon: Target, sub: data?.analytics ? `${metrics.converted} of ${data.leadCount} leads converted` : 'Converted / total leads' },
  ];
  const monthly = (data?.analytics?.monthlyIntake ?? []).map(row => ({
    ...row, name: monthlyFormatter.format(new Date(row.month + '-01T00:00:00Z')),
  }));
  const leadSources = ['WEBSITE', 'REFERRAL', 'LINKEDIN', 'CAMPAIGN', 'OTHER'].map(key => ({
    name: key === 'LINKEDIN' ? 'LinkedIn' : key.charAt(0) + key.slice(1).toLowerCase(), value: data?.analytics?.leadSources[key] ?? 0,
  }));
  const outcomes = [
    { name: 'Open', value: metrics.open, color: tone.sage },
    { name: 'Won', value: metrics.won, color: tone.green },
    { name: 'Lost', value: metrics.lost, color: tone.rose },
  ];
  const totalDeals = outcomes.reduce((sum, row) => sum + row.value, 0);
  const tb = data?.analytics?.taskBreakdown;
  const tasks = [
    { name: 'Pending', value: tb?.pending ?? 0, color: tone.sage },
    { name: 'In progress', value: tb?.inProgress ?? 0, color: tone.amber },
    { name: 'Completed', value: tb?.done ?? 0, color: tone.green },
    { name: 'Overdue', value: tb?.overdue ?? 0, color: tone.rose },
    { name: 'Cancelled', value: tb?.cancelled ?? 0, color: tone.grey },
  ];
  const totalTasks = tasks.reduce((sum, row) => sum + row.value, 0);
  const activity = activityChartData(data?.dailyActivity ?? []);
  const totalActivity = activity.reduce((sum, row) => sum + row.value, 0);
  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-5 rounded-[16px] border border-line bg-[#D6E4DB] p-6 sm:flex-row sm:items-end md:p-8">
        <div>
          <div className="mb-3 text-xs font-semibold tracking-wide text-sage-700">
            {new Date()
              .toLocaleDateString('en-IN', { weekday: 'long', month: 'long', day: 'numeric' })
              .toUpperCase()}
          </div>
          <h2 className="font-display text-[25px] font-bold tracking-tight md:text-[28px]">
            CRM overview<span className="ml-2 inline-block text-[#5E736E]">Your workspace at a glance.</span>
          </h2>
          <p className="mt-2 max-w-xl text-sm text-muted">
            A clear view of what's moving across your customer relationships.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-[11px] font-semibold text-[#45685E]">
          {[['Contacts',data?.contactCount],['Companies',data?.companyCount],['Open tasks',data?.openTasks]].map(([label,value]) =>
            <span key={label} className="rounded-full bg-white/65 px-3 py-2">{label} <span className="ml-1 font-bold tabular-nums text-ink">{isLoading ? '—' : value ?? 0}</span></span>
          )}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, sub }, index) => (
          <div key={label} className="min-w-0 rounded-[16px] border border-line bg-white p-5 shadow-soft">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted">{label}</span>
              <span
                className={`grid h-9 w-9 place-items-center rounded-xl ${index === 2 ? 'bg-amber-50 text-amber-600' : 'bg-[#DCEAE2] text-sage-700'}`}
              >
                <Icon size={17} />
              </span>
            </div>
            <div className="mt-4 break-words font-display text-[27px] font-extrabold tracking-tight tabular-nums">
              {isLoading ? '—' : value}
            </div>
            <div className="mt-1 text-[11px] text-muted">{sub}</div>
          </div>
        ))}
      </div>
      {data && !data.analytics && <div role="status" className="rounded-xl bg-[#F5F8F6] px-4 py-3 text-xs text-muted">New analytics are not available yet. Refresh after the service update.</div>}
      {!!data?.analytics && <>
        <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
          <Card title="New leads & deals" hint="Records created in the last six calendar months · workspace timezone">
            <div className="mt-5 flex gap-5"><Swatch label="Leads" color={tone.green}/><Swatch label="Deals" color={tone.amber}/></div>
            <div className="mt-4 h-[248px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthly} margin={{top: 8, right: 14, left: -22, bottom: 4}}>
                  <CartesianGrid stroke="#E5EDE8" vertical={false} strokeDasharray="3 4"/>
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={axisTick} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={axisTick} />
                  <Tooltip contentStyle={tooltipStyle}/>
                  <Line type="monotone" dataKey="leads" name="Leads" stroke={tone.green} strokeWidth={3} dot={{r:3}} activeDot={{r:5}}/>
                  <Line type="monotone" dataKey="deals" name="Deals" stroke={tone.amber} strokeWidth={2.5} dot={{r:3}} activeDot={{r:5}}/>
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
          <Card title="Lead sources" hint="Where active leads came from">
            <div className="mt-5">
              {data.leadCount === 0 ? <EmptyChart label="No lead sources yet"/> : <div className="h-[266px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={leadSources} layout="vertical" margin={{top: 6, right: 14, left: 10, bottom: 0}}>
                    <CartesianGrid horizontal={false} stroke="#E5EDE8" strokeDasharray="3 4"/>
                    <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={axisTick}/>
                    <YAxis type="category" dataKey="name" width={75} axisLine={false} tickLine={false} tick={axisTick}/>
                    <Tooltip contentStyle={tooltipStyle} cursor={{fill:'#F1F6F3'}}/>
                    <Bar dataKey="value" name="Leads" fill={tone.green} radius={[0,6,6,0]} barSize={22}/>
                  </BarChart>
                </ResponsiveContainer>
              </div>}
            </div>
          </Card>
        </div>
        <div className="grid gap-5 xl:grid-cols-2">
          <Card title="Deal outcomes" hint="Open, won and lost opportunities · current stage">
            <div className="mt-5 grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(125px,.8fr)] sm:items-center">
              {totalDeals ? <div className="relative h-[210px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart><Pie data={outcomes} dataKey="value" nameKey="name" innerRadius="64%" outerRadius="87%" paddingAngle={2} stroke="#fff" strokeWidth={1}>
                    {outcomes.map(row => <Cell key={row.name} fill={row.color}/>)}
                  </Pie><Tooltip contentStyle={tooltipStyle}/></PieChart>
                </ResponsiveContainer>
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><span className="font-display text-3xl font-extrabold tabular-nums">{totalDeals}</span><span className="text-[11px] text-muted">total deals</span></div>
              </div> : <EmptyChart label="No deals yet"/>}
              <div className="space-y-4">{outcomes.map(row => <Swatch key={row.name} label={row.name} color={row.color} value={row.value}/>)}
                <div className="border-t border-line pt-3 text-xs text-muted">Win rate among closed deals <span className="font-bold text-ink">{metrics.won + metrics.lost > 0 ? percent(100 * metrics.won / (metrics.won + metrics.lost)) : '—'}</span></div>
              </div>
            </div>
          </Card>
          <Card title="Task progress" hint="Current workload; overdue open tasks are counted separately">
            <div className="mt-7 flex items-end justify-between">
              <div><span className="font-display text-3xl font-extrabold tabular-nums">{totalTasks}</span><p className="text-xs text-muted">Total tasks</p></div>
              <div className="rounded-xl bg-[#EDF4EF] px-3 py-2 text-xs font-semibold text-sage-700">{tb?.done ?? 0} completed</div>
            </div>
            {totalTasks ? <div role="img" aria-label={tasks.map(t => `${t.name}: ${t.value}`).join(', ')} className="mt-6 flex h-7 overflow-hidden rounded-lg bg-[#EBF0EC]">
              {tasks.filter(row => row.value > 0).map(row => <span key={row.name} title={`${row.name}: ${row.value}`} style={{width: `${100*row.value/totalTasks}%`,backgroundColor:row.color}}/>)}
            </div> : <p className="mt-6 rounded-lg bg-[#F5F8F6] p-3 text-center text-xs text-muted">No tasks created yet.</p>}
            <div className="mt-6 grid gap-x-5 gap-y-4 sm:grid-cols-2">{tasks.map(row => <Swatch key={row.name} label={row.name} color={row.color} value={row.value}/>)}</div>
          </Card>
        </div>
      </>}
      <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <section className="min-w-0 rounded-[16px] border border-line bg-white p-5 shadow-soft md:p-6">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-display text-base font-extrabold">Activity trend</h3>
              <p className="mt-1 text-xs text-muted">Daily activity over the last 30 days</p>
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="font-display text-2xl font-extrabold tabular-nums text-ink">{isLoading ? '—' : totalActivity}</span>
            <span className="text-xs text-muted">recorded CRM actions</span>
          </div>
          {isLoading ? <div className="mt-4"><EmptyChart label="Loading daily activity…"/></div> : totalActivity === 0 ? <div className="mt-4"><EmptyChart label="No recorded CRM activity in the last 30 days"/></div> : (
          <div className="mt-4 h-[230px]">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={activity} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid stroke="#DFE9E2" strokeDasharray="3 4" vertical={false} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={axisTick} minTickGap={24} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={axisTick} width={34} domain={[0, 'auto']} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#F1F6F3' }} />
                <Bar dataKey="value" name="CRM actions" fill={tone.green} radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          )}
        </section>
        <section className="min-w-0 rounded-[16px] border border-line bg-white p-5 shadow-soft md:p-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-extrabold">Deal pipeline</h3>
              <p className="mt-1 text-xs text-muted">Opportunities by stage</p>
            </div>
            <BriefcaseBusiness size={17} className="text-muted" />
          </div>
          <div className="mt-6 space-y-5">
            {['QUALIFICATION', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST'].map((stage) => {
              const item = data?.pipeline?.[stage];
              const count = item?.count ?? 0;
              return (
                <div key={stage}>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="capitalize text-[#5E736E]">{stage.toLowerCase()}</span>
                    <span className="font-bold">
                      {count} <span className="font-normal text-muted">deals</span>
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#EBF0EC]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#2E5A54] to-[#8FB2AA]"
                      style={{
                        width: `${(100 * count) / Math.max(1, ...Object.values(data?.pipeline ?? {}).map((stage) => stage.count))}%`,
                      }}
                    />
                  </div>
                  <div className="mt-1 text-right text-[10px] text-muted">
                    {money(item?.amounts)}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
      <section className="min-w-0 rounded-[16px] border border-line bg-white p-5 shadow-soft md:p-6">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-extrabold">Recent activity</h3>
            <p className="mt-1 text-xs text-muted">The latest changes in your workspace</p>
          </div>
          <Clock3 size={17} className="text-muted" />
        </div>
        {isLoading ? (
          <div className="py-8 text-center text-sm text-muted">Loading activity…</div>
        ) : !data?.recentActivities?.length ? (
          <div className="rounded-xl bg-canvas px-4 py-8 text-center text-sm text-muted">
            No activity yet. Create your first lead to get started.
          </div>
        ) : (
          <div className="divide-y divide-line">
            {data.recentActivities.map((item) => (
              <div key={item.id} className="flex items-center gap-3 py-3">
                <div className="grid h-9 w-9 place-items-center rounded-full bg-[#DCEAE2] text-sage-700">
                  <Users size={15} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold">{item.summary}</div>
                  <div className="mt-1 text-[10px] text-muted">
                    {item.actor?.name ?? 'Team member'} ·{' '}
                    {new Date(item.createdAt).toLocaleString()}
                  </div>
                </div>
                <span className="rounded-lg bg-canvas px-2 py-1 text-[10px] capitalize text-muted">
                  {item.action}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
