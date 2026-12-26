import { z } from 'zod';
const id = z.string().uuid();
const optionalEmail = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((v) => v.toLowerCase())
  .optional()
  .or(z.literal(''));
export const leadSchema = z
  .object({
    firstName: z.string().trim().min(1).max(60),
    lastName: z.string().trim().min(1).max(60),
    email: optionalEmail,
    phone: z.string().trim().max(30).optional(),
    companyName: z.string().trim().max(120).optional(),
    source: z.enum(['WEBSITE', 'REFERRAL', 'LINKEDIN', 'CAMPAIGN', 'OTHER']).optional(),
    status: z.enum(['NEW', 'CONTACTED', 'QUALIFIED', 'UNQUALIFIED', 'CONVERTED']).optional(),
    estimatedValue: z.number().min(0).max(1e9).refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 0.0001, "Use at most two decimal places").optional(),
    notes: z.string().max(2000).optional(),
    assignedToId: id.optional().nullable(),
  })
  .strict();
export const contactSchema = z
  .object({
    firstName: z.string().trim().min(1).max(60),
    lastName: z.string().trim().min(1).max(60),
    email: optionalEmail,
    phone: z.string().trim().max(30).optional(),
    title: z.string().trim().max(100).optional(),
    companyId: id.nullish(),
  })
  .strict();
export const companySchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    website: z.string().trim().max(300).optional(),
    industry: z.string().trim().max(100).optional(),
    size: z
      .enum(['SIZE_1_10', 'SIZE_11_50', 'SIZE_51_200', 'SIZE_201_500', 'SIZE_501_PLUS', 'UNKNOWN'])
      .optional(),
  })
  .strict();
export const dealSchema = z
  .object({
    title: z.string().trim().min(2).max(160),
    amount: z.number().min(0).max(1e9).refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 0.0001, "Use at most two decimal places"),
    currency: z
      .string()
      .regex(/^[A-Za-z]{3}$/)
      .transform((v) => v.toUpperCase())
      .optional(),
    stage: z.enum(['QUALIFICATION', 'PROPOSAL', 'NEGOTIATION', 'WON', 'LOST']).optional(),
    probability: z.number().int().min(0).max(100).optional(),
    expectedCloseDate: z.string().datetime().nullish(),
    companyId: id.nullish(),
    contactId: id.nullish(),
  })
  .strict();
export const taskSchema = z
  .object({
    title: z.string().trim().min(2).max(160),
    description: z.string().max(2000).optional(),
    status: z.enum(['TODO', 'IN_PROGRESS', 'DONE', 'CANCELLED']).optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
    dueAt: z.string().datetime().nullish(),
    assigneeId: id.optional(),
    relatedType: z.enum(['LEAD', 'CONTACT', 'COMPANY', 'DEAL']).optional(),
    relatedId: id.optional(),
  })
  .strict();
export const patchSchemas = {
  leads: leadSchema.partial(),
  contacts: contactSchema.partial(),
  companies: companySchema.partial(),
  deals: dealSchema.partial(),
  tasks: taskSchema.partial(),
};
