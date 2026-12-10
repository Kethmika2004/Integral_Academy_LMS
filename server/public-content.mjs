// Academy Public Content Settings (Draft, Preview & Publish).
// - Signed-out visitors and students ONLY ever receive published content and published assets.
// - Admins/owners can edit drafts, upload draft portrait/class photos, preview drafts (?preview=1),
//   discard drafts, and atomically publish drafts to live homepage & brand settings.

import { Problem, requireValue, text } from "./accounts.mjs";
import { profileImageBytes } from "./papers.mjs";
import { getPublicDailyQuestion } from "./daily-question.mjs";

const ALLOWED_WA_HOSTS = new Set([
  "chat.whatsapp.com",
  "whatsapp.com",
  "www.whatsapp.com",
  "wa.me",
]);

function optStr(v, max) {
  if (v === undefined || v === null) return "";
  requireValue(typeof v === "string", 400, "invalid");
  return v.trim().slice(0, max);
}

function validateWhatsAppUrl(raw) {
  const clean = optStr(raw, 400);
  if (!clean) return "";
  let u;
  try {
    u = new URL(clean);
  } catch {
    throw new Problem(400, "invalid");
  }
  requireValue(u.protocol === "https:" && ALLOWED_WA_HOSTS.has(u.hostname.toLowerCase()), 400, "invalid");
  return u.toString();
}

export const DEFAULT_HOMEPAGE_COPY = {
  hero_subject_en: "G.C.E. Advanced Level Combined Mathematics",
  hero_subject_si: "අ.පො.ස. උසස් පෙළ සංයුක්ත ගණිතය",
  hero_headline_en: "How is the formula derived?",
  hero_headline_si: "සූත්‍රය හැදෙන්නේ කොහොමද?",
  hero_sub_en: "Sketch the problem, find the pattern, and learn to derive the result yourself.",
  hero_sub_si: "රූපයක් ඇඳලා, රටාවක් හොයලා, සූත්‍රය ඔබම ගොඩනඟන්න ඉගෙන ගන්න.",
  hero_byline_en: "with Yasandu Kethmika",
  hero_byline_si: "යසඳු කෙත්මික සමඟ",
  about_label_en: "About Integral Academy",
  about_label_si: "Integral Academy ගැන",
  about_headline_en: "What makes our approach different?",
  about_headline_si: "අපේ ක්‍රමය සුවිශේෂී වන්නේ ඇයි?",
  about_body_en: [
    "I developed this approach by bringing together three years of teaching experience and my own experience of learning Combined Mathematics as a student. My aim is to help you think independently from the concepts you understand, without relying on memorisation. With that understanding, you can approach even an unfamiliar problem with confidence.",
    "From the first few months, we work on how you think through a problem. I encourage you to go beyond the example we solve in class and ask, “Why does this method work here? Could I solve this another way?” Learning to ask those questions and explore your own solutions is central to how we learn at Integral Academy.",
    "Over the past three years, more than 75% of our students have earned an A or B in Combined Mathematics through this approach.",
    "I keep the programme small enough to give every student individual attention. When I look at your working, I can see how you approached the problem, understand where you got stuck, and suggest a method or a next step that makes sense to you.",
    "That is why I feel confident about what our students can achieve in the years ahead.",
  ].join("\n\n"),
  about_body_si: [
    "වසර තුනක් පුරා ගුරුවරයෙකු ලෙස මා ලැබූ අත්දැකීම් සහ ශිෂ්‍යයෙකු ලෙස සංයුක්ත ගණිතය ඉගෙන ගනිද්දී මා ලැබූ අත්දැකීම් එක් කරමින් මම මේ ඉගැන්වීමේ ක්‍රමය ගොඩනැඟුවෙමි. මගේ මූලික අරමුණ වන්නේ කටපාඩමෙන් තොරව, ගණිත සංකල්ප ඇසුරින් ස්වාධීනව සිතීමේ හැකියාව ඔබ තුළ වර්ධනය කිරීමයි. ඒ අවබෝධය ඇති විට, නුහුරු ගැටලුවකට වුවත් නොබියව මුහුණ දීමට ඔබට හැකි වේ.",
    "අපේ පන්තියේ සුවිශේෂත්වයක් වන්නේ මුල් මාස කිහිපයේ සිටම ඔබ ගැටලුවක් දෙස බලන ආකාරය ගොඩනැඟීමයි. පන්තියේදී විසඳන ගැටලුවෙන් ඔබ්බට ගොස්, “මේ ක්‍රමය මෙතැනට ගැළපෙන්නේ ඇයි? වෙනත් විදිහකින් මෙය විසඳන්න පුළුවන්ද?” යනුවෙන් ප්‍රශ්න කිරීමටත්, ඔබේම විසඳුම් සෙවීමටත් ඔබ හුරු වේ.",
    "මට ආවේණික වූ මේ ඉගැන්වීමේ ක්‍රමය තුළින් පසුගිය වසර තුන පුරා අපේ සිසුන්ගෙන් 75%කට වැඩි පිරිසක් සංයුක්ත ගණිතය සඳහා A හෝ B සාමාර්ථයක් ලබාගෙන ඇත.",
    "මේ වැඩපිළිවෙළට මා සම්බන්ධ කරගන්නේ සීමිත සිසුන් පිරිසකි. ඒ නිසා සෑම සිසුවෙකුගේම විසඳුමක් දෙස බලා, ඔහු හෝ ඇය සිතූ ආකාරය තේරුම් ගෙන, ඒ සිසුවාට ගැළපෙන උපදෙස් සහ විසඳුම් ක්‍රම ලබා දීමට මට හැකි වේ.",
    "අපේ සිසුන් ඉදිරියේදී අත්කර ගන්නා ප්‍රතිඵල ගැන මට විශ්වාසයක් ඇත්තේ ඒ නිසාය.",
  ].join("\n\n"),
  teacher_name_en: "Yasandu Kethmika",
  teacher_name_si: "යසඳු කෙත්මික",
  teacher_credential_1: "B.Sc (Hons) Engineering (UG) | University of Moratuwa",
  teacher_credential_2: "National award - IYMC’25",
  teacher_quote_en:
    "Bring your own way of thinking to mathematics. A question only you thought to ask could be the start of a new idea.",
  teacher_quote_si:
    "ගණිතය දිහා ඔයාගේම විදිහට බලන්න. ඔයාට විතරක් හිතුණු ප්‍රශ්නයක් අලුත් අදහසක ආරම්භය වෙන්න පුළුවන්.",
  hall_focal_desktop: "68% 36%",
  hall_focal_mobile: "58% 28%",
};

