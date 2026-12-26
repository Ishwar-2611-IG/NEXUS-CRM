import type {Request,Response} from 'express';import {env} from '../../config/env.js';import {REFRESH_COOKIE_NAME,REFRESH_TOKEN_TTL_MS} from '../../constants.js';import * as service from './auth.service.js';
const cookieOptions={httpOnly:true,secure:env.COOKIE_SECURE,sameSite:'lax' as const,path:'/api/v1/auth',maxAge:REFRESH_TOKEN_TTL_MS};
function send(res:Response,result:Awaited<ReturnType<typeof service.login>>){res.cookie(REFRESH_COOKIE_NAME,result.refreshToken,cookieOptions);res.json({success:true,data:{accessToken:result.accessToken,user:result.user}});}
export async function register(req:Request,res:Response){const result=await service.register(req.body);res.status(202).json({success:true,data:result});}
export async function login(req:Request,res:Response){send(res,await service.login(req.body,req.get('user-agent')));}
export async function refresh(req:Request,res:Response){send(res,await service.refresh(req.cookies[REFRESH_COOKIE_NAME],req.get('user-agent')));}
export async function logout(req:Request,res:Response){await service.logout(req.cookies[REFRESH_COOKIE_NAME]);res.clearCookie(REFRESH_COOKIE_NAME,{...cookieOptions,maxAge:undefined});res.json({success:true,data:{message:'Signed out successfully'}});}
export async function me(req:Request,res:Response){res.json({success:true,data:{user:req.user}});}
export async function verifyEmail(req:Request,res:Response){res.json({success:true,data:await service.verifyEmail(req.body.token)});}
export async function resendVerification(req:Request,res:Response){res.json({success:true,data:await service.resendVerification(req.body.email)});}
export async function forgotPassword(req:Request,res:Response){res.json({success:true,data:await service.requestPasswordReset(req.body.email)});}
export async function resetPassword(req:Request,res:Response){res.json({success:true,data:await service.resetPassword(req.body.token,req.body.password)});}
