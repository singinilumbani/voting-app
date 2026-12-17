import type { RequestHandler, Response } from 'express';
import { z } from 'zod';
import { AppError, UnauthorizedError, ValidationError } from '../core/app-error.js';
import type { RosterService } from '../services/roster.service.js';

const rowSchema = z.object({
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z.string().optional()
});

const importSchema = z.object({ rows: z.array(rowSchema).max(500) });

const listSchema = z.object({
  search: z.string().max(200).optional().default(''),
  dispatchStatus: z.enum(['NOT_SENT', 'QUEUED', 'SENT', 'FAILED']).optional(),
  hasVoted: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(200).optional().default(50)
});

export class RosterController {
  readonly list: RequestHandler = async (request, response) => {
    const input = parseQuery(listSchema, request.query);
    const result = await this.serviceFor(response).list(
      authenticatedHost(response).id,
      param(request, 'stationId'),
      {
        search: input.search,
        dispatchStatus: input.dispatchStatus,
        hasVoted: input.hasVoted === undefined ? undefined : input.hasVoted === 'true',
        page: input.page,
        pageSize: input.pageSize
      }
    );
    response.status(200).json(result);
  };

  readonly import: RequestHandler = async (request, response) => {
    const input = parseBody(importSchema, request.body);
    const result = await this.serviceFor(response).import(
      authenticatedHost(response).id,
      param(request, 'stationId'),
      input.rows
    );
    response.status(200).json(result);
  };

  readonly add: RequestHandler = async (request, response) => {
    const input = parseBody(rowSchema, request.body);
    const member = await this.serviceFor(response).add(
      authenticatedHost(response).id,
      param(request, 'stationId'),
      input
    );
    response.status(201).json({ member });
  };

  readonly update: RequestHandler = async (request, response) => {
    const input = parseBody(rowSchema, request.body);
    const member = await this.serviceFor(response).update(
      authenticatedHost(response).id,
      param(request, 'stationId'),
      param(request, 'memberId'),
      input
    );
    response.status(200).json({ member });
  };

  readonly delete: RequestHandler = async (request, response) => {
    await this.serviceFor(response).delete(
      authenticatedHost(response).id,
      param(request, 'stationId'),
      param(request, 'memberId')
    );
    response.status(204).end();
  };

  readonly exportCsv: RequestHandler = async (request, response) => {
    const content = await this.serviceFor(response).exportCsv(
      authenticatedHost(response).id,
      param(request, 'stationId')
    );
    response.type('text/csv; charset=utf-8');
    response.setHeader('Content-Disposition', 'attachment; filename="roster.csv"');
    response.status(200).send(content);
  };

  private serviceFor(response: Response): RosterService {
    const service = response.locals.rosterService;
    if (!service) throw new AppError('errors.roster.notConfigured', 503);
    return service;
  }
}

function authenticatedHost(response: Response) {
  const host = response.locals.authenticatedHost?.host;
  if (!host) throw new UnauthorizedError();
  return host;
}

function param(request: Parameters<RequestHandler>[0], key: string): string {
  const value = request.params[key];
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new ValidationError({ reason: 'errors.validation.failed' });
  }
  return value;
}

function parseBody<T extends z.ZodType>(schema: T, body: unknown): z.infer<T> {
  const result = schema.safeParse(body);
  if (!result.success) throw new ValidationError({ reason: 'errors.validation.failed' });
  return result.data;
}

function parseQuery<T extends z.ZodType>(schema: T, query: unknown): z.infer<T> {
  const result = schema.safeParse(query);
  if (!result.success) throw new ValidationError({ reason: 'errors.validation.failed' });
  return result.data;
}
