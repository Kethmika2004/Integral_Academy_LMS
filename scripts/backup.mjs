// Portable logical backup for Integral Academy (PostgreSQL + embedded bytea private files).
// Covers all 37 schema tables (including bank slips, paper PDFs, marking schemes, profile images,
// community media, marks, and review/approval history) plus any optional private files directory,
// while excluding database credentials (database.json / review-owner.json).
//
// Usage:
//   node scripts/backup.mjs [--out <dir>] [--database <name>]
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, relative, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { database, directory } from "../server/local.mjs";

export const TABLE_ORDER = [
  "brand",
  "account",
  "academy_content_asset",
  "academy_public_content",
  "ticket",
  "session",
  "inbox",
  "email_job",
  "attempt",
  "batch",
  "course",
  "month",
  "lesson",
  "enrollment",
  "review_history",
  "access_grant",
  "paper_batch",
  "paper_batch_access",
  "paper_batch_history",
  "paper",
  "paper_mark",
  "paper_mark_topic",
  "mark_history",
  "community_post",
  "community_reply",
  "community_reaction",
  "community_bookmark",
  "community_report",
  "moderation_audit",
  "math_discovery_source",
  "math_discovery_item",
  "batch_group",
  "group_message",
  "group_member_pref",
  "notification",
  "push_subscription",
  "push_delivery_job",
  "tutor_config",
  "tutor_source",
  "tutor_source_history",
  "tutor_thread",
  "tutor_turn",
  "tutor_usage",
  "tutor_error_report",
  "daily_question",
  "daily_question_attempt",
  "daily_month_closure",
  "daily_monthly_badge",
  "student_settings",
  "student_follow",
  "student_block",
  "user_report",
  "support_ticket",
  "student_badge",
  "quiz",
  "quiz_submission",
  "study_activity_daily",
  "study_heartbeat_slot",
  "study_timer_state",
  "study_session_log",
  "academy_bank_config",
  "class_resource",
  "lesson_progress",
  "live_class",
  "class_forum_post",
  "class_forum_reply",
  "class_forum_reaction",
  "class_announcement",
  "paper_bookmark",
  "quiz_attempt",
  "quiz_audit_log",
  "assignment",
  "assignment_submission",
  "community_reply_reaction",
  "community_poll_vote",
  "feed_preference_signal",
  "discovery_automation_config",
  "discovery_import_log",
  "evergreen_library_usage",
  "external_media_cache",
  "daily_question_bank",
  "daily_question_version",
  "daily_question_hint_usage",
  "daily_question_bookmark",
  "daily_question_report",
  "daily_challenge_config",
  "daily_scheduler_log",
  "daily_achievement",
  "daily_challenge_audit",
  "ai_attachment",
  "ai_document_chunk",
  "ai_student_memory",
  "ai_glossary",
  "ai_teaching_example",
  "ai_singlish_phrase",
  "ai_language_review",
  "ai_request_log",
  "ai_provider_usage",
  "ai_provider_event",
  "ai_external_consent",
];

function serializeValue(val) {
  if (val === null || val === undefined) return null;
  if (Buffer.isBuffer(val) || val instanceof Uint8Array) {
    return { __ia_type: "bytea", base64: Buffer.from(val).toString("base64") };
  }
  if (val instanceof Date) {
    return { __ia_type: "date", iso: val.toISOString() };
  }
  return val;
}

async function collectOptionalFiles(rootDir) {
  const out = [];
  for (const sub of ["files", "uploads"]) {
    const base = join(rootDir, sub);
    try {
      const s = await stat(base);
      if (!s.isDirectory()) continue;
    } catch {
      continue;
    }
    const walk = async (dir) => {
      for (const entry of await readdir(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) await walk(full);
        else if (entry.isFile()) {
          const buf = await readFile(full);
          out.push({
            relPath: relative(rootDir, full).replace(/\\/g, "/"),
            sha256: createHash("sha256").update(buf).digest("hex"),
            bytes: buf.length,
            base64: buf.toString("base64"),
          });
        }
      }
    };
    await walk(base);
  }
  return out;
}

