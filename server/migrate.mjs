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
      if (!(await tx`select version from academy_migration where version=3`).length) {
        await tx.unsafe(`
          ALTER TABLE account ADD COLUMN IF NOT EXISTS avatar_bytes bytea;
          ALTER TABLE account ADD COLUMN IF NOT EXISTS avatar_mime text NOT NULL DEFAULT '';
          ALTER TABLE account ADD COLUMN IF NOT EXISTS cover_bytes bytea;
          ALTER TABLE account ADD COLUMN IF NOT EXISTS cover_mime text NOT NULL DEFAULT '';
          ALTER TABLE account ADD COLUMN IF NOT EXISTS leaderboard_opt_in boolean NOT NULL DEFAULT false;
          ALTER TABLE account ADD COLUMN IF NOT EXISTS leaderboard_alias text NOT NULL DEFAULT '';
          CREATE TABLE IF NOT EXISTS paper_batch (
            id serial PRIMARY KEY,
            exam_year int NOT NULL CHECK(exam_year BETWEEN 2020 AND 2040),
            class_name text NOT NULL,
            title text NOT NULL,
            bundled_month int REFERENCES month,
            leaderboard_enabled boolean NOT NULL DEFAULT false,
            min_papers int NOT NULL DEFAULT 2 CHECK(min_papers BETWEEN 1 AND 50),
            cohort_min int NOT NULL DEFAULT 5 CHECK(cohort_min BETWEEN 2 AND 200),
            active_window text NOT NULL DEFAULT 'Term 1',
            created timestamptz NOT NULL DEFAULT now(),
            UNIQUE(exam_year, class_name)
          );
          CREATE TABLE IF NOT EXISTS paper_batch_access (
            id serial PRIMARY KEY,
            student bigint NOT NULL REFERENCES account,
            paper_batch int NOT NULL REFERENCES paper_batch,
            status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','revoked')),
            note text NOT NULL DEFAULT '',
            reviewer bigint REFERENCES account,
            reviewed timestamptz,
            created timestamptz NOT NULL DEFAULT now(),
            UNIQUE(student, paper_batch)
          );
          CREATE TABLE IF NOT EXISTS paper_batch_history (
            id serial PRIMARY KEY,
            access_id int NOT NULL REFERENCES paper_batch_access,
            actor bigint NOT NULL REFERENCES account,
            action text NOT NULL,
            note text NOT NULL DEFAULT '',
            created timestamptz NOT NULL DEFAULT now()
          );
          CREATE TABLE IF NOT EXISTS paper (
            id serial PRIMARY KEY,
            paper_batch int NOT NULL REFERENCES paper_batch,
            title text NOT NULL,
            assessment_window text NOT NULL DEFAULT 'Term 1',
            max_marks int NOT NULL DEFAULT 100 CHECK(max_marks > 0 AND max_marks <= 1000),
            paper_pdf bytea NOT NULL,
            paper_filename text NOT NULL DEFAULT 'paper.pdf',
            paper_release_at timestamptz NOT NULL,
            scheme_pdf bytea,
            scheme_filename text NOT NULL DEFAULT '',
            scheme_release_at timestamptz,
            created timestamptz NOT NULL DEFAULT now()
          );
          CREATE TABLE IF NOT EXISTS paper_mark (
            id serial PRIMARY KEY,
            paper int NOT NULL REFERENCES paper,
            student bigint NOT NULL REFERENCES account,
            status text NOT NULL CHECK(status IN ('scored','absent','exempt','ungraded')),
            score numeric(6,2) CHECK((status = 'scored' AND score IS NOT NULL AND score >= 0) OR (status <> 'scored' AND score IS NULL)),
            note text NOT NULL DEFAULT '',
            updated_by bigint NOT NULL REFERENCES account,
            updated_at timestamptz NOT NULL DEFAULT now(),
            UNIQUE(paper, student)
          );
          CREATE TABLE IF NOT EXISTS mark_history (
            id serial PRIMARY KEY,
            mark_id int NOT NULL REFERENCES paper_mark,
            paper int NOT NULL REFERENCES paper,
            student bigint NOT NULL REFERENCES account,
            actor bigint NOT NULL REFERENCES account,
            old_status text,
            old_score numeric(6,2),
            new_status text NOT NULL,
            new_score numeric(6,2),
            reason text NOT NULL DEFAULT '',
            created timestamptz NOT NULL DEFAULT now()
          );
        `);
        await tx`insert into academy_migration(version) values(3)`;
      }
    });
  } finally {
    await sql.end();
  }
}
