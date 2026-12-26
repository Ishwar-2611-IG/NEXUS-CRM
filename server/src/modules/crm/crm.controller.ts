import type { Request, Response } from 'express';
import * as service from './crm.service.js';
import type { Resource } from './crm.service.js';
import { AppError } from '../../errors/AppError.js';
function integerParam(value: unknown, fallback: number, max: number) {
  if (value === undefined) return fallback;
  if (
    typeof value !== 'string' ||
    !/^\d+$/.test(value) ||
    Number(value) < 1 ||
    Number(value) > max
  ) {
    throw new AppError(400, 'INVALID_PAGINATION', 'Pagination is outside the supported range');
  }
  return Number(value);
}
export async function list(req: Request, res: Response) {
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  const stage = typeof req.query.stage === 'string' ? req.query.stage : undefined;
  if (status && !['NEW', 'CONTACTED', 'QUALIFIED', 'UNQUALIFIED', 'CONVERTED'].includes(status))
    throw new AppError(400, 'INVALID_FILTER', 'Invalid lead status filter');
  if (stage && !['QUALIFICATION', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST'].includes(stage))
    throw new AppError(400, 'INVALID_FILTER', 'Invalid deal stage filter');
  const result = await service.list(req.user!, req.params.resource as Resource, {
    page: integerParam(req.query.page, 1, 20000000),
    limit: integerParam(req.query.limit, 20, 100),
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
    status,
    stage,
  });
  res.json({ success: true, data: result.items, meta: result.meta });
}
export async function get(req: Request, res: Response) {
  const data = await service.get(req.user!, req.params.resource as Resource, req.params.id);
  res.json({ success: true, data });
}
export async function create(req: Request, res: Response) {
  const data = await service.create(req.user!, req.params.resource as Resource, req.body);
  res.status(201).json({ success: true, data });
}
export async function update(req: Request, res: Response) {
  const data = await service.update(
    req.user!,
    req.params.resource as Resource,
    req.params.id,
    req.body,
  );
  res.json({ success: true, data });
}
export async function remove(req: Request, res: Response) {
  await service.remove(req.user!, req.params.resource as Resource, req.params.id);
  res.status(204).send();
}
export async function dashboard(req: Request, res: Response) {
  res.json({ success: true, data: await service.dashboard(req.user!) });
}
