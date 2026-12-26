import type { RequestHandler } from 'express';
import { prisma } from '../config/prisma.js';
import { verifyAccessToken } from '../utils/tokens.js';
import { AppError } from '../errors/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
export const authenticate: RequestHandler = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer '))
    throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required');
  let claims;
  try {
    claims = verifyAccessToken(header.slice(7));
  } catch {
    throw new AppError(401, 'UNAUTHENTICATED', 'Invalid or expired session');
  }
  const user = await prisma.user.findFirst({
    where: {
      id: claims.sub,
      orgId: claims.orgId,
      status: 'ACTIVE',
      sessionVersion: claims.sessionVersion ?? 0,
      emailVerifiedAt: { not: null },
      organization: { status: 'ACTIVE' },
    },
    select: { id: true, orgId: true, role: true, name: true, email: true },
  });
  if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Account is unavailable');
  req.user = user;
  next();
});