const LEGACY_DEFAULT_UPGRADES = {
  hero_subject_en: {
    from: "G.C.E. A/L Combined Mathematics",
    to: DEFAULT_HOMEPAGE_COPY.hero_subject_en,
  },
  hero_subject_si: {
    from: "උසස් පෙළ සංයුක්ත ගණිතය",
    to: DEFAULT_HOMEPAGE_COPY.hero_subject_si,
  },
  hero_headline_en: {
    from: "Where does the formula come from?",
    to: DEFAULT_HOMEPAGE_COPY.hero_headline_en,
  },
  about_headline_en: {
    from: "What makes our approach to teaching Combined Mathematics different?",
    to: DEFAULT_HOMEPAGE_COPY.about_headline_en,
  },
  about_headline_si: {
    from: "සංයුක්ත ගණිතය ඉගැන්වීමේ අපේ ක්‍රමය සුවිශේෂී වන්නේ ඇයි?",
    to: DEFAULT_HOMEPAGE_COPY.about_headline_si,
  },
};

function copyField(src, key, max) {
  const val = optStr(src[key], max);
  if (!val) return DEFAULT_HOMEPAGE_COPY[key];
  const upgrade = LEGACY_DEFAULT_UPGRADES[key];
  if (upgrade && val === upgrade.from) return upgrade.to;
  return val;
}

function normalizeFocalPoint(raw, fallback) {
  const s = optStr(raw, 40);
  if (!s) return fallback;
  if (/^\d{1,3}%\s+\d{1,3}%$/.test(s)) return s;
  if (/^(left|center|right)\s+(top|center|bottom)$/i.test(s)) return s.toLowerCase();
  return fallback;
}

