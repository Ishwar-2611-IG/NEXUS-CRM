import { useQuery } from '@tanstack/react-query';
import {
  BriefcaseBusiness,
  Building2,
  CircleDollarSign,
  ListTodo,
  Users,
  Clock3,
} from 'lucide-react';
import {
  Area,
  AreaChart,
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
};

const money = (amounts: Record<string, number> = {}) =>
  Object.entries(amounts)
    .map(([currency, value]) =>
      /^[A-Za-z]{3}$/.test(currency)
        ? new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(value)
        : `${value} ${currency}`,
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
  const stats = [
    {
      label: 'Total leads',
      value: data?.leadCount ?? 0,
      icon: Users,
      sub: data?.scope === 'PERSONAL' ? 'Assigned to you' : 'Across your workspace',
    },
    {
      label: 'Contacts',
      value: data?.contactCount ?? 0,
      icon: Building2,
      sub: 'Customer relationships',
    },
    {
      label: 'Open pipeline',
      value: money(data?.openAmounts),
      icon: CircleDollarSign,
      sub: 'Open opportunities only',
    },
    {
      label: 'Open tasks',
      value: data?.openTasks ?? 0,
      icon: ListTodo,
      sub: 'Needs your attention',
    },
  ];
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
            Good morning.<span className="ml-2 inline-block text-[#5E736E]">Here's your overview.</span>
          </h2>
          <p className="mt-2 max-w-xl text-sm text-muted">
            A clear view of what's moving across your customer relationships.
          </p>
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
      <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <section className="min-w-0 rounded-[16px] border border-line bg-white p-5 shadow-soft md:p-6">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-display text-base font-extrabold">Activity trend</h3>
              <p className="mt-1 text-xs text-muted">Daily activity over the last 30 days</p>
            </div>
          </div>
          <div className="mt-6 h-[230px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={activityChartData(data?.dailyActivity ?? [])}
                margin={{ top: 5, right: 5, left: -25, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6F9A90" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#6F9A90" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#D1DDD8" vertical={false} />
                <XAxis
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#5E736E', fontSize: 11 }}
                  dy={10}
                />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#5E736E', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{ border: '1px solid #D1DDD8', borderRadius: 12, fontSize: 12 }}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#2E5A54"
                  strokeWidth={2.5}
                  fill="url(#activityFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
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
