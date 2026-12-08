CREATE TABLE IF NOT EXISTS account (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 login text UNIQUE, email text NOT NULL UNIQUE, name text NOT NULL,
 role text NOT NULL DEFAULT 'student' CHECK(role IN ('student','admin','owner')),
 password text NOT NULL, verified boolean NOT NULL DEFAULT false, secret text, last_step bigint NOT NULL DEFAULT -1,
 avatar_bytes bytea, avatar_mime text NOT NULL DEFAULT '',
 cover_bytes bytea, cover_mime text NOT NULL DEFAULT '',
 leaderboard_opt_in boolean NOT NULL DEFAULT false, leaderboard_alias text NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS ticket (
 hash text PRIMARY KEY, account bigint NOT NULL REFERENCES account, purpose text NOT NULL, expires timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS session (
 hash text PRIMARY KEY, account bigint NOT NULL REFERENCES account, active boolean NOT NULL, expires timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS inbox (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, recipient text NOT NULL, message text NOT NULL, created timestamptz DEFAULT now()
);
CREATE TABLE IF NOT EXISTS batch (id serial PRIMARY KEY, name text UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS course (id serial PRIMARY KEY, batch int NOT NULL REFERENCES batch, name text NOT NULL, UNIQUE(batch,name));
CREATE TABLE IF NOT EXISTS month (id serial PRIMARY KEY, course int NOT NULL REFERENCES course, name text NOT NULL, price int NOT NULL CHECK(price>=0), instructions text NOT NULL, starts date NOT NULL, ends date NOT NULL CHECK(ends>=starts), UNIQUE(course,name));
CREATE TABLE IF NOT EXISTS lesson (id serial PRIMARY KEY, month int NOT NULL REFERENCES month, title text NOT NULL, body text NOT NULL, video_url text NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS enrollment (
 id serial PRIMARY KEY, student bigint NOT NULL REFERENCES account, month int NOT NULL REFERENCES month,
 amount int NOT NULL, instructions text NOT NULL, slip bytea NOT NULL, status text NOT NULL DEFAULT 'pending'
 CHECK(status IN ('pending','approved','requested','rejected','revoked')), note text NOT NULL DEFAULT '',
 reviewer bigint REFERENCES account, reviewed timestamptz, UNIQUE(student,month)
);
CREATE TABLE IF NOT EXISTS review_history (id serial PRIMARY KEY, enrollment int NOT NULL REFERENCES enrollment, actor bigint NOT NULL REFERENCES account, action text NOT NULL, note text NOT NULL, created timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS access_grant (student bigint NOT NULL REFERENCES account, month int NOT NULL REFERENCES month, revoked boolean NOT NULL DEFAULT false, PRIMARY KEY(student,month));
CREATE TABLE IF NOT EXISTS brand (id boolean PRIMARY KEY DEFAULT true CHECK(id), name text NOT NULL, tagline text NOT NULL);
INSERT INTO brand VALUES (true,'Integral Academy','Learn Maths with Passion') ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS attempt (bucket text PRIMARY KEY, count int NOT NULL, until_at timestamptz NOT NULL);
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