export function normalizePublicContent(raw, fallbackBrand = { name: "Integral Academy", tagline: "Learn Maths with Passion" }) {
  const src = raw && typeof raw === "object" ? raw : {};
  const className = optStr(src.class_name, 80) || fallbackBrand.name || "Integral Academy";
  const mottoEn = optStr(src.motto_en, 160) || fallbackBrand.tagline || "Learn Maths with Passion";
  const mottoSi = optStr(src.motto_si, 160) || "ආශාවෙන් ගණිතය ඉගෙන ගන්න";
  const teacherName = optStr(src.teacher_name, 100);
  const teacherTitle = optStr(src.teacher_title, 160);

  let portraitAssetId = null;
  if (src.portrait_asset_id !== undefined && src.portrait_asset_id !== null && src.portrait_asset_id !== "") {
    const pid = Number(src.portrait_asset_id);
    requireValue(Number.isSafeInteger(pid) && pid > 0, 400, "invalid");
    portraitAssetId = pid;
  }

  let hallAssetId = null;
  if (src.hall_asset_id !== undefined && src.hall_asset_id !== null && src.hall_asset_id !== "") {
    const hid = Number(src.hall_asset_id);
    requireValue(Number.isSafeInteger(hid) && hid > 0, 400, "invalid");
    hallAssetId = hid;
  }

  const rawPhotos = Array.isArray(src.class_photos) ? src.class_photos : [];
  requireValue(rawPhotos.length <= 12, 400, "invalid");
  const classPhotos = rawPhotos.map((p) => {
    requireValue(p && typeof p === "object", 400, "invalid");
    const aid = Number(p.asset_id);
    requireValue(Number.isSafeInteger(aid) && aid > 0, 400, "invalid");
    return {
      asset_id: aid,
      caption_en: optStr(p.caption_en, 160),
      caption_si: optStr(p.caption_si, 160),
    };
  });

  const rawResults = Array.isArray(src.verified_results) ? src.verified_results : [];
  requireValue(rawResults.length <= 24, 400, "invalid");
  const verifiedResults = rawResults.map((r) => {
    requireValue(r && typeof r === "object", 400, "invalid");
    const studentName = text(r.student_name, 100);
    const result = text(r.result, 24);
    const examYear = Number(r.exam_year);
    requireValue(Number.isInteger(examYear) && examYear >= 2000 && examYear <= 2040, 400, "invalid");
    const context = text(r.context, 200);
    return {
      student_name: studentName,
      result,
      exam_year: examYear,
      context,
    };
  });

  const rawStories = Array.isArray(src.student_stories) ? src.student_stories : [];
  requireValue(rawStories.length <= 16, 400, "invalid");
  const studentStories = rawStories
    .map((s) => {
      requireValue(s && typeof s === "object", 400, "invalid");
      const studentName = optStr(s.student_name, 100);
      const batch = optStr(s.batch, 80);
      const quoteEn = optStr(s.quote_en, 600);
      const quoteSi = optStr(s.quote_si, 600);
      if (!studentName || (!quoteEn && !quoteSi)) return null;
      return {
        student_name: studentName,
        batch,
        quote_en: quoteEn,
        quote_si: quoteSi,
      };
    })
    .filter(Boolean);

  const whatsappGroupUrl = validateWhatsAppUrl(src.whatsapp_group_url);
  const whatsappChannelUrl = validateWhatsAppUrl(src.whatsapp_channel_url);

  const rawDailyQuestions = Array.isArray(src.daily_questions) ? src.daily_questions : [];
  requireValue(rawDailyQuestions.length <= 60, 400, "invalid");
  const seenDates = new Set();
  const dailyQuestions = [];
  for (const dq of rawDailyQuestions) {
    requireValue(dq && typeof dq === "object", 400, "invalid");
    const date = optStr(dq.date, 16);
    if (!date) continue;
    requireValue(/^\d{4}-\d{2}-\d{2}$/.test(date), 400, "invalid");
    if (seenDates.has(date)) continue;
    seenDates.add(date);
    let postId = null;
    if (dq.post_id !== undefined && dq.post_id !== null && dq.post_id !== "") {
      const pid = Number(dq.post_id);
      requireValue(Number.isSafeInteger(pid) && pid > 0, 400, "invalid");
      postId = pid;
    }
    const topic = optStr(dq.topic, 80);
    const titleEn = optStr(dq.title_en, 180);
    const titleSi = optStr(dq.title_si, 180);
    const questionEn = optStr(dq.question_en, 4000);
    const questionSi = optStr(dq.question_si, 4000);
    const hintEn = optStr(dq.hint_en, 1500);
    const hintSi = optStr(dq.hint_si, 1500);
    const solutionEn = optStr(dq.solution_en, 4000);
    const solutionSi = optStr(dq.solution_si, 4000);
    const solutionReleased = Boolean(dq.solution_released);
    if (!postId && !questionEn && !questionSi) continue;
    dailyQuestions.push({
      date,
      post_id: postId,
      topic,
      title_en: titleEn,
      title_si: titleSi,
      question_en: questionEn,
      question_si: questionSi,
      hint_en: hintEn,
      hint_si: hintSi,
      solution_en: solutionEn,
      solution_si: solutionSi,
      solution_released: solutionReleased,
    });
  }
  dailyQuestions.sort((a, b) => a.date.localeCompare(b.date));

  return {
    class_name: className,
    motto_en: mottoEn,
    motto_si: mottoSi,
    teacher_name: teacherName,
    teacher_title: teacherTitle,
    portrait_asset_id: portraitAssetId,
    hall_asset_id: hallAssetId,
    hall_focal_desktop: normalizeFocalPoint(src.hall_focal_desktop, DEFAULT_HOMEPAGE_COPY.hall_focal_desktop),
    hall_focal_mobile: normalizeFocalPoint(src.hall_focal_mobile, DEFAULT_HOMEPAGE_COPY.hall_focal_mobile),
    hero_subject_en: copyField(src, "hero_subject_en", 120),
    hero_subject_si: copyField(src, "hero_subject_si", 120),
    hero_headline_en: copyField(src, "hero_headline_en", 160),
    hero_headline_si: copyField(src, "hero_headline_si", 160),
    hero_sub_en: copyField(src, "hero_sub_en", 280),
    hero_sub_si: copyField(src, "hero_sub_si", 280),
    hero_byline_en: copyField(src, "hero_byline_en", 100),
    hero_byline_si: copyField(src, "hero_byline_si", 100),
    about_label_en: copyField(src, "about_label_en", 100),
    about_label_si: copyField(src, "about_label_si", 100),
    about_headline_en: copyField(src, "about_headline_en", 200),
    about_headline_si: copyField(src, "about_headline_si", 200),
    about_body_en: copyField(src, "about_body_en", 4000),
    about_body_si: copyField(src, "about_body_si", 4000),
    teacher_name_en: copyField(src, "teacher_name_en", 100),
    teacher_name_si: copyField(src, "teacher_name_si", 100),
    teacher_credential_1: copyField(src, "teacher_credential_1", 160),
    teacher_credential_2: copyField(src, "teacher_credential_2", 160),
    teacher_quote_en: copyField(src, "teacher_quote_en", 400),
    teacher_quote_si: copyField(src, "teacher_quote_si", 400),
    class_photos: classPhotos,
    verified_results: verifiedResults,
    student_stories: studentStories,
    daily_questions: dailyQuestions,
    whatsapp_group_url: whatsappGroupUrl,
    whatsapp_channel_url: whatsappChannelUrl,
  };
}

