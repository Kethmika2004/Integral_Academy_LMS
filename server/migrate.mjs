import { readFile } from "node:fs/promises";
import { database } from "./local.mjs";
import {
  DEFAULT_SINGLISH_PHRASES,
  DEFAULT_TEACHING_EXAMPLES,
  SINHALA_MATH_GLOSSARY_SEED,
} from "./sinhala-math-glossary.mjs";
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
      if (!(await tx`select version from academy_migration where version=17`).length) {
        await tx.unsafe(`
          -- 1. Account social profile, academic metadata, image positioning, and security fields
          ALTER TABLE account
            ADD COLUMN IF NOT EXISTS username text,
            ADD COLUMN IF NOT EXISTS bio text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS school text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS exam_year int CHECK (exam_year IS NULL OR exam_year BETWEEN 2020 AND 2040),
            ADD COLUMN IF NOT EXISTS batch_label text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS phone text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS district text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS academic_interests text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS favorite_topics text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS learning_goals text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS qualifications jsonb NOT NULL DEFAULT '[]'::jsonb,
            ADD COLUMN IF NOT EXISTS certificates jsonb NOT NULL DEFAULT '[]'::jsonb,
            ADD COLUMN IF NOT EXISTS self_achievements jsonb NOT NULL DEFAULT '[]'::jsonb,
            ADD COLUMN IF NOT EXISTS avatar_position text NOT NULL DEFAULT '50% 50%',
            ADD COLUMN IF NOT EXISTS cover_position text NOT NULL DEFAULT '50% 50%',
            ADD COLUMN IF NOT EXISTS deactivation_requested_at timestamptz,
            ADD COLUMN IF NOT EXISTS deactivation_reason text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS last_active_at timestamptz;

          CREATE UNIQUE INDEX IF NOT EXISTS account_username_lower_uidx
            ON account (lower(username))
            WHERE username IS NOT NULL AND username <> '';

          -- 2. Session metadata for active session management & current login time
          ALTER TABLE session
            ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
            ADD COLUMN IF NOT EXISTS user_agent text NOT NULL DEFAULT '';

          -- 3. Student appearance, privacy, and notification settings
          CREATE TABLE IF NOT EXISTS student_settings (
            account bigint PRIMARY KEY REFERENCES account(id) ON DELETE CASCADE,
            theme_mode text NOT NULL DEFAULT 'system' CHECK(theme_mode IN ('light','dark','system')),
            language text NOT NULL DEFAULT 'en' CHECK(language IN ('en','si')),
            reduce_motion boolean NOT NULL DEFAULT false,
            data_saver boolean NOT NULL DEFAULT false,
            density text NOT NULL DEFAULT 'comfortable' CHECK(density IN ('comfortable','compact')),
            is_private_account boolean NOT NULL DEFAULT false,
            allow_search_discovery boolean NOT NULL DEFAULT true,
            allow_follow_requests boolean NOT NULL DEFAULT true,
            show_school boolean NOT NULL DEFAULT false,
            show_batch boolean NOT NULL DEFAULT true,
            show_followers_list boolean NOT NULL DEFAULT true,
            show_achievements boolean NOT NULL DEFAULT true,
            allow_academic_comparison boolean NOT NULL DEFAULT false,
            show_activity_status boolean NOT NULL DEFAULT false,
            notify_announcements boolean NOT NULL DEFAULT true,
            notify_lessons boolean NOT NULL DEFAULT true,
            notify_papers boolean NOT NULL DEFAULT true,
            notify_schemes boolean NOT NULL DEFAULT true,
            notify_results boolean NOT NULL DEFAULT true,
            notify_messages boolean NOT NULL DEFAULT true,
            notify_daily_challenge boolean NOT NULL DEFAULT true,
            notify_followers boolean NOT NULL DEFAULT true,
            notify_follow_requests boolean NOT NULL DEFAULT true,
            notify_reactions_comments boolean NOT NULL DEFAULT true,
            notify_achievements boolean NOT NULL DEFAULT true,
            updated_at timestamptz NOT NULL DEFAULT now()
          );

          -- 4. Social connections: follow, follow requests, block, user reports, and support tickets
          CREATE TABLE IF NOT EXISTS student_follow (
            follower_id bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            following_id bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            status text NOT NULL DEFAULT 'accepted' CHECK(status IN ('accepted','pending')),
            created_at timestamptz NOT NULL DEFAULT now(),
            responded_at timestamptz,
            PRIMARY KEY (follower_id, following_id),
            CHECK (follower_id <> following_id)
          );
          CREATE INDEX IF NOT EXISTS student_follow_following_idx
            ON student_follow(following_id, status, created_at desc);

          CREATE TABLE IF NOT EXISTS student_block (
            blocker_id bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            blocked_id bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            created_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY (blocker_id, blocked_id),
            CHECK (blocker_id <> blocked_id)
          );
          CREATE INDEX IF NOT EXISTS student_block_blocked_idx ON student_block(blocked_id);

          CREATE TABLE IF NOT EXISTS user_report (
            id serial PRIMARY KEY,
            reporter_id bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            target_account_id bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            reason text NOT NULL,
            details text NOT NULL DEFAULT '',
            status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewed','dismissed')),
            created_at timestamptz NOT NULL DEFAULT now()
          );

          CREATE TABLE IF NOT EXISTS support_ticket (
            id serial PRIMARY KEY,
            account_id bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            category text NOT NULL CHECK(category IN ('problem','inappropriate','admin_contact')),
            subject text NOT NULL,
            details text NOT NULL,
            status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','in_progress','resolved')),
            created_at timestamptz NOT NULL DEFAULT now()
          );

          -- 5. Persisted student achievement badges (platform-earned vs teacher-verified)
          CREATE TABLE IF NOT EXISTS student_badge (
            id serial PRIMARY KEY,
            student bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            code text NOT NULL,
            source text NOT NULL DEFAULT 'platform' CHECK(source IN ('platform','teacher_verified')),
            title_en text NOT NULL,
            title_si text NOT NULL,
            description_en text NOT NULL DEFAULT '',
            description_si text NOT NULL DEFAULT '',
            metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
            earned_at timestamptz NOT NULL DEFAULT now(),
            UNIQUE(student, code)
          );
          CREATE INDEX IF NOT EXISTS student_badge_student_idx ON student_badge(student, earned_at desc);

          -- 6. Weighted leaderboard config + formal teacher-managed quiz workflow
          ALTER TABLE paper_batch
            ADD COLUMN IF NOT EXISTS paper_weight int NOT NULL DEFAULT 70 CHECK(paper_weight BETWEEN 0 AND 100),
            ADD COLUMN IF NOT EXISTS quiz_weight int NOT NULL DEFAULT 30 CHECK(quiz_weight BETWEEN 0 AND 100),
            ADD COLUMN IF NOT EXISTS min_assessments int NOT NULL DEFAULT 1 CHECK(min_assessments >= 1);

          CREATE TABLE IF NOT EXISTS quiz (
            id serial PRIMARY KEY,
            paper_batch int NOT NULL REFERENCES paper_batch(id) ON DELETE CASCADE,
            title text NOT NULL,
            topic text NOT NULL DEFAULT '',
            assessment_window text NOT NULL DEFAULT '2026-T1',
            max_marks numeric(6,2) NOT NULL DEFAULT 100 CHECK(max_marks > 0),
            questions jsonb NOT NULL DEFAULT '[]'::jsonb,
            published boolean NOT NULL DEFAULT false,
            results_published boolean NOT NULL DEFAULT false,
            created_by bigint REFERENCES account(id),
            created_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE INDEX IF NOT EXISTS quiz_batch_window_idx ON quiz(paper_batch, assessment_window);

          CREATE TABLE IF NOT EXISTS quiz_submission (
            id serial PRIMARY KEY,
            quiz_id int NOT NULL REFERENCES quiz(id) ON DELETE CASCADE,
            student bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            answers jsonb NOT NULL DEFAULT '{}'::jsonb,
            status text NOT NULL DEFAULT 'submitted' CHECK(status IN ('submitted','scored','absent','exempt')),
            score numeric(6,2) CHECK(score IS NULL OR score >= 0),
            note text NOT NULL DEFAULT '',
            submitted_at timestamptz NOT NULL DEFAULT now(),
            graded_by bigint REFERENCES account(id),
            graded_at timestamptz,
            UNIQUE(quiz_id, student)
          );
          CREATE INDEX IF NOT EXISTS quiz_submission_student_idx ON quiz_submission(student, status);

          -- 7. Study Tools: active daily study tracking, anti-double-count 1-min slots, timer state & logs
          CREATE TABLE IF NOT EXISTS study_activity_daily (
            student bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            study_date date NOT NULL,
            active_seconds int NOT NULL DEFAULT 0 CHECK(active_seconds >= 0 AND active_seconds <= 86400),
            updated_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY (student, study_date)
          );

          CREATE TABLE IF NOT EXISTS study_heartbeat_slot (
            student bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            slot_minute bigint NOT NULL,
            source text NOT NULL DEFAULT 'web',
            created_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY (student, slot_minute)
          );

          CREATE TABLE IF NOT EXISTS study_timer_state (
            student bigint PRIMARY KEY REFERENCES account(id) ON DELETE CASCADE,
            mode text NOT NULL DEFAULT 'timer' CHECK(mode IN ('timer','stopwatch')),
            timer_duration_sec int NOT NULL DEFAULT 1500 CHECK(timer_duration_sec >= 10 AND timer_duration_sec <= 86400),
            timer_remaining_sec int NOT NULL DEFAULT 1500 CHECK(timer_remaining_sec >= 0 AND timer_remaining_sec <= 86400),
            timer_running boolean NOT NULL DEFAULT false,
            timer_ends_at timestamptz,
            stopwatch_elapsed_ms bigint NOT NULL DEFAULT 0 CHECK(stopwatch_elapsed_ms >= 0),
            stopwatch_running boolean NOT NULL DEFAULT false,
            stopwatch_started_at timestamptz,
            stopwatch_laps jsonb NOT NULL DEFAULT '[]'::jsonb,
            sound_enabled boolean NOT NULL DEFAULT true,
            notify_enabled boolean NOT NULL DEFAULT true,
            updated_at timestamptz NOT NULL DEFAULT now()
          );

          CREATE TABLE IF NOT EXISTS study_session_log (
            id serial PRIMARY KEY,
            student bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            kind text NOT NULL CHECK(kind IN ('timer','stopwatch')),
            label text NOT NULL DEFAULT '',
            duration_sec int NOT NULL CHECK(duration_sec >= 0),
            laps jsonb NOT NULL DEFAULT '[]'::jsonb,
            created_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE INDEX IF NOT EXISTS study_session_log_student_idx ON study_session_log(student, created_at desc);

          -- 8. Sanitize any existing daily_question notation hints that leaked the answer
          UPDATE daily_question
          SET
            notation_hint_en = 'Enter an exact mathematical expression. Formatting errors will not consume an attempt.',
            notation_hint_si = 'නිවැරදි ගණිත ප්‍රකාශනයක් ඇතුළත් කරන්න. ආකෘති දෝෂ සඳහා උත්සාහය ගණන් නොගනී.'
          WHERE notation_hint_en ILIKE '%ln(2)/4%' OR notation_hint_si ILIKE '%ln(2)/4%';
        `);
        await tx`insert into academy_migration(version) values(17)`;
      }
      if (!(await tx`select version from academy_migration where version=18`).length) {
        await tx.unsafe(`
          -- 1. Administrator-configured bank transfer details for Enrollments Step 2
          CREATE TABLE IF NOT EXISTS academy_bank_config (
            id boolean PRIMARY KEY DEFAULT true CHECK(id),
            bank_name text NOT NULL DEFAULT 'Bank of Ceylon (BOC)',
            account_holder text NOT NULL DEFAULT 'Integral Academy — Yasandu Kethmika',
            account_number text NOT NULL DEFAULT '0089-4512-7731',
            branch text NOT NULL DEFAULT 'Maharagama Branch',
            instructions_en text NOT NULL DEFAULT 'Include your Permanent Student ID as the transfer remark and upload a clear receipt image or PDF.',
            instructions_si text NOT NULL DEFAULT 'මුදල් ගෙවීමේ සටහන ලෙස ඔබගේ ස්ථිර ශිෂ්‍ය හැඳුනුම්පත් අංකය සඳහන් කර පැහැදිලි රිසිට්පතක් (ඡායාරූපය හෝ PDF) උඩුගත කරන්න.',
            updated_at timestamptz NOT NULL DEFAULT now()
          );
          INSERT INTO academy_bank_config(id) VALUES (true) ON CONFLICT DO NOTHING;

          -- 2. Structured enrollment categories, independent exam/calendar years & synthetic separation
          ALTER TABLE month
            ADD COLUMN IF NOT EXISTS category_key text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS exam_year int CHECK (exam_year IS NULL OR exam_year BETWEEN 2020 AND 2040),
            ADD COLUMN IF NOT EXISTS calendar_year int CHECK (calendar_year IS NULL OR calendar_year BETWEEN 2020 AND 2040),
            ADD COLUMN IF NOT EXISTS month_number int CHECK (month_number IS NULL OR month_number BETWEEN 1 AND 12),
            ADD COLUMN IF NOT EXISTS course_type text NOT NULL DEFAULT 'theory' CHECK(course_type IN ('theory','paper')),
            ADD COLUMN IF NOT EXISTS linked_paper_batch int REFERENCES paper_batch(id) ON DELETE SET NULL,
            ADD COLUMN IF NOT EXISTS cover_image_url text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS schedule_summary text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS enrollment_open boolean NOT NULL DEFAULT true,
            ADD COLUMN IF NOT EXISTS published boolean NOT NULL DEFAULT true,
            ADD COLUMN IF NOT EXISTS is_synthetic boolean NOT NULL DEFAULT false;

          -- Classify existing synthetic fixture months cleanly without deleting historical data
          UPDATE month
          SET is_synthetic = true
          WHERE name ~* '[0-9a-f]{5,6}$'
             OR instructions ILIKE '%Synthetic transfer%';

          -- Backfill calendar_year and month_number from starts date where unset
          UPDATE month
          SET
            calendar_year = COALESCE(calendar_year, EXTRACT(YEAR FROM starts)::int),
            month_number = COALESCE(month_number, EXTRACT(MONTH FROM starts)::int)
          WHERE calendar_year IS NULL OR month_number IS NULL;

          -- 3. Rich payment receipt workflow on enrollment (JPEG, PNG, PDF + metadata + duplicate hash flagging)
          ALTER TABLE enrollment
            ADD COLUMN IF NOT EXISTS slip_mime text NOT NULL DEFAULT 'image/png',
            ADD COLUMN IF NOT EXISTS slip_filename text NOT NULL DEFAULT 'receipt.png',
            ADD COLUMN IF NOT EXISTS slip_sha256 text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS payment_date date,
            ADD COLUMN IF NOT EXISTS amount_paid int,
            ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'bank_transfer',
            ADD COLUMN IF NOT EXISTS bank_reference text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS depositor_name text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS student_note text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS reference_code text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS client_request_id text,
            ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

          ALTER TABLE enrollment DROP CONSTRAINT IF EXISTS enrollment_status_check;
          ALTER TABLE enrollment
            ADD CONSTRAINT enrollment_status_check
            CHECK (status IN ('pending','approved','requested','more_info','rejected','revoked'));

          CREATE UNIQUE INDEX IF NOT EXISTS enrollment_student_req_uidx
            ON enrollment(student, client_request_id)
            WHERE client_request_id IS NOT NULL AND client_request_id <> '';

          ALTER TABLE access_grant
            ADD COLUMN IF NOT EXISTS extended_until date;

          -- 4. Classroom workspace tables: Tutes & Notes, Lesson Progress, Live Classes, Forum, Announcements
          CREATE TABLE IF NOT EXISTS class_resource (
            id serial PRIMARY KEY,
            month int NOT NULL REFERENCES month(id) ON DELETE CASCADE,
            kind text NOT NULL CHECK(kind IN ('tute','note')),
            title text NOT NULL,
            topic text NOT NULL DEFAULT '',
            description text NOT NULL DEFAULT '',
            file_bytes bytea NOT NULL,
            file_mime text NOT NULL DEFAULT 'application/pdf',
            file_filename text NOT NULL DEFAULT 'resource.pdf',
            file_size int NOT NULL DEFAULT 0,
            page_count int,
            allow_download boolean NOT NULL DEFAULT true,
            uploaded_by bigint REFERENCES account(id),
            created_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE INDEX IF NOT EXISTS class_resource_month_kind_idx ON class_resource(month, kind, id desc);

          CREATE TABLE IF NOT EXISTS lesson_progress (
            student bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            lesson int NOT NULL REFERENCES lesson(id) ON DELETE CASCADE,
            watched_seconds int NOT NULL DEFAULT 0 CHECK(watched_seconds >= 0),
            duration_seconds int NOT NULL DEFAULT 0 CHECK(duration_seconds >= 0),
            completed boolean NOT NULL DEFAULT false,
            last_accessed_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY (student, lesson)
          );

          CREATE TABLE IF NOT EXISTS live_class (
            id serial PRIMARY KEY,
            month int NOT NULL REFERENCES month(id) ON DELETE CASCADE,
            title text NOT NULL,
            description text NOT NULL DEFAULT '',
            starts_at timestamptz NOT NULL,
            duration_minutes int NOT NULL DEFAULT 120 CHECK(duration_minutes BETWEEN 10 AND 600),
            platform text NOT NULL DEFAULT 'youtube' CHECK(platform IN ('youtube','zoom','meet')),
            meeting_url text NOT NULL DEFAULT '',
            joining_instructions text NOT NULL DEFAULT '',
            recording_url text NOT NULL DEFAULT '',
            created_by bigint REFERENCES account(id),
            created_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE INDEX IF NOT EXISTS live_class_month_idx ON live_class(month, starts_at desc);

          CREATE TABLE IF NOT EXISTS class_forum_post (
            id serial PRIMARY KEY,
            month int NOT NULL REFERENCES month(id) ON DELETE CASCADE,
            author bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            title text NOT NULL,
            body text NOT NULL,
            topic text NOT NULL DEFAULT '',
            media_bytes bytea,
            media_mime text NOT NULL DEFAULT '',
            pinned boolean NOT NULL DEFAULT false,
            closed boolean NOT NULL DEFAULT false,
            accepted_reply_id int,
            status text NOT NULL DEFAULT 'published' CHECK(status IN ('published','hidden','removed')),
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE INDEX IF NOT EXISTS class_forum_post_month_idx ON class_forum_post(month, pinned desc, created_at desc);

          CREATE TABLE IF NOT EXISTS class_forum_reply (
            id serial PRIMARY KEY,
            post_id int NOT NULL REFERENCES class_forum_post(id) ON DELETE CASCADE,
            author bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            body text NOT NULL,
            endorsed boolean NOT NULL DEFAULT false,
            accepted boolean NOT NULL DEFAULT false,
            created_at timestamptz NOT NULL DEFAULT now()
          );

          CREATE TABLE IF NOT EXISTS class_forum_reaction (
            post_id int NOT NULL REFERENCES class_forum_post(id) ON DELETE CASCADE,
            account bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            kind text NOT NULL CHECK(kind IN ('like','bookmark')),
            PRIMARY KEY (post_id, account, kind)
          );

          CREATE TABLE IF NOT EXISTS class_announcement (
            id serial PRIMARY KEY,
            month int NOT NULL REFERENCES month(id) ON DELETE CASCADE,
            author bigint REFERENCES account(id),
            title text NOT NULL,
            body text NOT NULL,
            pinned boolean NOT NULL DEFAULT false,
            created_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE INDEX IF NOT EXISTS class_announcement_month_idx ON class_announcement(month, pinned desc, created_at desc);

          -- 5. Papers hierarchy & dynamic paper numbering
          ALTER TABLE paper_batch
            ADD COLUMN IF NOT EXISTS cover_image_url text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS is_synthetic boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS published boolean NOT NULL DEFAULT true,
            ADD COLUMN IF NOT EXISTS access_mode text NOT NULL DEFAULT 'batch' CHECK(access_mode IN ('batch','monthly'));

          UPDATE paper_batch
          SET is_synthetic = true
          WHERE title ~* '(beta|paper class)\\s+[0-9a-f]{5,6}$'
             OR class_name ~* '[0-9a-f]{5,6}$'
             OR title ILIKE '%phone test%';

          ALTER TABLE paper
            ADD COLUMN IF NOT EXISTS paper_number int,
            ADD COLUMN IF NOT EXISTS paper_type text NOT NULL DEFAULT 'Combined Mathematics',
            ADD COLUMN IF NOT EXISTS duration_minutes int NOT NULL DEFAULT 190 CHECK(duration_minutes BETWEEN 15 AND 600),
            ADD COLUMN IF NOT EXISTS allow_download boolean NOT NULL DEFAULT true,
            ADD COLUMN IF NOT EXISTS included_month int REFERENCES month(id) ON DELETE SET NULL;

          WITH numbered AS (
            SELECT id, ROW_NUMBER() OVER (PARTITION BY paper_batch ORDER BY id ASC) AS rn
            FROM paper
            WHERE paper_number IS NULL
          )
          UPDATE paper p
          SET paper_number = n.rn
          FROM numbered n
          WHERE p.id = n.id;

          CREATE TABLE IF NOT EXISTS paper_bookmark (
            student bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            paper int NOT NULL REFERENCES paper(id) ON DELETE CASCADE,
            created_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY (student, paper)
          );

          -- 6. Full Quiz lifecycle (password protection, manual start, server timer, autosave, auto-submit)
          ALTER TABLE quiz ALTER COLUMN paper_batch DROP NOT NULL;
          ALTER TABLE quiz
            ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS instructions text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS month int REFERENCES month(id) ON DELETE SET NULL,
            ADD COLUMN IF NOT EXISTS batch_label text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS difficulty text NOT NULL DEFAULT 'standard' CHECK(difficulty IN ('foundation','standard','challenge')),
            ADD COLUMN IF NOT EXISTS pass_marks numeric(6,2) NOT NULL DEFAULT 40,
            ADD COLUMN IF NOT EXISTS duration_minutes int NOT NULL DEFAULT 45 CHECK(duration_minutes BETWEEN 1 AND 360),
            ADD COLUMN IF NOT EXISTS opens_at timestamptz,
            ADD COLUMN IF NOT EXISTS closes_at timestamptz,
            ADD COLUMN IF NOT EXISTS max_attempts int NOT NULL DEFAULT 1 CHECK(max_attempts BETWEEN 1 AND 20),
            ADD COLUMN IF NOT EXISTS password_required boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS password_hash text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS manual_start boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS teacher_started boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS teacher_started_at timestamptz,
            ADD COLUMN IF NOT EXISTS closed_manually boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS archived boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS randomize_questions boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS randomize_options boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS negative_marking numeric(4,2) NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS show_results_immediately boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS show_correct_answers boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS allow_review boolean NOT NULL DEFAULT true,
            ADD COLUMN IF NOT EXISTS counts_for_leaderboard boolean NOT NULL DEFAULT true,
            ADD COLUMN IF NOT EXISTS accommodations jsonb NOT NULL DEFAULT '{}'::jsonb;

          CREATE TABLE IF NOT EXISTS quiz_attempt (
            id serial PRIMARY KEY,
            quiz_id int NOT NULL REFERENCES quiz(id) ON DELETE CASCADE,
            student bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            attempt_number int NOT NULL DEFAULT 1,
            status text NOT NULL DEFAULT 'in_progress' CHECK(status IN ('in_progress','submitted','auto_submitted','graded')),
            question_order jsonb NOT NULL DEFAULT '[]'::jsonb,
            answers jsonb NOT NULL DEFAULT '{}'::jsonb,
            flagged jsonb NOT NULL DEFAULT '[]'::jsonb,
            started_at timestamptz NOT NULL DEFAULT now(),
            deadline_at timestamptz NOT NULL,
            submitted_at timestamptz,
            auto_score numeric(6,2),
            final_score numeric(6,2),
            needs_manual_grading boolean NOT NULL DEFAULT false,
            receipt_code text NOT NULL DEFAULT '',
            version int NOT NULL DEFAULT 1,
            teacher_feedback text NOT NULL DEFAULT '',
            graded_by bigint REFERENCES account(id),
            graded_at timestamptz,
            updated_at timestamptz NOT NULL DEFAULT now(),
            UNIQUE(quiz_id, student, attempt_number)
          );
          CREATE INDEX IF NOT EXISTS quiz_attempt_student_idx ON quiz_attempt(student, quiz_id, id desc);

          CREATE TABLE IF NOT EXISTS quiz_audit_log (
            id serial PRIMARY KEY,
            quiz_id int NOT NULL REFERENCES quiz(id) ON DELETE CASCADE,
            attempt_id int,
            actor bigint REFERENCES account(id),
            event text NOT NULL,
            details jsonb NOT NULL DEFAULT '{}'::jsonb,
            created_at timestamptz NOT NULL DEFAULT now()
          );

          -- 7. Assignments workflow (file submissions, drafts, resubmission, teacher grading & corrected PDF)
          CREATE TABLE IF NOT EXISTS assignment (
            id serial PRIMARY KEY,
            month int REFERENCES month(id) ON DELETE SET NULL,
            paper_batch int REFERENCES paper_batch(id) ON DELETE SET NULL,
            batch_label text NOT NULL DEFAULT '',
            title text NOT NULL,
            description text NOT NULL DEFAULT '',
            topic text NOT NULL DEFAULT '',
            instructions text NOT NULL DEFAULT '',
            marking_criteria text NOT NULL DEFAULT '',
            attachment_bytes bytea,
            attachment_mime text NOT NULL DEFAULT '',
            attachment_filename text NOT NULL DEFAULT '',
            deadline_at timestamptz,
            max_marks numeric(6,2) NOT NULL DEFAULT 100 CHECK(max_marks > 0),
            allowed_types text NOT NULL DEFAULT 'pdf,jpg,png',
            max_file_mb int NOT NULL DEFAULT 10 CHECK(max_file_mb BETWEEN 1 AND 25),
            allow_late boolean NOT NULL DEFAULT false,
            allow_resubmit boolean NOT NULL DEFAULT true,
            published boolean NOT NULL DEFAULT true,
            results_published boolean NOT NULL DEFAULT false,
            created_by bigint REFERENCES account(id),
            created_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE INDEX IF NOT EXISTS assignment_scope_idx ON assignment(month, paper_batch, id desc);

          CREATE TABLE IF NOT EXISTS assignment_submission (
            id serial PRIMARY KEY,
            assignment_id int NOT NULL REFERENCES assignment(id) ON DELETE CASCADE,
            student bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','submitted','resubmit_requested','graded')),
            note text NOT NULL DEFAULT '',
            file_bytes bytea,
            file_mime text NOT NULL DEFAULT '',
            file_filename text NOT NULL DEFAULT '',
            file_size int NOT NULL DEFAULT 0,
            submission_count int NOT NULL DEFAULT 1,
            submitted_at timestamptz,
            is_late boolean NOT NULL DEFAULT false,
            receipt_code text NOT NULL DEFAULT '',
            score numeric(6,2),
            feedback text NOT NULL DEFAULT '',
            corrected_bytes bytea,
            corrected_mime text NOT NULL DEFAULT '',
            corrected_filename text NOT NULL DEFAULT '',
            graded_by bigint REFERENCES account(id),
            graded_at timestamptz,
            grade_history jsonb NOT NULL DEFAULT '[]'::jsonb,
            updated_at timestamptz NOT NULL DEFAULT now(),
            UNIQUE(assignment_id, student)
          );
          CREATE INDEX IF NOT EXISTS assignment_submission_student_idx ON assignment_submission(student, assignment_id);
        `);
        await tx`insert into academy_migration(version) values(18)`;
      }
      if (!(await tx`select version from academy_migration where version=19`).length) {
        await tx.unsafe(`
          -- v19: Sprint 01 Intelligent Social Learning Feed, Nested Discussions, Polls,
          -- Personalized Recommendation Signals, Discovery Automation & Import Diagnostics

          -- 1. Extend community_post for rich educational formats, polls, visual cards, pinning & expiry
          ALTER TABLE community_post DROP CONSTRAINT IF EXISTS community_post_kind_check;
          ALTER TABLE community_post
            ADD CONSTRAINT community_post_kind_check
            CHECK (kind IN ('challenge','question','solution','tip','article','image','video','curated','poll'));

          ALTER TABLE community_post
            ADD COLUMN IF NOT EXISTS content_format text NOT NULL DEFAULT 'discussion',
            ADD COLUMN IF NOT EXISTS subject_category text NOT NULL DEFAULT 'pure_maths',
            ADD COLUMN IF NOT EXISTS visual_spec jsonb NOT NULL DEFAULT '{}'::jsonb,
            ADD COLUMN IF NOT EXISTS source_published_at timestamptz,
            ADD COLUMN IF NOT EXISTS expires_at timestamptz,
            ADD COLUMN IF NOT EXISTS is_evergreen boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS pinned boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

          CREATE INDEX IF NOT EXISTS community_post_feed_idx
            ON community_post(status, pinned desc, created desc, id desc);
          CREATE INDEX IF NOT EXISTS community_post_category_idx
            ON community_post(subject_category, content_format, created desc);

          -- 2. Extend community_reply for nested replies, comment images, and accepted solutions
          ALTER TABLE community_reply
            ADD COLUMN IF NOT EXISTS parent_reply_id int REFERENCES community_reply(id) ON DELETE CASCADE,
            ADD COLUMN IF NOT EXISTS media_bytes bytea,
            ADD COLUMN IF NOT EXISTS media_mime text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS accepted_solution boolean NOT NULL DEFAULT false;

          CREATE INDEX IF NOT EXISTS community_reply_parent_idx
            ON community_reply(post, parent_reply_id, id asc);

          -- 3. Comment reactions
          CREATE TABLE IF NOT EXISTS community_reply_reaction (
            reply_id int NOT NULL REFERENCES community_reply(id) ON DELETE CASCADE,
            account bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            kind text NOT NULL CHECK(kind IN ('like','helpful','insightful')),
            created_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY (reply_id, account, kind)
          );

          -- 4. Interactive poll votes
          CREATE TABLE IF NOT EXISTS community_poll_vote (
            post_id int NOT NULL REFERENCES community_post(id) ON DELETE CASCADE,
            account bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            option_index int NOT NULL CHECK(option_index BETWEEN 0 AND 9),
            created_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY (post_id, account)
          );
          CREATE INDEX IF NOT EXISTS community_poll_vote_post_idx ON community_poll_vote(post_id, option_index);

          -- 5. Privacy-minimal student feed preference & interaction signals
          CREATE TABLE IF NOT EXISTS feed_preference_signal (
            id serial PRIMARY KEY,
            account bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            post_id int REFERENCES community_post(id) ON DELETE CASCADE,
            topic text NOT NULL DEFAULT '',
            subject_category text NOT NULL DEFAULT '',
            signal text NOT NULL CHECK(signal IN ('interested','not_interested','fewer_like_this','hide','viewed')),
            created_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE UNIQUE INDEX IF NOT EXISTS feed_pref_unique_post_signal
            ON feed_preference_signal(account, post_id, signal)
            WHERE post_id IS NOT NULL;
          CREATE INDEX IF NOT EXISTS feed_pref_account_idx
            ON feed_preference_signal(account, signal, created_at desc);

          -- 6. Extend math_discovery_source for policies, tiers, conditional HTTP & link curation
          ALTER TABLE math_discovery_source DROP CONSTRAINT IF EXISTS math_discovery_source_kind_check;
          ALTER TABLE math_discovery_source
            ADD CONSTRAINT math_discovery_source_kind_check
            CHECK (kind IN ('rss','atom','json_api','link_curated'));

          ALTER TABLE math_discovery_source
            ADD COLUMN IF NOT EXISTS policy text NOT NULL DEFAULT 'teacher_approval'
              CHECK (policy IN ('auto_publish','teacher_approval','disabled')),
            ADD COLUMN IF NOT EXISTS source_tier text NOT NULL DEFAULT 'news'
              CHECK (source_tier IN ('news','scholarship','university_ranking','video','link_curated')),
            ADD COLUMN IF NOT EXISTS subject_category text NOT NULL DEFAULT 'pure_maths',
            ADD COLUMN IF NOT EXISTS refresh_interval_minutes int NOT NULL DEFAULT 30
              CHECK (refresh_interval_minutes BETWEEN 5 AND 10080),
            ADD COLUMN IF NOT EXISTS etag text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS last_modified text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS terms_note text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS portal_url text NOT NULL DEFAULT '';

          -- 7. Extend math_discovery_item for category, format, expiry & scheduling
          ALTER TABLE math_discovery_item
            ADD COLUMN IF NOT EXISTS subject_category text NOT NULL DEFAULT 'pure_maths',
            ADD COLUMN IF NOT EXISTS content_format text NOT NULL DEFAULT 'math_discovery',
            ADD COLUMN IF NOT EXISTS expires_at timestamptz,
            ADD COLUMN IF NOT EXISTS scheduled_for timestamptz,
            ADD COLUMN IF NOT EXISTS auto_published boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

          -- 8. Persistent Discovery Automation Config (singleton row id = 1)
          CREATE TABLE IF NOT EXISTS discovery_automation_config (
            id int PRIMARY KEY CHECK (id = 1),
            automation_enabled boolean NOT NULL DEFAULT true,
            daily_post_target int NOT NULL DEFAULT 10 CHECK (daily_post_target BETWEEN 1 AND 30),
            news_interval_minutes int NOT NULL DEFAULT 20 CHECK (news_interval_minutes BETWEEN 5 AND 1440),
            scholarship_interval_minutes int NOT NULL DEFAULT 360 CHECK (scholarship_interval_minutes BETWEEN 30 AND 10080),
            ranking_interval_minutes int NOT NULL DEFAULT 1440 CHECK (ranking_interval_minutes BETWEEN 60 AND 10080),
            category_weights jsonb NOT NULL DEFAULT '{"pure_maths":25,"applied_maths":25,"physics":15,"chemistry":10,"science_engineering":10,"universities_scholarships":5,"financial_maths":5,"study_careers":5}'::jsonb,
            exploration_pct int NOT NULL DEFAULT 15 CHECK (exploration_pct BETWEEN 0 AND 40),
            last_scheduler_run_at timestamptz,
            updated_by bigint REFERENCES account(id),
            updated_at timestamptz NOT NULL DEFAULT now()
          );
          INSERT INTO discovery_automation_config(id) VALUES (1) ON CONFLICT DO NOTHING;

          -- 9. Discovery Import History & Failure Diagnostics
          CREATE TABLE IF NOT EXISTS discovery_import_log (
            id serial PRIMARY KEY,
            source_id int REFERENCES math_discovery_source(id) ON DELETE CASCADE,
            source_name text NOT NULL,
            trigger_type text NOT NULL DEFAULT 'manual',
            status text NOT NULL,
            imported_count int NOT NULL DEFAULT 0,
            duplicate_count int NOT NULL DEFAULT 0,
            auto_published_count int NOT NULL DEFAULT 0,
            not_modified boolean NOT NULL DEFAULT false,
            error_message text NOT NULL DEFAULT '',
            duration_ms int NOT NULL DEFAULT 0,
            created_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE INDEX IF NOT EXISTS discovery_import_log_idx ON discovery_import_log(created_at desc, id desc);

          -- 10. Evergreen Fallback Library Usage Tracker (prevents duplicates across 60+ checked posts)
          CREATE TABLE IF NOT EXISTS evergreen_library_usage (
            code text PRIMARY KEY,
            post_id int REFERENCES community_post(id) ON DELETE SET NULL,
            subject_category text NOT NULL,
            published_at timestamptz NOT NULL DEFAULT now(),
            publish_count int NOT NULL DEFAULT 1
          );
        `);
        await tx`insert into academy_migration(version) values(19)`;
      }
      if (!(await tx`select version from academy_migration where version=20`).length) {
        await tx.unsafe(`
          -- v20: Sprint 01.1 Real-World Photographic Media Cache, Attribution Metadata,
          -- Media-Format Diversity Weights, Video Discovery, Bilingual Summaries & Synthetic Filtering

          -- 1. Server-side External Media Cache (prevents flaky hotlinking & stores full license/attribution)
          CREATE TABLE IF NOT EXISTS external_media_cache (
            id serial PRIMARY KEY,
            source_url text NOT NULL UNIQUE,
            source_host text NOT NULL,
            bytes bytea,
            mime text NOT NULL DEFAULT '',
            width int,
            height int,
            byte_size int NOT NULL DEFAULT 0,
            sha256 text NOT NULL DEFAULT '',
            photographer text NOT NULL DEFAULT '',
            publisher text NOT NULL DEFAULT '',
            article_url text NOT NULL DEFAULT '',
            license text NOT NULL DEFAULT '',
            attribution_text text NOT NULL DEFAULT '',
            alt_text text NOT NULL DEFAULT '',
            is_illustrative boolean NOT NULL DEFAULT false,
            status text NOT NULL DEFAULT 'ready' CHECK(status IN ('ready','failed')),
            error_message text NOT NULL DEFAULT '',
            retrieved_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE INDEX IF NOT EXISTS external_media_cache_status_idx ON external_media_cache(status, id desc);

          -- 2. Extend community_post for media-first cards, bilingual summaries, Guess-Before-You-Read & synthetic filtering
          ALTER TABLE community_post
            ADD COLUMN IF NOT EXISTS is_synthetic boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS cached_media_id int REFERENCES external_media_cache(id) ON DELETE SET NULL,
            ADD COLUMN IF NOT EXISTS media_format text NOT NULL DEFAULT 'text'
              CHECK(media_format IN ('photo_story','video','science_news','problem_poll','math_diagram','university_scholarship','financial_math','text')),
            ADD COLUMN IF NOT EXISTS summary_en text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS summary_si text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS translation_source text NOT NULL DEFAULT 'original'
              CHECK(translation_source IN ('original','teacher','reviewed','auto')),
            ADD COLUMN IF NOT EXISTS discussion_prompt text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS guess_prompt text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS guess_reveal text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS video_duration_label text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS external_media_url text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS media_credit jsonb NOT NULL DEFAULT '{}'::jsonb,
            ADD COLUMN IF NOT EXISTS starter_code text;

          CREATE UNIQUE INDEX IF NOT EXISTS community_post_starter_code_uidx
            ON community_post(starter_code)
            WHERE starter_code IS NOT NULL;
          CREATE INDEX IF NOT EXISTS community_post_media_fmt_idx
            ON community_post(status, is_synthetic, media_format, created desc);

          -- Classify existing synthetic hex-suffixed test challenges/videos cleanly without deleting DB history
          UPDATE community_post
          SET is_synthetic = true
          WHERE title ~* '(Public Integral Challenge|Alpha Batch Video)\\s+[0-9a-f]{5,6}$';

          -- Backfill media_format on existing posts accurately
          UPDATE community_post
          SET media_format = CASE
            WHEN kind = 'poll' OR content_format IN ('can_you_solve','math_puzzle','poll') THEN 'problem_poll'
            WHEN kind = 'video' OR content_format = 'short_video' OR external_url ~* '(youtube\\.com|youtu\\.be)' THEN 'video'
            WHEN subject_category = 'universities_scholarships' OR content_format IN ('scholarship','university_spotlight') THEN 'university_scholarship'
            WHEN subject_category = 'financial_maths' OR content_format IN ('financial_math','economic_viz') THEN 'financial_math'
            WHEN kind = 'curated' AND is_evergreen = false THEN 'science_news'
            WHEN visual_spec IS NOT NULL AND visual_spec <> '{}'::jsonb THEN 'math_diagram'
            ELSE 'text'
          END
          WHERE media_format = 'text';

          -- 3. Extend math_discovery_item with extracted media metadata & video IDs
          ALTER TABLE math_discovery_item
            ADD COLUMN IF NOT EXISTS image_url text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS cached_media_id int REFERENCES external_media_cache(id) ON DELETE SET NULL,
            ADD COLUMN IF NOT EXISTS media_credit jsonb NOT NULL DEFAULT '{}'::jsonb,
            ADD COLUMN IF NOT EXISTS media_fetch_status text NOT NULL DEFAULT 'none'
              CHECK(media_fetch_status IN ('none','cached','failed','video_thumb')),
            ADD COLUMN IF NOT EXISTS video_id text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS video_duration_label text NOT NULL DEFAULT '';

          -- 4. Extend math_discovery_source with staggered schedule & retry backoff
          ALTER TABLE math_discovery_source
            ADD COLUMN IF NOT EXISTS next_refresh_at timestamptz,
            ADD COLUMN IF NOT EXISTS failure_streak int NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS backoff_until timestamptz;

          -- 5. Extend discovery_automation_config with configurable media-format distribution weights & video cadence
          ALTER TABLE discovery_automation_config
            ADD COLUMN IF NOT EXISTS media_weights jsonb NOT NULL DEFAULT '{"photo_story":30,"video":20,"science_news":15,"problem_poll":15,"math_diagram":10,"university_scholarship":5,"financial_math":5}'::jsonb,
            ADD COLUMN IF NOT EXISTS video_interval_minutes int NOT NULL DEFAULT 45 CHECK(video_interval_minutes BETWEEN 15 AND 1440);

          UPDATE discovery_automation_config
          SET daily_post_target = 15
          WHERE id = 1 AND daily_post_target = 10;
        `);
        await tx`insert into academy_migration(version) values(20)`;
      }
      if (!(await tx`select version from academy_migration where version=21`).length) {
        await tx.unsafe(`
          -- v21: Sprint 02 Autonomous Question of the Day, Mathematical Question Engine,
          -- Progressive Hints, Worked Solutions, Achievements, Certificates, Archive & Admin Manager

          -- 1. Extend daily_question while preserving all existing published questions & student attempts
          ALTER TABLE daily_question DROP CONSTRAINT IF EXISTS daily_question_status_check;
          ALTER TABLE daily_question
            ADD CONSTRAINT daily_question_status_check
            CHECK (status IN ('draft','scheduled','published','paused','invalidated','archived'));

          ALTER TABLE daily_question DROP CONSTRAINT IF EXISTS daily_question_difficulty_check;
          ALTER TABLE daily_question
            ADD CONSTRAINT daily_question_difficulty_check
            CHECK (difficulty IN ('foundation','medium','hard','very_hard','supreme','standard','challenge'));

          ALTER TABLE daily_question
            ADD COLUMN IF NOT EXISTS challenge_number int,
            ADD COLUMN IF NOT EXISTS version int NOT NULL DEFAULT 1,
            ADD COLUMN IF NOT EXISTS subject text NOT NULL DEFAULT 'pure' CHECK(subject IN ('pure','applied')),
            ADD COLUMN IF NOT EXISTS chapter text NOT NULL DEFAULT 'Integration',
            ADD COLUMN IF NOT EXISTS subtopic text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS syllabus_scope text NOT NULL DEFAULT 'syllabus' CHECK(syllabus_scope IN ('syllabus','enrichment')),
            ADD COLUMN IF NOT EXISTS estimated_minutes int NOT NULL DEFAULT 15 CHECK(estimated_minutes BETWEEN 1 AND 120),
            ADD COLUMN IF NOT EXISTS diagram_spec jsonb NOT NULL DEFAULT '{}'::jsonb,
            ADD COLUMN IF NOT EXISTS assumptions_en text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS assumptions_si text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS domain_restrictions text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS required_unit text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS answer_type text NOT NULL DEFAULT 'exact'
              CHECK(answer_type IN ('exact','numeric','pair','roots','set','interval','vector','unit_numeric','mcq')),
            ADD COLUMN IF NOT EXISTS tolerance double precision NOT NULL DEFAULT 1e-6,
            ADD COLUMN IF NOT EXISTS exact_required boolean NOT NULL DEFAULT true,
            ADD COLUMN IF NOT EXISTS mcq_options_json jsonb NOT NULL DEFAULT '[]'::jsonb,
            ADD COLUMN IF NOT EXISTS hints_json jsonb NOT NULL DEFAULT '[]'::jsonb,
            ADD COLUMN IF NOT EXISTS solution_steps_json jsonb NOT NULL DEFAULT '{}'::jsonb,
            ADD COLUMN IF NOT EXISTS generation_source text NOT NULL DEFAULT 'manual'
              CHECK(generation_source IN ('manual','curated','template','emergency_fallback','ai_adapter')),
            ADD COLUMN IF NOT EXISTS template_id text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS template_version text NOT NULL DEFAULT '1.0',
            ADD COLUMN IF NOT EXISTS seed text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS content_fingerprint text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS validation_method text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS validation_status text NOT NULL DEFAULT 'programmatically_validated'
              CHECK(validation_status IN ('programmatically_validated','teacher_reviewed','teacher_approved','rejected','pending_review')),
            ADD COLUMN IF NOT EXISTS validation_report jsonb NOT NULL DEFAULT '{}'::jsonb,
            ADD COLUMN IF NOT EXISTS scoring_rules_frozen jsonb NOT NULL DEFAULT '{}'::jsonb,
            ADD COLUMN IF NOT EXISTS is_sunday_supreme boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS priority_tier int NOT NULL DEFAULT 3 CHECK(priority_tier BETWEEN 1 AND 4),
            ADD COLUMN IF NOT EXISTS published_at timestamptz,
            ADD COLUMN IF NOT EXISTS invalidation_reason text NOT NULL DEFAULT '';

          WITH numbered AS (
            SELECT id, ROW_NUMBER() OVER (ORDER BY scheduled_date ASC, id ASC) AS rn
            FROM daily_question
            WHERE challenge_number IS NULL
          )
          UPDATE daily_question dq
          SET challenge_number = n.rn
          FROM numbered n
          WHERE dq.id = n.id;

          CREATE INDEX IF NOT EXISTS daily_question_status_date_idx ON daily_question(status, scheduled_date desc);
          CREATE INDEX IF NOT EXISTS daily_question_subject_chapter_idx ON daily_question(subject, chapter, difficulty);
          CREATE INDEX IF NOT EXISTS daily_question_fingerprint_idx ON daily_question(content_fingerprint) WHERE content_fingerprint <> '';

          -- 2. Extend daily_question_attempt with hint tracking, solve timing & correction regrading
          ALTER TABLE daily_question_attempt
            ADD COLUMN IF NOT EXISTS hints_used_count int NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS assisted boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS solve_seconds int,
            ADD COLUMN IF NOT EXISTS invalidated boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS regraded_at timestamptz;

          -- 3. Extend daily_monthly_badge with verifiable certificate code
          ALTER TABLE daily_monthly_badge
            ADD COLUMN IF NOT EXISTS certificate_code text,
            ADD COLUMN IF NOT EXISTS certificate_issued_at timestamptz NOT NULL DEFAULT now();

          UPDATE daily_monthly_badge
          SET certificate_code = 'IA-BPS-' || replace(month_key, '-', '') || '-' || lpad(id::text, 4, '0')
          WHERE certificate_code IS NULL;

          CREATE UNIQUE INDEX IF NOT EXISTS daily_monthly_badge_cert_uidx
            ON daily_monthly_badge(certificate_code)
            WHERE certificate_code IS NOT NULL;

          -- 4. Persistent verified question bank (curated, template-generated, emergency fallback)
          CREATE TABLE IF NOT EXISTS daily_question_bank (
            id serial PRIMARY KEY,
            bank_code text NOT NULL UNIQUE,
            content_fingerprint text NOT NULL DEFAULT '',
            generation_source text NOT NULL DEFAULT 'curated'
              CHECK(generation_source IN ('manual','curated','template','emergency_fallback','ai_adapter')),
            template_id text NOT NULL DEFAULT '',
            template_version text NOT NULL DEFAULT '1.0',
            seed text NOT NULL DEFAULT '',
            subject text NOT NULL DEFAULT 'pure' CHECK(subject IN ('pure','applied')),
            chapter text NOT NULL,
            subtopic text NOT NULL DEFAULT '',
            syllabus_scope text NOT NULL DEFAULT 'syllabus' CHECK(syllabus_scope IN ('syllabus','enrichment')),
            difficulty text NOT NULL CHECK(difficulty IN ('foundation','medium','hard','very_hard','supreme')),
            estimated_minutes int NOT NULL DEFAULT 15,
            title_en text NOT NULL,
            title_si text NOT NULL DEFAULT '',
            prompt_en text NOT NULL,
            prompt_si text NOT NULL DEFAULT '',
            equation_latex text NOT NULL DEFAULT '',
            diagram_spec jsonb NOT NULL DEFAULT '{}'::jsonb,
            assumptions_en text NOT NULL DEFAULT '',
            assumptions_si text NOT NULL DEFAULT '',
            domain_restrictions text NOT NULL DEFAULT '',
            required_unit text NOT NULL DEFAULT '',
            answer_type text NOT NULL DEFAULT 'exact'
              CHECK(answer_type IN ('exact','numeric','pair','roots','set','interval','vector','unit_numeric','mcq')),
            answer_key text NOT NULL,
            accepted_forms_json jsonb NOT NULL DEFAULT '[]'::jsonb,
            tolerance double precision NOT NULL DEFAULT 1e-6,
            exact_required boolean NOT NULL DEFAULT true,
            mcq_options_json jsonb NOT NULL DEFAULT '[]'::jsonb,
            hints_json jsonb NOT NULL DEFAULT '[]'::jsonb,
            solution_en text NOT NULL DEFAULT '',
            solution_si text NOT NULL DEFAULT '',
            solution_steps_json jsonb NOT NULL DEFAULT '{}'::jsonb,
            validation_method text NOT NULL DEFAULT '',
            validation_status text NOT NULL DEFAULT 'programmatically_validated'
              CHECK(validation_status IN ('programmatically_validated','teacher_reviewed','teacher_approved','rejected','pending_review')),
            validation_report jsonb NOT NULL DEFAULT '{}'::jsonb,
            is_emergency_fallback boolean NOT NULL DEFAULT false,
            archived boolean NOT NULL DEFAULT false,
            used_count int NOT NULL DEFAULT 0,
            last_used_date date,
            created_by bigint REFERENCES account(id),
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE INDEX IF NOT EXISTS daily_question_bank_pool_idx
            ON daily_question_bank(archived, is_emergency_fallback, validation_status, subject, difficulty);
          CREATE INDEX IF NOT EXISTS daily_question_bank_fp_idx
            ON daily_question_bank(content_fingerprint)
            WHERE content_fingerprint <> '';

          -- 5. Immutable question version snapshots (for correction/regrade workflow)
          CREATE TABLE IF NOT EXISTS daily_question_version (
            id serial PRIMARY KEY,
            question_id int NOT NULL REFERENCES daily_question(id) ON DELETE CASCADE,
            version int NOT NULL,
            snapshot jsonb NOT NULL,
            reason text NOT NULL DEFAULT '',
            changed_by bigint REFERENCES account(id),
            created_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE INDEX IF NOT EXISTS daily_question_version_q_idx ON daily_question_version(question_id, version desc);

          -- 6. Progressive hint usage tracking (separate from attempts)
          CREATE TABLE IF NOT EXISTS daily_question_hint_usage (
            question_id int NOT NULL REFERENCES daily_question(id) ON DELETE CASCADE,
            student bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            hint_level int NOT NULL CHECK(hint_level BETWEEN 1 AND 3),
            unlocked_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY (question_id, student, hint_level)
          );

          -- 7. Student saved/bookmarked daily challenges
          CREATE TABLE IF NOT EXISTS daily_question_bookmark (
            question_id int NOT NULL REFERENCES daily_question(id) ON DELETE CASCADE,
            student bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            created_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY (question_id, student)
          );

          -- 8. Student mathematical error / translation reports
          CREATE TABLE IF NOT EXISTS daily_question_report (
            id serial PRIMARY KEY,
            question_id int NOT NULL REFERENCES daily_question(id) ON DELETE CASCADE,
            reporter bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            kind text NOT NULL DEFAULT 'math_error'
              CHECK(kind IN ('math_error','answer_grading','translation','diagram','typo','other')),
            details text NOT NULL,
            status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewing','resolved','dismissed')),
            resolution_note text NOT NULL DEFAULT '',
            resolved_by bigint REFERENCES account(id),
            created_at timestamptz NOT NULL DEFAULT now(),
            resolved_at timestamptz
          );
          CREATE INDEX IF NOT EXISTS daily_question_report_status_idx ON daily_question_report(status, id desc);

          -- 9. Singleton autonomous scheduler & competition settings
          CREATE TABLE IF NOT EXISTS daily_challenge_config (
            id int PRIMARY KEY CHECK(id = 1),
            auto_generate_enabled boolean NOT NULL DEFAULT true,
            horizon_days int NOT NULL DEFAULT 35 CHECK(horizon_days BETWEEN 7 AND 365),
            replenish_threshold_days int NOT NULL DEFAULT 14 CHECK(replenish_threshold_days BETWEEN 3 AND 90),
            pure_pct int NOT NULL DEFAULT 50 CHECK(pure_pct BETWEEN 0 AND 100),
            applied_pct int NOT NULL DEFAULT 50 CHECK(applied_pct BETWEEN 0 AND 100),
            weekly_difficulty_json jsonb NOT NULL DEFAULT '{"monday":"medium","tuesday":"medium","wednesday":"hard","thursday":"hard","friday":"very_hard","saturday":"very_hard","sunday":"supreme"}'::jsonb,
            hints_qualify_for_award boolean NOT NULL DEFAULT true,
            solution_release_policy text NOT NULL DEFAULT 'after_close'
              CHECK(solution_release_policy IN ('after_close','after_attempt','manual')),
            syllabus_version text NOT NULL DEFAULT '2019-lk-al',
            enabled_chapters_json jsonb NOT NULL DEFAULT '[]'::jsonb,
            spoiler_hold_active_comments boolean NOT NULL DEFAULT true,
            last_scheduler_run_at timestamptz,
            last_published_date date,
            last_validation_at timestamptz,
            failed_generations_count int NOT NULL DEFAULT 0,
            updated_by bigint REFERENCES account(id),
            updated_at timestamptz NOT NULL DEFAULT now()
          );
          INSERT INTO daily_challenge_config(id) VALUES(1) ON CONFLICT DO NOTHING;

          -- 10. Persistent scheduler execution log
          CREATE TABLE IF NOT EXISTS daily_scheduler_log (
            id serial PRIMARY KEY,
            trigger_type text NOT NULL DEFAULT 'scheduler',
            target_date date,
            status text NOT NULL DEFAULT 'ok' CHECK(status IN ('ok','warning','error')),
            questions_scheduled int NOT NULL DEFAULT 0,
            questions_published int NOT NULL DEFAULT 0,
            validation_failures int NOT NULL DEFAULT 0,
            fallback_used int NOT NULL DEFAULT 0,
            message text NOT NULL DEFAULT '',
            duration_ms int NOT NULL DEFAULT 0,
            created_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE INDEX IF NOT EXISTS daily_scheduler_log_created_idx ON daily_scheduler_log(created_at desc);

          -- 11. Persistent 16-badge student daily achievements
          CREATE TABLE IF NOT EXISTS daily_achievement (
            id serial PRIMARY KEY,
            student bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            badge_code text NOT NULL,
            progress_value int NOT NULL DEFAULT 1,
            metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
            unlocked_at timestamptz NOT NULL DEFAULT now(),
            UNIQUE(student, badge_code)
          );
          CREATE INDEX IF NOT EXISTS daily_achievement_student_idx ON daily_achievement(student, unlocked_at desc);

          -- 12. Administrative audit trail for daily challenge operations
          CREATE TABLE IF NOT EXISTS daily_challenge_audit (
            id serial PRIMARY KEY,
            question_id int REFERENCES daily_question(id) ON DELETE SET NULL,
            actor bigint REFERENCES account(id),
            action text NOT NULL,
            details jsonb NOT NULL DEFAULT '{}'::jsonb,
            created_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE INDEX IF NOT EXISTS daily_challenge_audit_created_idx ON daily_challenge_audit(created_at desc);
        `);
        await tx`insert into academy_migration(version) values(21)`;
      }
      if (!(await tx`select version from academy_migration where version=22`).length) {
        await tx.unsafe(`
          -- v22: Sprint 03 Integral AI — Hardware-aware local Ollama inference,
          -- bilingual glossary, private handwritten OCR attachments, local RAG chunks,
          -- student AI memory/preferences, and inference telemetry.

          -- 1. Extend tutor_config for local Ollama, concurrency, context limits & feature gates
          ALTER TABLE tutor_config DROP CONSTRAINT IF EXISTS tutor_config_provider_check;
          ALTER TABLE tutor_config
            ADD CONSTRAINT tutor_config_provider_check
            CHECK (provider IN ('local-demo','ollama','anthropic','openai','gemini'));

          ALTER TABLE tutor_config DROP CONSTRAINT IF EXISTS tutor_config_timeout_ms_check;
          ALTER TABLE tutor_config
            ADD CONSTRAINT tutor_config_timeout_ms_check
            CHECK (timeout_ms BETWEEN 1000 AND 180000);

          ALTER TABLE tutor_config
            ADD COLUMN IF NOT EXISTS ai_mode text NOT NULL DEFAULT 'local' CHECK(ai_mode IN ('local','hybrid','cloud')),
            ADD COLUMN IF NOT EXISTS text_model text NOT NULL DEFAULT 'qwen3:4b',
            ADD COLUMN IF NOT EXISTS vision_model text NOT NULL DEFAULT 'gemma3:4b',
            ADD COLUMN IF NOT EXISTS embed_model text NOT NULL DEFAULT 'local-hybrid',
            ADD COLUMN IF NOT EXISTS max_concurrency int NOT NULL DEFAULT 1 CHECK(max_concurrency BETWEEN 1 AND 8),
            ADD COLUMN IF NOT EXISTS num_ctx int NOT NULL DEFAULT 4096 CHECK(num_ctx BETWEEN 512 AND 32768),
            ADD COLUMN IF NOT EXISTS max_tokens int NOT NULL DEFAULT 1024 CHECK(max_tokens BETWEEN 128 AND 4096),
            ADD COLUMN IF NOT EXISTS maintenance_mode boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS allowed_languages_json jsonb NOT NULL DEFAULT '["auto","en","si","singlish","both"]'::jsonb,
            ADD COLUMN IF NOT EXISTS math_verify_enabled boolean NOT NULL DEFAULT true,
            ADD COLUMN IF NOT EXISTS rag_enabled boolean NOT NULL DEFAULT true,
            ADD COLUMN IF NOT EXISTS vision_enabled boolean NOT NULL DEFAULT true,
            ADD COLUMN IF NOT EXISTS cloud_enabled boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS spending_cap_usd numeric(10,2) NOT NULL DEFAULT 0.00 CHECK(spending_cap_usd >= 0),
            ADD COLUMN IF NOT EXISTS system_prompt_extra text NOT NULL DEFAULT '';

          -- 2. Extend tutor_thread for Integral AI sidebar management, temporary chat & context summary
          ALTER TABLE tutor_thread DROP CONSTRAINT IF EXISTS tutor_thread_language_check;
          ALTER TABLE tutor_thread
            ADD CONSTRAINT tutor_thread_language_check
            CHECK (language IN ('auto','en','si','singlish','both'));

          ALTER TABLE tutor_thread
            ADD COLUMN IF NOT EXISTS pinned boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS is_temporary boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS summary_text text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS teaching_mode text NOT NULL DEFAULT 'explain_simply',
            ADD COLUMN IF NOT EXISTS response_lang text NOT NULL DEFAULT 'auto',
            ADD COLUMN IF NOT EXISTS daily_question_id int REFERENCES daily_question(id) ON DELETE SET NULL,
            ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

          CREATE INDEX IF NOT EXISTS tutor_thread_student_active_idx
            ON tutor_thread(student, pinned desc, updated desc)
            WHERE deleted_at IS NULL;

          -- 3. Extend tutor_turn for teaching mode, honest verification status, working steps, feedback, save & telemetry
          ALTER TABLE tutor_turn
            ADD COLUMN IF NOT EXISTS teaching_mode text NOT NULL DEFAULT 'explain_simply',
            ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'explanation_only'
              CHECK(verification_status IN ('verified','partial','explanation_only','unverified')),
            ADD COLUMN IF NOT EXISTS working_steps_json jsonb NOT NULL DEFAULT '[]'::jsonb,
            ADD COLUMN IF NOT EXISTS attachment_id int,
            ADD COLUMN IF NOT EXISTS feedback text NOT NULL DEFAULT '' CHECK(feedback IN ('','up','down')),
            ADD COLUMN IF NOT EXISTS feedback_note text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS saved boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS latency_ms int NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS ttft_ms int NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS tokens_per_sec numeric(8,2) NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS model_used text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS client_request_id text;

          CREATE UNIQUE INDEX IF NOT EXISTS tutor_turn_thread_req_uidx
            ON tutor_turn(thread_id, role, client_request_id)
            WHERE client_request_id IS NOT NULL AND client_request_id <> '';

          -- 4. Private student uploaded attachments (handwritten photos / PDFs for OCR confirmation)
          CREATE TABLE IF NOT EXISTS ai_attachment (
            id serial PRIMARY KEY,
            owner bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
            thread_id int REFERENCES tutor_thread(id) ON DELETE SET NULL,
            mime text NOT NULL,
            filename text NOT NULL DEFAULT 'question.png',
            byte_size int NOT NULL CHECK(byte_size > 0 AND byte_size <= 10485760),
            sha256 text NOT NULL DEFAULT '',
            bytes bytea NOT NULL,
            ocr_status text NOT NULL DEFAULT 'pending' CHECK(ocr_status IN ('pending','extracted','confirmed','failed')),
            ocr_text text NOT NULL DEFAULT '',
            ocr_latex text NOT NULL DEFAULT '',
            ocr_notes text NOT NULL DEFAULT '',
            confirmed_text text NOT NULL DEFAULT '',
            confirmed boolean NOT NULL DEFAULT false,
            deleted_at timestamptz,
            created_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE INDEX IF NOT EXISTS ai_attachment_owner_idx ON ai_attachment(owner, id desc) WHERE deleted_at IS NULL;

          -- 5. Local RAG document chunks with strict LMS access control & math notation index
          CREATE TABLE IF NOT EXISTS ai_document_chunk (
            id serial PRIMARY KEY,
            source_id int REFERENCES tutor_source(id) ON DELETE CASCADE,
            class_resource_id int REFERENCES class_resource(id) ON DELETE CASCADE,
            paper_id int REFERENCES paper(id) ON DELETE CASCADE,
            document_title text NOT NULL,
            subject_area text NOT NULL DEFAULT 'pure' CHECK(subject_area IN ('pure','applied','general')),
            chapter text NOT NULL DEFAULT '',
            section text NOT NULL DEFAULT '',
            page_number int NOT NULL DEFAULT 1,
            chunk_index int NOT NULL DEFAULT 0,
            language text NOT NULL DEFAULT 'both',
            doc_version text NOT NULL DEFAULT '1.0',
            access_scope text NOT NULL DEFAULT 'academy' CHECK(access_scope IN ('public','academy','course_month','paper_batch')),
            course_month int REFERENCES month(id) ON DELETE CASCADE,
            paper_batch int REFERENCES paper_batch(id) ON DELETE CASCADE,
            is_marking_scheme boolean NOT NULL DEFAULT false,
            release_at timestamptz NOT NULL DEFAULT now(),
            status text NOT NULL DEFAULT 'published' CHECK(status IN ('draft','published','withdrawn')),
            content text NOT NULL,
            math_tokens text NOT NULL DEFAULT '',
            embedding_json jsonb NOT NULL DEFAULT '{}'::jsonb,
            created_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE INDEX IF NOT EXISTS ai_document_chunk_source_idx ON ai_document_chunk(source_id, chunk_index);
          CREATE INDEX IF NOT EXISTS ai_document_chunk_scope_idx ON ai_document_chunk(status, access_scope, release_at);

          -- 6. Per-student AI preferences & editable learning memory (privacy-controlled)
          CREATE TABLE IF NOT EXISTS ai_student_memory (
            student bigint PRIMARY KEY REFERENCES account(id) ON DELETE CASCADE,
            personalization_enabled boolean NOT NULL DEFAULT true,
            preferred_language text NOT NULL DEFAULT 'auto' CHECK(preferred_language IN ('auto','en','si','singlish','both')),
            default_mode text NOT NULL DEFAULT 'explain_simply',
            remembered_notes_json jsonb NOT NULL DEFAULT '[]'::jsonb,
            weak_topics_json jsonb NOT NULL DEFAULT '[]'::jsonb,
            updated_at timestamptz NOT NULL DEFAULT now()
          );

          -- 7. Editable Sri Lankan A/L Combined Mathematics bilingual glossary (EN / SI / Singlish)
          CREATE TABLE IF NOT EXISTS ai_glossary (
            id serial PRIMARY KEY,
            category text NOT NULL DEFAULT 'pure',
            term_en text NOT NULL UNIQUE,
            term_si text NOT NULL,
            singlish_aliases text NOT NULL DEFAULT '',
            symbol text NOT NULL DEFAULT '',
            explanation_en text NOT NULL DEFAULT '',
            explanation_si text NOT NULL DEFAULT '',
            updated_by bigint REFERENCES account(id),
            updated_at timestamptz NOT NULL DEFAULT now()
          );

          INSERT INTO ai_glossary(category, term_en, term_si, singlish_aliases, symbol, explanation_en, explanation_si) VALUES
            ('calculus', 'Differentiation', 'අවකලනය', 'awakanaya,avakalana,derivative,differentiate', 'dy/dx', 'Rate of change of a function with respect to a variable.', 'විචල්‍යයකට සාපේක්ෂව ශ්‍රිතයක වෙනස් වීමේ ශීඝ්‍රතාව.'),
            ('calculus', 'Integration', 'අනුකලනය', 'anukalanaya,anukalana,integral,integrate', '∫ f(x) dx', 'Reverse process of differentiation; signed area under a curve.', 'අවකලනයේ ප්‍රතිලෝම ක්‍රියාවලිය; වක්‍රයක් යට සලකුණු සහිත වර්ගඵලය.'),
            ('calculus', 'Integration by Parts', 'කොටස් අනුකලනය', 'kotas anukalanaya,by parts,uv rule', '∫ u dv = uv - ∫ v du', 'Product rule in reverse for integrating products of functions.', 'ශ්‍රිත ගුණිතයක් අනුකලනය කිරීමේ ක්‍රමය.'),
            ('calculus', 'Definite Integral', 'නිශ්චිත අනුකලනය', 'nishchitha anukalanaya,limits integral', '∫_a^b f(x) dx', 'Integral evaluated between lower and upper limits a and b.', 'සීමා අතර ගණනය කරන නිශ්චිත අනුකලය.'),
            ('calculus', 'Limit', 'සීමාව', 'seemawa,sima,limit', 'lim_{x→a} f(x)', 'Value approached by a function as input approaches a point.', 'විචල්‍යය ලක්ෂ්‍යයකට ළඟා වන විට ශ්‍රිතය ළඟා වන අගය.'),
            ('calculus', 'Stationary Point', 'ස්ථාවර ලක්ෂ්‍යය', 'sthawara lakshaya,turning point,max min', 'dy/dx = 0', 'Point where the first derivative is zero.', 'පළමු ව්‍යුත්පන්නය ශුන්‍ය වන ලක්ෂ්‍යය.'),
            ('calculus', 'Maximum / Minimum', 'උපරිම / අවම අගය', 'uparima,awama,max,min', 'd²y/dx²', 'Local peak or valley identified using first or second derivative test.', 'පළමු හෝ දෙවන ව්‍යුත්පන්න පරීක්ෂාවෙන් හඳුනාගන්නා උපරිම හෝ අවම අගය.'),
            ('calculus', 'Tangent', 'ස්පර්ශකය', 'sparshakaya,tangent line', 'y - y₁ = m(x - x₁)', 'Line touching a curve with gradient equal to dy/dx.', 'වක්‍රය ස්පර්ශ කරන අනුක්‍රමණය dy/dx වන රේඛාව.'),
            ('calculus', 'Normal', 'අභිලම්බය', 'abhilambaya,normal line', 'm_n = -1/m_t', 'Line perpendicular to the tangent at the point of contact.', 'ස්පර්ශ ලක්ෂ්‍යයේදී ස්පර්ශකයට ලම්බ රේඛාව.'),
            ('algebra', 'Quadratic Equation', 'වර්ගජ සමීකරණය', 'wargaja sameekaranaya,quadratic', 'ax² + bx + c = 0', 'Degree-2 polynomial equation with discriminant Δ = b² - 4ac.', 'විවේචකය Δ = b² - 4ac වන දෙවන මාත්‍රයේ සමීකරණය.'),
            ('algebra', 'Discriminant', 'විවේචකය', 'wiwechakaya,discriminant', 'Δ = b² - 4ac', 'Determines nature of roots: Δ > 0 two real, Δ = 0 equal, Δ < 0 complex.', 'මූලවල ස්වභාවය තීරණය කරන ප්‍රකාශනය.'),
            ('algebra', 'Partial Fractions', 'ආංශික භාග', 'anshika bhaga,partial fraction', 'A/(x-a) + B/(x-b)', 'Decomposition of a rational function into simpler fractions.', 'පරිමේය ශ්‍රිතයක් සරල භාගවල එකතුවක් ලෙස වෙන් කිරීම.'),
            ('algebra', 'Mathematical Induction', 'ගණිතමය අභ්‍යුහනය', 'ganithamaya abhyuhanaya,induction', 'P(1), P(k) ⇒ P(k+1)', 'Proof method for statements over positive integers.', 'ධන නිඛිල සඳහා ප්‍රකාශ සාධනය කිරීමේ ක්‍රමය.'),
            ('algebra', 'Binomial Expansion', 'ද්විපද ප්‍රසාරණය', 'dwipada prasaranaya,binomial', '(a + b)^n', 'Expansion of powers of a binomial using C(n, r).', 'ද්විපද බලයක් ප්‍රසාරණය කිරීම.'),
            ('algebra', 'Complex Number', 'සංකීර්ණ සංඛ්‍යාව', 'sankeerna sankyawa,complex,argand', 'z = x + iy', 'Number with real and imaginary parts where i² = -1.', 'තාත්වික හා අතාත්වික කොටස් ඇති සංඛ්‍යාව.'),
            ('algebra', 'Domain', 'වසම', 'wasama,domain', 'D(f)', 'Set of all valid input values for a function.', 'ශ්‍රිතයක් අර්ථ දැක්වෙන සියලු ආදාන අගයන්ගේ කුලකය.'),
            ('algebra', 'Extraneous Root', 'බාහිර මූලය', 'bahira mulaya,extraneous', 'LHS ≠ RHS', 'Candidate root introduced by squaring that fails the original equation.', 'දෙපස වර්ග කිරීමෙන් ලැබෙන නමුත් මුල් සමීකරණය තෘප්ත නොකරන මූලය.'),
            ('trigonometry', 'Trigonometric Identity', 'ත්‍රිකෝණමිතික සර්වසාම්‍යය', 'thrikonamithika sarwasamyaya,trig identity', 'sin²θ + cos²θ = 1', 'Equation true for all admissible values of the angle.', 'සියලු වලංගු කෝණ සඳහා සත්‍ය ත්‍රිකෝණමිතික සමීකරණය.'),
            ('trigonometry', 'Radians', 'රේඩියන්', 'radian,radians', 'π rad = 180°', 'Standard angular unit used in calculus and A/L Combined Maths.', 'කලනයේදී භාවිතා වන සම්මත කෝණ ඒකකය.'),
            ('geometry', 'Straight Line', 'සරල රේඛාව', 'sarala rekawa,line,gradient', 'y = mx + c', 'Linear equation with gradient m and y-intercept c.', 'අනුක්‍රමණය m සහ y-අන්තඃඛණ්ඩය c වන රේඛාව.'),
            ('geometry', 'Circle', 'වෘත්තය', 'wruththaya,circle', '(x-h)² + (y-k)² = r²', 'Locus of points equidistant from centre (h, k).', 'කේන්ද්‍රයේ සිට සමාන දුරින් පිහිටි ලක්ෂ්‍ය පථය.'),
            ('vectors', 'Vector', 'දෛශිකය', 'daishikaya,vector', 'a = xi + yj', 'Quantity with both magnitude and direction.', 'විශාලත්වය සහ දිශාව යන දෙකම ඇති රාශිය.'),
            ('vectors', 'Dot Product', 'අදිශ ගුණිතය', 'adisha gunithaya,dot product,scalar product', 'a · b = |a||b|cosθ', 'Scalar product used to find angles and test perpendicularity.', 'දෛශික දෙකක් අතර කෝණය සහ ලම්බකතාව සෙවීමට භාවිතා වේ.'),
            ('mechanics', 'Displacement', 'විස්ථාපනය', 'wisthapanaya,displacement', 's (m)', 'Vector change in position from the starting point.', 'ආරම්භක ස්ථානයේ සිට පිහිටීමේ දෛශික වෙනස.'),
            ('mechanics', 'Velocity', 'ප්‍රවේගය', 'prawegaya,velocity', 'v = ds/dt (m/s)', 'Rate of change of displacement with respect to time.', 'කාලයට සාපේක්ෂව විස්ථාපනය වෙනස් වීමේ ශීඝ්‍රතාව.'),
            ('mechanics', 'Acceleration', 'ත්වරණය', 'thwaranaya,acceleration', 'a = dv/dt (m/s²)', 'Rate of change of velocity with respect to time.', 'කාලයට සාපේක්ෂව ප්‍රවේගය වෙනස් වීමේ ශීඝ්‍රතාව.'),
            ('mechanics', 'Force', 'බලය', 'balaya,force', 'F = ma (N)', 'Interaction that changes the momentum of a body.', 'වස්තුවක ගම්‍යතාව වෙනස් කරන බලපෑම.'),
            ('mechanics', 'Normal Reaction', 'ලම්බ ප්‍රතික්‍රියාව', 'lamba prathikriyawa,normal reaction', 'R (N)', 'Contact force exerted perpendicular to a surface.', 'පෘෂ්ඨයට ලම්බව ක්‍රියා කරන ස්පර්ශ බලය.'),
            ('mechanics', 'Friction', 'ඝර්ෂණය', 'garshanaya,friction', 'F ≤ μR', 'Tangential contact force opposing relative motion or tendency to slip.', 'සාපේක්ෂ චලිතයට හෝ ලිස්සා යාමේ ප්‍රවණතාවට විරුද්ධ බලය.'),
            ('mechanics', 'Inclined Plane', 'ආනත තලය', 'anatha thalaya,inclined plane,slope', 'mg sinθ, mg cosθ', 'Sloped surface where weight resolves parallel and perpendicular to plane.', 'බර තලය දිගේ සහ තලයට ලම්බව විභේදනය කරන ආනත පෘෂ්ඨය.'),
            ('mechanics', 'Tension', 'ආතතිය', 'athathiya,tension,string', 'T (N)', 'Pulling force transmitted along a taut string or cable.', 'ඇදුණු තන්තුවක් දිගේ ක්‍රියා කරන ඇදීමේ බලය.'),
            ('mechanics', 'Momentum', 'ගම්‍යතාව', 'gamyathawa,momentum', 'p = mv (kg m/s)', 'Product of mass and velocity; conserved in absence of external impulse.', 'ස්කන්ධයේ සහ ප්‍රවේගයේ ගුණිතය.'),
            ('mechanics', 'Impulse', 'ආවේගය', 'awegaya,impulse', 'I = Ft = Δp', 'Change in momentum produced by a force over time.', 'බලයක් කාලයක් තුළ ක්‍රියා කිරීමෙන් ඇතිවන ගම්‍යතා වෙනස.'),
            ('mechanics', 'Work & Energy', 'කාර්යය හා ශක්තිය', 'karyaya,shakthiya,kinetic,potential', 'KE = ½mv², PE = mgh', 'Energy transferred by a force moving through displacement.', 'බලයක් විස්ථාපනයක් ඔස්සේ ක්‍රියා කිරීමෙන් හුවමාරු වන ශක්තිය.'),
            ('mechanics', 'Projectile Motion', 'ප්‍රක්ෂිප්ත චලිතය', 'prakshipta,projectile', 'x = ut cosα, y = ut sinα - ½gt²', '2D motion under uniform gravity with zero horizontal acceleration.', 'ගුරුත්වය යටතේ ද්විමාන චලිතය.'),
            ('mechanics', 'Circular Motion', 'වෘත්තාකාර චලිතය', 'wruththakara chalithaya,centripetal', 'a = v²/r = rω²', 'Motion along a circle requiring centripetal acceleration towards the centre.', 'කේන්ද්‍රය දෙසට කේන්ද්‍රාභිසාරී ත්වරණයක් අවශ්‍ය වන වෘත්ත චලිතය.'),
            ('mechanics', 'Equilibrium', 'සමතුලිතතාව', 'samathulithathawa,equilibrium,moment', 'ΣF = 0, ΣM = 0', 'State where net force and net moment about every point are zero.', 'සම්ප්‍රයුක්ත බලය සහ ඝූර්ණය ශුන්‍ය වන අවස්ථාව.'),
            ('statistics', 'Probability', 'සම්භාවිතාව', 'sambhawithawa,probability', 'P(A)', 'Measure between 0 and 1 of the likelihood of an event.', 'සිද්ධියක් සිදුවීමේ හැකියාව 0 හා 1 අතර මැනීම.'),
            ('statistics', 'Conditional Probability', 'කොන්දේසි සහිත සම්භාවිතාව', 'kondesi sahitha sambhawithawa,bayes', 'P(A|B) = P(A∩B)/P(B)', 'Probability of A given that event B has occurred.', 'B සිද්ධිය සිදුවී ඇති විට A සිදුවීමේ සම්භාවිතාව.'),
            ('statistics', 'Variance & Standard Deviation', 'විචලතාව හා සම්මත අපගමනය', 'wichalathawa,sammatha apagamanaya,variance,sd', 'σ² = E(X²) - [E(X)]²', 'Measures of spread of a distribution around its mean.', 'මධ්‍යන්‍යය වටා දත්ත විසිරී ඇති ප්‍රමාණය.')
          ON CONFLICT (term_en) DO NOTHING;

          -- 8. Real inference telemetry for Admin Integral AI Control Centre
          CREATE TABLE IF NOT EXISTS ai_request_log (
            id serial PRIMARY KEY,
            student bigint REFERENCES account(id) ON DELETE SET NULL,
            thread_id int REFERENCES tutor_thread(id) ON DELETE SET NULL,
            provider text NOT NULL DEFAULT 'ollama',
            model text NOT NULL DEFAULT '',
            teaching_mode text NOT NULL DEFAULT 'explain_simply',
            language text NOT NULL DEFAULT 'en',
            status text NOT NULL DEFAULT 'ok' CHECK(status IN ('ok','fallback','cancelled','timeout','error','blocked')),
            ttft_ms int NOT NULL DEFAULT 0,
            latency_ms int NOT NULL DEFAULT 0,
            tokens_out int NOT NULL DEFAULT 0,
            tokens_per_sec numeric(8,2) NOT NULL DEFAULT 0,
            verification_status text NOT NULL DEFAULT 'explanation_only',
            rag_hits int NOT NULL DEFAULT 0,
            cost_usd numeric(10,6) NOT NULL DEFAULT 0,
            error_code text NOT NULL DEFAULT '',
            created_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE INDEX IF NOT EXISTS ai_request_log_created_idx ON ai_request_log(created_at desc);
          CREATE INDEX IF NOT EXISTS ai_request_log_status_idx ON ai_request_log(status, created_at desc);
        `);
        await tx`insert into academy_migration(version) values(22)`;
      }
      if (!(await tx`select version from academy_migration where version=23`).length) {
        await tx.unsafe(`
          -- Sprint 03.2: Stage-aware AI timeouts up to 300s, honest unavailable log status, qwen3:4b default & expanded A/L glossary
          ALTER TABLE tutor_config DROP CONSTRAINT IF EXISTS tutor_config_timeout_ms_check;
          ALTER TABLE tutor_config
            ADD CONSTRAINT tutor_config_timeout_ms_check
            CHECK (timeout_ms BETWEEN 1000 AND 300000);

          ALTER TABLE tutor_config ALTER COLUMN timeout_ms SET DEFAULT 180000;
          ALTER TABLE tutor_config ALTER COLUMN max_tokens SET DEFAULT 2048;

          UPDATE tutor_config
          SET timeout_ms = CASE WHEN timeout_ms < 60000 THEN 180000 ELSE timeout_ms END,
              max_tokens = CASE WHEN max_tokens < 2048 THEN 2048 ELSE max_tokens END,
              text_model = CASE WHEN text_model IN ('qwen3:0.6b','qwen3:4b') THEN 'qwen3:4b-instruct-2507-q4_K_M' ELSE text_model END
          WHERE id = true;

          ALTER TABLE ai_request_log DROP CONSTRAINT IF EXISTS ai_request_log_status_check;
          ALTER TABLE ai_request_log
            ADD CONSTRAINT ai_request_log_status_check
            CHECK (status IN ('ok','fallback','unavailable','cancelled','timeout','error','blocked'));

          INSERT INTO ai_glossary(category, term_en, term_si, singlish_aliases, symbol, explanation_en, explanation_si) VALUES
            ('calculus', 'Continuity', 'සන්තතිකතාව', 'santhathikathawa,continuous,continuity', 'lim_{x→a} f(x) = f(a)', 'Unbroken behaviour of a function at a point where limit equals value.', 'ලක්ෂ්‍යයකදී සීමාව ශ්‍රිත අගයට සමාන වීමෙන් ලැබෙන නොකැඩුණු ස්වභාවය.'),
            ('calculus', 'Differentiability', 'අවකල්‍යතාව', 'awakalyathawa,differentiable', 'f''(a)', 'Existence of a unique finite tangent gradient at a point.', 'ලක්ෂ්‍යයකදී අනන්‍ය ස්පර්ශක අනුක්‍රමණයක් පැවතීම.'),
            ('algebra', 'Inequality', 'අසමානතාව', 'asamanathawa,inequality,interval', 'a < x < b', 'Order relation between expressions; multiplying by a negative reverses direction.', 'ප්‍රකාශන දෙකක් අතර විශාල-කුඩා සම්බන්ධතාව; ඍණ සංඛ්‍යාවකින් ගුණ කිරීමේදී ලකුණ මාරු වේ.'),
            ('calculus', 'Symmetry Substitution', 'සමමිතික ආදේශය', 'samamithika adeshaya,kings property,symmetry', 'u = a + b - x', 'Definite integral substitution exploiting symmetry of limits.', 'නිශ්චිත අනුකලයක සීමාවන්ගේ සමමිතිය භාවිත කරන ආදේශය.'),
            ('algebra', 'Polynomial Division', 'බහුපද බෙදීම', 'bahupada bedima,polynomial division', 'P(x) = Q(x)D(x) + R(x)', 'Expressing an improper rational function as quotient plus remainder.', 'අනුචිත පරිමේය ශ්‍රිතයක් ලබ්ධිය සහ ශේෂය ලෙස ප්‍රකාශ කිරීම.'),
            ('mechanics', 'Vertical Circle', 'සිරස් වෘත්ත චලිතය', 'siras wruththa chalithaya,vertical circle,slack', 'T + mg cosθ = mv²/a', 'Circular motion under gravity where string slackens when tension T = 0.', 'ගුරුත්වය යටතේ සිරස් වෘත්තයක චලිතය; ආතතිය T = 0 විට තන්තුව ලිහිල් වේ.'),
            ('algebra', 'Counterexample', 'ප්‍රතිඋදාහරණය', 'prathiudaharanaya,counterexample', 'f(x) = |x|', 'Single valid example disproving a false universal mathematical claim.', 'වැරදි සාධාරණ ගණිත ප්‍රකාශයක් බිඳ දැමීමට භාවිත කරන වලංගු උදාහරණය.'),
            ('trigonometry', 'Double-Angle Identity', 'ද්විගුණ කෝණ සර්වසාම්‍යය', 'dwiguna kona,double angle', 'sin(2θ) = 2 sinθ cosθ', 'Identity relating trigonometric functions of 2θ to those of θ.', '2θ කෝණයේ ත්‍රිකෝණමිතික ශ්‍රිත θ හි ශ්‍රිතවලට සම්බන්ධ කරන සර්වසාම්‍යය.')
          ON CONFLICT (term_en) DO NOTHING;
        `);
        await tx`insert into academy_migration(version) values(23)`;
      }
      if (!(await tx`select version from academy_migration where version=24`).length) {
        await tx.unsafe(`
          -- Sprint 03.3: Persistent response completion metadata, 8192 context & 4096 adaptive output defaults
          ALTER TABLE tutor_turn
            ADD COLUMN IF NOT EXISTS response_status text NOT NULL DEFAULT 'complete'
              CHECK(response_status IN ('preparing','generating','continuing','complete','interrupted','cancelled','failed')),
            ADD COLUMN IF NOT EXISTS done_reason text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS continuation_segments int NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS tokens_out int NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS prompt_tokens int NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS incomplete_reasons_json jsonb NOT NULL DEFAULT '[]'::jsonb;

          ALTER TABLE tutor_config ALTER COLUMN num_ctx SET DEFAULT 8192;
          ALTER TABLE tutor_config ALTER COLUMN max_tokens SET DEFAULT 4096;

          UPDATE tutor_config
          SET num_ctx = CASE WHEN num_ctx < 8192 THEN 8192 ELSE num_ctx END,
              max_tokens = CASE WHEN max_tokens < 4096 THEN 4096 ELSE max_tokens END
          WHERE id = true;
        `);
        await tx`insert into academy_migration(version) values(24)`;
      }
      if (!(await tx`select version from academy_migration where version=25`).length) {
        await tx.unsafe(`
          -- Sprint 03.4A: Conversation-scoped mathematical context per thread,
          -- clarified vertical-circle angle convention in glossary, and non-destructive
          -- precision fix for toppling-vs-sliding daily challenge wording (preserves all attempts).
          ALTER TABLE tutor_thread
            ADD COLUMN IF NOT EXISTS math_context_json jsonb NOT NULL DEFAULT '{}'::jsonb;

          UPDATE ai_glossary
          SET symbol = 'T - mg cosθ = mv²/a (θ from downward vertical)',
              explanation_en = 'Circular motion under gravity where θ is measured from the downward vertical at the lowest point; string slackens when tension T = 0 (cosθ < 0 above the centre).'
          WHERE term_en = 'Vertical Circle';

          UPDATE daily_question
          SET title_en = 'Critical Friction Threshold for Toppling vs. Sliding',
              prompt_en = 'A uniform rectangular block of base width $6\\text{ cm}$ and height $10\\text{ cm}$ rests on a rough plane whose inclination $\\theta$ to the horizontal is gradually increased. Find the exact critical coefficient of friction $\\mu_{\\text{crit}}$ at which toppling and sliding begin simultaneously (so that toppling occurs strictly before sliding whenever $\\mu > \\mu_{\\text{crit}}$).',
              equation_latex = 'b = 6\\text{ cm}, \\quad h = 10\\text{ cm}, \\quad \\mu_{\\text{crit}} = \\frac{b}{h}'
          WHERE title_en = 'Critical Friction for Toppling Before Sliding' AND answer_key = '3/5';
        `);
        await tx`insert into academy_migration(version) values(25)`;
      }
      if (!(await tx`select version from academy_migration where version=26`).length) {
        await tx.unsafe(`
          -- v26: Sprint 03.4B Advanced Sinhala, Singlish & Multilingual Mathematical Tutoring Intelligence
          -- Preserves all existing ai_glossary rows, extends schema for 340+ Sri Lankan A/L Combined Maths terms,
          -- adds teacher-controlled retrieval/few-shot examples, editable Singlish phrase table,
          -- Sinhala response quality review log, and multilingual config preferences.

          ALTER TABLE ai_glossary
            ADD COLUMN IF NOT EXISTS alt_terms text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS subject text NOT NULL DEFAULT 'pure',
            ADD COLUMN IF NOT EXISTS chapter text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS usage_example_si text NOT NULL DEFAULT '',
            ADD COLUMN IF NOT EXISTS provenance text NOT NULL DEFAULT 'NIE G.C.E. A/L Combined Mathematics Syllabus',
            ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'approved'
              CHECK(review_status IN ('approved','pending_review','rejected'));

          CREATE INDEX IF NOT EXISTS ai_glossary_chapter_idx ON ai_glossary(subject, chapter, review_status);

          ALTER TABLE tutor_config
            ADD COLUMN IF NOT EXISTS sinhala_model text NOT NULL DEFAULT 'gemma3:4b',
            ADD COLUMN IF NOT EXISTS multilingual_strategy text NOT NULL DEFAULT 'auto_best'
              CHECK(multilingual_strategy IN ('auto_best','direct_multilingual','two_stage_translate')),
            ADD COLUMN IF NOT EXISTS default_teaching_lang text NOT NULL DEFAULT 'auto'
              CHECK(default_teaching_lang IN ('auto','en','si','singlish')),
            ADD COLUMN IF NOT EXISTS response_verbosity text NOT NULL DEFAULT 'balanced'
              CHECK(response_verbosity IN ('concise','balanced','detailed')),
            ADD COLUMN IF NOT EXISTS preferred_notation text NOT NULL DEFAULT 'sri_lankan_al'
              CHECK(preferred_notation IN ('sri_lankan_al','international_si','mixed_bilingual'));

          -- Teacher-approved bilingual teaching examples for retrieval & few-shot prompting (NOT model weight fine-tuning)
          CREATE TABLE IF NOT EXISTS ai_teaching_example (
            id serial PRIMARY KEY,
            topic text NOT NULL,
            language text NOT NULL DEFAULT 'si' CHECK(language IN ('si','en','singlish','both')),
            style_tag text NOT NULL DEFAULT 'conceptual_example',
            prompt_sample text NOT NULL,
            approved_response text NOT NULL,
            notes text NOT NULL DEFAULT '',
            approved boolean NOT NULL DEFAULT true,
            created_by bigint REFERENCES account(id),
            updated_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE INDEX IF NOT EXISTS ai_teaching_example_lookup_idx ON ai_teaching_example(approved, language, topic);

          -- Editable Sri Lankan student Singlish phrases & intent mapping
          CREATE TABLE IF NOT EXISTS ai_singlish_phrase (
            id serial PRIMARY KEY,
            phrase text NOT NULL UNIQUE,
            normalized_en text NOT NULL,
            intent_hint text NOT NULL DEFAULT 'explain_this',
            example_si text NOT NULL DEFAULT '',
            active boolean NOT NULL DEFAULT true,
            updated_by bigint REFERENCES account(id),
            updated_at timestamptz NOT NULL DEFAULT now()
          );

          -- Language quality review & teacher terminology correction queue
          CREATE TABLE IF NOT EXISTS ai_language_review (
            id serial PRIMARY KEY,
            turn_id int REFERENCES tutor_turn(id) ON DELETE SET NULL,
            student_prompt text NOT NULL DEFAULT '',
            generated_response text NOT NULL DEFAULT '',
            corrected_response text NOT NULL DEFAULT '',
            language text NOT NULL DEFAULT 'si',
            model_used text NOT NULL DEFAULT '',
            issue_type text NOT NULL DEFAULT 'awkward_sinhala'
              CHECK(issue_type IN ('awkward_sinhala','wrong_terminology','unrelated_script','repetition','math_mismatch','singlish_misunderstood','other')),
            reported_term text NOT NULL DEFAULT '',
            preferred_term text NOT NULL DEFAULT '',
            quality_flags_json jsonb NOT NULL DEFAULT '[]'::jsonb,
            status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','reviewed','saved_as_example','dismissed')),
            reviewer bigint REFERENCES account(id),
            review_note text NOT NULL DEFAULT '',
            created_at timestamptz NOT NULL DEFAULT now(),
            reviewed_at timestamptz
          );
          CREATE INDEX IF NOT EXISTS ai_language_review_status_idx ON ai_language_review(status, id desc);
        `);

        // Seed 340+ Sri Lankan A/L glossary terms non-destructively (never overwrites existing teacher edits!)
        for (const g of SINHALA_MATH_GLOSSARY_SEED) {
          await tx`
            insert into ai_glossary(
              category, term_en, term_si, alt_terms, singlish_aliases, subject, chapter,
              symbol, explanation_en, explanation_si, usage_example_si, provenance, review_status
            )
            values(
              ${g.category}, ${g.term_en}, ${g.term_si}, ${g.alt_terms}, ${g.singlish_aliases},
              ${g.subject}, ${g.chapter}, ${g.symbol}, ${g.explanation_en}, ${g.explanation_si},
              ${g.usage_example_si}, ${g.provenance}, ${g.review_status}
            )
            on conflict (term_en) do update set
              alt_terms = case when ai_glossary.alt_terms = '' then excluded.alt_terms else ai_glossary.alt_terms end,
              subject = case when ai_glossary.subject = '' then excluded.subject else ai_glossary.subject end,
              chapter = case when ai_glossary.chapter = '' then excluded.chapter else ai_glossary.chapter end,
              usage_example_si = case when ai_glossary.usage_example_si = '' then excluded.usage_example_si else ai_glossary.usage_example_si end,
              provenance = case when ai_glossary.provenance = '' then excluded.provenance else ai_glossary.provenance end
          `;
        }

        // Seed editable Singlish phrases
        for (const sp of DEFAULT_SINGLISH_PHRASES) {
          await tx`
            insert into ai_singlish_phrase(phrase, normalized_en, intent_hint, example_si)
            values(${sp.phrase}, ${sp.normalized_en}, ${sp.intent_hint}, ${sp.example_si})
            on conflict (phrase) do nothing
          `;
        }

        // Seed teacher-curated bilingual retrieval examples if table is empty
        const existingExamples = await tx`select count(*)::int as n from ai_teaching_example`;
        if (Number(existingExamples[0]?.n || 0) === 0) {
          for (const ex of DEFAULT_TEACHING_EXAMPLES) {
            await tx`
              insert into ai_teaching_example(topic, language, style_tag, prompt_sample, approved_response, notes, approved)
              values(${ex.topic}, ${ex.language}, ${ex.style_tag}, ${ex.prompt_sample}, ${ex.approved_response}, ${ex.notes}, true)
            `;
          }
        }

        await tx`insert into academy_migration(version) values(26)`;
      }
      if (!(await tx`select version from academy_migration where version=27`).length) {
        await tx.unsafe(`
          -- v27: Sprint 03.4B.1 Zero-Cost ($0.00) Free Hybrid Provider Routing, Quota Persistence & Student External Consent

          ALTER TABLE tutor_config
            ADD COLUMN IF NOT EXISTS provider_mode text NOT NULL DEFAULT 'local_only'
              CHECK(provider_mode IN ('local_only','free_cloud','auto_free_hybrid')),
            ADD COLUMN IF NOT EXISTS preferred_sinhala_provider text NOT NULL DEFAULT 'auto',
            ADD COLUMN IF NOT EXISTS preferred_english_provider text NOT NULL DEFAULT 'ollama_local',
            ADD COLUMN IF NOT EXISTS student_free_daily_limit int NOT NULL DEFAULT 20
              CHECK(student_free_daily_limit BETWEEN 1 AND 200),
            ADD COLUMN IF NOT EXISTS student_free_minute_limit int NOT NULL DEFAULT 6
              CHECK(student_free_minute_limit BETWEEN 1 AND 30),
            ADD COLUMN IF NOT EXISTS global_free_daily_cap int NOT NULL DEFAULT 85
              CHECK(global_free_daily_cap BETWEEN 1 AND 1000),
            ADD COLUMN IF NOT EXISTS max_prompt_chars int NOT NULL DEFAULT 2400
              CHECK(max_prompt_chars BETWEEN 200 AND 8000),
            ADD COLUMN IF NOT EXISTS emergency_external_disabled boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS allowed_external_categories jsonb NOT NULL
              DEFAULT '["general_math","sinhala_explanation","singlish_explanation"]'::jsonb;

          -- Persistent daily free-tier provider usage & token tracker (monetary expenditure always $0.00)
          CREATE TABLE IF NOT EXISTS ai_provider_usage (
            day date NOT NULL,
            provider_id text NOT NULL,
            requests int NOT NULL DEFAULT 0,
            input_tokens bigint NOT NULL DEFAULT 0,
            output_tokens bigint NOT NULL DEFAULT 0,
            rate_limit_hits int NOT NULL DEFAULT 0,
            errors int NOT NULL DEFAULT 0,
            total_latency_ms bigint NOT NULL DEFAULT 0,
            last_success_at timestamptz,
            last_error_at timestamptz,
            last_error_code text NOT NULL DEFAULT '',
            updated_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY (day, provider_id)
          );

          -- Per-request provider execution & failure audit log (no raw prompts, no API keys, $0.00 cost)
          CREATE TABLE IF NOT EXISTS ai_provider_event (
            id serial PRIMARY KEY,
            account bigint REFERENCES account(id) ON DELETE SET NULL,
            provider_id text NOT NULL,
            model text NOT NULL DEFAULT '',
            status text NOT NULL CHECK(status IN ('ok','rate_limited','auth_error','network_error','blocked_privacy','blocked_paid','fallback')),
            latency_ms int NOT NULL DEFAULT 0,
            input_tokens int NOT NULL DEFAULT 0,
            output_tokens int NOT NULL DEFAULT 0,
            error_code text NOT NULL DEFAULT '',
            error_message text NOT NULL DEFAULT '',
            route_reason text NOT NULL DEFAULT '',
            monetary_cost_usd numeric(10,4) NOT NULL DEFAULT 0,
            created_at timestamptz NOT NULL DEFAULT now()
          );
          CREATE INDEX IF NOT EXISTS ai_provider_event_day_idx ON ai_provider_event(created_at desc, id desc);
          CREATE INDEX IF NOT EXISTS ai_provider_event_account_idx ON ai_provider_event(account, created_at desc);

          -- Explicit student / guardian disclosure & opt-in for anonymized non-private external free-tier AI processing
          CREATE TABLE IF NOT EXISTS ai_external_consent (
            account bigint PRIMARY KEY REFERENCES account(id) ON DELETE CASCADE,
            consented boolean NOT NULL DEFAULT false,
            disclosure_version text NOT NULL DEFAULT '2026-12-25',
            updated_at timestamptz NOT NULL DEFAULT now()
          );
        `);
        await tx`insert into academy_migration(version) values(27)`;
      }
      if (!(await tx`select version from academy_migration where version=28`).length) {
        await tx.unsafe(`
          -- v28: Sprint 03.4B.3 Persistent Request-Level Provider/Model Diagnostics on tutor_turn
          -- Strictly non-destructive: preserves all existing administrator tutor_config settings!
          ALTER TABLE tutor_turn
            ADD COLUMN IF NOT EXISTS diagnostics_json jsonb NOT NULL DEFAULT '{}'::jsonb;
        `);
        await tx`insert into academy_migration(version) values(28)`;
      }
    });
  } finally {
    await sql.end();
  }
}
