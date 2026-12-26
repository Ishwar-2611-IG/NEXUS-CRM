import { Router, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../../config/env.js';
import { createRateLimitStore } from '../../config/rate-limit-store.js';
import * as controller from './auth.controller.js';
import { loginSchema, registerSchema, emailSchema, tokenSchema, resetPasswordSchema } from './auth.validation.js';
import { validateBody } from '../../middleware/validate.js';
import { authenticate } from '../../middleware/authenticate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

export const authRouter = Router();
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  store: createRateLimitStore('auth'),
  message: { success: false, error: { code: 'RATE_LIMITED', message: 'Too many authentication attempts' } },
});

// Cookie-mutating endpoints accept only same-origin browser requests with a non-simple custom header.
const requireSameOriginAjax: RequestHandler = (req, res, next) => {
  if (req.get('origin') !== env.CLIENT_URL || req.get('X-Requested-With') !== 'XMLHttpRequest') {
    return res.status(403).json({ success: false, error: { code: 'CSRF_CHECK_FAILED', message: 'Request verification failed' } });
  }
  next();
};

authRouter.post('/register', requireSameOriginAjax, limiter, validateBody(registerSchema), asyncHandler(controller.register));
authRouter.post('/login', requireSameOriginAjax, limiter, validateBody(loginSchema), asyncHandler(controller.login));
authRouter.post('/verify-email', requireSameOriginAjax, limiter, validateBody(tokenSchema), asyncHandler(controller.verifyEmail));
authRouter.post('/resend-verification', requireSameOriginAjax, limiter, validateBody(emailSchema), asyncHandler(controller.resendVerification));
authRouter.post('/forgot-password', requireSameOriginAjax, limiter, validateBody(emailSchema), asyncHandler(controller.forgotPassword));
authRouter.post('/reset-password', requireSameOriginAjax, limiter, validateBody(resetPasswordSchema), asyncHandler(controller.resetPassword));
authRouter.post('/refresh', requireSameOriginAjax, asyncHandler(controller.refresh));
authRouter.post('/logout', requireSameOriginAjax, asyncHandler(controller.logout));
authRouter.get('/me', authenticate, asyncHandler(controller.me));