export function todayColomboDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

async function resolvePublicDailyQuestion(sql, dailyQuestions, dateStr) {
  if (!Array.isArray(dailyQuestions) || dailyQuestions.length === 0) return null;
  const entry = dailyQuestions.find((q) => q.date === dateStr);
  if (!entry) return null;

  if (entry.post_id) {
    // Only ever expose explicitly published PUBLIC challenges — never private/academy/batch posts or replies
    const [post] = await sql`
      select id, topic, title, body, hint, solution
      from community_post
      where id = ${entry.post_id}
        and status = 'published'
        and audience = 'public'
        and kind = 'challenge'
    `;
    if (!post) return null;
    const solutionReleased = Boolean(entry.solution_released);
    return {
      date: entry.date,
      post_id: Number(post.id),
      topic: entry.topic || post.topic || "",
      title_en: entry.title_en || post.title || "",
      title_si: entry.title_si || post.title || "",
      question_en: entry.question_en || post.body || "",
      question_si: entry.question_si || post.body || "",
      hint_en: entry.hint_en || post.hint || "",
      hint_si: entry.hint_si || post.hint || "",
      solution_released: solutionReleased,
      solution_en: solutionReleased ? entry.solution_en || post.solution || "" : "",
      solution_si: solutionReleased ? entry.solution_si || post.solution || "" : "",
    };
  }

  const solutionReleased = Boolean(entry.solution_released);
  return {
    date: entry.date,
    post_id: null,
    topic: entry.topic || "",
    title_en: entry.title_en || "",
    title_si: entry.title_si || "",
    question_en: entry.question_en || "",
    question_si: entry.question_si || "",
    hint_en: entry.hint_en || "",
    hint_si: entry.hint_si || "",
    solution_released: solutionReleased,
    solution_en: solutionReleased ? entry.solution_en || "" : "",
    solution_si: solutionReleased ? entry.solution_si || "" : "",
  };
}

