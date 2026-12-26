import type { RequestHandler } from 'express';
import { AppError } from '../errors/AppError.js';

export const validateUuidParam: RequestHandler = (req, _res, next) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.params.id ?? '')) {
    return next(new AppError(400, 'INVALID_ID', 'A valid record ID is required'));
  }
  next();
};
