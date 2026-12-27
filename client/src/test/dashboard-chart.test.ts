import { expect, it } from 'vitest';
import { activityChartData, money } from '../pages/DashboardPage';

it('renders the organization calendar date and retains zero-activity days', () => {
  expect(
    activityChartData([
      { date: '2026-11-01', count: 4 },
      { date: '2026-11-02', count: 0 },
    ]),
  ).toEqual([
    { name: '01 Nov', value: 4 },
    { name: '02 Nov', value: 0 },
  ]);
});

import { chartMetrics } from '../pages/DashboardPage';
it('calculates genuine lead conversion and deal outcomes separately', () => {
  const data = {
    leadCount:20, contactCount:10, companyCount:5, openTasks:4, openAmounts:{ INR:300 },
    pipeline:{ QUALIFICATION:{count:3,amounts:{INR:300}}, WON:{count:2,amounts:{INR:100}}, LOST:{count:1,amounts:{USD:25}} },
    dailyActivity:[], recentActivities:[], scope:'ORGANIZATION' as const,
    analytics:{leadSources:{WEBSITE:20},leadStatuses:{CONVERTED:4}, taskBreakdown:{pending:1,inProgress:1,done:2,overdue:2,cancelled:0},monthlyIntake:[]},
  };
  expect(chartMetrics(data)).toEqual({won:2,lost:1,open:3,converted:4,conversion:20});
  expect(chartMetrics({...data,leadCount:0,analytics:{...data.analytics,leadStatuses:{}}}).conversion).toBeNull();
  expect(chartMetrics({...data,analytics:undefined}).conversion).toBeNull();
});

it('formats dashboard currency in whole units without dropping currency identity', () => {
  expect(money({ INR: 185000 })).toBe('₹1,85,000');
  expect(money({ INR: 555000 })).toBe('₹5,55,000');
  expect(money({ INR: 185000, USD: 250 })).toMatch(/₹1,85,000 · \$250/);
  expect(money({})).toBe('₹0');
});
