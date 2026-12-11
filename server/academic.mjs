import { createHash } from "node:crypto";
import { PNG } from "pngjs";
import { Problem, requireValue, text } from "./accounts.mjs";
import { parseYouTubeId, youtubeEmbedUrl } from "./enrollment.mjs";
import { hasPaperBatchAccess } from "./papers.mjs";

const posId = (v) => {
  const n = Number(v);
  requireValue(Number.isSafeInteger(n) && n > 0);
  return n;
};

export const MONTH_COVER_MAP = [
  "/images/academic/months/01-january.jpg",
  "/images/academic/months/02-february.jpg",
  "/images/academic/months/03-march.jpg",
  "/images/academic/months/04-april.jpg",
  "/images/academic/months/05-may.jpg",
  "/images/academic/months/06-june.jpg",
  "/images/academic/months/07-july.jpg",
  "/images/academic/months/08-august.jpg",
  "/images/academic/months/09-september.jpg",
  "/images/academic/months/10-october.jpg",
  "/images/academic/months/11-november.jpg",
  "/images/academic/months/12-december.jpg",
];

export const ENROLLMENT_CATEGORIES = [
  {
    key: "2027-theory",
    course_type: "theory",
    exam_year: 2027,
    title_en: "2027 A/L THEORY",
    title_si: "2027 උසස් පෙළ සිද්ධාන්ත",
    subtitle_en: "Combined Mathematics Theory · Friday 5.00 p.m. – 9.00 p.m.",
    subtitle_si: "සංයුක්ත ගණිතය සිද්ධාන්ත · සිකුරාදා ප.ව. 5.00 – 9.00",
    cover_image: "/images/academic/cat-2027-theory.jpg",
    accent: "amber",
  },
  {
    key: "2028-theory",
    course_type: "theory",
    exam_year: 2028,
    title_en: "2028 A/L THEORY",
    title_si: "2028 උසස් පෙළ සිද්ධාන්ත",
    subtitle_en: "Combined Mathematics Theory · Sunday 4.00 p.m. – 8.00 p.m.",
    subtitle_si: "සංයුක්ත ගණිතය සිද්ධාන්ත · ඉරිදා ප.ව. 4.00 – 8.00",
    cover_image: "/images/academic/cat-2028-theory.jpg",
    accent: "blue",
  },
  {
    key: "2029-theory",
    course_type: "theory",
    exam_year: 2029,
    title_en: "2029 A/L THEORY",
    title_si: "2029 උසස් පෙළ සිද්ධාන්ත",
    subtitle_en: "Combined Mathematics Theory · Sunday 8.00 a.m. – 11.30 a.m.",
    subtitle_si: "සංයුක්ත ගණිතය සිද්ධාන්ත · ඉරිදා පෙ.ව. 8.00 – 11.30",
    cover_image: "/images/academic/cat-2029-theory.jpg",
    accent: "teal",
  },
  {
    key: "paper-classes",
    course_type: "paper",
    exam_year: null,
    title_en: "A/L PAPER CLASSES",
    title_si: "උසස් පෙළ ප්‍රශ්න පත්‍ර පන්ති",
    subtitle_en: "2027 & 2028 A/L Timed Paper Writing, Marking & Analytics",
    subtitle_si: "2027 සහ 2028 කාල සීමිත ප්‍රශ්න පත්‍ර ලිවීම සහ ලකුණු විශ්ලේෂණය",
    cover_image: "/images/academic/cat-paper-classes.jpg",
    accent: "royal",
  },
];

export function defaultMonthCover(monthNumber) {
  const idx = Number(monthNumber) - 1;
  if (idx >= 0 && idx < MONTH_COVER_MAP.length) return MONTH_COVER_MAP[idx];
  return MONTH_COVER_MAP[11];
}

export function safeUploadFile(base64, { maxBytes = 10 * 1024 * 1024, allowPdf = true, allowImages = true, filename = "upload" } = {}) {
  requireValue(typeof base64 === "string" && base64.length > 0 && base64.length <= Math.ceil(maxBytes * 1.45), 400, "file");
  const cleanB64 = base64.includes(",") ? base64.split(",").pop() || "" : base64;
  const buf = Buffer.from(cleanB64, "base64");
  requireValue(buf.length >= 16 && buf.length <= maxBytes, 400, "file");

  const isPng = buf.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"));
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPdf = buf.subarray(0, 5).toString("latin1") === "%PDF-";

  let out = buf;
  let mime = "";
  let ext = "";

  if (isPng && allowImages) {
    requireValue(buf.length >= 33 && buf.readUInt32BE(16) * buf.readUInt32BE(20) <= 16000000, 400, "image");
    try {
      out = PNG.sync.write(PNG.sync.read(buf));
    } catch {
      throw new Problem(400, "image");
    }
    mime = "image/png";
    ext = ".png";
  } else if (isJpeg && allowImages) {
    mime = "image/jpeg";
    ext = ".jpg";
  } else if (isPdf && allowPdf) {
    mime = "application/pdf";
    ext = ".pdf";
  } else {
    throw new Problem(400, "file");
  }

  const safeName = String(filename || "document")
    .replace(/[^\w.\- ()]/g, "_")
    .slice(0, 120);
  const finalName = safeName.includes(".") ? safeName : `${safeName}${ext}`;
  const sha256 = createHash("sha256").update(out).digest("hex");
  return { bytes: out, mime, filename: finalName, size: out.length, sha256 };
}

export async function notifyAccount(sql, recipientId, title, body, link = "", kind = "notice") {
  try {
    await sql`
      insert into notification(recipient, kind, title, body, link)
      values(${recipientId}, ${kind}, ${String(title).slice(0, 160)}, ${String(body).slice(0, 500)}, ${String(link).slice(0, 200)})
    `;
  } catch {
    // Non-blocking notification insert
  }
}

export async function notifyAdmins(sql, title, body, link = "/admin") {
  try {
    const admins = await sql`select id from account where role in ('owner', 'admin') and verified`;
    for (const adm of admins) {
      await notifyAccount(sql, adm.id, title, body, link, "admin_alert");
    }
  } catch {
    // Non-blocking
  }
}

export async function hasMonthClassAccess(sql, userId, monthId, isAdmin = false) {
  if (isAdmin) return true;
  const rows = await sql`
    select 1
    from access_grant g
    join month m on m.id = g.month
    where g.student = ${userId}
      and g.month = ${monthId}
      and not g.revoked
      and (now() at time zone 'Asia/Colombo')::date between m.starts and COALESCE(g.extended_until, m.ends)
    limit 1
  `;
  return rows.length > 0;
}

export async function getColomboToday(sql) {
  const [row] = await sql`
    select
      (now() at time zone 'Asia/Colombo')::date::text as today,
      extract(year from (now() at time zone 'Asia/Colombo'))::int as year,
      extract(month from (now() at time zone 'Asia/Colombo'))::int as month
  `;
  return {
    today: row.today,
    year: Number(row.year),
    month: Number(row.month),
  };
}