export async function runBackup({ outDir, dbName } = {}) {
  const startedAt = Date.now();
  const targetDb = dbName || process.env.IA_PG_DATABASE || "integral";
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const destDir = resolve(
    outDir || join(homedir(), ".integral-academy-backups", `ia-backup-${targetDb}-${stamp}`),
  );
  await mkdir(destDir, { recursive: true, mode: 0o700 });

  const sql = database(targetDb);
  const tables = {};
  const rowCounts = {};
  const assetSummary = {
    bank_slips: { count: 0, bytes: 0 },
    paper_pdfs: { count: 0, bytes: 0 },
    marking_schemes: { count: 0, bytes: 0 },
    profile_images: { count: 0, bytes: 0 },
    community_media: { count: 0, bytes: 0 },
    extra_files: { count: 0, bytes: 0 },
  };

  try {
    for (const table of TABLE_ORDER) {
      const rows = await sql.unsafe(`SELECT * FROM "${table}"`);
      rowCounts[table] = rows.length;
      tables[table] = rows.map((row) => {
        const clean = {};
        for (const [k, v] of Object.entries(row)) {
          clean[k] = serializeValue(v);
        }
        return clean;
      });
      if (table === "enrollment") {
        for (const r of rows) {
          if (r.slip?.length) {
            assetSummary.bank_slips.count++;
            assetSummary.bank_slips.bytes += r.slip.length;
          }
        }
      } else if (table === "paper") {
        for (const r of rows) {
          if (r.paper_pdf?.length) {
            assetSummary.paper_pdfs.count++;
            assetSummary.paper_pdfs.bytes += r.paper_pdf.length;
          }
          if (r.scheme_pdf?.length) {
            assetSummary.marking_schemes.count++;
            assetSummary.marking_schemes.bytes += r.scheme_pdf.length;
          }
        }
      } else if (table === "account") {
        for (const r of rows) {
          if (r.avatar_bytes?.length) {
            assetSummary.profile_images.count++;
            assetSummary.profile_images.bytes += r.avatar_bytes.length;
          }
          if (r.cover_bytes?.length) {
            assetSummary.profile_images.count++;
            assetSummary.profile_images.bytes += r.cover_bytes.length;
          }
        }
      } else if (table === "community_post") {
        for (const r of rows) {
          if (r.media_bytes?.length) {
            assetSummary.community_media.count++;
            assetSummary.community_media.bytes += r.media_bytes.length;
          }
          if (r.poster_bytes?.length) {
            assetSummary.community_media.count++;
            assetSummary.community_media.bytes += r.poster_bytes.length;
          }
        }
      }
    }
  } finally {
    await sql.end();
  }

  const extraFiles = await collectOptionalFiles(directory);
  assetSummary.extra_files.count = extraFiles.length;
  assetSummary.extra_files.bytes = extraFiles.reduce((acc, f) => acc + f.bytes, 0);

  const snapshot = {
    format: "integral-academy-backup-v1",
    created_at: new Date().toISOString(),
    source_database: targetDb,
    tables,
    extra_files: extraFiles,
  };

  const compressed = gzipSync(Buffer.from(JSON.stringify(snapshot), "utf8"), { level: 6 });
  const sha256 = createHash("sha256").update(compressed).digest("hex");
  const snapshotPath = join(destDir, "snapshot.json.gz");
  await writeFile(snapshotPath, compressed, { mode: 0o600 });

  const elapsedMs = Date.now() - startedAt;
  const manifest = {
    format: "integral-academy-backup-v1",
    created_at: snapshot.created_at,
    source_database: targetDb,
    snapshot_file: "snapshot.json.gz",
    snapshot_bytes: compressed.length,
    snapshot_sha256: sha256,
    table_count: TABLE_ORDER.length,
    row_counts: rowCounts,
    assets: assetSummary,
    elapsed_ms: elapsedMs,
  };
  await writeFile(join(destDir, "manifest.json"), JSON.stringify(manifest, null, 2), { mode: 0o600 });

  return { destDir, manifest };
}

const isCli = process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
if (isCli) {
  let outDir;
  let dbName;
  for (let i = 2; i < process.argv.length; i++) {
    if (process.argv[i] === "--out") outDir = process.argv[++i];
    else if (process.argv[i] === "--database") dbName = process.argv[++i];
  }
  const { destDir, manifest } = await runBackup({ outDir, dbName });
  console.log(`Integral Academy backup complete in ${manifest.elapsed_ms} ms`);
  console.log(`Directory: ${destDir}`);
  console.log(`SHA-256:   ${manifest.snapshot_sha256}`);
  console.log(`Assets:    ${JSON.stringify(manifest.assets)}`);
}
