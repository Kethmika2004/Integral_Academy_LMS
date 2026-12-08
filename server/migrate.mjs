import { readFile } from "node:fs/promises";
import { database } from "./local.mjs";
export async function migrate(name = process.env.IA_PG_DATABASE || "integral") {
  if (!/^[a-z0-9_]+$/i.test(name)) throw Error("Invalid database name");
  const bootstrap = database("postgres");
  try {
    if (!(await bootstrap`select 1 from pg_database where datname=${name}`).length)
      await bootstrap.unsafe(
        `CREATE DATABASE "${name}" TEMPLATE template0 ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C'`,
      );
  } finally {
    await bootstrap.end();
  }
  const sql = database(name);
  try {
    await sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(386172)`;
      await tx`create table if not exists academy_migration (version integer primary key, applied timestamptz not null default now())`;
      if (!(await tx`select version from academy_migration where version=1`).length) {
        await tx.unsafe(await readFile(new URL("./schema.sql", import.meta.url), "utf8"));
        await tx`insert into academy_migration(version) values(1)`;
      }
      if (!(await tx`select version from academy_migration where version=2`).length) {
        await tx.unsafe(
          "ALTER TABLE lesson ADD COLUMN IF NOT EXISTS video_url text NOT NULL DEFAULT ''",
        );
        await tx`insert into academy_migration(version) values(2)`;
      }
    });
  } finally {
    await sql.end();
  }
}
