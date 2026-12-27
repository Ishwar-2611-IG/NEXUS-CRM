import { beforeEach, expect, it, vi } from 'vitest';
import { dashboard } from './crm.service.js';
import { prisma } from '../../config/prisma.js';

vi.mock('../../config/prisma.js', () => ({
  prisma: {
    lead: { count: vi.fn(), groupBy: vi.fn() },
    contact: { count: vi.fn() },
    company: { count: vi.fn() },
    task: { count: vi.fn() },
    deal: { groupBy: vi.fn() },
    activity: { findMany: vi.fn() },
    $queryRaw: vi.fn(),
  },
}));

const actor = { id: '11111111-1111-4111-8111-111111111111', orgId: '22222222-2222-4222-8222-222222222222', role: 'SALES_REP' } as NonNullable<Express.Request['user']>;
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.lead.count).mockResolvedValue(5 as never);
  vi.mocked(prisma.contact.count).mockResolvedValue(1 as never);
  vi.mocked(prisma.company.count).mockResolvedValue(1 as never);
  vi.mocked(prisma.task.count).mockResolvedValue(4 as never);
  vi.mocked(prisma.lead.groupBy).mockResolvedValue([
    { source:'WEBSITE', status:'NEW', _count:{ _all:2 } },
    { source:'WEBSITE', status:'CONVERTED', _count:{ _all:1 } },
    { source:'REFERRAL', status:'CONVERTED', _count:{ _all:2 } },
  ] as never);
  vi.mocked(prisma.deal.groupBy).mockResolvedValue([
    { stage:'WON', currency:'INR', _count:{ _all:1 }, _sum:{ amount:100 } },
    { stage:'WON', currency:'USD', _count:{ _all:1 }, _sum:{ amount:25 } },
    { stage:'PROPOSAL', currency:'INR', _count:{ _all:1 }, _sum:{ amount:90 } },
  ] as never);
  vi.mocked(prisma.activity.findMany).mockResolvedValue([]);
  vi.mocked(prisma.$queryRaw).mockImplementation((async (query: any) => {
    if (query.text.includes('FROM "Task"')) return [
      {status:'TODO',count:3n,overdue:1n}, {status:'IN_PROGRESS',count:1n,overdue:1n},
      {status:'DONE',count:2n,overdue:0n}, {status:'CANCELLED',count:1n,overdue:0n},
    ] as never;
    if (query.text.includes('FROM bounds')) return [{month:'2026-12',leads:5n,deals:3n}] as never;
    return [{day:'2026-12-27',count:3n}] as never;
  }) as unknown as typeof prisma.$queryRaw);
});

it('aggregates visible lead sources, conversion status, won currency totals and distinct overdue workload', async () => {
  const data = await dashboard(actor);
  expect(data.analytics).toEqual({
    leadSources: { WEBSITE:3, REFERRAL:2 },
    leadStatuses: { NEW:2, CONVERTED:3 },
    taskBreakdown: { pending:2, inProgress:0, done:2, overdue:2, cancelled:1 },
    monthlyIntake: [{month:'2026-12',leads:5,deals:3}],
  });
  expect(data.pipeline.WON).toEqual({count:2,amount:null,amounts:{INR:100,USD:25}});
  expect(data.openAmounts).toEqual({INR:90});
  expect(vi.mocked(prisma.lead.groupBy)).toHaveBeenCalledWith(expect.objectContaining({where:{orgId:actor.orgId,deletedAt:null,assignedToId:actor.id}}));
  const sql = vi.mocked(prisma.$queryRaw).mock.calls.map(([q]) => q as any);
  const taskQuery = sql.find(q => q.text.includes('FROM "Task"'));
  expect(taskQuery.text).toContain('"assigneeId"');
  expect(taskQuery.values).toContain(actor.id);
  const monthQuery = sql.find(q => q.text.includes('FROM bounds'));
  expect(monthQuery.text).toContain('l."deletedAt" IS NULL');
  expect(monthQuery.text).toContain('d."deletedAt" IS NULL');
  expect(monthQuery.text).toContain('l."assignedToId"');
  expect(monthQuery.text).toContain('d."ownerId"');
  expect(monthQuery.values).toContain(actor.orgId);
  expect(monthQuery.values).toContain(actor.id);
});

it('uses organization-wide counts for admins without removing tenant or archived filtering', async () => {
  const data = await dashboard({...actor,role:'ADMIN'});
  expect(data.scope).toBe('ORGANIZATION');
  expect(vi.mocked(prisma.lead.groupBy)).toHaveBeenCalledWith(expect.objectContaining({where:{orgId:actor.orgId,deletedAt:null}}));
  const sql = vi.mocked(prisma.$queryRaw).mock.calls.map(([q]) => q as any);
  const monthQuery = sql.find(q => q.text.includes('FROM bounds'));
  expect(monthQuery.text).not.toContain('"assignedToId"');
  expect(monthQuery.text).not.toContain('"ownerId"');
  expect(monthQuery.values).toContain(actor.orgId);
});
