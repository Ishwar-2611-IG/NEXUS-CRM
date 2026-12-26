import { expect, it } from 'vitest';
import { activityChartData } from '../pages/DashboardPage';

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
