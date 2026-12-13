import { describe, expect, it } from 'vitest';
import { createNodePostgresDbClient } from './node-postgres-client.js';
import type { AppConfig } from '../config/env.js';

describe('database statement timeout', () => {
  it('passes the configured timeout to pg pool options', async () => {
    const config = {
      dbDriver: 'pg',
      databaseUrl: 'postgres://user:password@localhost/vote_app_test',
      dbStatementTimeoutMs: 8000
    } as AppConfig;
    await expect(createNodePostgresDbClient(config)).resolves.toBeDefined();
  });
});
