import net from 'node:net';
import { readFile } from 'node:fs/promises';
import pg from 'pg';

const { Client } = pg;

function readEnvValues(text) {
  const values = new Map();
  for (const line of text.split(/\r?\n/u)) {
    const match = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/u.exec(line);
    if (match) values.set(match[1], match[2]);
  }
  return values;
}

async function tcpOpen(host, port) {
  return new Promise((resolve) => {
    let settled = false;
    const socket = net.createConnection({ host, port });
    const finish = (result) => {
      if (settled) return;
      settled = true;
      socket.removeAllListeners();
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(3000);
    socket.once('connect', () => finish({ ok: true }));
    socket.once('timeout', () => finish({ ok: false, code: 'TIMEOUT' }));
    socket.once('error', (error) =>
      finish({ ok: false, code: error.code ?? 'OTHER' })
    );
  });
}

function classify(error) {
  const code = error?.code;
  if (code === '28P01') return 'AUTH_FAILED';
  if (code === '3D000') return 'DATABASE_MISSING';
  if (code === '28000' || code === '42704') return 'ROLE_MISSING';
  if (code === 'ECONNREFUSED') return 'ECONNREFUSED';
  if (code === 'ETIMEDOUT' || code === 'TIMEOUT') return 'TIMEOUT';
  return code ? `OTHER(${code})` : 'OTHER';
}

async function checkUrl(label, connectionString) {
  let url;
  try {
    url = new URL(connectionString);
  } catch {
    console.log(`${label}: OTHER(INVALID_URL)`);
    return;
  }

  const host = url.hostname || '(missing)';
  const port = Number(url.port || 5432);
  const database = url.pathname.replace(/^\/+/u, '') || '(missing)';
  let user = '(missing)';
  try {
    user = decodeURIComponent(url.username || '(missing)');
  } catch {
    user = '(invalid)';
  }

  const tcp = await tcpOpen(host, port);
  if (!tcp.ok) {
    const category =
      tcp.code === 'ECONNREFUSED'
        ? 'ECONNREFUSED'
        : tcp.code === 'TIMEOUT'
          ? 'TIMEOUT'
          : tcp.code
            ? `OTHER(${tcp.code})`
            : 'OTHER';
    console.log(
      `${label}: host=${host} port=${port} database=${database} user=${user} password=(hidden) ${category}`
    );
    return;
  }

  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 3000,
    statement_timeout: 3000,
    query_timeout: 3000
  });
  try {
    await client.connect();
    await client.query('select 1');
    console.log(
      `${label}: host=${host} port=${port} database=${database} user=${user} password=(hidden) OK`
    );
  } catch (error) {
    console.log(
      `${label}: host=${host} port=${port} database=${database} user=${user} password=(hidden) ${classify(error)}`
    );
  } finally {
    await client.end().catch(() => undefined);
  }
}

const envText = await readFile(new URL('../.env.local', import.meta.url), 'utf8');
const env = readEnvValues(envText);

const databaseUrl = env.get('DATABASE_URL');
const testDatabaseUrl = env.get('TEST_DATABASE_URL');

if (!databaseUrl) console.log('DATABASE_URL: MISSING');
else await checkUrl('DATABASE_URL', databaseUrl);

if (!testDatabaseUrl) console.log('TEST_DATABASE_URL: MISSING');
else await checkUrl('TEST_DATABASE_URL', testDatabaseUrl);
