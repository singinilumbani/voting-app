import type { Request } from 'express';
import type { AppConfig } from '../config/env.js';

export type TrustedProxyMode = 'none' | 'cloudflare' | 'vercel';

export interface ClientIpRequest {
  headers: {
    get(name: string): string | null;
  };
  socketAddress?: string;
}

export class ClientIpResolver {
  constructor(private readonly mode: TrustedProxyMode, private readonly secret?: string) {}

  resolve(request: ClientIpRequest): string {
    const cf = request.headers.get('cf-connecting-ip');
    const socket = request.socketAddress;

    if (this.mode === 'vercel') {
      const providedSecret = request.headers.get('x-proxy-secret');
      const forwarded = request.headers.get('x-forwarded-for');
      if (
        providedSecret &&
        this.secret &&
        constantTimeEqual(providedSecret, this.secret)
      ) {
        const first = forwarded?.split(',')[0]?.trim();
        if (first && isValidIp(first)) return normalizeIp(first);
      }
      if (cf && isValidIp(cf)) return normalizeIp(cf);
      if (socket && isValidIp(socket)) return normalizeIp(socket);
      return 'unknown';
    }

    if (this.mode === 'cloudflare') {
      if (cf && isValidIp(cf)) return normalizeIp(cf);
      if (socket && isValidIp(socket)) return normalizeIp(socket);
      return 'unknown';
    }

    if (socket && isValidIp(socket)) return normalizeIp(socket);
    return 'unknown';
  }
}

export function resolverFromConfig(config: Pick<AppConfig, 'trustedProxy' | 'proxySharedSecret'>) {
  return new ClientIpResolver(config.trustedProxy, config.proxySharedSecret);
}

export function expressRequestIpHeaders(request: Request) {
  return {
    headers: {
      get(name: string): string | null {
        const value = request.headers[name.toLowerCase()];
        if (Array.isArray(value)) return value[0] ?? null;
        return typeof value === 'string' ? value : null;
      }
    },
    socketAddress: request.socket.remoteAddress
  };
}

export function constantTimeEqual(left: string, right: string): boolean {
  const leftBytes = new TextEncoder().encode(left);
  const rightBytes = new TextEncoder().encode(right);
  let difference = leftBytes.length ^ rightBytes.length;
  const length = Math.max(leftBytes.length, rightBytes.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (leftBytes[index] ?? 0) ^ (rightBytes[index] ?? 0);
  }
  return difference === 0;
}

export function normalizeIp(value: string): string {
  return value.trim();
}

export function isValidIp(value: string): boolean {
  const candidate = normalizeIp(value).replace(/^\[|\]$/gu, '');
  if (candidate.includes(':')) return isValidIpv6(candidate);
  return isValidIpv4(candidate);
}

function isValidIpv4(value: string): boolean {
  const parts = value.split('.');
  if (parts.length !== 4) return false;
  return parts.every((part) => {
    if (!/^\d{1,3}$/u.test(part)) return false;
    const number = Number(part);
    return number <= 255 && (part === '0' || !part.startsWith('0'));
  });
}

function isValidIpv6(value: string): boolean {
  const lower = value.toLowerCase();
  if (!lower.includes(':')) return false;
  if (lower.includes('::')) {
    const pieces = lower.split('::');
    if (pieces.length !== 2) return false;
  } else if (lower.startsWith(':') || lower.endsWith(':')) {
    return false;
  }
  const zoneRemoved = lower.split('%')[0] ?? lower;
  const parts = zoneRemoved.split(':');
  let hextetCount = 0;
  let ipv4Found = false;
  for (const part of parts) {
    if (!part) continue;
    if (part.includes('.')) {
      if (!isValidIpv4(part)) return false;
      ipv4Found = true;
      hextetCount += 2;
    } else {
      if (!/^[0-9a-f]{1,4}$/u.test(part)) return false;
      hextetCount += 1;
    }
  }
  if (ipv4Found && !zoneRemoved.split(':').at(-1)?.includes('.')) return false;
  if (zoneRemoved.includes('::')) return hextetCount < 8;
  return hextetCount === 8;
}
