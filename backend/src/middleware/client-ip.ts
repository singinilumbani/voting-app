import type { RequestHandler } from 'express';
import type { AppConfig } from '../config/env.js';
import {
  expressRequestIpHeaders,
  resolverFromConfig
} from '../core/client-ip.js';

export function clientIpMiddleware(config: Pick<AppConfig, 'trustedProxy' | 'proxySharedSecret'>): RequestHandler {
  const resolver = resolverFromConfig(config);
  return (request, response, next) => {
    response.locals.clientIp = resolver.resolve(expressRequestIpHeaders(request));
    next();
  };
}
