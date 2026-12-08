import { migrate } from "../server/migrate.mjs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import EmbeddedPostgres from "embedded-postgres";
import { directory, database } from "../server/local.mjs";
import { newSecret, passwordHash, authenticator } from "../server/security.mjs";
const command = process.argv[2];
await mkdir(directory, { recursive: true, mode: 0o700 });
if (command === "db") {
  const path = join(directory, "database.json");
  try {
    await writeFile(
      path,
      JSON.stringify({
        port: Number(process.env.IA_PG_PORT || 55432),
        password: randomBytes(32).toString("hex"),
      }),
      { flag: "wx", mode: 0o600 },
    );
  } catch (e) {
    if (e.code !== "EEXIST") throw e;
  }
  const config = JSON.parse(await readFile(path, "utf8"));
  const pg = new EmbeddedPostgres({
    databaseDir: join(directory, "pg"),
    user: "academy",
    password: config.password,
    port: config.port,
    autoRehydrateSymlinks: true,
    persistent: true,
    postgresFlags: ["-h", "127.0.0.1", "-c", "timezone=Asia/Colombo"],
    authMethod: "scram-sha-256",
  });
  let initialized = true;
  try {
    await readFile(join(directory, "pg", "PG_VERSION"));
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
    initialized = false;
  }
  if (!initialized) await pg.initialise();
  await pg.start();
  await migrate();
  console.log("Academy PostgreSQL ready. Keep this terminal open.");
  const stop = async () => {
    await pg.stop();
    process.exit(0);
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
} else {
  const sql = database();
  try {
    if (command === "owner") {
      const email = String(process.argv[3] || "owner@example.test").toLowerCase();
      const secret = newSecret(),
        password = randomBytes(18).toString("base64url");
      const hash = await passwordHash(password);
      const created = await sql.begin(async (tx) => {
        await tx`select pg_advisory_xact_lock(386173)`;
        if ((await tx`select id from account where role='owner'`).length) return false;
        await tx`insert into account(login,email,name,role,password,verified,secret) values('OWNER',${email},'Academy owner','owner',${hash},true,${secret})`;
        return true;
      });
      if (created && process.argv.includes("--review-kit")) {
        await writeFile(
          join(directory, "review-owner.json"),
          JSON.stringify({ login: "OWNER", password, secret }),
          { flag: "wx", mode: 0o600 },
        );
        console.log("Synthetic owner credentials saved to the private review kit.");
      } else if (created)
        console.log(
          "Account ID: OWNER\nPassword: " +
            password +
            "\nAuthenticator setup key: " +
            secret +
            "\n" +
            authenticator(secret, "OWNER").toString(),
        );
      else console.log("Owner already provisioned.");
    } else if (command === "inbox") {
      const email = process.argv[3];
      if (!email) throw Error("Supply a synthetic recipient email.");
      for (const m of await sql`select message from inbox where recipient=${email.toLowerCase()} order by id desc limit 10`)
        console.log(m.message);
    } else throw Error("Use db, owner or inbox.");
  } finally {
    await sql.end();
  }
}
