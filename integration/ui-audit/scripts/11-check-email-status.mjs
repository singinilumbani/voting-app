import { createRequire } from "node:module";
import { resolve } from "node:path";

const backendDirectory = "L:\\voting-app\\backend";
const requireFromBackend = createRequire(resolve(backendDirectory, "package.json"));
const dotenv = requireFromBackend("dotenv");
dotenv.config({ path: resolve(backendDirectory, ".env.local"), override: true });
const { Client } = requireFromBackend("pg");

const db = new Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  const result = await db.query(
    "SELECT status, last_error FROM email_jobs WHERE template_key = 'host.verify_email' ORDER BY created_at DESC LIMIT 1",
  );
  console.log(
    JSON.stringify({
      status: result.rows[0]?.status ?? null,
      lastErrorPresent: Boolean(result.rows[0]?.last_error),
    }),
  );
} finally {
  await db.end();
}
