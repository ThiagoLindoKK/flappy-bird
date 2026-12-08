-- Execute uma vez no SQL Editor do Neon. Não contém credenciais.
CREATE TABLE IF NOT EXISTS natal_runs (
 id uuid PRIMARY KEY,
 player_id uuid NOT NULL,
 name varchar(20) NOT NULL,
 score integer NOT NULL CHECK(score > 0),
 seed bigint NOT NULL CHECK(seed BETWEEN 1 AND 4294967295),
 ticks integer NOT NULL CHECK(ticks BETWEEN 1 AND 72000),
 flaps jsonb NOT NULL,
 version text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS natal_runs_best ON natal_runs (version, player_id, score DESC, created_at, id);
CREATE TABLE IF NOT EXISTS natal_rate_limits (
 bucket text PRIMARY KEY,
 hits integer NOT NULL,
 expires_at timestamptz NOT NULL
);
-- Limpeza periódica opcional: DELETE FROM natal_rate_limits WHERE expires_at < now();
-- Apelidos não são contas verificadas. Nenhum e-mail, senha ou IP bruto é armazenado.
