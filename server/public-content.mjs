// Academy Public Content Settings (Draft, Preview & Publish).
// - Signed-out visitors and students ONLY ever receive published content and published assets.
// - Admins/owners can edit drafts, upload draft portrait/class photos, preview drafts (?preview=1),
//   discard drafts, and atomically publish drafts to live homepage & brand settings.

import { Problem, requireValue, text } from "./accounts.mjs";
import { profileImageBytes } from "./papers.mjs";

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

  const whatsappGroupUrl = validateWhatsAppUrl(src.whatsapp_group_url);
  const whatsappChannelUrl = validateWhatsAppUrl(src.whatsapp_channel_url);

  return {
    class_name: className,
    motto_en: mottoEn,
    motto_si: mottoSi,
    teacher_name: teacherName,
    teacher_title: teacherTitle,
    portrait_asset_id: portraitAssetId,
    class_photos: classPhotos,
    verified_results: verifiedResults,
    whatsapp_group_url: whatsappGroupUrl,
    whatsapp_channel_url: whatsappChannelUrl,
  };
}

function referencedAssetIds(content) {
  const ids = new Set();
  if (!content || typeof content !== "object") return ids;
  if (content.portrait_asset_id) ids.add(Number(content.portrait_asset_id));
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
  return {
    mode: preview ? "preview" : "published",
    content: preview ? draft : published,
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
    return {
      published,
      draft,
      has_unpublished_draft: Boolean(row.has_unpublished_draft),
      published_at: row.published_at ?? null,
      updated_at: row.updated_at ?? null,
    };
  }

  if (action === "public-content-asset") {
    const slot = String(b.slot || "");
    requireValue(slot === "portrait" || slot === "class_photo", 400, "invalid");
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
