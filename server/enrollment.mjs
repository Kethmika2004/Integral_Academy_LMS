import { PNG } from "pngjs";
import { requireValue, text, Problem } from "./accounts.mjs";
import { mailConfig, retryFailedEmailJob } from "./mailer.mjs";
export function slipBytes(base64) {
  requireValue(typeof base64 === "string" && base64.length <= 2800000, 400, "image");
  const buf = Buffer.from(base64, "base64");
  requireValue(
    buf.length >= 33 &&
      buf.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) &&
      buf.readUInt32BE(16) * buf.readUInt32BE(20) <= 4000000,
    400,
    "image",
  );
  try {
    return PNG.sync.write(PNG.sync.read(buf));
  } catch {
    throw new Problem(400, "image");
  }
}
const id = (v) => {
  const n = Number(v);
  requireValue(Number.isSafeInteger(n) && n > 0);
  return n;
};
export function youtubeEmbedUrl(videoId) {
  return videoId ? `https://www.youtube.com/embed/${videoId}?rel=0&playsinline=1&enablejsapi=1` : "";
}
export function parseYouTubeId(raw) {
  if (raw === undefined || raw === null) return "";
  requireValue(typeof raw === "string", 400, "video");
  const trimmed = raw.trim();
  if (!trimmed) return "";
  requireValue(trimmed.length <= 300, 400, "video");
  let url;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Problem(400, "video");
  }
  requireValue(["http:", "https:"].includes(url.protocol), 400, "video");
  const host = url.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
  let videoId = "";
  if (host === "youtu.be") {
    videoId = url.pathname.split("/").filter(Boolean)[0] || "";
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const cleanPath = url.pathname.replace(/\/+$/, "");
    if (cleanPath === "/watch") {
      videoId = url.searchParams.get("v") || "";
    } else {
      const parts = cleanPath.split("/").filter(Boolean);
      if (["embed", "live", "shorts", "v"].includes(parts[0])) videoId = parts[1] || "";
    }
  }
  requireValue(/^[A-Za-z0-9_-]{11}$/.test(videoId), 400, "video");
  return videoId;
}
export const catalog = (sql) =>
  sql`select m.id,m.course,m.name,m.price,m.instructions,m.starts::text starts,m.ends::text ends,c.name course_name,b.name batch_name from month m join course c on c.id=m.course join batch b on b.id=c.batch order by m.starts,m.id`;
export const validLessons = (sql, user) =>
  sql`select l.id,l.title,l.month,m.name month_name,(l.video_url <> '') has_video from lesson l join month m on m.id=l.month join access_grant g on g.month=l.month where g.student=${user.id} and not g.revoked and (now() at time zone 'Asia/Colombo')::date between m.starts and m.ends order by l.id`;
