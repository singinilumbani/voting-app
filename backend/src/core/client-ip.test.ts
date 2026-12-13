import { describe, expect, it } from 'vitest';
import { ClientIpResolver } from './client-ip.js';

function request(headers: Record<string, string>, socketAddress?: string) {
  return {
    headers: {
      get(name: string) {
        return headers[name.toLowerCase()] ?? null;
      }
    },
    socketAddress
  };
}

describe('ClientIpResolver', () => {
  it('uses cf-connecting-ip in cloudflare mode and ignores XFF', () => {
    const resolver = new ClientIpResolver('cloudflare');
    expect(resolver.resolve(request({
      'cf-connecting-ip': '203.0.113.10',
      'x-forwarded-for': '198.51.100.10'
    }, '192.0.2.1'))).toBe('203.0.113.10');
  });

  it('uses socket in none mode and ignores forwarded headers', () => {
    const resolver = new ClientIpResolver('none');
    expect(resolver.resolve(request({
      'cf-connecting-ip': '203.0.113.10',
      'x-forwarded-for': '198.51.100.10'
    }, '192.0.2.2'))).toBe('192.0.2.2');
  });

  it('uses the first valid XFF value in vercel mode with the correct secret', () => {
    const resolver = new ClientIpResolver('vercel', '12345678901234567890123456789012');
    expect(resolver.resolve(request({
      'x-proxy-secret': '12345678901234567890123456789012',
      'x-forwarded-for': '198.51.100.20, 203.0.113.20',
      'cf-connecting-ip': '192.0.2.20'
    }))).toBe('198.51.100.20');
  });

  it('rejects forged XFF without secret and falls back to CF', () => {
    const resolver = new ClientIpResolver('vercel', '12345678901234567890123456789012');
    expect(resolver.resolve(request({
      'x-forwarded-for': '198.51.100.30',
      'cf-connecting-ip': '203.0.113.30'
    }))).toBe('203.0.113.30');
  });

  it('rejects wrong secret and falls back', () => {
    const resolver = new ClientIpResolver('vercel', '12345678901234567890123456789012');
    expect(resolver.resolve(request({
      'x-proxy-secret': 'wrong',
      'x-forwarded-for': '198.51.100.40',
      'cf-connecting-ip': '203.0.113.40'
    }))).toBe('203.0.113.40');
  });

  it('validates IPv6 and invalid values', () => {
    const resolver = new ClientIpResolver('vercel', '12345678901234567890123456789012');
    expect(resolver.resolve(request({
      'x-proxy-secret': '12345678901234567890123456789012',
      'x-forwarded-for': '2001:db8::1',
      'cf-connecting-ip': '203.0.113.50'
    }))).toBe('2001:db8::1');
    expect(resolver.resolve(request({
      'x-proxy-secret': '12345678901234567890123456789012',
      'x-forwarded-for': 'not-an-ip',
      'cf-connecting-ip': '203.0.113.51'
    }))).toBe('203.0.113.51');
  });

  it('returns unknown when no valid fallback exists', () => {
    const resolver = new ClientIpResolver('vercel', '12345678901234567890123456789012');
    expect(resolver.resolve(request({
      'x-forwarded-for': 'forged',
      'cf-connecting-ip': 'bad'
    }, 'bad'))).toBe('unknown');
  });
});
