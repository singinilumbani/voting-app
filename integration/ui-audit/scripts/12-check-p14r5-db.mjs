import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const backendDirectory = "L:\\voting-app\\backend";
const requireFromBackend = createRequire(resolve(backendDirectory, "package.json"));
const dotenv = requireFromBackend("dotenv");
dotenv.config({ path: resolve(backendDirectory, ".env.local"), override: true });
const { Client } = requireFromBackend("pg");

const privatePath = "L:\\voting-app\\integration\\ui-audit\\.tmp\\12-p14r5-private.json";
const credentials = JSON.parse(await readFile(privatePath, "utf8"));
const db = new Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  const user = await db.query(
    "SELECT email_verified_at IS NOT NULL AS verified FROM users WHERE username = $1",
    [credentials.username],
  );
  if (user.rows.length === 0) {
    console.log(JSON.stringify({ usernameFound: false, verified: false, stationCount: null }));
  } else {
    const stations = await db.query(
      "SELECT count(*)::int AS count FROM polling_stations WHERE host_id = (SELECT id FROM users WHERE username = $1)",
      [credentials.username],
    );
    console.log(JSON.stringify({
      usernameFound: true,
      verified: user.rows[0].verified === true,
      stationCount: stations.rows[0]?.count ?? null,
    }));
  }
} finally {
  await db.end();
}
