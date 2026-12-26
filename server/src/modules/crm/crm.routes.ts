import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { validateBody } from '../../middleware/validate.js';
import { validateUuidParam } from '../../middleware/validateUuidParam.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as controller from './crm.controller.js';
import {
  leadSchema,
  contactSchema,
  companySchema,
  dealSchema,
  taskSchema,
  patchSchemas,
} from './crm.validation.js';
export const crmRouter = Router();
crmRouter.use(authenticate);
crmRouter.param('resource', (req, _res, next, name: string) => {
  req.params.resource = name.toLowerCase();
  next();
});
const schemas = {
  leads: leadSchema,
  contacts: contactSchema,
  companies: companySchema,
  deals: dealSchema,
  tasks: taskSchema,
};
const resources = Object.keys(schemas) as Array<keyof typeof schemas>;
crmRouter.get('/dashboard', asyncHandler(controller.dashboard));
for (const resource of resources) {
  crmRouter.get(`/:resource(${resource})`, asyncHandler(controller.list));
  crmRouter.get(`/:resource(${resource})/:id`, validateUuidParam, asyncHandler(controller.get));
  crmRouter.post(
    `/:resource(${resource})`,
    validateBody(schemas[resource]),
    asyncHandler(controller.create),
  );
  crmRouter.patch(
    `/:resource(${resource})/:id`,
    validateUuidParam,
    validateBody(patchSchemas[resource]),
    asyncHandler(controller.update),
  );
  crmRouter.delete(
    `/:resource(${resource})/:id`,
    validateUuidParam,
    authorize('ADMIN', 'MANAGER'),
    asyncHandler(controller.remove),
  );
}
