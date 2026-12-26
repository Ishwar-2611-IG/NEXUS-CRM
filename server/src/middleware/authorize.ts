import type {RequestHandler} from 'express';
import type {Role} from '@prisma/client';
import {AppError} from '../errors/AppError.js';
export const authorize=(...roles:Role[]):RequestHandler=>(req,_res,next)=>{if(!req.user)return next(new AppError(401,'UNAUTHENTICATED','Authentication required'));if(!roles.includes(req.user.role))return next(new AppError(403,'FORBIDDEN','Insufficient permissions'));next();};
