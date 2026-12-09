import { neon } from '@neondatabase/serverless';
export function database() {
  if (!process.env.DATABASE_URL) throw Object.assign(Error('O ranking ainda não foi configurado.'),{status:503});
  return neon(process.env.DATABASE_URL);
}
export async function limit(sql, key, max, seconds=60) {
  const rows=await sql`INSERT INTO natal_rate_limits(bucket,hits,expires_at)
    VALUES(${key},1,now()+${seconds}*interval '1 second')
    ON CONFLICT(bucket) DO UPDATE SET
      hits=CASE WHEN natal_rate_limits.expires_at < now() THEN 1 ELSE natal_rate_limits.hits+1 END,
      expires_at=CASE WHEN natal_rate_limits.expires_at < now() THEN now()+${seconds}*interval '1 second' ELSE natal_rate_limits.expires_at END
    RETURNING hits`;
  if(rows[0].hits>max) throw Object.assign(Error('Muitas tentativas. Aguarde um minuto e tente novamente.'),{status:429});
}
export async function top(sql) {
  return sql`SELECT id,name,score FROM (
    SELECT DISTINCT ON(player_id,lower(name)) id,player_id,name,score,created_at FROM natal_runs
    WHERE version IN ('natal-rank-1','natal-mp-1','natal-mp-2') ORDER BY player_id,lower(name),score DESC,created_at ASC,id ASC
  ) best ORDER BY score DESC,created_at ASC,id ASC LIMIT 5`;
}
