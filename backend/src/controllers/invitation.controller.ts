import type { RequestHandler, Response } from 'express';
import { AppError, UnauthorizedError, ValidationError } from '../core/app-error.js';
import type { InvitationService } from '../services/invitation.service.js';

export class InvitationController {
  readonly dispatch: RequestHandler = async (request, response) => {
    const result = await this.serviceFor(response).dispatch(
      authenticatedHost(response).id,
      param(request, 'stationId')
    );
    response.status(200).json(result);
  };

  readonly resend: RequestHandler = async (request, response) => {
    const result = await this.serviceFor(response).resend(
      authenticatedHost(response).id,
      param(request, 'stationId'),
      param(request, 'memberId')
    );
    response.status(200).json(result);
  };

  readonly status: RequestHandler = async (request, response) => {
    const result = await this.serviceFor(response).status(
      authenticatedHost(response).id,
      param(request, 'stationId')
    );
    response.status(200).json(result);
  };

  private serviceFor(response: Response): InvitationService {
    const service = response.locals.invitationService;
    if (!service) throw new AppError('errors.dispatch.notConfigured', 503);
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
