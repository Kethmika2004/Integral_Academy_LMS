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
      if (!(await tx`select version from academy_migration where version=4`).length) {
        await tx.unsafe(`
          CREATE TABLE IF NOT EXISTS community_post (
            id serial PRIMARY KEY,
            author bigint NOT NULL REFERENCES account,
            kind text NOT NULL CHECK(kind IN ('challenge','question','solution','tip','article','image','video','curated')),
            audience text NOT NULL DEFAULT 'academy' CHECK(audience IN ('public','academy','batch')),
            paper_batch int REFERENCES paper_batch,
            topic text NOT NULL DEFAULT '',
            language text NOT NULL DEFAULT 'both' CHECK(language IN ('en','si','both')),
            title text NOT NULL,
            body text NOT NULL,
            hint text NOT NULL DEFAULT '',
            solution text NOT NULL DEFAULT '',
            media_bytes bytea,
            media_mime text NOT NULL DEFAULT '',
            media_size int NOT NULL DEFAULT 0,
            video_duration_sec int,
            poster_bytes bytea,
            poster_mime text NOT NULL DEFAULT '',
            media_status text NOT NULL DEFAULT 'ready' CHECK(media_status IN ('ready','processing')),
            external_url text NOT NULL DEFAULT '',
            external_creator text NOT NULL DEFAULT '',
            source_verified boolean NOT NULL DEFAULT true,
            source_available boolean NOT NULL DEFAULT true,
            status text NOT NULL DEFAULT 'published' CHECK(status IN ('published','hidden','removed')),
            moderation_note text NOT NULL DEFAULT '',
            edited_by bigint REFERENCES account,
            edited_at timestamptz,
            created timestamptz NOT NULL DEFAULT now(),
            updated timestamptz NOT NULL DEFAULT now()
          );
          CREATE TABLE IF NOT EXISTS community_reply (
            id serial PRIMARY KEY,
            post int NOT NULL REFERENCES community_post,
            author bigint NOT NULL REFERENCES account,
            body text NOT NULL,
            language text NOT NULL DEFAULT 'both' CHECK(language IN ('en','si','both')),
            is_worked_solution boolean NOT NULL DEFAULT false,
            endorsed boolean NOT NULL DEFAULT false,
            endorsed_by bigint REFERENCES account,
            endorsed_at timestamptz,
            needs_re_review boolean NOT NULL DEFAULT false,
            status text NOT NULL DEFAULT 'published' CHECK(status IN ('published','hidden','removed')),
            edited_by bigint REFERENCES account,
            edited_at timestamptz,
            created timestamptz NOT NULL DEFAULT now(),
            updated timestamptz NOT NULL DEFAULT now()
          );
          CREATE TABLE IF NOT EXISTS community_reaction (
            post int NOT NULL REFERENCES community_post,
            account bigint NOT NULL REFERENCES account,
            kind text NOT NULL CHECK(kind IN ('like','insightful','helpful')),
            created timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY(post, account, kind)
          );
          CREATE TABLE IF NOT EXISTS community_bookmark (
            post int NOT NULL REFERENCES community_post,
            account bigint NOT NULL REFERENCES account,
            created timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY(post, account)
          );
          CREATE TABLE IF NOT EXISTS community_report (
            id serial PRIMARY KEY,
            target_type text NOT NULL CHECK(target_type IN ('post','reply')),
            target_id int NOT NULL,
            reporter bigint NOT NULL REFERENCES account,
            reason text NOT NULL,
            status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','resolved','dismissed')),
            resolver bigint REFERENCES account,
            resolution_note text NOT NULL DEFAULT '',
            resolved_at timestamptz,
            created timestamptz NOT NULL DEFAULT now()
          );
          CREATE TABLE IF NOT EXISTS moderation_audit (
            id serial PRIMARY KEY,
            target_type text NOT NULL,
            target_id int NOT NULL,
            actor bigint NOT NULL REFERENCES account,
            action text NOT NULL,
            reason text NOT NULL DEFAULT '',
            snapshot text NOT NULL DEFAULT '',
            created timestamptz NOT NULL DEFAULT now()
          );
          CREATE TABLE IF NOT EXISTS batch_group (
            id serial PRIMARY KEY,
            paper_batch int NOT NULL REFERENCES paper_batch,
            name text NOT NULL,
            mode text NOT NULL DEFAULT 'discussion' CHECK(mode IN ('announcement','discussion')),
            created_by bigint NOT NULL REFERENCES account,
            created timestamptz NOT NULL DEFAULT now(),
            UNIQUE(paper_batch, name)
          );
          CREATE TABLE IF NOT EXISTS group_message (
            id serial PRIMARY KEY,
            group_id int NOT NULL REFERENCES batch_group,
            author bigint NOT NULL REFERENCES account,
            body text NOT NULL,
            pinned boolean NOT NULL DEFAULT false,
            created timestamptz NOT NULL DEFAULT now()
          );
          CREATE TABLE IF NOT EXISTS group_member_pref (
            group_id int NOT NULL REFERENCES batch_group,
            account bigint NOT NULL REFERENCES account,
            muted boolean NOT NULL DEFAULT false,
            last_read_id int NOT NULL DEFAULT 0,
            PRIMARY KEY(group_id, account)
          );
          CREATE TABLE IF NOT EXISTS notification (
            id serial PRIMARY KEY,
            recipient bigint NOT NULL REFERENCES account,
            kind text NOT NULL,
            title text NOT NULL,
            body text NOT NULL,
            link text NOT NULL DEFAULT '/student',
            group_id int REFERENCES batch_group,
            read boolean NOT NULL DEFAULT false,
            created timestamptz NOT NULL DEFAULT now()
          );
          CREATE TABLE IF NOT EXISTS push_subscription (
            id serial PRIMARY KEY,
            account bigint NOT NULL REFERENCES account,
            endpoint text NOT NULL UNIQUE,
            p256dh text NOT NULL DEFAULT '',
            auth text NOT NULL DEFAULT '',
            created timestamptz NOT NULL DEFAULT now()
          );
        `);
        await tx`insert into academy_migration(version) values(4)`;
      }
      if (!(await tx`select version from academy_migration where version=5`).length) {
        await tx.unsafe(`
          ALTER TABLE paper_batch ADD COLUMN IF NOT EXISTS tutor_hint_only boolean NOT NULL DEFAULT false;
          CREATE TABLE IF NOT EXISTS tutor_config (
            id boolean PRIMARY KEY DEFAULT true CHECK(id),
            provider text NOT NULL DEFAULT 'local-demo' CHECK(provider IN ('local-demo','anthropic','openai')),
            hint_only_global boolean NOT NULL DEFAULT false,
            monthly_cap_usd numeric(10,2) NOT NULL DEFAULT 0.00 CHECK(monthly_cap_usd >= 0),
            per_student_daily_limit int NOT NULL DEFAULT 30 CHECK(per_student_daily_limit BETWEEN 1 AND 500),
            timeout_ms int NOT NULL DEFAULT 15000 CHECK(timeout_ms BETWEEN 1000 AND 60000),
            updated_by bigint REFERENCES account,
            updated_at timestamptz NOT NULL DEFAULT now()
          );
          INSERT INTO tutor_config(id) VALUES (true) ON CONFLICT DO NOTHING;
          CREATE TABLE IF NOT EXISTS tutor_source (
            id serial PRIMARY KEY,
            title text NOT NULL,
            subject_area text NOT NULL CHECK(subject_area IN ('pure','applied')),
            topic text NOT NULL,
            syllabus_version text NOT NULL DEFAULT 'A/L 2026',
            language text NOT NULL DEFAULT 'both' CHECK(language IN ('en','si','both')),
            page_or_section text NOT NULL DEFAULT '',
            access_scope text NOT NULL DEFAULT 'academy' CHECK(access_scope IN ('public','academy','course_month','paper_batch')),
            course_month int REFERENCES month,
            paper_batch int REFERENCES paper_batch,
            paper_id int REFERENCES paper,
            is_marking_scheme boolean NOT NULL DEFAULT false,
            release_at timestamptz NOT NULL DEFAULT now(),
            synthetic_example boolean NOT NULL DEFAULT true,
            content text NOT NULL,
            ocr_uncertain boolean NOT NULL DEFAULT false,
            ocr_notes text NOT NULL DEFAULT '',
            status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','withdrawn')),
            created_by bigint NOT NULL REFERENCES account,
            reviewed_by bigint REFERENCES account,
            updated_at timestamptz NOT NULL DEFAULT now(),
            created timestamptz NOT NULL DEFAULT now()
          );
          CREATE TABLE IF NOT EXISTS tutor_source_history (
            id serial PRIMARY KEY,
            source_id int NOT NULL REFERENCES tutor_source,
            actor bigint NOT NULL REFERENCES account,
            action text NOT NULL,
            note text NOT NULL DEFAULT '',
            created timestamptz NOT NULL DEFAULT now()
          );
          CREATE TABLE IF NOT EXISTS tutor_thread (
            id serial PRIMARY KEY,
            student bigint NOT NULL REFERENCES account,
            post_id int REFERENCES community_post,
            context_key text NOT NULL DEFAULT 'velocity-challenge',
            title text NOT NULL,
            language text NOT NULL DEFAULT 'en' CHECK(language IN ('en','si','both')),
            created timestamptz NOT NULL DEFAULT now(),
            updated timestamptz NOT NULL DEFAULT now()
          );
          CREATE TABLE IF NOT EXISTS tutor_turn (
            id serial PRIMARY KEY,
            thread_id int NOT NULL REFERENCES tutor_thread,
            role text NOT NULL CHECK(role IN ('student','tutor')),
            action text NOT NULL DEFAULT 'ask',
            language text NOT NULL DEFAULT 'en',
            content text NOT NULL,
            diagram_json text NOT NULL DEFAULT '',
            verification_json text NOT NULL DEFAULT '',
            citations_json text NOT NULL DEFAULT '[]',
            provider_mode text NOT NULL DEFAULT 'local-demo',
            hint_only_applied boolean NOT NULL DEFAULT false,
            created timestamptz NOT NULL DEFAULT now()
          );
          CREATE TABLE IF NOT EXISTS tutor_usage (
            id serial PRIMARY KEY,
            student bigint NOT NULL REFERENCES account,
            provider text NOT NULL,
            input_tokens int NOT NULL DEFAULT 0,
            output_tokens int NOT NULL DEFAULT 0,
            estimated_cost_usd numeric(10,6) NOT NULL DEFAULT 0,
            latency_ms int NOT NULL DEFAULT 0,
            created timestamptz NOT NULL DEFAULT now()
          );
          CREATE TABLE IF NOT EXISTS tutor_error_report (
            id serial PRIMARY KEY,
            turn_id int NOT NULL REFERENCES tutor_turn,
            student bigint NOT NULL REFERENCES account,
            reason text NOT NULL,
            student_prompt text NOT NULL,
            tutor_response text NOT NULL,
            verification_snapshot text NOT NULL DEFAULT '',
            status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewed','corrected','dismissed')),
            reviewer bigint REFERENCES account,
            resolution_note text NOT NULL DEFAULT '',
            reviewed_at timestamptz,
            created timestamptz NOT NULL DEFAULT now()
          );
        `);
        await tx`insert into academy_migration(version) values(5)`;
      }
      if (!(await tx`select version from academy_migration where version=6`).length) {
        await tx.unsafe(`
          CREATE TABLE IF NOT EXISTS email_job (
            id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            account bigint REFERENCES account,
            recipient text NOT NULL,
            kind text NOT NULL CHECK(kind IN ('verify','reset','forgot-id','student-id','staff-verify')),
            subject text NOT NULL,
            body text NOT NULL DEFAULT '',
            transport text NOT NULL DEFAULT 'local' CHECK(transport IN ('local','smtp')),
            status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','sent','failed')),
            attempts int NOT NULL DEFAULT 0,
            max_attempts int NOT NULL DEFAULT 3,
            last_error text NOT NULL DEFAULT '',
            next_retry_at timestamptz,
            created timestamptz NOT NULL DEFAULT now(),
            updated timestamptz NOT NULL DEFAULT now(),
            sent_at timestamptz
          );
        `);
        await tx`insert into academy_migration(version) values(6)`;
      }
      if (!(await tx`select version from academy_migration where version=7`).length) {
        await tx.unsafe(`
          ALTER TABLE community_post ADD COLUMN IF NOT EXISTS client_request_id text;
          CREATE UNIQUE INDEX IF NOT EXISTS idx_community_post_author_req
            ON community_post(author, client_request_id)
            WHERE client_request_id IS NOT NULL;
        `);
        await tx`insert into academy_migration(version) values(7)`;
      }
      if (!(await tx`select version from academy_migration where version=8`).length) {
        await tx.unsafe(`
          ALTER TABLE paper ADD COLUMN IF NOT EXISTS topic text NOT NULL DEFAULT '';
        `);
        await tx`insert into academy_migration(version) values(8)`;
      }
      if (!(await tx`select version from academy_migration where version=9`).length) {
        await tx.unsafe(`
          CREATE TABLE IF NOT EXISTS paper_mark_topic (
            id serial PRIMARY KEY,
            mark_id int NOT NULL REFERENCES paper_mark ON DELETE CASCADE,
            topic text NOT NULL,
            earned numeric(6,2) NOT NULL CHECK(earned >= 0),
            available numeric(6,2) NOT NULL CHECK(available > 0 AND earned <= available),
            UNIQUE(mark_id, topic)
          );
          ALTER TABLE mark_history ADD COLUMN IF NOT EXISTS old_topics text NOT NULL DEFAULT '';
          ALTER TABLE mark_history ADD COLUMN IF NOT EXISTS new_topics text NOT NULL DEFAULT '';
        `);
        await tx`insert into academy_migration(version) values(9)`;
      }
      if (!(await tx`select version from academy_migration where version=10`).length) {
        await tx.unsafe(`
          ALTER TABLE notification ADD COLUMN IF NOT EXISTS message_id int REFERENCES group_message ON DELETE SET NULL;
          ALTER TABLE push_subscription ADD COLUMN IF NOT EXISTS platform text NOT NULL DEFAULT 'web' CHECK(platform IN ('web','android','ios'));
          ALTER TABLE push_subscription ADD COLUMN IF NOT EXISTS device_id text NOT NULL DEFAULT '';
          ALTER TABLE push_subscription ADD COLUMN IF NOT EXISTS session_hash text NOT NULL DEFAULT '';
          ALTER TABLE push_subscription ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true;
          ALTER TABLE push_subscription ADD COLUMN IF NOT EXISTS last_error text NOT NULL DEFAULT '';
          ALTER TABLE push_subscription ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
          CREATE TABLE IF NOT EXISTS push_delivery_job (
            id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            dedupe_key text NOT NULL UNIQUE,
            notification_id int REFERENCES notification ON DELETE SET NULL,
            subscription_id int REFERENCES push_subscription ON DELETE SET NULL,
            recipient bigint NOT NULL REFERENCES account,
            group_id int NOT NULL REFERENCES batch_group,
            message_id int NOT NULL REFERENCES group_message,
            platform text NOT NULL CHECK(platform IN ('web','android','ios')),
            endpoint text NOT NULL,
            neutral_title text NOT NULL,
            neutral_body text NOT NULL,
            target_link text NOT NULL,
            status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','delivered','retry','failed','cancelled','expired')),
            attempts int NOT NULL DEFAULT 0,
            max_attempts int NOT NULL DEFAULT 3,
            next_retry_at timestamptz NOT NULL DEFAULT now(),
            last_error text NOT NULL DEFAULT '',
            delivered_at timestamptz,
            created timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now()
          );
        `);
        await tx`insert into academy_migration(version) values(10)`;
      }
      if (!(await tx`select version from academy_migration where version=11`).length) {
        await tx.unsafe(`
          CREATE TABLE IF NOT EXISTS academy_content_asset (
            id serial PRIMARY KEY,
            slot text NOT NULL CHECK(slot IN ('portrait','class_photo')),
            mime text NOT NULL,
            bytes bytea NOT NULL,
            uploaded_by bigint NOT NULL REFERENCES account,
            created timestamptz NOT NULL DEFAULT now()
          );
          CREATE TABLE IF NOT EXISTS academy_public_content (
            id boolean PRIMARY KEY DEFAULT true CHECK(id),
            published_json jsonb NOT NULL DEFAULT '{}'::jsonb,
            draft_json jsonb NOT NULL DEFAULT '{}'::jsonb,
            has_unpublished_draft boolean NOT NULL DEFAULT false,
            published_at timestamptz,
            published_by bigint REFERENCES account,
            updated_at timestamptz NOT NULL DEFAULT now(),
            updated_by bigint REFERENCES account
          );
          INSERT INTO academy_public_content(id) VALUES (true) ON CONFLICT DO NOTHING;
        `);
        await tx`insert into academy_migration(version) values(11)`;
      }
      if (!(await tx`select version from academy_migration where version=12`).length) {
        await tx.unsafe(`
          ALTER TABLE push_delivery_job ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'local';
          ALTER TABLE push_delivery_job ADD COLUMN IF NOT EXISTS provider_ticket_id text NOT NULL DEFAULT '';
          ALTER TABLE push_delivery_job ADD COLUMN IF NOT EXISTS receipt_status text NOT NULL DEFAULT '';
          ALTER TABLE push_delivery_job ADD COLUMN IF NOT EXISTS receipt_checked_at timestamptz;
          ALTER TABLE push_delivery_job ADD COLUMN IF NOT EXISTS accepted_at timestamptz;
          ALTER TABLE push_delivery_job ADD COLUMN IF NOT EXISTS observed_at timestamptz;
          ALTER TABLE push_delivery_job DROP CONSTRAINT IF EXISTS push_delivery_job_status_check;
          UPDATE push_delivery_job SET status = 'queued' WHERE status = 'pending';
          UPDATE push_delivery_job SET status = 'provider_accepted', accepted_at = COALESCE(accepted_at, delivered_at) WHERE status = 'delivered';
          ALTER TABLE push_delivery_job ALTER COLUMN status SET DEFAULT 'queued';
          ALTER TABLE push_delivery_job ADD CONSTRAINT push_delivery_job_status_check
            CHECK(status IN ('queued','retry','provider_accepted','receipt_ok','observed','expired','failed','cancelled'));
        `);
        await tx`insert into academy_migration(version) values(12)`;
      }
      if (!(await tx`select version from academy_migration where version=13`).length) {
        await tx.unsafe(`
          ALTER TABLE community_post ADD COLUMN IF NOT EXISTS external_source_name text NOT NULL DEFAULT '';
          ALTER TABLE community_post ADD COLUMN IF NOT EXISTS external_rank_label text NOT NULL DEFAULT '';
          ALTER TABLE community_post ADD COLUMN IF NOT EXISTS external_rank_window text NOT NULL DEFAULT '';
          ALTER TABLE community_post ADD COLUMN IF NOT EXISTS discovery_item_id int;
          CREATE TABLE IF NOT EXISTS math_discovery_source (
            id serial PRIMARY KEY,
            name text NOT NULL UNIQUE,
            kind text NOT NULL CHECK(kind IN ('rss','atom','json_api')),
            feed_url text NOT NULL UNIQUE,
            allowed_host text NOT NULL,
            attribution text NOT NULL,
            default_topic text NOT NULL DEFAULT '',
            default_language text NOT NULL DEFAULT 'en' CHECK(default_language IN ('en','si','both')),
            active boolean NOT NULL DEFAULT true,
            last_fetched_at timestamptz,
            last_status text NOT NULL DEFAULT '',
            last_error text NOT NULL DEFAULT '',
            created_by bigint NOT NULL REFERENCES account,
            created timestamptz NOT NULL DEFAULT now()
          );
          CREATE TABLE IF NOT EXISTS math_discovery_item (
            id serial PRIMARY KEY,
            source_id int NOT NULL REFERENCES math_discovery_source ON DELETE CASCADE,
            source_item_id text NOT NULL,
            canonical_url text NOT NULL,
            title text NOT NULL,
            summary text NOT NULL DEFAULT '',
            author text NOT NULL DEFAULT '',
            published_at timestamptz,
            imported_at timestamptz NOT NULL DEFAULT now(),
            external_rank_label text NOT NULL DEFAULT '',
            external_rank_window text NOT NULL DEFAULT '',
            status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','dismissed','withdrawn','removed_upstream')),
            teaching_note text NOT NULL DEFAULT '',
            selected_topic text NOT NULL DEFAULT '',
            selected_language text NOT NULL DEFAULT 'both' CHECK(selected_language IN ('en','si','both')),
            selected_audience text NOT NULL DEFAULT 'academy' CHECK(selected_audience IN ('public','academy','batch')),
            selected_batch int REFERENCES paper_batch,
            published_post_id int REFERENCES community_post ON DELETE SET NULL,
            reviewed_by bigint REFERENCES account,
            reviewed_at timestamptz,
            UNIQUE(source_id, source_item_id),
            UNIQUE(source_id, canonical_url)
          );
        `);
        await tx`insert into academy_migration(version) values(13)`;
      }
      if (!(await tx`select version from academy_migration where version=14`).length) {
        await tx.unsafe(`
          ALTER TABLE math_discovery_source ADD COLUMN IF NOT EXISTS last_successful_fetch_at timestamptz;
          ALTER TABLE math_discovery_source ADD COLUMN IF NOT EXISTS last_successful_count int NOT NULL DEFAULT 0;
          ALTER TABLE math_discovery_item ADD COLUMN IF NOT EXISTS missing_upstream boolean NOT NULL DEFAULT false;
          ALTER TABLE math_discovery_item ADD COLUMN IF NOT EXISTS last_seen_at timestamptz NOT NULL DEFAULT now();
          UPDATE math_discovery_item
          SET status = 'pending', missing_upstream = true
          WHERE status = 'removed_upstream';
        `);
        await tx`insert into academy_migration(version) values(14)`;
      }
      if (!(await tx`select version from academy_migration where version=15`).length) {
        await tx.unsafe(`
          ALTER TABLE academy_content_asset DROP CONSTRAINT IF EXISTS academy_content_asset_slot_check;
          ALTER TABLE academy_content_asset
            ADD CONSTRAINT academy_content_asset_slot_check
            CHECK(slot IN ('portrait','class_photo','hall_photo'));
        `);
        await tx`insert into academy_migration(version) values(15)`;
      }
      if (!(await tx`select version from academy_migration where version=16`).length) {
        await tx.unsafe(`
          CREATE TABLE IF NOT EXISTS daily_question (
            id serial PRIMARY KEY,
            scheduled_date date NOT NULL UNIQUE,
            status text NOT NULL DEFAULT 'published' CHECK(status IN ('draft','published','archived')),
            topic text NOT NULL DEFAULT 'Integration',
            difficulty text NOT NULL DEFAULT 'challenge' CHECK(difficulty IN ('foundation','standard','challenge')),
            title_en text NOT NULL DEFAULT '',
            title_si text NOT NULL DEFAULT '',
            prompt_en text NOT NULL,
            prompt_si text NOT NULL DEFAULT '',
            equation_latex text NOT NULL DEFAULT '',
            notation_hint_en text NOT NULL DEFAULT '',
            notation_hint_si text NOT NULL DEFAULT '',
            hint_en text NOT NULL DEFAULT '',
            hint_si text NOT NULL DEFAULT '',
            answer_key text NOT NULL,
            accepted_forms_json jsonb NOT NULL DEFAULT '[]'::jsonb,
            solution_en text NOT NULL DEFAULT '',
            solution_si text NOT NULL DEFAULT '',
            solution_released boolean NOT NULL DEFAULT false,
            linked_post_id int REFERENCES community_post ON DELETE SET NULL,
            is_fixture boolean NOT NULL DEFAULT false,
            created_by bigint REFERENCES account,
            updated_by bigint REFERENCES account,
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE TABLE IF NOT EXISTS daily_question_attempt (
            id serial PRIMARY KEY,
            question_id int NOT NULL REFERENCES daily_question(id) ON DELETE RESTRICT,
            scheduled_date date NOT NULL,
            student bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            idempotency_key text NOT NULL,
            attempt_number int NOT NULL CHECK(attempt_number >= 1),
            is_first_attempt boolean NOT NULL DEFAULT false,
            is_live_day boolean NOT NULL DEFAULT false,
            submitted_raw text NOT NULL,
            evaluated_value double precision,
            is_correct boolean NOT NULL,
            earned_tick boolean NOT NULL DEFAULT false,
            created_at timestamptz NOT NULL DEFAULT now(),
            UNIQUE(question_id, student, idempotency_key)
          );
          CREATE UNIQUE INDEX IF NOT EXISTS daily_question_first_attempt_uidx
            ON daily_question_attempt(question_id, student)
            WHERE is_first_attempt = true;
          CREATE UNIQUE INDEX IF NOT EXISTS daily_question_tick_uidx
            ON daily_question_attempt(student, scheduled_date)
            WHERE earned_tick = true;
          CREATE INDEX IF NOT EXISTS daily_question_attempt_student_date_idx
            ON daily_question_attempt(student, scheduled_date);
          CREATE TABLE IF NOT EXISTS daily_month_closure (
            month_key text PRIMARY KEY CHECK(month_key ~ '^\\d{4}-\\d{2}$'),
            year int NOT NULL,
            month int NOT NULL CHECK(month BETWEEN 1 AND 12),
            winning_count int NOT NULL DEFAULT 0 CHECK(winning_count >= 0),
            winner_count int NOT NULL DEFAULT 0 CHECK(winner_count >= 0),
            finalized_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE TABLE IF NOT EXISTS daily_monthly_badge (
            id serial PRIMARY KEY,
            month_key text NOT NULL REFERENCES daily_month_closure(month_key) ON DELETE CASCADE,
            year int NOT NULL,
            month int NOT NULL CHECK(month BETWEEN 1 AND 12),
            student bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            qualifying_count int NOT NULL CHECK(qualifying_count > 0),
            awarded_at timestamptz NOT NULL DEFAULT now(),
            UNIQUE(month_key, student)
          );
          CREATE INDEX IF NOT EXISTS daily_monthly_badge_student_idx
            ON daily_monthly_badge(student, year desc, month desc);
        `);
        await tx`insert into academy_migration(version) values(16)`;
      }
    });
  } finally {
    await sql.end();
  }
}
