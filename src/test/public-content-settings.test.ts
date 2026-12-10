// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { PNG } from "pngjs";
import { migrate } from "../../server/migrate.mjs";
import { database } from "../../server/local.mjs";
import { authenticator, newSecret, passwordHash } from "../../server/security.mjs";

process.env["IA_PG_DATABASE"] = "integral_test_public_cms";

const WEB_ORIGIN = "http://127.0.0.1:5180";

let api: (req: Request) => Promise<Response>;
let closeDb: () => Promise<void>;
let sql: ReturnType<typeof database>;

function cookieFrom(res: Response) {
  const raw = res.headers.get("set-cookie") || "";
  const match = raw.match(/ia_session=([^;]+)/);
  return match ? `ia_session=${match[1]}` : "";
}

async function webPost(action: string, body: unknown, cookie = "") {
  const res = await api(
    new Request(`${WEB_ORIGIN}/api/${action}`, {
      method: "POST",
      headers: {
        origin: WEB_ORIGIN,
        "content-type": "application/json",
        ...(cookie ? { cookie } : {}),
      },
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, json: await res.json().catch(() => ({})), res };
}

async function webGet(action: string, cookie = "") {
  const res = await api(
    new Request(`${WEB_ORIGIN}/api/${action}`, {
      method: "GET",
      headers: cookie ? { cookie } : {},
    }),
  );
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    return { status: res.status, json: await res.json(), bytes: null as Buffer | null, res };
  }
  return { status: res.status, json: null, bytes: Buffer.from(await res.arrayBuffer()), res };
}

function makeSyntheticPng(r: number, g: number, b: number) {
  const png = new PNG({ width: 96, height: 64 });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = r;
    png.data[i + 1] = g;
    png.data[i + 2] = b;
    png.data[i + 3] = 255;
  }
  return PNG.sync.write(png);
}