function inferCategoryKey(m) {
  if (m.category_key) return m.category_key;
  const textAll = `${m.batch_name || ""} ${m.course_name || ""} ${m.name || ""}`.toLowerCase();
  const yr = m.exam_year || (textAll.includes("2029") ? 2029 : textAll.includes("2028") ? 2028 : 2027);
  if (m.course_type === "paper" || textAll.includes("paper")) return `${yr}-paper`;
  return `${yr}-theory`;
}

export async function academicAction(sql, action, b, user) {
  const isAdmin = ["owner", "admin"].includes(user.role);

  // =========================================================================
  // 1. ENROLLMENTS CATALOG, 3-STEP PAYMENT SUBMIT & ADMIN REVIEW
  // =========================================================================
  if (action === "enrollment-catalog") {
    const colombo = await getColomboToday(sql);
    const [bank] = await sql`select * from academy_bank_config where id = true`;
    const [acct] = await sql`select id, login, name, batch_label, exam_year from account where id = ${user.id}`;

    const rawMonths = await sql`
      select
        m.id, m.course, m.name, m.price, m.instructions,
        m.starts::text as starts, m.ends::text as ends,
        m.category_key, m.exam_year, m.calendar_year, m.month_number,
        m.course_type, m.linked_paper_batch, m.cover_image_url,
        m.schedule_summary, m.enrollment_open, m.published, m.is_synthetic,
        c.name as course_name, b.name as batch_name,
        (select count(*)::int from lesson l where l.month = m.id) as lesson_count,
        (select count(*)::int from class_resource cr where cr.month = m.id) as resource_count
      from month m
      join course c on c.id = m.course
      join batch b on b.id = c.batch
      where m.published = true and m.is_synthetic = false
      order by COALESCE(m.calendar_year, extract(year from m.starts)::int) asc,
               COALESCE(m.month_number, extract(month from m.starts)::int) asc,
               m.starts asc, m.id asc
    `;

    const myEnrollments = isAdmin
      ? []
      : await sql`
          select
            e.id, e.month, e.status, e.note, e.amount, e.amount_paid,
            e.payment_date::text as payment_date, e.payment_method, e.bank_reference,
            e.depositor_name, e.student_note, e.reference_code,
            e.slip_mime, e.slip_filename, e.reviewed, e.created_at,
            g.revoked as grant_revoked, g.extended_until::text as extended_until
          from enrollment e
          left join access_grant g on g.student = e.student and g.month = e.month
          where e.student = ${user.id}
          order by e.id desc
        `;
    const enrByMonth = new Map(myEnrollments.map((r) => [Number(r.month), r]));

    const myGrants = isAdmin
      ? []
      : await sql`
          select month, revoked, extended_until::text as extended_until
          from access_grant
          where student = ${user.id}
        `;
    const grantByMonth = new Map(myGrants.map((g) => [Number(g.month), g]));

    const paperBatches = await sql`
      select id, exam_year, class_name, title, cover_image_url, active_window, access_mode
      from paper_batch
      where published = true and is_synthetic = false
      order by exam_year asc, id asc
    `;

    const offerings = rawMonths.map((m) => {
      const catKey = inferCategoryKey(m);
      const calYear = Number(m.calendar_year || m.starts.slice(0, 4));
      const mNum = Number(m.month_number || m.starts.slice(5, 7));
      const examYr = Number(m.exam_year || (catKey.startsWith("2029") ? 2029 : catKey.startsWith("2028") ? 2028 : 2027));
      const enr = enrByMonth.get(Number(m.id)) || null;
      const grant = grantByMonth.get(Number(m.id)) || null;
      const effectiveEnd = grant?.extended_until || m.ends;
      const isExpired = effectiveEnd < colombo.today;
      const isUpcoming = m.starts > colombo.today && (calYear > colombo.year || (calYear === colombo.year && mNum > colombo.month));
      const isCurrentMonth = calYear === colombo.year && mNum === colombo.month;

      let state = "available";
      if (grant && !grant.revoked && !isExpired) {
        state = "approved";
      } else if (enr) {
        if (enr.status === "approved" && (grant?.revoked || isExpired)) {
          state = grant?.revoked ? "revoked" : "expired";
        } else {
          state = enr.status; // pending | requested | more_info | rejected | revoked | approved
        }
      } else if (isExpired) {
        state = "expired";
      } else if (!m.enrollment_open) {
        state = "closed";
      } else if (isUpcoming) {
        state = "upcoming";
      }

      return {
        id: Number(m.id),
        course: Number(m.course),
        category_key: catKey,
        course_type: m.course_type || (catKey.includes("paper") ? "paper" : "theory"),
        exam_year: examYr,
        calendar_year: calYear,
        month_number: mNum,
        name: m.name,
        course_name: m.course_name,
        batch_name: m.batch_name,
        price: Number(m.price),
        instructions: m.instructions,
        schedule_summary: m.schedule_summary || "",
        starts: m.starts,
        ends: effectiveEnd,
        enrollment_open: Boolean(m.enrollment_open),
        linked_paper_batch: m.linked_paper_batch ? Number(m.linked_paper_batch) : null,
        cover_image: m.cover_image_url || defaultMonthCover(mNum),
        lesson_count: Number(m.lesson_count || 0),
        resource_count: Number(m.resource_count || 0),
        is_current_month: isCurrentMonth,
        state,
        enrollment: enr
          ? {
              id: Number(enr.id),
              status: enr.status,
              note: enr.note || "",
              reference_code: enr.reference_code || `ENR-${enr.id}`,
              amount_paid: enr.amount_paid !== null ? Number(enr.amount_paid) : Number(enr.amount),
              payment_date: enr.payment_date || null,
              payment_method: enr.payment_method || "bank_transfer",
              bank_reference: enr.bank_reference || "",
              depositor_name: enr.depositor_name || "",
              student_note: enr.student_note || "",
              slip_mime: enr.slip_mime || "image/png",
              slip_filename: enr.slip_filename || "receipt.png",
              reviewed: enr.reviewed,
              created_at: enr.created_at,
            }
          : null,
      };
    });

    const categories = ENROLLMENT_CATEGORIES.map((cat) => {
      const matching =
        cat.key === "paper-classes"
          ? offerings.filter((o) => o.course_type === "paper")
          : offerings.filter((o) => o.category_key === cat.key);
      const openCount = matching.filter((o) => o.state === "available" || o.state === "upcoming").length;
      const approvedCount = matching.filter((o) => o.state === "approved").length;
      return {
        ...cat,
        offering_count: matching.length,
        open_count: openCount,
        approved_count: approvedCount,
      };
    });

    return {
      colombo,
      student: {
        id: String(acct.id),
        login: acct.login,
        name: acct.name,
        batch_label: acct.batch_label || (acct.exam_year ? `${acct.exam_year} A/L` : ""),
      },
      bank: bank || {
        bank_name: "Bank of Ceylon (BOC)",
        account_holder: "Integral Academy — Yasandu Kethmika",
        account_number: "0089-4512-7731",
        branch: "Maharagama Branch",
        instructions_en: "Include your Permanent Student ID as the payment remark.",
        instructions_si: "ගෙවීම් සටහන ලෙස ඔබගේ ශිෂ්‍ය අංකය සඳහන් කරන්න.",
      },
      categories,
      paper_batches: paperBatches.map((pb) => ({
        id: Number(pb.id),
        exam_year: Number(pb.exam_year),
        class_name: pb.class_name,
        title: pb.title,
        category_key: `${pb.exam_year}-paper`,
        cover_image:
          pb.cover_image_url ||
          (Number(pb.exam_year) === 2028
            ? "/images/academic/paper-batch-2028.jpg"
            : "/images/academic/paper-batch-2027.jpg"),
        active_window: pb.active_window,
        access_mode: pb.access_mode || "batch",
      })),
      offerings,
    };
  }

  if (action === "enrollment-submit" || action === "enrollment-replace") {
    requireValue(!isAdmin, 403, "denied");
    const upload = safeUploadFile(b.receipt_data || b.image, {
      maxBytes: 6 * 1024 * 1024,
      allowPdf: true,
      allowImages: true,
      filename: b.receipt_filename || "receipt",
    });

    const paymentDate = b.payment_date ? text(b.payment_date, 10) : null;
    if (paymentDate) requireValue(/^\d{4}-\d{2}-\d{2}$/.test(paymentDate), 400, "date");
    const paymentMethod = ["bank_transfer", "bank_deposit", "online_banking", "cdm"].includes(b.payment_method)
      ? b.payment_method
      : "bank_transfer";
    const bankRef = typeof b.bank_reference === "string" ? b.bank_reference.trim().slice(0, 100) : "";
    const depositorName = typeof b.depositor_name === "string" ? b.depositor_name.trim().slice(0, 120) : user.name;
    const studentNote = typeof b.student_note === "string" ? b.student_note.trim().slice(0, 400) : "";
    const clientReqId = typeof b.client_request_id === "string" ? b.client_request_id.trim().slice(0, 80) : null;

    return sql.begin(async (tx) => {
      if (action === "enrollment-submit") {
        const monthId = posId(b.month);
        // Idempotent duplicate click check
        if (clientReqId) {
          const [dup] = await tx`
            select id, reference_code, status from enrollment
            where student = ${user.id} and client_request_id = ${clientReqId}
          `;
          if (dup) {
            return { ok: true, id: Number(dup.id), reference_code: dup.reference_code, status: dup.status, deduplicated: true };
          }
        }
        const [m] = await tx`
          select id, name, price, instructions, enrollment_open, published,
                 (ends >= (now() at time zone 'Asia/Colombo')::date) as available
          from month
          where id = ${monthId}
        `;
        requireValue(m && m.published, 404, "missing");
        requireValue(m.available && m.enrollment_open, 409, "closed");

        const amountPaid = b.amount_paid !== undefined && b.amount_paid !== "" ? Number(b.amount_paid) : Number(m.price);
        requireValue(Number.isInteger(amountPaid) && amountPaid >= 0 && amountPaid <= 10000000, 400, "amount");

        // Flag if identical receipt hash already exists for another enrollment
        const dupReceipts = await tx`
          select id from enrollment where slip_sha256 = ${upload.sha256} and slip_sha256 <> '' limit 1
        `;
        const duplicateFlag = dupReceipts.length > 0;

        // Allow re-submitting if previous was rejected
        const [existing] = await tx`select id, status from enrollment where student = ${user.id} and month = ${monthId} for update`;
        let row;
        if (existing) {
          requireValue(["rejected", "requested", "more_info"].includes(existing.status), 409, "conflict");
          [row] = await tx`
            update enrollment
            set
              amount = ${m.price},
              amount_paid = ${amountPaid},
              instructions = ${m.instructions},
              slip = ${upload.bytes},
              slip_mime = ${upload.mime},
              slip_filename = ${upload.filename},
              slip_sha256 = ${upload.sha256},
              payment_date = ${paymentDate},
              payment_method = ${paymentMethod},
              bank_reference = ${bankRef},
              depositor_name = ${depositorName},
              student_note = ${studentNote},
              status = 'pending',
              note = ${duplicateFlag ? "[Flagged: matching receipt hash found — verify manually]" : ""},
              reviewed = null,
              reviewer = null
            where id = ${existing.id}
            returning id, reference_code, status
          `;
        } else {
          [row] = await tx`
            insert into enrollment(
              student, month, amount, amount_paid, instructions,
              slip, slip_mime, slip_filename, slip_sha256,
              payment_date, payment_method, bank_reference, depositor_name, student_note,
              status, note, client_request_id
            )
            values(
              ${user.id}, ${monthId}, ${m.price}, ${amountPaid}, ${m.instructions},
              ${upload.bytes}, ${upload.mime}, ${upload.filename}, ${upload.sha256},
              ${paymentDate}, ${paymentMethod}, ${bankRef}, ${depositorName}, ${studentNote},
              'pending', ${duplicateFlag ? "[Flagged: matching receipt hash found — verify manually]" : ""}, ${clientReqId}
            )
            returning id, status
          `;
          const refCode = `ENR-${new Date().getFullYear()}-${String(row.id).padStart(5, "0")}`;
          await tx`update enrollment set reference_code = ${refCode} where id = ${row.id}`;
          row.reference_code = refCode;
        }
        await tx`
          insert into review_history(enrollment, actor, action, note)
          values(${row.id}, ${user.id}, 'enroll', ${duplicateFlag ? "duplicate_hash_flagged" : bankRef})
        `;
        await notifyAdmins(
          tx,
          `New enrollment: ${user.name} (${m.name})`,
          `Reference ${row.reference_code} · LKR ${amountPaid}${duplicateFlag ? " · Duplicate receipt hash flagged for manual review." : ""}`,
          "/admin",
        );
        await notifyAccount(
          tx,
          user.id,
          `Enrollment submitted (${row.reference_code})`,
          `Your payment receipt for ${m.name} is pending administrator review.`,
          "/enrollments",
          "enrollment",
        );
        return {
          ok: true,
          id: Number(row.id),
          reference_code: row.reference_code || `ENR-${row.id}`,
          status: row.status,
          duplicate_flagged: duplicateFlag,
        };
      } else {
        // enrollment-replace
        const enrId = posId(b.id);
        const [existing] = await tx`
          select e.id, e.month, e.status, e.reference_code, m.name as month_name,
                 (m.ends >= (now() at time zone 'Asia/Colombo')::date) as available
          from enrollment e
          join month m on m.id = e.month
          where e.id = ${enrId} and e.student = ${user.id}
          for update of e
        `;
        requireValue(existing, 404, "missing");
        requireValue(["requested", "more_info", "rejected"].includes(existing.status) && existing.available, 409, "conflict");
        const dupReceipts = await tx`
          select id from enrollment where slip_sha256 = ${upload.sha256} and slip_sha256 <> '' and id <> ${enrId} limit 1
        `;
        const duplicateFlag = dupReceipts.length > 0;
        await tx`
          update enrollment
          set
            slip = ${upload.bytes},
            slip_mime = ${upload.mime},
            slip_filename = ${upload.filename},
            slip_sha256 = ${upload.sha256},
            payment_date = COALESCE(${paymentDate}, payment_date),
            bank_reference = COALESCE(NULLIF(${bankRef}, ''), bank_reference),
            depositor_name = COALESCE(NULLIF(${depositorName}, ''), depositor_name),
            student_note = COALESCE(NULLIF(${studentNote}, ''), student_note),
            status = 'pending',
            note = ${duplicateFlag ? "[Flagged: matching receipt hash found — verify manually]" : ""}
          where id = ${enrId}
        `;
        await tx`
          insert into review_history(enrollment, actor, action, note)
          values(${enrId}, ${user.id}, 'replace', ${studentNote || bankRef})
        `;
        await notifyAdmins(
          tx,
          `Replacement receipt uploaded: ${user.name}`,
          `Updated receipt for ${existing.month_name} (${existing.reference_code || `ENR-${enrId}`}) is ready for review.`,
          "/admin",
        );
        return { ok: true, id: enrId, reference_code: existing.reference_code || `ENR-${enrId}`, status: "pending" };
      }
    });
  }

  // =========================================================================
  // 2. MY CLASSES & MONTHLY CLASSROOM (8 TABS)
  // =========================================================================
  if (action === "my-classes") {
    requireValue(!isAdmin, 403, "denied");
    const colombo = await getColomboToday(sql);
    const rows = await sql`
      select
        m.id, m.name, m.starts::text as starts, m.ends::text as ends,
        m.category_key, m.exam_year, m.calendar_year, m.month_number,
        m.course_type, m.cover_image_url, m.schedule_summary,
        c.name as course_name, b.name as batch_name,
        g.revoked, g.extended_until::text as extended_until,
        (select count(*)::int from lesson l where l.month = m.id) as total_lessons,
        (select count(*)::int from lesson l join lesson_progress lp on lp.lesson = l.id and lp.student = ${user.id} where l.month = m.id and lp.completed = true) as completed_lessons,
        (select l.title from lesson l join lesson_progress lp on lp.lesson = l.id and lp.student = ${user.id} where l.month = m.id order by lp.last_accessed_at desc limit 1) as last_lesson_title,
        (select l.id from lesson l join lesson_progress lp on lp.lesson = l.id and lp.student = ${user.id} where l.month = m.id order by lp.last_accessed_at desc limit 1) as last_lesson_id
      from access_grant g
      join month m on m.id = g.month
      join course c on c.id = m.course
      join batch b on b.id = c.batch
      where g.student = ${user.id} and not g.revoked
      order by COALESCE(m.calendar_year, extract(year from m.starts)::int) desc,
               COALESCE(m.month_number, extract(month from m.starts)::int) desc,
               m.id desc
    `;

    return {
      colombo,
      classes: rows.map((r) => {
        const effectiveEnd = r.extended_until || r.ends;
        const expired = effectiveEnd < colombo.today;
        const total = Number(r.total_lessons || 0);
        const completed = Number(r.completed_lessons || 0);
        const progressPct = total > 0 ? Math.round((completed / total) * 100) : 0;
        const status = expired ? "expired" : total > 0 && completed >= total ? "completed" : "active";
        const mNum = Number(r.month_number || r.starts.slice(5, 7));
        const calYr = Number(r.calendar_year || r.starts.slice(0, 4));
        const examYr = Number(r.exam_year || (String(r.batch_name).includes("2029") ? 2029 : String(r.batch_name).includes("2028") ? 2028 : 2027));
        return {
          id: Number(r.id),
          name: r.name,
          course_name: r.course_name,
          batch_name: r.batch_name,
          course_type: r.course_type || "theory",
          exam_year: examYr,
          calendar_year: calYr,
          month_number: mNum,
          cover_image: r.cover_image_url || defaultMonthCover(mNum),
          schedule_summary: r.schedule_summary || "",
          starts: r.starts,
          ends: effectiveEnd,
          total_lessons: total,
          completed_lessons: completed,
          progress_pct: progressPct,
          last_lesson_id: r.last_lesson_id ? Number(r.last_lesson_id) : null,
          last_lesson_title: r.last_lesson_title || "",
          status,
        };
      }),
    };
  }

  if (action === "classroom-data") {
    const monthId = posId(b.month);
    const allowed = await hasMonthClassAccess(sql, user.id, monthId, isAdmin);
    requireValue(allowed, 403, "denied");

    const [m] = await sql`
      select
        m.id, m.name, m.starts::text as starts, m.ends::text as ends,
        m.exam_year, m.calendar_year, m.month_number, m.course_type,
        m.cover_image_url, m.schedule_summary, m.linked_paper_batch,
        c.name as course_name, b.name as batch_name
      from month m
      join course c on c.id = m.course
      join batch b on b.id = c.batch
      where m.id = ${monthId}
    `;
    requireValue(m, 404, "missing");

    const lessons = await sql`
      select
        l.id, l.title, l.body, l.video_url,
        coalesce(lp.watched_seconds, 0)::int as watched_seconds,
        coalesce(lp.duration_seconds, 0)::int as duration_seconds,
        coalesce(lp.completed, false) as completed,
        lp.last_accessed_at
      from lesson l
      left join lesson_progress lp on lp.lesson = l.id and lp.student = ${user.id}
      where l.month = ${monthId}
      order by l.id asc
    `;

    const resources = await sql`
      select id, kind, title, topic, description, file_mime, file_filename, file_size, page_count, allow_download, created_at
      from class_resource
      where month = ${monthId}
      order by id desc
    `;

    const liveClasses = await sql`
      select id, title, description, starts_at, duration_minutes, platform, meeting_url, joining_instructions, recording_url, created_at
      from live_class
      where month = ${monthId}
      order by starts_at desc
    `;

    const forumPosts = await sql`
      select
        p.id, p.author, p.title, p.body, p.topic, p.pinned, p.closed, p.accepted_reply_id,
        (p.media_bytes is not null) as has_media, p.created_at,
        a.name as author_name, a.username as author_username, a.role as author_role,
        (a.avatar_bytes is not null) as author_has_avatar,
        (select count(*)::int from class_forum_reaction r where r.post_id = p.id and r.kind = 'like') as like_count,
        exists(select 1 from class_forum_reaction r where r.post_id = p.id and r.account = ${user.id} and r.kind = 'like') as liked,
        exists(select 1 from class_forum_reaction r where r.post_id = p.id and r.account = ${user.id} and r.kind = 'bookmark') as bookmarked
      from class_forum_post p
      join account a on a.id = p.author
      where p.month = ${monthId} and p.status = 'published'
      order by p.pinned desc, p.created_at desc
      limit 80
    `;

    const postIds = forumPosts.map((p) => p.id);
    const forumReplies = postIds.length
      ? await sql`
          select
            r.id, r.post_id, r.author, r.body, r.endorsed, r.accepted, r.created_at,
            a.name as author_name, a.role as author_role
          from class_forum_reply r
          join account a on a.id = r.author
          where r.post_id = any(${postIds})
          order by r.accepted desc, r.endorsed desc, r.id asc
        `
      : [];
    const repliesByPost = new Map();
    for (const rep of forumReplies) {
      const list = repliesByPost.get(rep.post_id) || [];
      list.push(rep);
      repliesByPost.set(rep.post_id, list);
    }

    const announcements = await sql`
      select ca.id, ca.title, ca.body, ca.pinned, ca.created_at, a.name as author_name
      from class_announcement ca
      left join account a on a.id = ca.author
      where ca.month = ${monthId}
      order by ca.pinned desc, ca.created_at desc
      limit 30
    `;

    const classQuizzes = await sql`
      select id, title, topic, difficulty, max_marks, duration_minutes, opens_at, closes_at, manual_start, teacher_started, password_required
      from quiz
      where month = ${monthId} and published = true and not archived
      order by id desc
    `;

    const classAssignments = await sql`
      select id, title, topic, deadline_at, max_marks, allow_late, allow_resubmit
      from assignment
      where month = ${monthId} and published = true
      order by deadline_at asc nulls last, id desc
    `;

    const mNum = Number(m.month_number || m.starts.slice(5, 7));
    const completedCount = lessons.filter((l) => l.completed).length;
    const progressPct = lessons.length ? Math.round((completedCount / lessons.length) * 100) : 0;

    return {
      classroom: {
        id: Number(m.id),
        name: m.name,
        course_name: m.course_name,
        batch_name: m.batch_name,
        course_type: m.course_type || "theory",
        exam_year: Number(m.exam_year || 2027),
        calendar_year: Number(m.calendar_year || m.starts.slice(0, 4)),
        month_number: mNum,
        starts: m.starts,
        ends: m.ends,
        schedule_summary: m.schedule_summary || "",
        cover_image: m.cover_image_url || defaultMonthCover(mNum),
        progress_pct: progressPct,
        completed_lessons: completedCount,
        total_lessons: lessons.length,
      },
      lessons: lessons.map((l) => {
        const videoId = l.video_url ? parseYouTubeId(l.video_url) : "";
        return {
          id: Number(l.id),
          title: l.title,
          body: l.body,
          video_id: videoId,
          embed_url: youtubeEmbedUrl(videoId),
          thumbnail_url: videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : "",
          watched_seconds: Number(l.watched_seconds || 0),
          duration_seconds: Number(l.duration_seconds || 0),
          completed: Boolean(l.completed),
          last_accessed_at: l.last_accessed_at,
        };
      }),
      tutes: resources.filter((r) => r.kind === "tute"),
      notes: resources.filter((r) => r.kind === "note"),
      live_classes: liveClasses.map((lc) => {
        const ytId = lc.platform === "youtube" && lc.meeting_url ? (() => { try { return parseYouTubeId(lc.meeting_url); } catch { return ""; } })() : "";
        const recId = lc.recording_url ? (() => { try { return parseYouTubeId(lc.recording_url); } catch { return ""; } })() : "";
        return {
          ...lc,
          id: Number(lc.id),
          duration_minutes: Number(lc.duration_minutes),
          youtube_embed_id: ytId,
          recording_embed_id: recId,
        };
      }),
      forum: forumPosts.map((p) => ({
        ...p,
        id: Number(p.id),
        author: String(p.author),
        replies: repliesByPost.get(p.id) || [],
      })),
      announcements,
      quizzes: classQuizzes.map((q) => ({ ...q, id: Number(q.id), max_marks: Number(q.max_marks) })),
      assignments: classAssignments.map((a) => ({ ...a, id: Number(a.id), max_marks: Number(a.max_marks) })),
    };
  }

  if (action === "lesson-progress-save") {
    const lessonId = posId(b.lesson);
    const [l] = await sql`select id, month from lesson where id = ${lessonId}`;
    requireValue(l, 404, "missing");
    requireValue(await hasMonthClassAccess(sql, user.id, l.month, isAdmin), 403, "denied");
    const watched = Math.max(0, Math.min(86400, Math.round(Number(b.watched_seconds || 0))));
    const dur = Math.max(0, Math.min(86400, Math.round(Number(b.duration_seconds || 0))));
    const completed = Boolean(b.completed);
    await sql`
      insert into lesson_progress(student, lesson, watched_seconds, duration_seconds, completed, last_accessed_at)
      values(${user.id}, ${lessonId}, ${watched}, ${dur}, ${completed}, now())
      on conflict (student, lesson) do update set
        watched_seconds = greatest(lesson_progress.watched_seconds, excluded.watched_seconds),
        duration_seconds = greatest(lesson_progress.duration_seconds, excluded.duration_seconds),
        completed = lesson_progress.completed or excluded.completed,
        last_accessed_at = now()
    `;
    return { ok: true };
  }

  if (action === "class-forum-post-create") {
    const monthId = posId(b.month);
    requireValue(await hasMonthClassAccess(sql, user.id, monthId, isAdmin), 403, "denied");
    const title = text(b.title, 180);
    const body = text(b.body, 5000);
    const topic = typeof b.topic === "string" ? b.topic.trim().slice(0, 80) : "";
    let mediaBytes = null;
    let mediaMime = "";
    if (b.image) {
      const img = safeUploadFile(b.image, { maxBytes: 4 * 1024 * 1024, allowPdf: false, allowImages: true, filename: "diagram.png" });
      mediaBytes = img.bytes;
      mediaMime = img.mime;
    }
    const [created] = await sql`
      insert into class_forum_post(month, author, title, body, topic, media_bytes, media_mime)
      values(${monthId}, ${user.id}, ${title}, ${body}, ${topic}, ${mediaBytes}, ${mediaMime})
      returning id
    `;
    return { ok: true, id: Number(created.id) };
  }

  if (action === "class-forum-reply-create") {
    const postId = posId(b.post_id);
    const [p] = await sql`select id, month, closed from class_forum_post where id = ${postId} and status = 'published'`;
    requireValue(p, 404, "missing");
    requireValue(!p.closed || isAdmin, 409, "closed");
    requireValue(await hasMonthClassAccess(sql, user.id, p.month, isAdmin), 403, "denied");
    const body = text(b.body, 4000);
    const [created] = await sql`
      insert into class_forum_reply(post_id, author, body)
      values(${postId}, ${user.id}, ${body})
      returning id
    `;
    return { ok: true, id: Number(created.id) };
  }

  if (action === "class-forum-react") {
    const postId = posId(b.post_id);
    const kind = b.kind === "bookmark" ? "bookmark" : "like";
    const [p] = await sql`select id, month from class_forum_post where id = ${postId} and status = 'published'`;
    requireValue(p, 404, "missing");
    requireValue(await hasMonthClassAccess(sql, user.id, p.month, isAdmin), 403, "denied");
    const existing = await sql`
      delete from class_forum_reaction where post_id = ${postId} and account = ${user.id} and kind = ${kind} returning post_id
    `;
    if (!existing.length) {
      await sql`
        insert into class_forum_reaction(post_id, account, kind) values(${postId}, ${user.id}, ${kind}) on conflict do nothing
      `;
      return { ok: true, active: true };
    }
    return { ok: true, active: false };
  }

  // =========================================================================
  // 3. PAPERS HIERARCHY & BOOKMARKING
  // =========================================================================
  if (action === "papers-overview") {
    const batches = await sql`
      select
        pb.id, pb.exam_year, pb.class_name, pb.title, pb.bundled_month,
        pb.active_window, pb.cover_image_url, pb.access_mode,
        m.name as bundled_month_name,
        pba.status as request_status, pba.note as request_note, pba.reviewed,
        exists(
          select 1 from access_grant g
          join month bm on bm.id = g.month
          where (
            (pb.bundled_month is not null and g.month = pb.bundled_month)
            or bm.linked_paper_batch = pb.id
          )
            and g.student = ${user.id}
            and not g.revoked
            and (now() at time zone 'Asia/Colombo')::date between bm.starts and COALESCE(g.extended_until, bm.ends)
        ) as enrolled_paper_active
      from paper_batch pb
      left join month m on m.id = pb.bundled_month
      left join paper_batch_access pba on pba.paper_batch = pb.id and pba.student = ${user.id}
      where pb.published = true and pb.is_synthetic = false
      order by pb.exam_year asc, pb.id asc
    `;

    const accessMap = new Map();
    for (const row of batches) {
      const granted = isAdmin || row.request_status === "approved" || Boolean(row.enrolled_paper_active);
      accessMap.set(Number(row.id), granted);
    }

    const grantedMonthsRows = await sql`
      select g.month from access_grant g
      join month m on m.id = g.month
      where g.student = ${user.id} and not g.revoked
        and (now() at time zone 'Asia/Colombo')::date between m.starts and COALESCE(g.extended_until, m.ends)
    `;
    const grantedMonths = new Set(grantedMonthsRows.map((r) => Number(r.month)));

    const rawPapers = await sql`
      select
        p.id, p.paper_batch, p.paper_number, p.paper_type, p.title, p.topic,
        p.assessment_window, p.max_marks, p.duration_minutes, p.allow_download,
        p.included_month, p.paper_release_at, (p.paper_release_at <= now()) as paper_released,
        (p.scheme_pdf is not null) as scheme_uploaded, p.scheme_release_at,
        (p.scheme_pdf is not null and p.scheme_release_at is not null and p.scheme_release_at <= now()) as scheme_released,
        pb.title as batch_title, pb.exam_year, pb.class_name, pb.access_mode,
        pm.status as mark_status, pm.score as mark_score,
        exists(select 1 from paper_bookmark bmk where bmk.student = ${user.id} and bmk.paper = p.id) as bookmarked
      from paper p
      join paper_batch pb on pb.id = p.paper_batch
      left join paper_mark pm on pm.paper = p.id and pm.student = ${user.id}
      where pb.published = true and pb.is_synthetic = false
      order by p.paper_batch asc, COALESCE(p.paper_number, p.id) asc, p.id asc
    `;

    const papers = rawPapers.map((p) => {
      const batchApproved = accessMap.get(Number(p.paper_batch)) === true;
      const monthlyRestricted = p.access_mode === "monthly" && p.included_month && !isAdmin;
      const approved = monthlyRestricted ? batchApproved && grantedMonths.has(Number(p.included_month)) : batchApproved;
      const paper_status = !approved ? "awaiting_approval" : p.paper_released ? "available" : "upcoming";
      const scheme_status = !p.scheme_uploaded
        ? "none"
        : !approved
          ? "awaiting_approval"
          : p.scheme_released
            ? "available"
            : "upcoming";
      const num = Number(p.paper_number || p.id);
      return {
        id: Number(p.id),
        paper_batch: Number(p.paper_batch),
        batch_title: p.batch_title,
        exam_year: Number(p.exam_year),
        class_name: p.class_name,
        paper_number: num,
        paper_number_label: num < 10 ? `0${num}` : String(num),
        paper_type: p.paper_type || "Combined Mathematics",
        title: p.title,
        topic: p.topic || "",
        assessment_window: p.assessment_window,
        max_marks: Number(p.max_marks),
        duration_minutes: Number(p.duration_minutes || 190),
        allow_download: Boolean(p.allow_download),
        paper_release_at: p.paper_release_at,
        paper_status,
        scheme_uploaded: Boolean(p.scheme_uploaded),
        scheme_release_at: p.scheme_release_at,
        scheme_status,
        bookmarked: Boolean(p.bookmarked),
        mark_status: p.mark_status || null,
        mark_score: p.mark_score !== null && p.mark_score !== undefined ? Number(p.mark_score) : null,
      };
    });

    const paperCountByBatch = new Map();
    for (const p of papers) {
      paperCountByBatch.set(p.paper_batch, (paperCountByBatch.get(p.paper_batch) || 0) + 1);
    }

    return {
      batches: batches.map((row) => {
        const status =
          isAdmin || row.request_status === "approved"
            ? "approved"
            : row.enrolled_paper_active
              ? "bundled"
              : row.request_status || "none";
        return {
          id: Number(row.id),
          exam_year: Number(row.exam_year),
          class_name: row.class_name,
          title: row.title,
          category_key: `${row.exam_year}-paper`,
          cover_image:
            row.cover_image_url ||
            (Number(row.exam_year) === 2028
              ? "/images/academic/paper-batch-2028.jpg"
              : "/images/academic/paper-batch-2027.jpg"),
          bundled_month: row.bundled_month ? Number(row.bundled_month) : null,
          bundled_month_name: row.bundled_month_name || null,
          active_window: row.active_window,
          access_mode: row.access_mode || "batch",
          paper_count: paperCountByBatch.get(Number(row.id)) || 0,
          status,
          note: row.request_note || "",
          reviewed: row.reviewed,
        };
      }),
      papers,
    };
  }

  if (action === "paper-bookmark-toggle") {
    const paperId = posId(b.paper);
    const [p] = await sql`select id, paper_batch from paper where id = ${paperId}`;
    requireValue(p, 404, "missing");
    requireValue(isAdmin || (await hasPaperBatchAccess(sql, user.id, p.paper_batch)), 403, "denied");
    const del = await sql`delete from paper_bookmark where student = ${user.id} and paper = ${paperId} returning paper`;
    if (del.length) return { ok: true, bookmarked: false };
    await sql`insert into paper_bookmark(student, paper) values(${user.id}, ${paperId}) on conflict do nothing`;
    return { ok: true, bookmarked: true };
  }

  // =========================================================================
  // 4. ADMIN ACADEMIC MANAGEMENT CONTROLS
  // =========================================================================
  requireValue(isAdmin, 403, "denied");

  if (action === "bank-config-save") {
    await sql`
      update academy_bank_config
      set
        bank_name = ${text(b.bank_name, 120)},
        account_holder = ${text(b.account_holder, 140)},
        account_number = ${text(b.account_number, 60)},
        branch = ${text(b.branch, 120)},
        instructions_en = ${text(b.instructions_en, 800)},
        instructions_si = ${text(b.instructions_si, 800)},
        updated_at = now()
      where id = true
    `;
    return { ok: true };
  }

  if (action === "month-save") {
    const courseId = posId(b.course);
    const name = text(b.name, 120);
    const price = Number(b.price);
    requireValue(Number.isInteger(price) && price >= 0 && price <= 10000000);
    const starts = text(b.starts, 10);
    const ends = text(b.ends, 10);
    const instructions = typeof b.instructions === "string" ? b.instructions.trim().slice(0, 1000) : "";
    const catKey = typeof b.category_key === "string" ? b.category_key.trim().slice(0, 40) : "";
    const examYr = b.exam_year ? Number(b.exam_year) : null;
    const calYr = b.calendar_year ? Number(b.calendar_year) : Number(starts.slice(0, 4));
    const mNum = b.month_number ? Number(b.month_number) : Number(starts.slice(5, 7));
    const courseType = b.course_type === "paper" ? "paper" : "theory";
    const linkedPb = b.linked_paper_batch ? posId(b.linked_paper_batch) : null;
    const coverUrl = typeof b.cover_image_url === "string" ? b.cover_image_url.trim().slice(0, 300) : "";
    const scheduleSummary = typeof b.schedule_summary === "string" ? b.schedule_summary.trim().slice(0, 200) : "";
    const open = b.enrollment_open !== false;
    const pub = b.published !== false;

    if (b.id) {
      const mId = posId(b.id);
      await sql`
        update month
        set course = ${courseId}, name = ${name}, price = ${price}, instructions = ${instructions},
            starts = ${starts}, ends = ${ends}, category_key = ${catKey}, exam_year = ${examYr},
            calendar_year = ${calYr}, month_number = ${mNum}, course_type = ${courseType},
            linked_paper_batch = ${linkedPb}, cover_image_url = ${coverUrl},
            schedule_summary = ${scheduleSummary}, enrollment_open = ${open}, published = ${pub},
            is_synthetic = false
        where id = ${mId}
      `;
      return { ok: true, id: mId };
    }
    const [ins] = await sql`
      insert into month(
        course, name, price, instructions, starts, ends,
        category_key, exam_year, calendar_year, month_number,
        course_type, linked_paper_batch, cover_image_url, schedule_summary,
        enrollment_open, published, is_synthetic
      )
      values(
        ${courseId}, ${name}, ${price}, ${instructions}, ${starts}, ${ends},
        ${catKey}, ${examYr}, ${calYr}, ${mNum},
        ${courseType}, ${linkedPb}, ${coverUrl}, ${scheduleSummary},
        ${open}, ${pub}, false
      )
      returning id
    `;
    return { ok: true, id: Number(ins.id) };
  }

  if (action === "enrollment-review-v2") {
    const enrId = posId(b.id);
    const status = String(b.status || "");
    requireValue(["approved", "requested", "more_info", "rejected", "revoked", "extend"].includes(status), 400, "invalid");
    const note = typeof b.note === "string" ? b.note.trim().slice(0, 500) : "";
    if (!["approved"].includes(status)) requireValue(note.length > 0, 400, "reason");
    const extendUntil = status === "extend" ? text(b.extended_until, 10) : null;

    return sql.begin(async (tx) => {
      const [e] = await tx`
        select e.*, m.name as month_name, m.course_type, m.linked_paper_batch,
               (m.ends >= (now() at time zone 'Asia/Colombo')::date) as available
        from enrollment e
        join month m on m.id = e.month
        where e.id = ${enrId}
        for update of e
      `;
      requireValue(e, 404, "missing");

      if (status === "extend") {
        requireValue(e.status === "approved", 409, "conflict");
        await tx`
          update access_grant set extended_until = ${extendUntil}, revoked = false
          where student = ${e.student} and month = ${e.month}
        `;
        await tx`insert into review_history(enrollment, actor, action, note) values(${e.id}, ${user.id}, 'extend', ${`${extendUntil}: ${note}`})`;
        await notifyAccount(tx, e.student, `Class access extended: ${e.month_name}`, `Access extended until ${extendUntil}. ${note}`, "/classes", "enrollment");
        return { ok: true };
      }

      if (e.status === "approved" && status === "approved") return { ok: true };
      requireValue(status === "revoked" ? e.status === "approved" : ["pending", "more_info", "requested"].includes(e.status), 409, "conflict");

      if (status === "approved") {
        requireValue(e.available, 409, "expired");
        await tx`
          insert into access_grant(student, month, revoked)
          values(${e.student}, ${e.month}, false)
          on conflict (student, month) do update set revoked = false
        `;
        // Only unlock paper batch if this offering is explicitly linked to a paper batch
        if (e.course_type === "paper" && e.linked_paper_batch) {
          await tx`
            insert into paper_batch_access(student, paper_batch, status, note, reviewer, reviewed)
            values(${e.student}, ${e.linked_paper_batch}, 'approved', '', ${user.id}, now())
            on conflict (student, paper_batch) do update set status = 'approved', note = '', reviewer = ${user.id}, reviewed = now()
          `;
        }
      }
      if (status === "revoked") {
        await tx`update access_grant set revoked = true where student = ${e.student} and month = ${e.month}`;
        if (e.course_type === "paper" && e.linked_paper_batch) {
          await tx`
            update paper_batch_access set status = 'revoked', note = ${note}, reviewer = ${user.id}, reviewed = now()
            where student = ${e.student} and paper_batch = ${e.linked_paper_batch}
          `;
        }
      }

      await tx`update enrollment set status = ${status}, note = ${note}, reviewed = now(), reviewer = ${user.id} where id = ${e.id}`;
      await tx`insert into review_history(enrollment, actor, action, note) values(${e.id}, ${user.id}, ${status}, ${note})`;

      const msgMap = {
        approved: [`Enrollment approved: ${e.month_name}`, "Your class is now unlocked inside My Classes.", "/classes"],
        requested: [`Replacement receipt requested: ${e.month_name}`, note, "/enrollments"],
        more_info: [`More information required: ${e.month_name}`, note, "/enrollments"],
        rejected: [`Enrollment update: ${e.month_name}`, note, "/enrollments"],
        revoked: [`Class access revoked: ${e.month_name}`, note, "/enrollments"],
      };
      const [nTitle, nBody, nLink] = msgMap[status];
      await notifyAccount(tx, e.student, nTitle, nBody, nLink, "enrollment");
      return { ok: true };
    });
  }

  if (action === "class-resource-create") {
    const monthId = posId(b.month);
    const kind = b.kind === "note" ? "note" : "tute";
    const title = text(b.title, 180);
    const topic = typeof b.topic === "string" ? b.topic.trim().slice(0, 80) : "";
    const description = typeof b.description === "string" ? b.description.trim().slice(0, 500) : "";
    const pageCount = b.page_count ? Number(b.page_count) : null;
    const allowDownload = b.allow_download !== false;
    const file = safeUploadFile(b.file_data, {
      maxBytes: 15 * 1024 * 1024,
      allowPdf: true,
      allowImages: true,
      filename: b.file_filename || `${kind}.pdf`,
    });
    const [created] = await sql`
      insert into class_resource(month, kind, title, topic, description, file_bytes, file_mime, file_filename, file_size, page_count, allow_download, uploaded_by)
      values(${monthId}, ${kind}, ${title}, ${topic}, ${description}, ${file.bytes}, ${file.mime}, ${file.filename}, ${file.size}, ${pageCount}, ${allowDownload}, ${user.id})
      returning id
    `;
    const enrolled = await sql`select student from access_grant where month = ${monthId} and not revoked`;
    for (const s of enrolled) {
      await notifyAccount(sql, s.student, `New ${kind === "tute" ? "Tute" : "Note"}: ${title}`, topic || description || "New classroom material uploaded.", `/classes?month=${monthId}`, "material");
    }
    return { ok: true, id: Number(created.id) };
  }

  if (action === "live-class-save") {
    const monthId = posId(b.month);
    const title = text(b.title, 180);
    const description = typeof b.description === "string" ? b.description.trim().slice(0, 1000) : "";
    const startsAt = text(b.starts_at, 40);
    const durationMinutes = Math.max(10, Math.min(600, Number(b.duration_minutes || 120)));
    const platform = ["youtube", "zoom", "meet"].includes(b.platform) ? b.platform : "youtube";
    const meetingUrl = typeof b.meeting_url === "string" ? b.meeting_url.trim().slice(0, 400) : "";
    const joiningInstructions = typeof b.joining_instructions === "string" ? b.joining_instructions.trim().slice(0, 1000) : "";
    const recordingUrl = typeof b.recording_url === "string" ? b.recording_url.trim().slice(0, 400) : "";
    if (b.id) {
      const lcId = posId(b.id);
      await sql`
        update live_class
        set title = ${title}, description = ${description}, starts_at = ${startsAt},
            duration_minutes = ${durationMinutes}, platform = ${platform},
            meeting_url = ${meetingUrl}, joining_instructions = ${joiningInstructions},
            recording_url = ${recordingUrl}
        where id = ${lcId}
      `;
      return { ok: true, id: lcId };
    }
    const [created] = await sql`
      insert into live_class(month, title, description, starts_at, duration_minutes, platform, meeting_url, joining_instructions, recording_url, created_by)
      values(${monthId}, ${title}, ${description}, ${startsAt}, ${durationMinutes}, ${platform}, ${meetingUrl}, ${joiningInstructions}, ${recordingUrl}, ${user.id})
      returning id
    `;
    const enrolled = await sql`select student from access_grant where month = ${monthId} and not revoked`;
    for (const s of enrolled) {
      await notifyAccount(sql, s.student, `Live class scheduled: ${title}`, joiningInstructions || "Check your classroom Live Class tab for details.", `/classes?month=${monthId}`, "live_class");
    }
    return { ok: true, id: Number(created.id) };
  }

  if (action === "class-announcement-create") {
    const monthId = posId(b.month);
    const title = text(b.title, 180);
    const body = text(b.body, 3000);
    const pinned = Boolean(b.pinned);
    const [created] = await sql`
      insert into class_announcement(month, author, title, body, pinned)
      values(${monthId}, ${user.id}, ${title}, ${body}, ${pinned})
      returning id
    `;
    const enrolled = await sql`select student from access_grant where month = ${monthId} and not revoked`;
    for (const s of enrolled) {
      await notifyAccount(sql, s.student, `Announcement: ${title}`, body.slice(0, 220), `/classes?month=${monthId}`, "announcement");
    }
    return { ok: true, id: Number(created.id) };
  }

  if (action === "class-forum-moderate") {
    const postId = posId(b.post_id);
    const op = String(b.op || "");
    if (op === "pin") {
      await sql`update class_forum_post set pinned = not pinned where id = ${postId}`;
    } else if (op === "close") {
      await sql`update class_forum_post set closed = not closed where id = ${postId}`;
    } else if (op === "hide") {
      await sql`update class_forum_post set status = 'hidden' where id = ${postId}`;
    } else if (op === "accept" && b.reply_id) {
      const rId = posId(b.reply_id);
      await sql`update class_forum_reply set accepted = false where post_id = ${postId}`;
      await sql`update class_forum_reply set accepted = true, endorsed = true where id = ${rId} and post_id = ${postId}`;
      await sql`update class_forum_post set accepted_reply_id = ${rId} where id = ${postId}`;
    } else if (op === "endorse" && b.reply_id) {
      const rId = posId(b.reply_id);
      await sql`update class_forum_reply set endorsed = not endorsed where id = ${rId} and post_id = ${postId}`;
    } else {
      throw new Problem(400, "invalid");
    }
    return { ok: true };
  }

  throw new Problem(404, "missing");
}

