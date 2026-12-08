CREATE TABLE IF NOT EXISTS account (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 login text UNIQUE, email text NOT NULL UNIQUE, name text NOT NULL,
 role text NOT NULL DEFAULT 'student' CHECK(role IN ('student','admin','owner')),
 password text NOT NULL, verified boolean NOT NULL DEFAULT false, secret text, last_step bigint NOT NULL DEFAULT -1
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