export async function school(sql, action, b, user) {
  const admin = ["owner", "admin"].includes(user.role);
  if (action === "student-data") {
    requireValue(!admin, 403, "denied");
    return {
      catalog: await catalog(sql),
      requests:
        await sql`select e.id,e.month,e.status,e.note,e.amount,e.instructions,e.reviewed,m.name from enrollment e join month m on m.id=e.month where e.student=${user.id} order by e.id desc`,
      lessons: await validLessons(sql, user),
    };
  }
  if (action === "lesson") {
    const [l] =
      await sql`select l.id,l.month,l.title,l.body,l.video_url,m.name month_name from lesson l join month m on m.id=l.month join access_grant g on g.month=l.month where g.student=${user.id} and not g.revoked and (now() at time zone 'Asia/Colombo')::date between m.starts and m.ends and l.id=${id(b.id)}`;
    requireValue(l, 403, "denied");
    const videoId = l.video_url ? parseYouTubeId(l.video_url) : "";
    return {
      id: l.id,
      month: l.month,
      month_name: l.month_name,
      title: l.title,
      body: l.body,
      video_url: l.video_url,
      video_id: videoId,
      embed_url: youtubeEmbedUrl(videoId),
    };
  }
  if (action === "enroll" || action === "replace") {
    requireValue(!admin, 403, "denied");
    const slip = slipBytes(b.image);
    return sql.begin(async (tx) => {
      let rows;
      if (action === "enroll")
        rows =
          await tx`insert into enrollment(student,month,amount,instructions,slip) select ${user.id},id,price,instructions,${slip} from month where id=${id(b.month)} and ends>=(now() at time zone 'Asia/Colombo')::date on conflict do nothing returning id`;
      else
        rows =
          await tx`update enrollment e set slip=${slip},status='pending' from month m where e.id=${id(b.id)} and e.student=${user.id} and e.status='requested' and m.id=e.month and m.ends>=(now() at time zone 'Asia/Colombo')::date returning e.id`;
      requireValue(rows.length === 1, 409, "conflict");
      await tx`insert into review_history(enrollment,actor,action,note) values(${rows[0].id},${user.id},${action},'')`;
      return { ok: true };
    });
  }
  requireValue(admin, 403, "denied");
  if (action === "admin-data")
    return {
      batches: await sql`select * from batch order by id`,
      courses: await sql`select * from course order by id`,
      months: await catalog(sql),
      lessons:
        await sql`select l.id,l.month,l.title,l.body,l.video_url,m.name month_name from lesson l join month m on m.id=l.month order by l.id desc`,
      requests:
        await sql`select e.id,e.amount,e.instructions,e.status,e.note,e.reviewed,a.login,a.name,m.name month_name,r.login reviewer_name from enrollment e join account a on a.id=e.student join month m on m.id=e.month left join account r on r.id=e.reviewer order by (e.status='pending') desc,e.id desc`,
      history:
        await sql`select h.enrollment,h.action,h.note,h.created,a.login actor from review_history h join account a on a.id=h.actor order by h.id desc`,
      mailMode: mailConfig().mode,
      emailJobs:
        await sql`select id,recipient,kind,subject,transport,status,attempts,max_attempts,last_error,created,updated,sent_at from email_job order by (status='failed') desc,id desc limit 40`,
    };
  if (action === "batch") await sql`insert into batch(name) values(${text(b.name)})`;
  else if (action === "course")
    await sql`insert into course(batch,name) values(${id(b.batch)},${text(b.name)})`;
  else if (action === "month") {
    requireValue(Number.isInteger(+b.price) && +b.price >= 0 && +b.price <= 10000000);
    await sql`insert into month(course,name,price,instructions,starts,ends) values(${id(b.course)},${text(b.name)},${+b.price},${text(b.instructions, 1000)},${text(b.starts, 10)},${text(b.ends, 10)})`;
  } else if (action === "new-lesson") {
    const videoId = parseYouTubeId(b.video_url);
    const videoUrl = videoId ? "https://www.youtube.com/watch?v=" + videoId : "";
    await sql`insert into lesson(month,title,body,video_url) values(${id(b.month)},${text(b.title)},${text(b.body, 8000)},${videoUrl})`;
  } else if (action === "lesson-save") {
    const videoId = parseYouTubeId(b.video_url);
    const videoUrl = videoId ? "https://www.youtube.com/watch?v=" + videoId : "";
    const rows =
      await sql`update lesson set title=${text(b.title)},body=${text(b.body, 8000)},video_url=${videoUrl} where id=${id(b.id)} returning id`;
    requireValue(rows.length === 1, 404, "missing");
  } else if (action === "email-retry") {
    const res = await retryFailedEmailJob(sql, id(b.id));
    if (res.reason === "missing") throw new Problem(404, "missing");
    if (res.reason === "expired") throw new Problem(400, "expired");
    return res;
  } else if (action === "brand-save")
    await sql`update brand set name=${text(b.name, 64)},tagline=${text(b.tagline, 100)} where id`;
  else if (action === "review") {
    const status = b.status;
    requireValue(["approved", "requested", "rejected", "revoked"].includes(status));
    if (status !== "approved")
      requireValue(
        typeof b.note === "string" && b.note.trim().length > 0 && b.note.trim().length <= 500,
        400,
        "reason",
      );
    const note = status === "approved" ? "" : b.note.trim();
    return sql.begin(async (tx) => {
      const [e] =
        await tx`select e.*,m.ends >= (now() at time zone 'Asia/Colombo')::date available from enrollment e join month m on m.id=e.month where e.id=${id(b.id)} for update of e`;
      requireValue(e, 404, "missing");
      if (e.status === "approved" && status === "approved") return { ok: true };
      requireValue(
        status === "revoked" ? e.status === "approved" : e.status === "pending",
        409,
        "conflict",
      );
      if (status === "approved") {
        requireValue(e.available, 409, "expired");
        await tx`insert into access_grant(student,month) values(${e.student},${e.month}) on conflict do nothing`;
      }
      if (status === "revoked")
        await tx`update access_grant set revoked=true where student=${e.student} and month=${e.month}`;
      await tx`update enrollment set status=${status},note=${note},reviewed=now(),reviewer=${user.id} where id=${e.id}`;
      await tx`insert into review_history(enrollment,actor,action,note) values(${e.id},${user.id},${status},${note})`;
      return { ok: true };
    });
  } else throw new Problem(404, "missing");
  return { ok: true };
}