function referencedAssetIds(content) {
  const ids = new Set();
  if (!content || typeof content !== "object") return ids;
  if (content.portrait_asset_id) ids.add(Number(content.portrait_asset_id));
  if (content.hall_asset_id) ids.add(Number(content.hall_asset_id));
  if (Array.isArray(content.class_photos)) {
    for (const p of content.class_photos) {
      if (p?.asset_id) ids.add(Number(p.asset_id));
    }
  }
  return ids;
}

async function ensureContentRow(sql) {
  const [brand] = await sql`select name, tagline from brand where id = true`;
  const fallback = brand || { name: "Integral Academy", tagline: "Learn Maths with Passion" };
  let [row] = await sql`select * from academy_public_content where id = true`;
  if (!row) {
    [row] = await sql`
      insert into academy_public_content(id) values(true)
      on conflict (id) do update set id = true
      returning *
    `;
  }
  const hasPublished = row.published_json && Object.keys(row.published_json).length > 0;
  const hasDraft = row.draft_json && Object.keys(row.draft_json).length > 0;
  const published = normalizePublicContent(hasPublished ? row.published_json : {}, fallback);
  const draft = normalizePublicContent(hasDraft ? row.draft_json : published, fallback);
  return { row, published, draft, fallback };
}

export async function getPublicContent(sql, { preview = false, user = null } = {}) {
  if (preview) {
    requireValue(user, 401, "credentials");
    requireValue(["owner", "admin"].includes(user.role), 403, "denied");
  }
  const { row, published, draft } = await ensureContentRow(sql);
  const activeContent = preview ? draft : published;
  const colomboDate = todayColomboDate();
  const dailyQuestion = await resolvePublicDailyQuestion(
    sql,
    activeContent.daily_questions,
    colomboDate,
  );
  const dailyToday = await getPublicDailyQuestion(sql, { user });
  // Strip raw daily_questions schedule (which may contain future dates or unreleased solutions) from public payload
  const { daily_questions: _omittedDailySchedule, ...publicSafeContent } = activeContent;
  // Also return non-sensitive active public class catalog rows (batch + course) so the Classes catalog remains available
  const classes = await sql`
    select c.id, c.name as course_name, b.name as batch_name,
           count(m.id)::int as month_count
    from course c
    join batch b on b.id = c.batch
    left join month m on m.course = c.id
    group by c.id, c.name, b.id, b.name
    order by b.id desc, c.id asc
    limit 12
  `;
  return {
    mode: preview ? "preview" : "published",
    content: publicSafeContent,
    daily_question: dailyQuestion,
    daily_question_date: colomboDate,
    daily_challenge: dailyToday.question,
    daily_challenge_date: dailyToday.today_colombo,
    viewer_role: dailyToday.viewer_role,
    classes,
    published_at: row.published_at ?? null,
    has_unpublished_draft: preview ? Boolean(row.has_unpublished_draft) : false,
  };
}

