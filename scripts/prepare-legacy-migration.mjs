import { readMigrationFiles } from "drizzle-orm/migrator";

// Build a temporary reference from the original SQL files, without rewriting the existing tables.
const migrations = readMigrationFiles({ migrationsFolder: "./drizzle" });
const legacy = migrations.slice(0, 3).flatMap(({ sql }) => sql).join("\n")
  .replaceAll('"public".', "pg_temp.")
  .replace(/CREATE TABLE /g, "CREATE TEMP TABLE ")
  .replace(/\n\);/g, "\n) ON COMMIT DROP;")
  .replace(/ALTER TABLE "/g, 'ALTER TABLE pg_temp."')
  .replace(/(CREATE INDEX "[^"]+" ON )"/g, '$1pg_temp."');

const journal = migrations.slice(0, 4).map(({ hash, folderMillis }) =>
  `('${hash}', ${folderMillis})`,
);

console.log(`DO $migration$
BEGIN
SET LOCAL search_path TO public, pg_temp;
CREATE SCHEMA IF NOT EXISTS drizzle;
CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (
  id serial PRIMARY KEY,
  hash text NOT NULL,
  created_at bigint
);
LOCK TABLE drizzle.__drizzle_migrations IN EXCLUSIVE MODE;

DO $check$
BEGIN
  IF EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations) THEN
    RAISE EXCEPTION 'Le journal Drizzle contient déjà des migrations.';
  END IF;
  IF to_regclass('public.account') IS NOT NULL THEN
    RAISE EXCEPTION 'La table account existe déjà.';
  END IF;
END
$check$;

${legacy}

DO $verify$
DECLARE
  missing text;
BEGIN
  WITH tables AS (
    SELECT t.oid AS reference, a.oid AS actual, t.relname
    FROM pg_class t
    LEFT JOIN pg_class a ON a.relname = t.relname AND a.relnamespace = 'public'::regnamespace
    WHERE t.relnamespace = pg_my_temp_schema()
      AND t.relkind = 'r'
      AND t.relname IN ('santa', 'participant', 'assignment', 'message', 'wishlist')
  ),
  differences AS (
    SELECT 'table ' || relname AS item FROM tables WHERE actual IS NULL
    UNION ALL
    SELECT format('colonne %I.%I', t.relname, c.attname)
    FROM tables t
    JOIN pg_attribute c ON c.attrelid = t.reference AND c.attnum > 0 AND NOT c.attisdropped
    LEFT JOIN pg_attrdef d ON d.adrelid = c.attrelid AND d.adnum = c.attnum
    WHERE t.actual IS NOT NULL AND NOT EXISTS (
      SELECT FROM pg_attribute a
      LEFT JOIN pg_attrdef ad ON ad.adrelid = a.attrelid AND ad.adnum = a.attnum
      WHERE a.attrelid = t.actual AND a.attname = c.attname AND NOT a.attisdropped
        AND a.atttypid = c.atttypid AND a.atttypmod = c.atttypmod AND a.attnotnull = c.attnotnull
        AND pg_get_expr(ad.adbin, ad.adrelid) IS NOT DISTINCT FROM pg_get_expr(d.adbin, d.adrelid)
    )
    UNION ALL
    SELECT format('contrainte de %I (%s)', t.relname, regexp_replace(pg_get_constraintdef(c.oid), 'pg_temp(_[0-9]+)?\\.', '', 'g'))
    FROM tables t
    JOIN pg_constraint c ON c.conrelid = t.reference
    WHERE t.actual IS NOT NULL AND NOT EXISTS (
      SELECT FROM pg_constraint a WHERE a.conrelid = t.actual AND a.convalidated
        AND pg_get_constraintdef(a.oid) = regexp_replace(pg_get_constraintdef(c.oid), 'pg_temp(_[0-9]+)?\\.', '', 'g')
    )
    UNION ALL
    SELECT format('index de %I (%s)', t.relname, columns.names)
    FROM tables t
    JOIN pg_index i ON i.indrelid = t.reference AND NOT i.indisunique
    CROSS JOIN LATERAL (
      SELECT string_agg(pg_get_indexdef(i.indexrelid, n, false), ', ' ORDER BY n) AS names
      FROM generate_series(1, i.indnatts) n
    ) columns
    WHERE t.actual IS NOT NULL AND NOT EXISTS (
      SELECT FROM pg_index a
      WHERE a.indrelid = t.actual AND a.indisvalid AND a.indpred IS NULL
        AND a.indnatts = i.indnatts
        AND columns.names = (
          SELECT string_agg(pg_get_indexdef(a.indexrelid, n, false), ', ' ORDER BY n)
          FROM generate_series(1, a.indnatts) n
        )
    )
  )
  SELECT string_agg(item, E'\\n' ORDER BY item) INTO missing FROM differences;
  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'Le schéma historique diffère du dépôt : %', missing;
  END IF;
END
$verify$;

${migrations[3].sql.join("\n")}

INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES
${journal.join(",\n")};
END
$migration$;`);
