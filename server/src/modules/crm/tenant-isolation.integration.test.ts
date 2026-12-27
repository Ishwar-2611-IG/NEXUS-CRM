import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { prisma } from '../../config/prisma.js';
import { createApp } from '../../app.js';
import { signAccessToken } from '../../utils/tokens.js';

const enabled = process.env.RUN_DB_TESTS === '1';
describe.skipIf(!enabled)('tenant isolation (PostgreSQL integration)', () => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let orgA: { id: string } | undefined;
  let orgB: { id: string } | undefined;
  let userA: { id: string; orgId: string; role: string; name: string; email: string } | undefined;
  let foreignLeadId = '';

  beforeAll(async () => {
    orgA = await prisma.organization.create({
      data: { name: `Tenant A ${suffix}`, slug: `tenant-a-${suffix}` },
    });
    orgB = await prisma.organization.create({
      data: { name: `Tenant B ${suffix}`, slug: `tenant-b-${suffix}` },
    });
    userA = await prisma.user.create({
      data: {
        orgId: orgA.id,
        name: 'Tenant A Admin',
        email: `tenant-a-${suffix}@example.test`,
        passwordHash: 'integration-test-only-not-a-real-hash',
        role: 'ADMIN',
        emailVerifiedAt: new Date(),
      },
      select: { id: true, orgId: true, role: true, name: true, email: true },
    });
    const foreignLead = await prisma.lead.create({
      data: {
        orgId: orgB.id,
        firstName: 'Private',
        lastName: 'Lead',
        email: `private-${suffix}@example.test`,
      },
    });
    foreignLeadId = foreignLead.id;
  });

  afterAll(async () => {
    if (orgA?.id) await prisma.organization.delete({ where: { id: orgA.id } });
    if (orgB?.id) await prisma.organization.delete({ where: { id: orgB.id } });
    await prisma.$disconnect();
  });

  it.each([
    ['leads', { firstName: 'Taylor', lastName: 'Smith' }, { lastName: 'Patel' }],
    ['contacts', { firstName: 'Sam', lastName: 'Jones' }, { firstName: 'Samuel' }],
    ['companies', { name: 'Example Studio' }, { industry: 'Design' }],
    ['deals', { title: 'Opening order', amount: 120.55 }, { stage: 'PROPOSAL' }],
    ['tasks', { title: 'Call buyer' }, { status: 'DONE' }],
  ] as const)('completes the %s record lifecycle', async (resource, input, change) => {
    const api = request(createApp());
    const auth = {
      Authorization:
        'Bearer ' + signAccessToken({ sub: userA!.id, orgId: userA!.orgId, role: userA!.role }),
    };
    const path = '/api/v1/' + resource;
    const created = await api.post(path).set(auth).send(input).expect(201);
    const id = created.body.data.id;
    const recordPath = path + '/' + id;
    await api.get(recordPath).set(auth).expect(200);
    const page = await api.get(path).set(auth).query({ page: 1, limit: 20 }).expect(200);
    expect(page.body.data.some((row: { id: string }) => row.id === id)).toBe(true);
    const updated = await api.patch(recordPath).set(auth).send(change).expect(200);
    expect(updated.body.data).toMatchObject(change);
    await api.delete(recordPath).set(auth).expect(204);
    await api.get(recordPath).set(auth).expect(404);
    expect(await prisma.activity.count({ where: { orgId: userA!.orgId, entityId: id } })).toBe(3);
  });

  it('preserves independent currency totals when reporting the open pipeline', async () => {
    const deals = await Promise.all(
      ['INR', 'USD'].map((currency) =>
        prisma.deal.create({
          data: {
            orgId: orgA!.id,
            ownerId: userA!.id,
            title: 'Currency test',
            amount: 25,
            currency,
          },
        }),
      ),
    );
    try {
      const token = signAccessToken({ sub: userA!.id, orgId: orgA!.id, role: userA!.role });
      const dashboard = await request(createApp())
        .get('/api/v1/dashboard')
        .set('Authorization', 'Bearer ' + token)
        .expect(200);
      expect(dashboard.body.data.openAmounts).toEqual({ INR: 25, USD: 25 });
      expect(dashboard.body.data.totalPipelineValue).toBeNull();
      expect(dashboard.body.data.pipeline.QUALIFICATION.count).toBe(2);
    } finally {
      await prisma.deal.deleteMany({ where: { id: { in: deals.map((deal) => deal.id) } } });
    }
  });

  it('rejects cross-tenant relationships at the PostgreSQL layer', async () => {
    const foreignCompany = await prisma.company.create({
      data: { orgId: orgB!.id, name: `Foreign company ${suffix}` },
    });
    await expect(
      prisma.contact.create({
        data: {
          orgId: orgA!.id,
          firstName: 'Cross',
          lastName: 'Tenant',
          companyId: foreignCompany.id,
        },
      }),
    ).rejects.toThrow();
  });

  it('restricts sales representatives to records they own inside their organization', async () => {
    const repA = await prisma.user.create({
      data: {
        orgId: orgA!.id,
        name: 'Rep A',
        email: `rep-a-${suffix}@example.test`,
        passwordHash: 'test-hash',
        role: 'SALES_REP',
        emailVerifiedAt: new Date(),
      },
    });
    const repB = await prisma.user.create({
      data: {
        orgId: orgA!.id,
        name: 'Rep B',
        email: `rep-b-${suffix}@example.test`,
        passwordHash: 'test-hash',
        role: 'SALES_REP',
        emailVerifiedAt: new Date(),
      },
    });
    const own = await prisma.lead.create({
      data: { orgId: orgA!.id, firstName: 'Own', lastName: 'Lead', assignedToId: repA.id, source: 'REFERRAL', status: 'CONVERTED' },
    });
    const other = await prisma.lead.create({
      data: { orgId: orgA!.id, firstName: 'Other', lastName: 'Lead', assignedToId: repB.id, source: 'WEBSITE' },
    });
    await prisma.task.createMany({ data: [
      { orgId: orgA!.id, assigneeId: repA.id, title: 'Overdue own task', dueAt: new Date(Date.now() - 86400000) },
      { orgId: orgA!.id, assigneeId: repB.id, title: 'Overdue other task', dueAt: new Date(Date.now() - 86400000) },
    ] });
    await prisma.deal.createMany({ data: [
      { orgId: orgA!.id, ownerId: repA.id, title: 'Won own deal', stage: 'WON', amount: 300 },
      { orgId: orgA!.id, ownerId: repB.id, title: 'Won other deal', stage: 'WON', amount: 900 },
    ] });
    const token = signAccessToken({ sub: repA.id, orgId: orgA!.id, role: repA.role });
    const list = await request(createApp())
      .get('/api/v1/leads')
      .set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    expect(list.body.data.map((row: { id: string }) => row.id)).toContain(own.id);
    expect(list.body.data.map((row: { id: string }) => row.id)).not.toContain(other.id);
    const dashboard = await request(createApp())
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${token}`);
    expect(dashboard.status).toBe(200);
    expect(dashboard.body.data.scope).toBe('PERSONAL');
    expect(dashboard.body.data.dailyActivity).toHaveLength(30);
    expect(dashboard.body.data.analytics.leadSources).toEqual({ REFERRAL: 1 });
    expect(dashboard.body.data.analytics.leadStatuses).toEqual({ CONVERTED: 1 });
    expect(dashboard.body.data.analytics.taskBreakdown).toEqual({ pending: 0, inProgress: 0, done: 0, overdue: 1, cancelled: 0 });
    expect(dashboard.body.data.analytics.monthlyIntake).toHaveLength(6);
    expect(dashboard.body.data.analytics.monthlyIntake.at(-1)).toMatchObject({ leads: 1, deals: 1 });
    expect(dashboard.body.data.pipeline.WON.amounts).toEqual({ INR: 300 });
    const update = await request(createApp())
      .patch(`/api/v1/leads/${other.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'QUALIFIED' });
    expect(update.status).toBe(404);
  });

  it('does not return another tenant records in list results', async () => {
    const token = signAccessToken({ sub: userA!.id, orgId: userA!.orgId, role: userA!.role });
    const response = await request(createApp())
      .get('/api/v1/leads')
      .set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(200);
    expect(response.body.data.map((row: { id: string }) => row.id)).not.toContain(foreignLeadId);
  });

  it('does not allow updating another tenant record by guessing its UUID', async () => {
    const token = signAccessToken({ sub: userA!.id, orgId: userA!.orgId, role: userA!.role });
    const response = await request(createApp())
      .patch(`/api/v1/leads/${foreignLeadId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'QUALIFIED' });
    expect(response.status).toBe(404);
    const stillPrivate = await prisma.lead.findUnique({ where: { id: foreignLeadId } });
    expect(stillPrivate?.status).toBe('NEW');
  });
});