export async function servePublicAsset(sql, assetIdRaw, user = null) {
  requireValue(/^\d{1,9}$/.test(String(assetIdRaw || "")), 400, "invalid");
  const assetId = Number(assetIdRaw);
  const [asset] = await sql`
    select id, mime, bytes from academy_content_asset where id = ${assetId}
  `;
  requireValue(asset, 404, "missing");

  const { published, draft } = await ensureContentRow(sql);
  const isPublished = referencedAssetIds(published).has(assetId);
  if (!isPublished) {
    // Draft-only asset MUST stay private to admins/owners until published!
    requireValue(user, 401, "credentials");
    requireValue(["owner", "admin"].includes(user.role), 403, "denied");
    requireValue(referencedAssetIds(draft).has(assetId) || ["owner", "admin"].includes(user.role), 404, "missing");
  }

  return new Response(Buffer.from(asset.bytes), {
    headers: {
      "content-type": asset.mime,
      "x-content-type-options": "nosniff",
      "cache-control": isPublished ? "public, max-age=300" : "no-store, private",
    },
  });
}

export async function publicContentAdminAction(sql, action, b, user) {
  requireValue(["owner", "admin"].includes(user.role), 403, "denied");

  if (action === "admin-public-content") {
    const { row, published, draft } = await ensureContentRow(sql);
    const publicChallenges = await sql`
      select id, topic, title, created
      from community_post
      where kind = 'challenge' and audience = 'public' and status = 'published'
      order by created desc, id desc
      limit 40
    `;
    return {
      published,
      draft,
      public_challenges: publicChallenges,
      today_colombo: todayColomboDate(),
      has_unpublished_draft: Boolean(row.has_unpublished_draft),
      published_at: row.published_at ?? null,
      updated_at: row.updated_at ?? null,
    };
  }

  if (action === "public-content-asset") {
    const slot = String(b.slot || "");
    requireValue(slot === "portrait" || slot === "class_photo" || slot === "hall_photo", 400, "invalid");
    const img = profileImageBytes(b.image, b.mime);
    const [created] = await sql`
      insert into academy_content_asset(slot, mime, bytes, uploaded_by)
      values(${slot}, ${img.mime}, ${img.bytes}, ${user.id})
      returning id, slot, mime
    `;
    return { ok: true, id: created.id, slot: created.slot, url: `/api/public-asset/${created.id}` };
  }

  if (action === "public-content-draft") {
    const { fallback } = await ensureContentRow(sql);
    const nextDraft = normalizePublicContent(b, fallback);
    // Verify all referenced asset IDs exist
    const ids = [...referencedAssetIds(nextDraft)];
    if (ids.length > 0) {
      const found = await sql`select id from academy_content_asset where id = any(${ids})`;
      requireValue(found.length === ids.length, 400, "invalid");
    }
    await sql`
      update academy_public_content
      set draft_json = ${sql.json(nextDraft)},
          has_unpublished_draft = true,
          updated_at = now(),
          updated_by = ${user.id}
      where id = true
    `;
    return { ok: true, draft: nextDraft, has_unpublished_draft: true };
  }

  if (action === "public-content-publish") {
    return sql.begin(async (tx) => {
      const { draft } = await ensureContentRow(tx);
      const [updated] = await tx`
        update academy_public_content
        set published_json = ${tx.json(draft)},
            draft_json = ${tx.json(draft)},
            has_unpublished_draft = false,
            published_at = now(),
            published_by = ${user.id},
            updated_at = now(),
            updated_by = ${user.id}
        where id = true
        returning published_at
      `;
      // Keep core brand table in sync with published class_name & motto_en
      await tx`
        update brand
        set name = ${draft.class_name.slice(0, 64)},
            tagline = ${draft.motto_en.slice(0, 100)}
        where id = true
      `;
      return {
        ok: true,
        published: draft,
        has_unpublished_draft: false,
        published_at: updated.published_at,
      };
    });
  }

  if (action === "public-content-discard") {
    const { published } = await ensureContentRow(sql);
    await sql`
      update academy_public_content
      set draft_json = ${sql.json(published)},
          has_unpublished_draft = false,
          updated_at = now(),
          updated_by = ${user.id}
      where id = true
    `;
    return { ok: true, draft: published, has_unpublished_draft: false };
  }

  throw new Problem(404, "missing");
}