describe("Academy Public Content Settings — draft, preview, publish, asset gating, and student RBAC", () => {
  let ownerCookie = "";
  let studentCookie = "";

  beforeAll(async () => {
    await migrate("integral_test_public_cms");
    sql = database("integral_test_public_cms");
    await sql.unsafe(`
      TRUNCATE account, academy_content_asset, academy_public_content RESTART IDENTITY CASCADE
    `);
    await sql`
      update brand set name = 'Integral Academy', tagline = 'Learn Maths with Passion' where id = true
    `;
    await sql`insert into academy_public_content(id) values(true) on conflict do nothing`;

    const mod = await import("../../server/api.mjs");
    api = mod.api;
    closeDb = mod.closeDb;

    const ownerSecret = newSecret();
    const passHash = await passwordHash("PublicCmsPass2026!");
    await sql`
      insert into account(role, login, name, email, password, secret, verified)
      values
        ('owner', 'OWNER', 'Chief Lecturer', 'owner-cms@local.test', ${passHash}, ${ownerSecret}, true),
        ('student', 'IA-CMS-1', 'Ruwan Student', 'ruwan-cms@local.test', ${passHash}, null, true)
    `;

    const ownerPend = await webPost("login", { login: "OWNER", password: "PublicCmsPass2026!" });
    const ownerMfa = await webPost(
      "mfa",
      { code: authenticator(ownerSecret, "OWNER").generate() },
      cookieFrom(ownerPend.res),
    );
    expect(ownerMfa.status).toBe(200);
    ownerCookie = cookieFrom(ownerMfa.res);

    const stuLogin = await webPost("login", { login: "IA-CMS-1", password: "PublicCmsPass2026!" });
    expect(stuLogin.status).toBe(200);
    studentCookie = cookieFrom(stuLogin.res);
  });

  afterAll(async () => {
    if (closeDb) await closeDb();
    if (sql) await sql.end();
  });

  it("1. Keeps drafts isolated from signed-out visitors until published, previews for admin, and publishes motto, portrait, class photos, results, and WhatsApp links together", async () => {
    // Default signed-out visitor view has empty optional sections (so they stay hidden)
    const initialVisitor = await webGet("public-content");
    expect(initialVisitor.status).toBe(200);
    expect(initialVisitor.json.mode).toBe("published");
    expect(initialVisitor.json.content.class_name).toBe("Integral Academy");
    expect(initialVisitor.json.content.motto_en).toBe("Learn Maths with Passion");
    expect(initialVisitor.json.content.portrait_asset_id).toBeNull();
    expect(initialVisitor.json.content.hall_asset_id).toBeNull();
    expect(initialVisitor.json.content.class_photos).toEqual([]);
    expect(initialVisitor.json.content.verified_results).toEqual([]);
    expect(initialVisitor.json.content.student_stories).toEqual([]);
    expect(initialVisitor.json.content.whatsapp_group_url).toBe("");
    expect(initialVisitor.json.content.whatsapp_channel_url).toBe("");

    // Owner uploads synthetic portrait, hall_photo & class photo PNGs
    const portraitBytes = makeSyntheticPng(26, 94, 178);
    const hallBytes = makeSyntheticPng(1, 5, 40);
    const classPhotoBytes = makeSyntheticPng(215, 138, 42);
    const portraitSha = createHash("sha256").update(portraitBytes).digest("hex");
    const hallSha = createHash("sha256").update(hallBytes).digest("hex");
    const classPhotoSha = createHash("sha256").update(classPhotoBytes).digest("hex");

    const upPortrait = await webPost(
      "public-content-asset",
      { slot: "portrait", image: portraitBytes.toString("base64"), mime: "image/png" },
      ownerCookie,
    );
    const upHall = await webPost(
      "public-content-asset",
      { slot: "hall_photo", image: hallBytes.toString("base64"), mime: "image/png" },
      ownerCookie,
    );
    const upClassPhoto = await webPost(
      "public-content-asset",
      { slot: "class_photo", image: classPhotoBytes.toString("base64"), mime: "image/png" },
      ownerCookie,
    );
    expect(upPortrait.status).toBe(200);
    expect(upHall.status).toBe(200);
    expect(upClassPhoto.status).toBe(200);
    const portraitId = Number(upPortrait.json.id);
    const hallId = Number(upHall.json.id);
    const classPhotoId = Number(upClassPhoto.json.id);

    // Owner edits motto, WhatsApp channel/group, portrait, hall photo, class photo, and verified results in a DRAFT
    const draftPayload = {
      class_name: "Integral Academy · Combined Maths",
      motto_en: "Master Combined Mathematics with Clarity",
      motto_si: "පැහැදිලි අවබෝධයෙන් සංයුක්ත ගණිතය ජයගන්න",
      teacher_name: "Kethmika Wijesinghe",
      teacher_title: "A/L Combined Mathematics Lecturer",
      portrait_asset_id: portraitId,
      hall_asset_id: hallId,
      hall_focal_desktop: "70% 35%",
      hall_focal_mobile: "60% 30%",
      class_photos: [
        {
          asset_id: classPhotoId,
          caption_en: "2026 Revision Paper Discussion Hall",
          caption_si: "2026 පුනරීක්ෂණ ප්‍රශ්න පත්‍ර සාකච්ඡාව",
        },
      ],
      verified_results: [
        {
          student_name: "Dinithi Jayawardena",
          result: "A",
          exam_year: 2025,
          context: "District Rank 3 · Colombo · Combined Maths",
        },
      ],
      whatsapp_group_url: "https://chat.whatsapp.com/SyntheticBatchGroup2026",
      whatsapp_channel_url: "https://whatsapp.com/channel/0029VaSyntheticChannel2026",
    };

    const saveDraft = await webPost("public-content-draft", draftPayload, ownerCookie);
    expect(saveDraft.status).toBe(200);
    expect(saveDraft.json.has_unpublished_draft).toBe(true);

    // ACCEPTANCE CHECK 1: Signed-out visitor STILL sees the previous published version & cannot view draft preview or draft-only assets!
    const visitorBeforePublish = await webGet("public-content");
    expect(visitorBeforePublish.status).toBe(200);
    expect(visitorBeforePublish.json.content.motto_en).toBe("Learn Maths with Passion");
    expect(visitorBeforePublish.json.content.whatsapp_channel_url).toBe("");
    expect(visitorBeforePublish.json.content.verified_results).toEqual([]);
    expect(visitorBeforePublish.json.content.class_photos).toEqual([]);
    expect((await webGet("public-content?preview=1")).status).toBe(401);
    expect((await webGet(`public-asset/${portraitId}`)).status).toBe(401);
    expect((await webGet(`public-asset/${hallId}`)).status).toBe(401);
    expect((await webGet(`public-asset/${classPhotoId}`)).status).toBe(401);

    // ACCEPTANCE CHECK 2: Owner previews draft (?preview=1) and can inspect draft images
    const ownerPreview = await webGet("public-content?preview=1", ownerCookie);
    expect(ownerPreview.status).toBe(200);
    expect(ownerPreview.json.mode).toBe("preview");
    expect(ownerPreview.json.content.motto_en).toBe("Master Combined Mathematics with Clarity");
    expect(ownerPreview.json.content.motto_si).toBe("පැහැදිලි අවබෝධයෙන් සංයුක්ත ගණිතය ජයගන්න");
    expect(ownerPreview.json.content.whatsapp_channel_url).toBe(
      "https://whatsapp.com/channel/0029VaSyntheticChannel2026",
    );
    const previewPortrait = await webGet(`public-asset/${portraitId}`, ownerCookie);
    expect(previewPortrait.status).toBe(200);
    expect(createHash("sha256").update(previewPortrait.bytes!).digest("hex")).toBe(portraitSha);

    // ACCEPTANCE CHECK 3: Owner publishes the draft -> signed-out visitor immediately sees ALL changes together!
    const pubRes = await webPost("public-content-publish", {}, ownerCookie);
    expect(pubRes.status).toBe(200);
    expect(pubRes.json.has_unpublished_draft).toBe(false);

    const visitorAfterPublish = await webGet("public-content");
    expect(visitorAfterPublish.status).toBe(200);
    expect(visitorAfterPublish.json.content.class_name).toBe("Integral Academy · Combined Maths");
    expect(visitorAfterPublish.json.content.motto_en).toBe("Master Combined Mathematics with Clarity");
    expect(visitorAfterPublish.json.content.motto_si).toBe("පැහැදිලි අවබෝධයෙන් සංයුක්ත ගණිතය ජයගන්න");
    expect(visitorAfterPublish.json.content.whatsapp_group_url).toBe(
      "https://chat.whatsapp.com/SyntheticBatchGroup2026",
    );
    expect(visitorAfterPublish.json.content.whatsapp_channel_url).toBe(
      "https://whatsapp.com/channel/0029VaSyntheticChannel2026",
    );
    expect(visitorAfterPublish.json.content.verified_results).toEqual(draftPayload.verified_results);
    expect(visitorAfterPublish.json.content.class_photos).toEqual(draftPayload.class_photos);

    // Brand endpoint also reflects published class_name & motto_en
    const brandAfter = await webGet("brand");
    expect(brandAfter.json.name).toBe("Integral Academy · Combined Maths");
    expect(brandAfter.json.tagline).toBe("Master Combined Mathematics with Clarity");

    // Published assets are now served publicly to signed-out visitors with exact bytes
    const pubPortrait = await webGet(`public-asset/${portraitId}`);
    expect(pubPortrait.status).toBe(200);
    expect(createHash("sha256").update(pubPortrait.bytes!).digest("hex")).toBe(portraitSha);

    const pubHall = await webGet(`public-asset/${hallId}`);
    expect(pubHall.status).toBe(200);
    expect(createHash("sha256").update(pubHall.bytes!).digest("hex")).toBe(hallSha);
    expect(visitorAfterPublish.json.content.hall_focal_desktop).toBe("70% 35%");

    const pubClassPhoto = await webGet(`public-asset/${classPhotoId}`);
    expect(pubClassPhoto.status).toBe(200);
    expect(createHash("sha256").update(pubClassPhoto.bytes!).digest("hex")).toBe(classPhotoSha);
  });

  it("2. Blocks students from viewing drafts, editing, uploading assets, or publishing, and rejects invalid WhatsApp URLs", async () => {
    // Student cannot inspect admin settings, preview draft, save draft, publish, discard, or upload assets
    expect((await webGet("admin-public-content", studentCookie)).status).toBe(403);
    expect((await webGet("public-content?preview=1", studentCookie)).status).toBe(403);
    expect(
      (
        await webPost(
          "public-content-draft",
          { class_name: "Hacked Academy", motto_en: "Student Edit" },
          studentCookie,
        )
      ).status,
    ).toBe(403);
    expect((await webPost("public-content-publish", {}, studentCookie)).status).toBe(403);
    expect((await webPost("public-content-discard", {}, studentCookie)).status).toBe(403);
    expect(
      (
        await webPost(
          "public-content-asset",
          { slot: "portrait", image: makeSyntheticPng(1, 2, 3).toString("base64"), mime: "image/png" },
          studentCookie,
        )
      ).status,
    ).toBe(403);

    // Owner cannot save non-WhatsApp / javascript URLs
    const badWa = await webPost(
      "public-content-draft",
      {
        class_name: "Integral Academy",
        motto_en: "Test",
        motto_si: "පරීක්ෂාව",
        whatsapp_channel_url: "https://evil.example.test/not-whatsapp",
      },
      ownerCookie,
    );
    expect(badWa.status).toBe(400);

    // Upload a new draft-only photo and confirm a signed-in student gets 403 on it while unpublished
    const secretDraftPng = makeSyntheticPng(99, 11, 22);
    const draftOnlyAsset = await webPost(
      "public-content-asset",
      { slot: "class_photo", image: secretDraftPng.toString("base64"), mime: "image/png" },
      ownerCookie,
    );
    expect(draftOnlyAsset.status).toBe(200);
    expect((await webGet(`public-asset/${draftOnlyAsset.json.id}`, studentCookie)).status).toBe(403);
  });

  it("3. Resolves public Question of the Day for Asia/Colombo date while hiding unreleased solutions and restricted posts", async () => {
    const adminState = await webGet("admin-public-content", ownerCookie);
    expect(adminState.status).toBe(200);
    const todayColombo: string = adminState.json.today_colombo;
    expect(todayColombo).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    // Initially no daily question is scheduled for today
    const emptyRes = await webGet("public-content");
    expect(emptyRes.status).toBe(200);
    expect(emptyRes.json.daily_question).toBeNull();
    expect(emptyRes.json.daily_question_date).toBe(todayColombo);

    // Schedule today's question with an UNRELEASED solution + a future date question
    const draftWithQotd = {
      ...adminState.json.published,
      daily_questions: [
        {
          date: todayColombo,
          post_id: null,
          topic: "Integration",
          title_en: "Definite Integral Practice",
          title_si: "නිශ්චිත අනුකලන අභ්‍යාසය",
          question_en: "Evaluate $\\int_0^1 x^2\\,dx$.",
          question_si: "$\\int_0^1 x^2\\,dx$ හි අගය සොයන්න.",
          hint_en: "Use the power rule.",
          hint_si: "බල නියමය භාවිත කරන්න.",
          solution_en: "SECRET_UNRELEASED_SOLUTION",
          solution_si: "රහස්_විසඳුම",
          solution_released: false,
        },
        {
          date: "2099-01-01",
          post_id: null,
          topic: "Future",
          title_en: "FUTURE_SECRET_TITLE",
          title_si: "",
          question_en: "FUTURE_SECRET_QUESTION",
          question_si: "",
          hint_en: "",
          hint_si: "",
          solution_en: "FUTURE_SECRET_SOLUTION",
          solution_si: "",
          solution_released: true,
        },
      ],
    };

    expect((await webPost("public-content-draft", draftWithQotd, ownerCookie)).status).toBe(200);
    expect((await webPost("public-content-publish", {}, ownerCookie)).status).toBe(200);

    // Public visitor receives today's question, but NOT the unreleased solution or future scheduled questions
    const pubRes = await webGet("public-content");
    expect(pubRes.status).toBe(200);
    expect(pubRes.json.daily_question).not.toBeNull();
    expect(pubRes.json.daily_question.title_en).toBe("Definite Integral Practice");
    expect(pubRes.json.daily_question.solution_released).toBe(false);
    expect(pubRes.json.daily_question.solution_en).toBe("");
    expect(pubRes.json.daily_question.solution_si).toBe("");
    expect(JSON.stringify(pubRes.json)).not.toContain("SECRET_UNRELEASED_SOLUTION");
    expect(JSON.stringify(pubRes.json)).not.toContain("FUTURE_SECRET_QUESTION");

    // Once teacher explicitly releases the solution and publishes, it becomes available
    draftWithQotd.daily_questions[0].solution_released = true;
    expect((await webPost("public-content-draft", draftWithQotd, ownerCookie)).status).toBe(200);
    expect((await webPost("public-content-publish", {}, ownerCookie)).status).toBe(200);

    const releasedRes = await webGet("public-content");
    expect(releasedRes.status).toBe(200);
    expect(releasedRes.json.daily_question.solution_released).toBe(true);
    expect(releasedRes.json.daily_question.solution_en).toBe("SECRET_UNRELEASED_SOLUTION");

    // Restricted (academy-only) challenge post linked as today's post_id MUST NOT be exposed publicly
    const [ownerRow] = await sql`select id from account where login = 'OWNER'`;
    expect(ownerRow).toBeDefined();
    const ownerId = ownerRow!["id"];
    const [restrictedPost] = await sql`
      insert into community_post(author, kind, audience, topic, language, title, body, status)
      values(${ownerId}, 'challenge', 'academy', 'Private', 'en', 'PRIVATE_ACADEMY_ONLY', 'PRIVATE_BODY', 'published')
      returning id
    `;
    expect(restrictedPost).toBeDefined();
    const restrictedPostId = Number(restrictedPost!["id"]);
    const draftRestricted = {
      ...adminState.json.published,
      daily_questions: [
        {
          date: todayColombo,
          post_id: restrictedPostId,
          topic: "",
          title_en: "",
          title_si: "",
          question_en: "",
          question_si: "",
          hint_en: "",
          hint_si: "",
          solution_en: "",
          solution_si: "",
          solution_released: false,
        },
      ],
    };
    expect((await webPost("public-content-draft", draftRestricted, ownerCookie)).status).toBe(200);
    expect((await webPost("public-content-publish", {}, ownerCookie)).status).toBe(200);

    const restrictedRes = await webGet("public-content");
    expect(restrictedRes.status).toBe(200);
    expect(restrictedRes.json.daily_question).toBeNull();
    expect(JSON.stringify(restrictedRes.json)).not.toContain("PRIVATE_ACADEMY_ONLY");
  });
});
