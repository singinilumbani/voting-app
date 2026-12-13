import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

describe('client IP consumers', () => {
  it('uses no direct forwarded-header reads outside the resolver', async () => {
    const files = [
      'src/controllers/host-auth.controller.ts',
      'src/controllers/voting.controller.ts',
      'src/services/host-auth.service.ts',
      'src/services/voting.service.ts',
      'src/middleware/client-ip.ts',
      'src/core/client-ip.ts'
    ];
    for (const file of files) {
      const source = await readFile(file, 'utf8');
      if (file === 'src/core/client-ip.ts') continue;
      expect(source).not.toMatch(/cf-connecting-ip|x-forwarded-for|x-real-ip/iu);
    }
  });

  it('consumers pass a derived clientIp value', async () => {
    const authController = await readFile('src/controllers/host-auth.controller.ts', 'utf8');
    const votingController = await readFile('src/controllers/voting.controller.ts', 'utf8');
    expect(authController).toContain('response.locals.clientIp');
    expect(votingController).toContain('response.locals.clientIp');
  });
});
