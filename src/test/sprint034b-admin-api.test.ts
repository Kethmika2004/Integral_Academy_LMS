// @vitest-environment node
import { randomBytes } from "node:crypto";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { authenticator, newSecret, passwordHash } from "../../server/security.mjs";
import { TABLE_ORDER, runBackup } from "../../scripts/backup.mjs";

const DB_NAME = "integral_test_sprint034b";
process.env["IA_PG_DATABASE"] = DB_NAME;
const ORIGIN = "http://127.0.0.1:5189";

let api: (req: Request) => Promise<Response>;
let closeDb: () => Promise<void>;
let sql: ReturnType<typeof database>;
let ownerCookie = "";
let studentCookie = "";

function cookieFrom(res: Response) {
  const raw = res.headers.get("set-cookie") || "";
  const match = raw.match(/ia_session=([^;]+)/);
  return match ? `ia_session=${match[1]}` : "";
}

async function post(action: string, body: Record<string, unknown>, cookie = "") {
  const headers: Record<string, string> = { "content-type": "application/json", origin: ORIGIN };
  if (cookie) headers["cookie"] = cookie;
  const res = await api(new Request(`${ORIGIN}/api/${action}`, { method: "POST", headers, body: JSON.stringify(body) }));
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, json: data, cookie: cookieFrom(res) };
}

async function get(action: string, cookie = "") {
  const headers: Record<string, string> = {};
  if (cookie) headers["cookie"] = cookie;
  const res = await api(new Request(`${ORIGIN}/api/${action}`, { method: "GET", headers }));
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, json: data };
}

describe("Sprint 03.4B — Admin Language & Teaching Quality RBAC, CRUD & Backup v26", () => {
  beforeAll(async () => {
    await migrate(DB_NAME);
    sql = database(DB_NAME);
    const apiMod = await import("../../server/api.mjs");
    api = apiMod.api;
    closeDb = apiMod.closeDb;

    const tag = randomBytes(3).toString("hex");
    const pwHash = await passwordHash("Password#2026");

    const ownLogin = `IA-OWN-${tag.toUpperCase()}`;
    const secret = newSecret();
    await sql`
      insert into account(login, role, name, email, password, verified, secret)
      values(${ownLogin}, 'owner', 'Sprint034B Owner', ${`own-${tag}@example.test`}, ${pwHash}, true, ${secret})
    `;
    const lrOwn = await post("login", { login: ownLogin, password: "Password#2026" });
    const mfaRes = await post("mfa", { code: authenticator(secret, ownLogin).generate() }, lrOwn.cookie);
    ownerCookie = mfaRes.cookie || lrOwn.cookie;

    const stuLogin = `IA-S34B-${tag.toUpperCase()}`;
    await sql`
      insert into account(login, role, name, email, password, verified, secret)
      values(${stuLogin}, 'student', 'Sprint034B Student', ${`stu-${tag}@example.test`}, ${pwHash}, true, '')
    `;
    const lrStu = await post("login", { login: stuLogin, password: "Password#2026" });
    studentCookie = lrStu.cookie;
  }, 60000);

  afterAll(async () => {
    if (closeDb) await closeDb();
    if (sql) await sql.end();
  });

  it("enforces staff-only RBAC and supports glossary bulk, teaching examples, Singlish phrases, language reviews & backup", async () => {
    for (const act of [
      "admin-ai-glossary-bulk",
      "admin-ai-teaching-example-save",
      "admin-ai-singlish-save",
      "admin-ai-language-review-save",
    ]) {
      const denied = await post(act, { op: "export" }, studentCookie);
      expect(denied.status).toBe(403);
    }

    const dash = await get("admin-ai-dashboard", ownerCookie);
    expect(dash.status).toBe(200);
    expect((dash.json["glossary"] as unknown[]).length).toBeGreaterThanOrEqual(340);
    expect((dash.json["teachingExamples"] as unknown[]).length).toBeGreaterThanOrEqual(4);
    expect((dash.json["singlishPhrases"] as unknown[]).length).toBeGreaterThanOrEqual(20);

    const exp = await post("admin-ai-glossary-bulk", { op: "export" }, ownerCookie);
    expect(exp.status).toBe(200);
    expect(Number(exp.json["count"])).toBeGreaterThanOrEqual(340);

    const imp = await post(
      "admin-ai-glossary-bulk",
      {
        op: "import",
        entries: [
          {
            term_en: "Angular Momentum",
            term_si: "කෝණික ගම්‍යතාව",
            chapter: "Circular Motion",
            subject: "applied",
            symbol: "L = mvr",
          },
        ],
      },
      ownerCookie,
    );
    expect(imp.status).toBe(200);
    expect(imp.json["imported"]).toBe(1);

    const spRes = await post(
      "admin-ai-singlish-save",
      {
        phrase: "poddak aye kiyanna",
        normalized_en: "please explain once more",
        intent_hint: "explain_again",
        example_si: "පොඩ්ඩක් ආයෙත් කියන්න",
      },
      ownerCookie,
    );
    expect(spRes.status).toBe(200);
    expect(spRes.json["ok"]).toBe(true);

    const revRes = await post(
      "admin-ai-language-review-save",
      {
        student_prompt: "විස්ථාපනය ඍණ වෙන්න පුළුවන්ද?",
        generated_response: "විස්ථාපනය ඍණ විය හැකිය.",
        corrected_response:
          "ඔව්! විස්ථාපනය දෛශික රාශියක් නිසා තෝරාගත් ධන දිශාවට විරුද්ධව ගමන් කළ විට විස්ථාපනය ඍණ අගයක් ගනී.",
        issue_type: "wrong_terminology",
        reported_term: "ප්‍රතිපත්තිය",
        preferred_term: "ධන දිශාව",
        topic: "Kinematics",
        save_as_example: true,
      },
      ownerCookie,
    );
    expect(revRes.status).toBe(200);
    expect(revRes.json["saved_as_example"]).toBe(true);

    // Verify new v26 tables are covered by logical backup
    expect(TABLE_ORDER).toContain("ai_teaching_example");
    expect(TABLE_ORDER).toContain("ai_singlish_phrase");
    expect(TABLE_ORDER).toContain("ai_language_review");
    const outDir = join(tmpdir(), `ia-bkp-s34b-${Date.now()}`);
    try {
      const bkp = await runBackup({ outDir, dbName: DB_NAME });
      expect(bkp.manifest.row_counts["ai_glossary"]).toBeGreaterThanOrEqual(340);
      expect(bkp.manifest.row_counts["ai_teaching_example"]).toBeGreaterThanOrEqual(5);
      expect(bkp.manifest.row_counts["ai_singlish_phrase"]).toBeGreaterThanOrEqual(22);
      expect(bkp.manifest.row_counts["ai_language_review"]).toBeGreaterThanOrEqual(1);
    } finally {
      await rm(outDir, { recursive: true, force: true }).catch(() => {});
    }
  });
});
