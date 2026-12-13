import type { RequestHandler, Response } from 'express';
import { AppError, UnauthorizedError, ValidationError } from '../core/app-error.js';
import type { AnalyticsService } from '../services/analytics.service.js';
import { z } from 'zod';

const auditQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(500).optional().default(500),
  before: z.string().datetime({ offset: true }).optional()
});

export class AnalyticsController {
  readonly snapshot: RequestHandler = async (request, response) => {
    const result = await this.serviceFor(response).snapshot(
      authenticatedHost(response).id,
      param(request, 'stationId')
    );
    response.status(200).json(result);
  };

  readonly audit: RequestHandler = async (request, response) => {
    const parsed = auditQuerySchema.safeParse(request.query);
    if (!parsed.success) throw new ValidationError();
    const result = await this.serviceFor(response).audit(
      authenticatedHost(response).id,
      param(request, 'stationId'),
      parsed.data.limit,
      parsed.data.before
    );
    response.status(200).json(result);
  };

  readonly exportCsv: RequestHandler = async (request, response) => {
    const content = await this.serviceFor(response).exportCsv(
      authenticatedHost(response).id,
      param(request, 'stationId')
    );
    response.type('text/csv; charset=utf-8');
    response.setHeader('Content-Disposition', 'attachment; filename="analytics.csv"');
    response.status(200).send(content);
  };

  private serviceFor(response: Response): AnalyticsService {
    const service = response.locals.analyticsService;
    if (!service) throw new AppError('errors.analytics.not_configured', 503);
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