export async function serveClassResource(sql, rawId, url, user, cacheHeaders) {
  requireValue(/^\d{1,9}$/.test(rawId), 400, "invalid");
  const resId = Number(rawId);
  const [res] = await sql`select * from class_resource where id = ${resId}`;
  requireValue(res, 404, "missing");
  const isAdmin = ["owner", "admin"].includes(user.role);
  requireValue(await hasMonthClassAccess(sql, user.id, res.month, isAdmin), 403, "denied");
  const download = url.searchParams.get("download") === "1";
  if (download && !isAdmin) requireValue(res.allow_download, 403, "download_disabled");
  return new Response(res.file_bytes, {
    headers: {
      ...cacheHeaders,
      "content-type": res.file_mime || "application/pdf",
      "content-disposition": `${download ? "attachment" : "inline"}; filename="${res.file_filename || "resource.pdf"}"`,
    },
  });
}

export async function serveClassForumMedia(sql, rawId, user, cacheHeaders) {
  requireValue(/^\d{1,9}$/.test(rawId), 400, "invalid");
  const [p] = await sql`select month, media_bytes, media_mime from class_forum_post where id = ${Number(rawId)} and status = 'published'`;
  requireValue(p && p.media_bytes, 404, "missing");
  const isAdmin = ["owner", "admin"].includes(user.role);
  requireValue(await hasMonthClassAccess(sql, user.id, p.month, isAdmin), 403, "denied");
  return new Response(p.media_bytes, {
    headers: {
      ...cacheHeaders,
      "content-type": p.media_mime || "image/png",
      "content-disposition": 'inline; filename="diagram.png"',
    },
  });
}
