import type { ErrorRequestHandler } from 'express';
import { Prisma } from '@prisma/client';
import { AppError } from '../errors/AppError.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err?.type === 'entity.parse.failed' || err?.type === 'entity.too.large') {
    const tooLarge = err.type === 'entity.too.large';
    res
      .status(tooLarge ? 413 : 400)
      .json({
        success: false,
        error: {
          code: tooLarge ? 'PAYLOAD_TOO_LARGE' : 'INVALID_BODY',
          message: tooLarge ? 'Request body is too large' : 'Invalid request body',
        },
      });
    return;
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res
        .status(409)
        .json({
          success: false,
          error: { code: 'CONFLICT', message: 'A record with this value already exists' },
        });
      return;
    }
    if (err.code === 'P2004') {
      res
        .status(409)
        .json({
          success: false,
          error: {
            code: 'TENANT_RELATION_CONFLICT',
            message: 'Related records must belong to the same organization',
          },
        });
      return;
    }
    if (err.code === 'P2003') {
      res
        .status(409)
        .json({
          success: false,
          error: {
            code: 'RELATION_CONFLICT',
            message: 'This record is still referenced by another record',
          },
        });
      return;
    }
    if (err.code === 'P2025') {
      res
        .status(404)
        .json({ success: false, error: { code: 'NOT_FOUND', message: 'Record not found' } });
      return;
    }
  }
  const known = err instanceof AppError ? err : null;
  const status = known?.statusCode ?? 500;
  if (!known)
    logger.error({ err, requestId: req.headers['x-request-id'] }, 'Unhandled request error');
  res
    .status(status)
    .json({
      success: false,
      error: {
        code: known?.code ?? 'INTERNAL_ERROR',
        message:
          known?.message ??
          (env.NODE_ENV === 'production' ? 'Something went wrong' : String(err?.message ?? err)),
      },
    });
};
