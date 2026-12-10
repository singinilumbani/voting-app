import type { RequestHandler } from 'express';
import type { DbClient } from '../db/client.js';
import type { InvitationService } from '../services/invitation.service.js';

export type InvitationServiceFactory = (client: DbClient) => InvitationService;

export function invitationServiceLifecycle(factory: InvitationServiceFactory): RequestHandler {
  return (_request, response, next) => {
    if (!response.locals.databaseClient) return next();
    response.locals.invitationService = factory(response.locals.databaseClient);
    next();
  };
}
