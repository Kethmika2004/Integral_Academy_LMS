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
