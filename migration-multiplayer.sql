BEGIN;
-- Preserva todas as partidas existentes; agora pontuação zero também é válida.
ALTER TABLE natal_runs DROP CONSTRAINT IF EXISTS natal_runs_score_check;
ALTER TABLE natal_runs ADD CONSTRAINT natal_runs_score_check CHECK(score >= 0);
ALTER TABLE natal_runs ADD COLUMN IF NOT EXISTS ability text;
ALTER TABLE natal_runs ADD COLUMN IF NOT EXISTS actions jsonb NOT NULL DEFAULT '[]';
ALTER TABLE natal_runs ADD COLUMN IF NOT EXISTS antlers boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS natal_profiles (
 player_id uuid PRIMARY KEY,
 coins integer NOT NULL DEFAULT 0 CHECK(coins >= 0),
 owned jsonb NOT NULL DEFAULT '[]',
 ability text,
 antlers boolean NOT NULL DEFAULT false,
 wins integer NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS natal_rooms (
 code varchar(6) PRIMARY KEY,
 revision integer NOT NULL DEFAULT 0,
 data jsonb NOT NULL,
 expires_at timestamptz NOT NULL DEFAULT now()+interval '2 hours'
);
CREATE TABLE IF NOT EXISTS natal_rewards (
 match_id uuid PRIMARY KEY,
 player_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
