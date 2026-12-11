// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PNG } from "pngjs";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { passwordHash } from "../../server/security.mjs";
import { runBackup } from "../../scripts/backup.mjs";
import { runRestore } from "../../scripts/restore.mjs";

const SRC_DB = "integral_test_backup_src";
const DST_DB = "integral_test_backup_dst";
const sha = (buf: Buffer) => createHash("sha256").update(buf).digest("hex");

function makePng(fill: number) {
  const png = new PNG({ width: 6, height: 6 });
  png.data.fill(fill);
  return PNG.sync.write(png);
}

describe("Backup and restore integrity (PostgreSQL + private bytea files)", () => {
  let backupRoot = "";

  beforeAll(async () => {
    await migrate(SRC_DB);
    await migrate(DST_DB);
    backupRoot = await mkdtemp(join(tmpdir(), "ia-vitest-backup-"));
  });

  afterAll(async () => {
    if (backupRoot) await rm(backupRoot, { recursive: true, force: true }).catch(() => {});
  });

  it("backs up and restores binary slips, papers, schemes, profile images, marks, and history with exact SHA-256 integrity", async () => {
    const srcSql = database(SRC_DB);
    const dstSql = database(DST_DB);
    const slip = makePng(175);
    const avatar = makePng(90);
    const paperPdf = Buffer.from("%PDF-1.4\n% VITEST PAPER\n%%EOF\n");
    const schemePdf = Buffer.from("%PDF-1.4\n% VITEST SCHEME\n%%EOF\n");

    try {
      await srcSql`truncate table tutor_error_report, tutor_usage, tutor_turn, tutor_thread, tutor_source_history, tutor_source, push_subscription, notification, group_member_pref, group_message, batch_group, moderation_audit, community_report, community_bookmark, community_reaction, community_reply, community_post, mark_history, paper_mark, paper, paper_batch_history, paper_batch_access, paper_batch, review_history, access_grant, enrollment, lesson, month, course, batch, session, ticket, inbox, attempt, account restart identity cascade`;
      await dstSql`truncate table tutor_error_report, tutor_usage, tutor_turn, tutor_thread, tutor_source_history, tutor_source, push_subscription, notification, group_member_pref, group_message, batch_group, moderation_audit, community_report, community_bookmark, community_reaction, community_reply, community_post, mark_history, paper_mark, paper, paper_batch_history, paper_batch_access, paper_batch, review_history, access_grant, enrollment, lesson, month, course, batch, session, ticket, inbox, attempt, account restart identity cascade`;

      const hash = await passwordHash("BackupTestPass!2026");
      const [owner] = await srcSql<{ id: string }[]>`insert into account(login,email,name,role,password,verified,secret) values('OWNER','owner.bk@example.test','Owner','owner',${hash},true,'') returning id`;
      const [stu] = await srcSql<{ id: string }[]>`insert into account(login,email,name,role,password,verified,avatar_bytes,avatar_mime) values('IA-BK-1','stu.bk@example.test','Backup Student','student',${hash},true,${avatar},'image/png') returning id`;
      const [batch] = await srcSql<{ id: number }[]>`insert into batch(name) values('BK Batch') returning id`;
      const [course] = await srcSql<{ id: number }[]>`insert into course(batch,name) values(${batch!.id},'Maths') returning id`;
      const [month] = await srcSql<{ id: number }[]>`insert into month(course,name,price,instructions,starts,ends) values(${course!.id},'BK Month',4000,'Transfer',current_date - 1,current_date + 20) returning id`;
      const [enr] = await srcSql<{ id: number }[]>`insert into enrollment(student,month,amount,instructions,slip,status,reviewer,reviewed) values(${stu!.id},${month!.id},4000,'Transfer',${slip},'approved',${owner!.id},now()) returning id`;
      await srcSql`insert into review_history(enrollment,actor,action,note) values(${enr!.id},${owner!.id},'approved','Verified')`;
      const [pb] = await srcSql<{ id: number }[]>`insert into paper_batch(exam_year,class_name,title) values(2026,'BK Class','2026 BK Class') returning id`;
      const [paper] = await srcSql<{ id: number }[]>`insert into paper(paper_batch,title,paper_pdf,paper_release_at,scheme_pdf,scheme_release_at) values(${pb!.id},'BK Paper 1',${paperPdf},now() - interval '1 day',${schemePdf},now() + interval '3 days') returning id`;
      const [mark] = await srcSql<{ id: number }[]>`insert into paper_mark(paper,student,status,score,note,updated_by) values(${paper!.id},${stu!.id},'scored',93,'Checked',${owner!.id}) returning id`;
      await srcSql`insert into mark_history(mark_id,paper,student,actor,old_status,old_score,new_status,new_score,reason) values(${mark!.id},${paper!.id},${stu!.id},${owner!.id},'scored',85,'scored',93,'Recount')`;

      const archiveDir = join(backupRoot, "snap1");
      const { manifest } = await runBackup({ outDir: archiveDir, dbName: SRC_DB });
      expect(manifest.assets.bank_slips.count).toBe(1);
      expect(manifest.assets.paper_pdfs.count).toBe(1);
      expect(manifest.assets.marking_schemes.count).toBe(1);
      expect(manifest.assets.profile_images.count).toBe(1);

      const res = await runRestore({ fromDir: archiveDir, dbName: DST_DB });
      expect(res.restoredCounts["account"]).toBe(2);
      expect(res.restoredCounts["enrollment"]).toBe(1);
      expect(res.restoredCounts["paper"]).toBe(1);
      expect(res.restoredCounts["mark_history"]).toBe(1);

      // Refuses accidental overwrite without --force
      await expect(runRestore({ fromDir: archiveDir, dbName: DST_DB, force: false })).rejects.toThrow(
        /already contains/,
      );

      // Verify exact restored binary bytes & history in DST_DB
      const [rEnr] = await dstSql<{ slip: Buffer }[]>`select slip from enrollment where id=${enr!.id}`;
      const [rStu] = await dstSql<{ avatar_bytes: Buffer }[]>`select avatar_bytes from account where id=${stu!.id}`;
      const [rPaper] = await dstSql<{ paper_pdf: Buffer; scheme_pdf: Buffer }[]>`select paper_pdf, scheme_pdf from paper where id=${paper!.id}`;
      const [rHist] = await dstSql<{ old_score: string; new_score: string; reason: string }[]>`select old_score, new_score, reason from mark_history`;
      expect(sha(rEnr!.slip)).toBe(sha(slip));
      expect(sha(rStu!.avatar_bytes)).toBe(sha(avatar));
      expect(sha(rPaper!.paper_pdf)).toBe(sha(paperPdf));
      expect(sha(rPaper!.scheme_pdf)).toBe(sha(schemePdf));
      expect(Number(rHist!.old_score)).toBe(85);
      expect(Number(rHist!.new_score)).toBe(93);
      expect(rHist!.reason).toBe("Recount");
    } finally {
      await srcSql.end();
      await dstSql.end();
    }
  }, 60_000);
});
