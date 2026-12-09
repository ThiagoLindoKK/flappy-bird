// The additive migration runs before Vercel serves the new API.
import { database } from '../server/db.js';
export async function migrateOutfits(sql) {
  await sql`ALTER TABLE natal_profiles ADD COLUMN IF NOT EXISTS outfit jsonb NOT NULL DEFAULT '{}'`;
  await sql`ALTER TABLE natal_runs ADD COLUMN IF NOT EXISTS outfit jsonb NOT NULL DEFAULT '{}'`;
}
if (process.argv[1]?.endsWith('/migrate-outfits.mjs')) {
  try { process.loadEnvFile('.env.local'); } catch {}
  await migrateOutfits(database());
}
