// Portable logical restore for Integral Academy backups created by scripts/backup.mjs.
// Verifies SHA-256 manifest integrity, migrates the target database, restores all 37 tables
// atomically (preserving exact IDs, bytea binary files, and sequence values), and restores any
// optional private files directory without touching live database credentials.
//
// Usage:
//   node scripts/restore.mjs --from <backup-dir> [--database <name>] [--force]
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { migrate } from "../server/migrate.mjs";
import { database, directory } from "../server/local.mjs";
import { TABLE_ORDER } from "./backup.mjs";

const IDENTITY_ALWAYS_TABLES = new Set(["account", "inbox", "email_job"]);
const SEQUENCE_TABLES = [
  "account",
  "inbox",
  "email_job",
  "batch",
  "course",
  "month",
  "lesson",
  "enrollment",
  "review_history",
  "paper_batch",
  "paper_batch_access",
  "paper_batch_history",
  "paper",
  "paper_mark",
  "mark_history",
  "community_post",
  "community_reply",
  "community_report",
  "moderation_audit",
  "batch_group",
  "group_message",
  "notification",
  "push_subscription",
  "tutor_source",
  "tutor_source_history",
  "tutor_thread",
  "tutor_turn",
  "tutor_usage",
  "tutor_error_report",
  "daily_question",
  "daily_question_attempt",
  "daily_monthly_badge",
  "user_report",
  "support_ticket",
  "student_badge",
  "quiz",
  "quiz_submission",
  "study_session_log",
  "class_resource",
  "live_class",
  "class_forum_post",
  "class_forum_reply",
  "class_announcement",
  "quiz_attempt",
  "quiz_audit_log",
  "assignment",
  "assignment_submission",
];

function deserializeValue(val) {
  if (val === null || val === undefined) return null;
  if (Array.isArray(val)) return JSON.stringify(val);
  if (typeof val === "object") {
    if (val.__ia_type === "bytea") return Buffer.from(val.base64, "base64");
    if (val.__ia_type === "date") return new Date(val.iso);
    return JSON.stringify(val);
  }
  return val;
}

export async function runRestore({ fromDir, dbName, force = false } = {}) {
  const startedAt = Date.now();
  if (!fromDir) throw new Error("Supply --from <backup-dir>.");
  const srcDir = resolve(fromDir);
  const targetDb = dbName || process.env.IA_PG_DATABASE || "integral";

  const manifest = JSON.parse(await readFile(join(srcDir, "manifest.json"), "utf8"));
  if (manifest.format !== "integral-academy-backup-v1") {
    throw new Error(`Unsupported backup format: ${manifest.format}`);
  }
  const compressed = await readFile(join(srcDir, manifest.snapshot_file || "snapshot.json.gz"));
  const actualSha = createHash("sha256").update(compressed).digest("hex");
  if (actualSha !== manifest.snapshot_sha256) {
    throw new Error(`Checksum mismatch! Expected ${manifest.snapshot_sha256}, got ${actualSha}`);
  }
  const snapshot = JSON.parse(gunzipSync(compressed).toString("utf8"));

  // Ensure target database and schema exist
  await migrate(targetDb);
  const sql = database(targetDb);
  const restoredCounts = {};

  try {
    // Safety guard: refuse to overwrite an already-populated database unless --force is explicit
    const [{ count }] = await sql`SELECT count(*)::int AS count FROM account`;
    if (count > 0 && !force) {
      throw new Error(
        `Target database "${targetDb}" already contains ${count} account(s). Re-run with --force to replace it.`,
      );
    }

    await sql.begin(async (tx) => {
      const reverseQuoted = [...TABLE_ORDER].reverse().map((t) => `"${t}"`).join(", ");
      await tx.unsafe(`TRUNCATE TABLE ${reverseQuoted} RESTART IDENTITY CASCADE`);

      const deferredMonthLinks = [];
      for (const table of TABLE_ORDER) {
        const rows = snapshot.tables?.[table] || [];
        restoredCounts[table] = rows.length;
        if (!rows.length) continue;

        const cols = Object.keys(rows[0]);
        const colSql = cols.map((c) => `"${c}"`).join(", ");
        const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(", ");
        const override = IDENTITY_ALWAYS_TABLES.has(table) ? " OVERRIDING SYSTEM VALUE" : "";
        const insertSql = `INSERT INTO "${table}" (${colSql})${override} VALUES (${placeholders})`;

        for (const row of rows) {
          const params = cols.map((c) => {
            if (table === "month" && c === "linked_paper_batch" && row[c] !== null && row[c] !== undefined) {
              deferredMonthLinks.push({ id: row.id, linked_paper_batch: row[c] });
              return null;
            }
            return deserializeValue(row[c]);
          });
          await tx.unsafe(insertSql, params);
        }
      }
      for (const link of deferredMonthLinks) {
        await tx`UPDATE month SET linked_paper_batch = ${link.linked_paper_batch} WHERE id = ${link.id}`;
      }

      // Advance every serial / identity sequence so future inserts never collide with restored IDs
      for (const table of SEQUENCE_TABLES) {
        const [{ max_id }] = await tx.unsafe(`SELECT COALESCE(MAX(id), 0)::bigint AS max_id FROM "${table}"`);
        const maxNum = Number(max_id);
        await tx.unsafe(
          `SELECT setval(pg_get_serial_sequence($1, 'id'), $2, $3)`,
          [table, Math.max(1, maxNum), maxNum > 0],
        );
      }
    });
  } finally {
    await sql.end();
  }

  // Restore any optional extra private files (strictly bounded under IA_LOCAL_DIR)
  let restoredFiles = 0;
  for (const f of snapshot.extra_files || []) {
    const rel = String(f.relPath || "").replace(/\\/g, "/");
    if (!rel || rel.startsWith("/") || rel.includes("..") || (!rel.startsWith("files/") && !rel.startsWith("uploads/"))) {
      throw new Error(`Unsafe file path in backup archive: ${rel}`);
    }
    const targetPath = resolve(directory, rel);
    await mkdir(dirname(targetPath), { recursive: true, mode: 0o700 });
    const buf = Buffer.from(f.base64, "base64");
    const sha = createHash("sha256").update(buf).digest("hex");
    if (sha !== f.sha256) throw new Error(`File checksum mismatch for ${rel}`);
    await writeFile(targetPath, buf, { mode: 0o600 });
    restoredFiles++;
  }

  const elapsedMs = Date.now() - startedAt;
  return { targetDb, elapsedMs, restoredCounts, restoredFiles, manifest };
}

const isCli = process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
if (isCli) {
  let fromDir;
  let dbName;
  let force = false;
  for (let i = 2; i < process.argv.length; i++) {
    if (process.argv[i] === "--from") fromDir = process.argv[++i];
    else if (process.argv[i] === "--database") dbName = process.argv[++i];
    else if (process.argv[i] === "--force") force = true;
  }
  const res = await runRestore({ fromDir, dbName, force });
  console.log(`Integral Academy restore into "${res.targetDb}" complete in ${res.elapsedMs} ms`);
  console.log(`Restored rows: accounts=${res.restoredCounts.account}, enrollments=${res.restoredCounts.enrollment}, papers=${res.restoredCounts.paper}, marks=${res.restoredCounts.paper_mark}, mark_history=${res.restoredCounts.mark_history}`);
}
