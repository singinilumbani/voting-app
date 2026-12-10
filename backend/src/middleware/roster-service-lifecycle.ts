import type { RequestHandler } from 'express';
import type { DbClient } from '../db/client.js';
import type { RosterService } from '../services/roster.service.js';

export type RosterServiceFactory = (client: DbClient) => RosterService;

export function rosterServiceLifecycle(factory: RosterServiceFactory): RequestHandler {
  return (request, response, next) => {
    if (!response.locals.databaseClient) {
      next();
      return;
    }
    response.locals.rosterService = factory(response.locals.databaseClient);
    next();
  };
}
