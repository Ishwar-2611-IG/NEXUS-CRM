import { Prisma, type ActivityEntity } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../errors/AppError.js';
export type Resource = 'leads' | 'contacts' | 'companies' | 'deals' | 'tasks';
type Actor = NonNullable<Express.Request['user']>;
const entityType: Record<Resource, ActivityEntity> = {
  leads: 'LEAD',
  contacts: 'CONTACT',
  companies: 'COMPANY',
  deals: 'DEAL',
  tasks: 'TASK',
};
function escapeRegexNotNeeded(s: string) {
  return s.trim().slice(0, 80);
}
export async function list(
  user: Actor,
  resource: Resource,
  query: { page: number; limit: number; search?: string; status?: string; stage?: string },
) {
  const page = Math.max(1, query.page),
    limit = Math.min(100, Math.max(1, query.limit)),
    skip = (page - 1) * limit;
  const q = escapeRegexNotNeeded(query.search ?? '');
  const ownership: Record<string, any> =
    user.role === 'SALES_REP'
      ? (
          {
            leads: { assignedToId: user.id },
            contacts: { ownerId: user.id },
            companies: { ownerId: user.id },
            deals: { ownerId: user.id },
            tasks: { assigneeId: user.id },
          } as Record<Resource, Record<string, string>>
        )[resource]
      : {};
  const common: Record<string, any> = {
    orgId: user.orgId,
    deletedAt: null,
    ...ownership,
    ...(query.status && resource === 'leads' ? { status: query.status as never } : {}),
    ...(query.stage && resource === 'deals' ? { stage: query.stage as never } : {}),
  };
  let items: any[] = [];
  let total = 0;
  const contains = (field: string) => ({ [field]: { contains: q, mode: 'insensitive' as const } });
  switch (resource) {
    case 'leads': {
      const where = {
        ...common,
        ...(q
          ? {
              OR: [
                contains('firstName'),
                contains('lastName'),
                contains('email'),
                contains('companyName'),
              ],
            }
          : {}),
      };
      [items, total] = await prisma.$transaction([
        prisma.lead.findMany({
          where,
          skip,
          take: limit,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          include: { assignedTo: { select: { id: true, name: true } } },
        }),
        prisma.lead.count({ where }),
      ]);
      break;
    }
    case 'contacts': {
      const where = {
        ...common,
        ...(q
          ? {
              OR: [
                contains('firstName'),
                contains('lastName'),
                contains('email'),
                contains('title'),
              ],
            }
          : {}),
      };
      [items, total] = await prisma.$transaction([
        prisma.contact.findMany({
          where,
          skip,
          take: limit,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          include: {
            company: {
              where: {
                deletedAt: null,
                ...(user.role === 'SALES_REP' ? { ownerId: user.id } : {}),
              },
              select: { id: true, name: true },
            },
          },
        }),
        prisma.contact.count({ where }),
      ]);
      break;
    }
    case 'companies': {
      const where = { ...common, ...(q ? { OR: [contains('name'), contains('industry')] } : {}) };
      [items, total] = await prisma.$transaction([
        prisma.company.findMany({
          where,
          skip,
          take: limit,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        }),
        prisma.company.count({ where }),
      ]);
      break;
    }
    case 'deals': {
      const where = {
        ...common,
        ...(q ? { title: { contains: q, mode: 'insensitive' as const } } : {}),
      };
      [items, total] = await prisma.$transaction([
        prisma.deal.findMany({
          where,
          skip,
          take: limit,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          include: {
            company: {
              where: {
                deletedAt: null,
                ...(user.role === 'SALES_REP' ? { ownerId: user.id } : {}),
              },
              select: { id: true, name: true },
            },
            owner: { select: { id: true, name: true } },
          },
        }),
        prisma.deal.count({ where }),
      ]);
      break;
    }
    case 'tasks': {
      const where = {
        ...common,
        ...(q ? { title: { contains: q, mode: 'insensitive' as const } } : {}),
      };
      [items, total] = await prisma.$transaction([
        prisma.task.findMany({
          where,
          skip,
          take: limit,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          include: { assignee: { select: { id: true, name: true } } },
        }),
        prisma.task.count({ where }),
      ]);
      break;
    }
  }
  return { items, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function get(user: Actor, resource: Resource, id: string) {
  const ownership: Record<string, string> =
    user.role === 'SALES_REP'
      ? (
          {
            leads: { assignedToId: user.id },
            contacts: { ownerId: user.id },
            companies: { ownerId: user.id },
            deals: { ownerId: user.id },
            tasks: { assigneeId: user.id },
          } as Record<Resource, Record<string, string>>
        )[resource]
      : {};
  const where = { id, orgId: user.orgId, deletedAt: null, ...ownership };
  let record: any;
  switch (resource) {
    case 'leads':
      record = await prisma.lead.findFirst({
        where,
        include: { assignedTo: { select: { id: true, name: true } } },
      });
      break;
    case 'contacts':
      record = await prisma.contact.findFirst({
        where,
        include: {
          company: {
            where: { deletedAt: null, ...(user.role === 'SALES_REP' ? { ownerId: user.id } : {}) },
            select: { id: true, name: true },
          },
        },
      });
      break;
    case 'companies':
      record = await prisma.company.findFirst({
        where,
        include: {
          _count: {
            select: {
              contacts: {
                where: {
                  deletedAt: null,
                  ...(user.role === 'SALES_REP' ? { ownerId: user.id } : {}),
                },
              },
            },
          },
        },
      });
      break;
    case 'deals':
      record = await prisma.deal.findFirst({
        where,
        include: {
          company: {
            where: { deletedAt: null, ...(user.role === 'SALES_REP' ? { ownerId: user.id } : {}) },
            select: { id: true, name: true },
          },
          contact: {
            where: { deletedAt: null, ...(user.role === 'SALES_REP' ? { ownerId: user.id } : {}) },
            select: { id: true, firstName: true, lastName: true },
          },
          owner: { select: { id: true, name: true } },
        },
      });
      break;
    case 'tasks':
      record = await prisma.task.findFirst({
        where,
        include: { assignee: { select: { id: true, name: true } } },
      });
      break;
  }
  if (!record) throw new AppError(404, 'NOT_FOUND', 'Record not found');
  return record;
}

export async function create(user: Actor, resource: Resource, input: Record<string, any>) {
  if (resource === 'leads' && user.role !== 'SALES_REP' && input.assignedToId)
    await ensureUser(user, input.assignedToId);

  if (resource === 'contacts' && input.companyId) await ensureCompany(user, input.companyId);

  if (resource === 'deals') {
    if (input.companyId) await ensureCompany(user, input.companyId);
    if (input.contactId) await ensureContact(user, input.contactId);
  }

  if (resource === 'tasks') {
    if (user.role === 'SALES_REP' && input.assigneeId && input.assigneeId !== user.id)
      throw new AppError(
        403,
        'FORBIDDEN',
        'Sales representatives can only assign tasks to themselves',
      );

    if (Boolean(input.relatedType) !== Boolean(input.relatedId))
      throw new AppError(
        400,
        'INVALID_RELATION',
        'relatedType and relatedId must be supplied together',
      );

    if (input.assigneeId) await ensureUser(user, input.assigneeId);

    if (input.relatedType && input.relatedId)
      await ensureRelated(user, input.relatedType, input.relatedId);
  }

  return prisma.$transaction(async (tx) => {
    let record: any;

    switch (resource) {
      case 'leads':
        record = await tx.lead.create({
          data: {
            ...(input as any),
            orgId: user.orgId,
            assignedToId: user.role === 'SALES_REP' ? user.id : (input.assignedToId ?? null),
          },
        });
        break;

      case 'contacts':
        record = await tx.contact.create({
          data: {
            ...(input as any),
            orgId: user.orgId,
            ownerId: user.id,
          },
        });
        break;

      case 'companies':
        record = await tx.company.create({
          data: {
            ...(input as any),
            orgId: user.orgId,
            ownerId: user.id,
          },
        });
        break;

      case 'deals':
        record = await tx.deal.create({
          data: {
            ...(input as any),
            orgId: user.orgId,
            ownerId: user.id,
            expectedCloseDate: input.expectedCloseDate
              ? new Date(input.expectedCloseDate)
              : input.expectedCloseDate,
          },
        });
        break;

      case 'tasks':
        record = await tx.task.create({
          data: {
            ...(input as any),
            orgId: user.orgId,
            assigneeId: input.assigneeId ?? user.id,
            dueAt: input.dueAt ? new Date(input.dueAt) : undefined,
          },
        });
        break;
    }

    await tx.activity.create({
      data: {
        orgId: user.orgId,
        actorId: user.id,
        entityType: entityType[resource],
        entityId: record.id,
        action: 'created',
        summary: `Created ${entityType[resource].toLowerCase()}`,
      },
    });

    return record;
  });
}

async function ensureCompany(user: Actor, id: string) {
  const found = await prisma.company.findFirst({
    where: {
      id,
      orgId: user.orgId,
      deletedAt: null,
      ...(user.role === 'SALES_REP' ? { ownerId: user.id } : {}),
    },
    select: { id: true },
  });
  if (!found) throw new AppError(404, 'RELATED_RECORD_NOT_FOUND', 'Company not found');
}
async function ensureContact(user: Actor, id: string) {
  const found = await prisma.contact.findFirst({
    where: {
      id,
      orgId: user.orgId,
      deletedAt: null,
      ...(user.role === 'SALES_REP' ? { ownerId: user.id } : {}),
    },
    select: { id: true },
  });
  if (!found) throw new AppError(404, 'RELATED_RECORD_NOT_FOUND', 'Contact not found');
}
async function ensureUser(user: Actor, id: string) {
  const found = await prisma.user.findFirst({
    where: { id, orgId: user.orgId, status: 'ACTIVE' },
    select: { id: true },
  });
  if (!found) throw new AppError(404, 'ASSIGNEE_NOT_FOUND', 'Assignee not found');
}
async function ensureRelated(user: Actor, type: string, id: string) {
  let found = false;
  switch (type) {
    case 'LEAD':
      found = !!(await prisma.lead.findFirst({
        where: {
          id,
          orgId: user.orgId,
          deletedAt: null,
          ...(user.role === 'SALES_REP' ? { assignedToId: user.id } : {}),
        },
        select: { id: true },
      }));
      break;
    case 'CONTACT':
      found = !!(await prisma.contact.findFirst({
        where: {
          id,
          orgId: user.orgId,
          deletedAt: null,
          ...(user.role === 'SALES_REP' ? { ownerId: user.id } : {}),
        },
        select: { id: true },
      }));
      break;
    case 'COMPANY':
      found = !!(await prisma.company.findFirst({
        where: {
          id,
          orgId: user.orgId,
          deletedAt: null,
          ...(user.role === 'SALES_REP' ? { ownerId: user.id } : {}),
        },
        select: { id: true },
      }));
      break;
    case 'DEAL':
      found = !!(await prisma.deal.findFirst({
        where: {
          id,
          orgId: user.orgId,
          deletedAt: null,
          ...(user.role === 'SALES_REP' ? { ownerId: user.id } : {}),
        },
        select: { id: true },
      }));
      break;
    default:
      throw new AppError(400, 'INVALID_RELATION', 'Unsupported task relationship');
  }
  if (!found) throw new AppError(404, 'RELATED_RECORD_NOT_FOUND', 'Related record not found');
}
export async function update(
  user: Actor,
  resource: Resource,
  id: string,
  input: Record<string, any>,
) {
  if (resource === 'leads' && input.assignedToId !== undefined) {
    if (user.role === 'SALES_REP' && input.assignedToId !== user.id)
      throw new AppError(403, 'FORBIDDEN', 'Sales representatives cannot reassign leads');
    if (input.assignedToId) await ensureUser(user, input.assignedToId);
  }
  if (resource === 'contacts' && input.companyId) await ensureCompany(user, input.companyId);
  if (resource === 'deals') {
    if (input.companyId) await ensureCompany(user, input.companyId);
    if (input.contactId) await ensureContact(user, input.contactId);
  }
  if (resource === 'tasks') {
    if (user.role === 'SALES_REP' && input.assigneeId && input.assigneeId !== user.id)
      throw new AppError(403, 'FORBIDDEN', 'Sales representatives cannot reassign tasks');
    if ((input.relatedType !== undefined) !== (input.relatedId !== undefined))
      throw new AppError(
        400,
        'INVALID_RELATION',
        'relatedType and relatedId must be updated together',
      );
    if (input.assigneeId) await ensureUser(user, input.assigneeId);
    if (input.relatedType && input.relatedId)
      await ensureRelated(user, input.relatedType, input.relatedId);
  }
  return prisma.$transaction(async (tx) => {
    const ownership: Record<string, string> =
      user.role === 'SALES_REP'
        ? (
            {
              leads: { assignedToId: user.id },
              contacts: { ownerId: user.id },
              companies: { ownerId: user.id },
              deals: { ownerId: user.id },
              tasks: { assigneeId: user.id },
            } as Record<Resource, Record<string, string>>
          )[resource]
        : {};
    const where = { id, orgId: user.orgId, deletedAt: null, ...ownership };
    let changed;
    switch (resource) {
      case 'leads':
        changed = await tx.lead.updateMany({ where, data: input });
        break;
      case 'contacts':
        changed = await tx.contact.updateMany({ where, data: input });
        break;
      case 'companies':
        changed = await tx.company.updateMany({ where, data: input });
        break;
      case 'deals':
        changed = await tx.deal.updateMany({
          where,
          data: {
            ...input,
            expectedCloseDate: input.expectedCloseDate
              ? new Date(input.expectedCloseDate)
              : input.expectedCloseDate,
          },
        });
        break;
      case 'tasks':
        changed = await tx.task.updateMany({
          where,
          data: { ...input, dueAt: input.dueAt ? new Date(input.dueAt) : input.dueAt },
        });
        break;
    }
    if (!changed?.count) throw new AppError(404, 'NOT_FOUND', 'Record not found');
    let updated: any;
    switch (resource) {
      case 'leads':
        updated = await tx.lead.findFirst({ where });
        break;
      case 'contacts':
        updated = await tx.contact.findFirst({ where });
        break;
      case 'companies':
        updated = await tx.company.findFirst({ where });
        break;
      case 'deals':
        updated = await tx.deal.findFirst({ where });
        break;
      case 'tasks':
        updated = await tx.task.findFirst({ where });
        break;
    }
    await tx.activity.create({
      data: {
        orgId: user.orgId,
        actorId: user.id,
        entityType: entityType[resource],
        entityId: id,
        action: 'updated',
        summary: `Updated ${entityType[resource].toLowerCase()}`,
      },
    });
    return updated;
  });
}
export async function remove(user: Actor, resource: Resource, id: string) {
  return prisma.$transaction(async (tx) => {
    const where = { id, orgId: user.orgId, deletedAt: null };
    let result;
    switch (resource) {
      case 'leads':
        result = await tx.lead.updateMany({ where, data: { deletedAt: new Date() } });
        break;
      case 'contacts':
        result = await tx.contact.updateMany({ where, data: { deletedAt: new Date() } });
        break;
      case 'companies':
        result = await tx.company.updateMany({ where, data: { deletedAt: new Date() } });
        break;
      case 'deals':
        result = await tx.deal.updateMany({ where, data: { deletedAt: new Date() } });
        break;
      case 'tasks':
        result = await tx.task.updateMany({ where, data: { deletedAt: new Date() } });
        break;
    }
    if (!result?.count) throw new AppError(404, 'NOT_FOUND', 'Record not found');
    await tx.activity.create({
      data: {
        orgId: user.orgId,
        actorId: user.id,
        entityType: entityType[resource],
        entityId: id,
        action: 'archived',
        summary: `Archived ${entityType[resource].toLowerCase()}`,
      },
    });
  });
}
export async function dashboard(user: Actor) {
  const orgId = user.orgId;
  const rep = user.role === 'SALES_REP';
  const leadWhere = { orgId, deletedAt: null, ...(rep ? { assignedToId: user.id } : {}) };
  const contactWhere = { orgId, deletedAt: null, ...(rep ? { ownerId: user.id } : {}) };
  const companyWhere = { orgId, deletedAt: null, ...(rep ? { ownerId: user.id } : {}) };
  const dealWhere = { orgId, deletedAt: null, ...(rep ? { ownerId: user.id } : {}) };
  const taskWhere = { orgId, deletedAt: null, ...(rep ? { assigneeId: user.id } : {}) };
  const activityWhere = { orgId, ...(rep ? { actorId: user.id } : {}) };
  const [
    leadCount,
    contactCount,
    companyCount,
    openTasks,
    dealGroups,
    recentActivities,
    dailyRows,
    leadGroups,
    taskRows,
    monthlyRows,
  ] = await Promise.all([
    prisma.lead.count({ where: leadWhere }),
    prisma.contact.count({ where: contactWhere }),
    prisma.company.count({ where: companyWhere }),
    prisma.task.count({ where: { ...taskWhere, status: { in: ['TODO', 'IN_PROGRESS'] } } }),
    prisma.deal.groupBy({
      by: ['stage', 'currency'],
      where: dealWhere,
      _count: { _all: true },
      _sum: { amount: true },
    }),
    prisma.activity.findMany({
      where: activityWhere,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 10,
      include: { actor: { select: { name: true } } },
    }),
    prisma.$queryRaw<Array<{ day: string; count: bigint }>>(
      Prisma.sql`WITH org AS (SELECT "id", "timezone" FROM "Organization" WHERE "id"=${orgId}::uuid), days AS (SELECT generate_series(date_trunc('day', now() AT TIME ZONE org."timezone") - interval '29 days', date_trunc('day', now() AT TIME ZONE org."timezone"), interval '1 day') AS local_day, org."timezone" AS timezone FROM org) SELECT to_char(days.local_day, 'YYYY-MM-DD') AS day, COUNT(a."id")::bigint AS count FROM days LEFT JOIN "Activity" a ON a."orgId"=${orgId}::uuid AND a."createdAt">=((days.local_day AT TIME ZONE days.timezone) AT TIME ZONE 'UTC') AND a."createdAt"<(((days.local_day + interval '1 day') AT TIME ZONE days.timezone) AT TIME ZONE 'UTC') ${rep ? Prisma.sql`AND a."actorId"=${user.id}::uuid` : Prisma.empty} GROUP BY days.local_day ORDER BY days.local_day`,
    ),
    prisma.lead.groupBy({
      by: ['source', 'status'],
      where: leadWhere,
      _count: { _all: true },
    }),
    prisma.$queryRaw<Array<{ status: string; count: bigint; overdue: bigint }>>(
      Prisma.sql`SELECT "status"::text AS status, COUNT(*)::bigint AS count,
        COUNT(*) FILTER (WHERE "status" IN ('TODO','IN_PROGRESS') AND "dueAt" < (now() AT TIME ZONE 'UTC'))::bigint AS overdue
        FROM "Task" WHERE "orgId"=${orgId}::uuid AND "deletedAt" IS NULL
        ${rep ? Prisma.sql`AND "assigneeId"=${user.id}::uuid` : Prisma.empty}
        GROUP BY "status"`,
    ),
    prisma.$queryRaw<Array<{ month: string; leads: bigint; deals: bigint }>>(
      Prisma.sql`WITH org AS (SELECT "timezone" FROM "Organization" WHERE "id"=${orgId}::uuid),
        months AS (SELECT generate_series(date_trunc('month', now() AT TIME ZONE org."timezone") - interval '5 months',
          date_trunc('month', now() AT TIME ZONE org."timezone"), interval '1 month') AS local_month, org."timezone" AS timezone FROM org),
        bounds AS (SELECT local_month, (local_month AT TIME ZONE timezone) AT TIME ZONE 'UTC' AS start_at,
          ((local_month + interval '1 month') AT TIME ZONE timezone) AT TIME ZONE 'UTC' AS end_at FROM months)
        SELECT to_char(local_month, 'YYYY-MM') AS month,
          (SELECT COUNT(*) FROM "Lead" l WHERE l."orgId"=${orgId}::uuid AND l."deletedAt" IS NULL
            AND l."createdAt">=bounds.start_at AND l."createdAt"<bounds.end_at
            ${rep ? Prisma.sql`AND l."assignedToId"=${user.id}::uuid` : Prisma.empty}) AS leads,
          (SELECT COUNT(*) FROM "Deal" d WHERE d."orgId"=${orgId}::uuid AND d."deletedAt" IS NULL
            AND d."createdAt">=bounds.start_at AND d."createdAt"<bounds.end_at
            ${rep ? Prisma.sql`AND d."ownerId"=${user.id}::uuid` : Prisma.empty}) AS deals
        FROM bounds ORDER BY local_month`,
    ),
  ]);
  const dailyActivity = dailyRows.map((row) => ({ date: row.day, count: Number(row.count) }));
  const pipeline: Record<
    string,
    { count: number; amount: number | null; amounts: Record<string, number> }
  > = {};
  const openAmounts: Record<string, number> = {};
  for (const row of dealGroups) {
    const stage = (pipeline[row.stage] ??= { count: 0, amount: 0, amounts: {} });
    const amount = Number(row._sum.amount ?? 0);
    stage.count += row._count._all;
    stage.amounts[row.currency] = amount;
    stage.amount = Object.keys(stage.amounts).length === 1 ? amount : null;
    if (row.stage !== 'WON' && row.stage !== 'LOST')
      openAmounts[row.currency] = (openAmounts[row.currency] ?? 0) + amount;
  }
  const totals = Object.values(openAmounts);
  const totalPipelineValue = totals.length > 1 ? null : (totals[0] ?? 0);
  const leadSources: Record<string, number> = {};
  const leadStatuses: Record<string, number> = {};
  for (const row of leadGroups) {
    leadSources[row.source] = (leadSources[row.source] ?? 0) + row._count._all;
    leadStatuses[row.status] = (leadStatuses[row.status] ?? 0) + row._count._all;
  }
  const taskBreakdown = { pending: 0, inProgress: 0, done: 0, overdue: 0, cancelled: 0 };
  for (const row of taskRows) {
    const count = Number(row.count), overdue = Number(row.overdue);
    if (row.status === 'TODO') taskBreakdown.pending = count - overdue;
    if (row.status === 'IN_PROGRESS') taskBreakdown.inProgress = count - overdue;
    if (row.status === 'DONE') taskBreakdown.done = count;
    if (row.status === 'CANCELLED') taskBreakdown.cancelled = count;
    taskBreakdown.overdue += overdue;
  }
  return {
    analytics: {
      leadSources,
      leadStatuses,
      taskBreakdown,
      monthlyIntake: monthlyRows.map((row) => ({ month: row.month, leads: Number(row.leads), deals: Number(row.deals) })),
    },
    openAmounts,
    leadCount,
    contactCount,
    companyCount,
    openTasks,
    totalPipelineValue,
    pipeline,
    recentActivities,
    dailyActivity,
    scope: rep ? 'PERSONAL' : 'ORGANIZATION',
  };
}
