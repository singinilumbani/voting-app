import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { decryptEmailPayload } from "../../../backend/src/emails/crypto.ts";

const here = dirname(fileURLToPath(import.meta.url));
const backendDirectory = resolve(here, "..", "..", "..", "backend");
const requireFromBackend = createRequire(resolve(backendDirectory, "package.json"));
const dotenv = requireFromBackend("dotenv");
dotenv.config({ path: resolve(backendDirectory, ".env.local") });
const { Client } = requireFromBackend("pg");
const client = new Client({ connectionString: process.env.DATABASE_URL });

await client.connect();
try {
  const job = await client.query(
    `SELECT encrypted_payload
       FROM email_jobs
      WHERE template_key = 'host.verify_email'
        AND status IN ('QUEUED', 'SENT')
      ORDER BY created_at DESC
      LIMIT 1`,
  );
  if (!job.rows[0]?.encrypted_payload) {
    throw new Error("No sent verification payload found.");
  }
  const payload = await decryptEmailPayload(
    process.env.EMAIL_PAYLOAD_SECRET,
    job.rows[0].encrypted_payload,
  );
  const url = new URL(payload.link);
  const token = url.searchParams.get("token");
  if (!token) throw new Error("Verification payload did not contain a token.");

  const tokenHash = createHash("sha256").update(token).digest("hex");
  const row = await client.query(
    `SELECT vt.used_at IS NULL AS unused,
            vt.expires_at > now() AS not_expired,
            u.email_verified_at IS NOT NULL AS host_verified
       FROM email_verification_tokens vt
       JOIN users u ON u.id = vt.user_id
      WHERE vt.token_hash = $1
      LIMIT 1`,
    [tokenHash],
  );
  const before = row.rows[0] ?? null;

  const response = await fetch(
    `http://localhost:8787/api/v1/host/auth/verify-email?token=${encodeURIComponent(token)}`,
  );
  const status = response.status;

  const after = await client.query(
    `SELECT u.email_verified_at IS NOT NULL AS host_verified
       FROM email_verification_tokens vt
       JOIN users u ON u.id = vt.user_id
      WHERE vt.token_hash = $1
      LIMIT 1`,
    [tokenHash],
  );

  console.log(
    JSON.stringify({
      verifyStatus: status,
      before,
      hostVerifiedAfter: after.rows[0]?.host_verified ?? false,
    }),
  );
} finally {
  await client.end();
}
