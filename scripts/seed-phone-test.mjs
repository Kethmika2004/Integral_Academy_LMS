// Idempotent seed for phone & Android emulator testing:
// - Student A (IA-TEST-A): approved course month + lesson + approved paper batch + readable 2-page PDF paper + scheme + group notice + marks
// - Student B (IA-TEST-B): verified student with NO access to Student A's course month, paper batch, or 2-page PDF paper
// - Keeps AI tutor provider = 'local-demo' and monthly_cap_usd = 0.00
import { database } from "../server/local.mjs";
import { passwordHash } from "../server/security.mjs";

function pdfEscape(str) {
  return String(str).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function buildMultiPagePdf(pages) {
  // Valid PDF 1.4 with standard Type1 Helvetica font and exact xref byte offsets
  const objects = [];
  const addObj = (body) => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = addObj(""); // placeholder 1
  const pagesId = addObj(""); // placeholder 2
  const fontRegularId = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const fontBoldId = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");

  const pageIds = [];
  for (const lines of pages) {
    const cmds = ["BT"];
    let y = 760;
    for (const line of lines) {
      const font = line.bold ? "/F2" : "/F1";
      const size = line.size || 12;
      cmds.push(`${font} ${size} Tf`);
      cmds.push(`1 0 0 1 54 ${y} Tm`);
      cmds.push(`(${pdfEscape(line.text)}) Tj`);
      y -= line.gap || (size + 8);
    }
    cmds.push("ET");
    const stream = cmds.join("\n");
    const contentId = addObj(
      `<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}\nendstream`,
    );
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  let out = "%PDF-1.4\n";
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(out, "utf8"));
    out += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = Buffer.byteLength(out, "utf8");
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    out += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(out, "utf8");
}

const paperPdf = buildMultiPagePdf([
  [
    { text: "INTEGRAL ACADEMY - G.C.E. A/L COMBINED MATHEMATICS", bold: true, size: 15, gap: 22 },
    { text: "Applied Mathematics Test Paper 01  |  Page 1 of 2", bold: true, size: 12, gap: 26 },
    { text: "Time allowed: 1 hour     Maximum marks: 100     Synthetic Phone Test Paper", size: 10, gap: 28 },
    { text: "Question 1: Straight-Line Kinematics (50 Marks)", bold: true, size: 13, gap: 20 },
    { text: "A particle moves along a straight horizontal line starting from rest point O.", size: 11, gap: 18 },
    { text: "Its velocity v (m/s) at time t (s) for 0 <= t <= 4 is given by:", size: 11, gap: 20 },
    { text: "        v(t) = 2 - t,    0 <= t <= 4", bold: true, size: 13, gap: 24 },
    { text: "(a) Sketch the velocity-time graph clearly marking intercepts at t = 0, 2, 4 s.", size: 11, gap: 18 },
    { text: "(b) Explain why the particle does NOT return to O at t = 2 s even though v(2) = 0.", size: 11, gap: 18 },
    { text: "(c) Using signed areas, find the first time after t = 0 when displacement s = 0.", size: 11, gap: 18 },
    { text: "(d) Calculate the total distance travelled between t = 0 s and t = 4 s.", size: 11, gap: 28 },
    { text: "Continue to Page 2 for Question 2 (Inclined Plane Mechanics).", bold: true, size: 11, gap: 18 },
  ],
  [
    { text: "INTEGRAL ACADEMY - G.C.E. A/L COMBINED MATHEMATICS", bold: true, size: 15, gap: 22 },
    { text: "Applied Mathematics Test Paper 01  |  Page 2 of 2", bold: true, size: 12, gap: 26 },
    { text: "Question 2: Forces on an Inclined Plane (50 Marks)", bold: true, size: 13, gap: 20 },
    { text: "A block of mass m = 4 kg rests on a plane inclined at angle theta = 30 degrees", size: 11, gap: 18 },
    { text: "to the horizontal. Take g = 10 m/s^2.", size: 11, gap: 22 },
    { text: "(a) Draw a clear free-body force diagram showing weight mg and normal reaction R.", size: 11, gap: 18 },
    { text: "(b) State the exact physical assumptions required for R = mg cos(theta) to hold.", size: 11, gap: 18 },
    { text: "(c) If the plane is smooth (F = 0), find the acceleration of the block down the plane.", size: 11, gap: 18 },
    { text: "(d) If the plane is rough with coefficient of friction mu = 0.6, show that the block", size: 11, gap: 16 },
    { text: "    remains in equilibrium and state the direction and magnitude of friction F.", size: 11, gap: 28 },
    { text: "END OF PAPER - PAGE 2 OF 2 (PRIVATE TO APPROVED PAPER BATCH STUDENTS)", bold: true, size: 11, gap: 18 },
  ],
]);

const schemePdf = buildMultiPagePdf([
  [
    { text: "INTEGRAL ACADEMY - MARKING SCHEME (PAGE 1 OF 1)", bold: true, size: 14, gap: 24 },
    { text: "Q1: A+ = +2 m on [0, 2]; A- = -2 m on [2, 4].", size: 12, gap: 18 },
    { text: "    Displacement s(4) = +2 + (-2) = 0 m -> First return at t = 4 s.", size: 12, gap: 18 },
    { text: "    Total distance = |+2| + |-2| = 4 m.", size: 12, gap: 22 },
    { text: "Q2: R = mg cos(theta) holds when a_perp = 0 and no other perpendicular force acts.", size: 12, gap: 18 },
    { text: "    Smooth plane: F = 0, a = g sin(30) = 5 m/s^2.", size: 12, gap: 18 },
  ],
]);

const sql = database();
try {
  // Ensure AI spending cap stays strictly $0.00 (local-demo)
  await sql`
    insert into tutor_config(id, provider, hint_only_global, monthly_cap_usd, per_student_daily_limit, timeout_ms)
    values(true, 'local-demo', false, 0.00, 50, 15000)
    on conflict (id) do update set
      provider = 'local-demo',
      monthly_cap_usd = 0.00
  `;
  const [cfg] = await sql`select provider, monthly_cap_usd from tutor_config where id = true`;

  const passA = "StudentA!2026Pass";
  const passB = "StudentB!2026Pass";
  const hashA = await passwordHash(passA);
  const hashB = await passwordHash(passB);

  const [owner] = await sql`select id from account where role = 'owner' order by id asc limit 1`;
  if (!owner) throw new Error("Missing owner account in DB");

  const [studentA] = await sql`
    insert into account(login, email, name, role, password, verified, secret, leaderboard_opt_in, leaderboard_alias)
    values('IA-TEST-A', 'student.a.phone@example.test', 'Amaya Perera (Student A)', 'student', ${hashA}, true, '', true, 'Amaya P.')
    on conflict (login) do update set password = excluded.password, verified = true, name = excluded.name
    returning id, login, name
  `;

  const [studentB] = await sql`
    insert into account(login, email, name, role, password, verified, secret)
    values('IA-TEST-B', 'student.b.phone@example.test', 'Kasun Silva (Student B)', 'student', ${hashB}, true, '')
    on conflict (login) do update set password = excluded.password, verified = true, name = excluded.name
    returning id, login, name
  `;

  // 1. Course month + approved lesson for Student A ONLY
  let [batch] = await sql`select id from batch where name = '2026 A/L Phone Test'`;
  if (!batch) {
    [batch] = await sql`insert into batch(name) values('2026 A/L Phone Test') returning id`;
  }
  let [course] = await sql`select id from course where batch = ${batch.id} and name = 'Combined Mathematics'`;
  if (!course) {
    [course] = await sql`insert into course(batch, name) values(${batch.id}, 'Combined Mathematics') returning id`;
  }
  let [month] = await sql`select id from month where course = ${course.id} and name = 'Kinematics & Mechanics'`;
  if (!month) {
    [month] = await sql`
      insert into month(course, name, price, instructions, starts, ends)
      values(${course.id}, 'Kinematics & Mechanics', 4500, 'Synthetic phone test bank transfer', current_date - 5, current_date + 30)
      returning id
    `;
  } else {
    await sql`update month set starts = current_date - 5, ends = current_date + 30 where id = ${month.id}`;
  }
  let [lesson] = await sql`select id from lesson where month = ${month.id} and title = 'Velocity-Time Graphs & Signed Area'`;
  if (!lesson) {
    [lesson] = await sql`
      insert into lesson(month, title, body, video_url)
      values(
        ${month.id},
        'Velocity-Time Graphs & Signed Area',
        'Key ideas for A/L Applied Maths:\n\n1. Gradient dv/dt gives acceleration a (m/s^2).\n2. Signed area under v(t) gives displacement s (m).\n3. At v(t) = 0 the particle reverses direction (instant of rest), which is NOT the return to start.\n4. For v(t) = 2 - t on [0, 4], positive area +2 m and negative area -2 m cancel at t = 4 s (displacement = 0 m, total distance = 4 m).',
        'https://youtu.be/dQw4w9WgXcQ'
      )
      returning id
    `;
  }

  // Grant Student A active access to month; ensure Student B has NO access
  await sql`
    insert into access_grant(student, month, revoked)
    values(${studentA.id}, ${month.id}, false)
    on conflict (student, month) do update set revoked = false
  `;
  await sql`delete from access_grant where student = ${studentB.id} and month = ${month.id}`;

  // 2. Paper Batch + Readable 2-Page PDF Paper for Student A ONLY
  let [pBatch] = await sql`select id from paper_batch where title = '2026 Combined Maths Phone Test Batch'`;
  if (!pBatch) {
    [pBatch] = await sql`
      insert into paper_batch(exam_year, class_name, title, active_window, leaderboard_enabled, min_papers, cohort_min)
      values(2026, 'Combined Maths Phone Test Batch', '2026 Combined Maths Phone Test Batch', 'Term 1', true, 1, 2)
      returning id
    `;
  }

  // Approve Student A for paper batch; ensure Student B has NO access
  const [accA] = await sql`select id from paper_batch_access where student = ${studentA.id} and paper_batch = ${pBatch.id}`;
  if (!accA) {
    await sql`
      insert into paper_batch_access(student, paper_batch, status, note, reviewer, reviewed)
      values(${studentA.id}, ${pBatch.id}, 'approved', 'Approved for phone test', ${owner.id}, now())
    `;
  } else {
    await sql`update paper_batch_access set status = 'approved', note = 'Approved for phone test' where id = ${accA.id}`;
  }
  await sql`delete from paper_batch_access where student = ${studentB.id} and paper_batch = ${pBatch.id}`;

  let [paper] = await sql`select id from paper where paper_batch = ${pBatch.id} and title = 'Applied Maths Paper 01 (2 Pages)'`;
  if (!paper) {
    [paper] = await sql`
      insert into paper(
        paper_batch, title, assessment_window, max_marks,
        paper_pdf, paper_filename, paper_release_at,
        scheme_pdf, scheme_filename, scheme_release_at
      )
      values(
        ${pBatch.id}, 'Applied Maths Paper 01 (2 Pages)', 'Term 1', 100,
        ${paperPdf}, 'applied-maths-paper-01.pdf', now() - interval '1 hour',
        ${schemePdf}, 'applied-maths-scheme-01.pdf', now() - interval '30 minutes'
      )
      returning id
    `;
  } else {
    await sql`
      update paper
      set paper_pdf = ${paperPdf}, scheme_pdf = ${schemePdf},
          paper_release_at = now() - interval '1 hour',
          scheme_release_at = now() - interval '30 minutes'
      where id = ${paper.id}
    `;
  }

  // Sample mark for Student A so Profile trend chart has data
  await sql`
    insert into paper_mark(paper, student, status, score, note, updated_by)
    values(${paper.id}, ${studentA.id}, 'scored', 88, 'Strong signed-area solution', ${owner.id})
    on conflict (paper, student) do update set status = 'scored', score = 88, updated_at = now()
  `;

  // Batch announcement group + pinned notice for Student A
  let [grp] = await sql`select id from batch_group where paper_batch = ${pBatch.id} and name = '2026 Phone Test Announcements'`;
  if (!grp) {
    [grp] = await sql`
      insert into batch_group(paper_batch, name, mode, created_by)
      values(${pBatch.id}, '2026 Phone Test Announcements', 'announcement', ${owner.id})
      returning id
    `;
    await sql`
      insert into group_message(group_id, author, body, pinned)
      values(${grp.id}, ${owner.id}, 'Welcome! Applied Maths Paper 01 (2 Pages) is now released in the Papers tab.', true)
    `;
    await sql`
      insert into notification(recipient, kind, title, body, link, group_id)
      values(${studentA.id}, 'group', '2026 Phone Test Announcements', 'Applied Maths Paper 01 (2 Pages) is now released.', '/messages', ${grp.id})
    `;
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        tutor_config: { provider: cfg.provider, monthly_cap_usd: Number(cfg.monthly_cap_usd) },
        studentA: { login: studentA.login, password: passA, name: studentA.name },
        studentB: { login: studentB.login, password: passB, name: studentB.name },
        lessonId: lesson.id,
        paperId: paper.id,
        paperBytes: paperPdf.byteLength,
        paperPages: 2,
        groupId: grp.id,
      },
      null,
      2,
    ),
  );
} finally {
  await sql.end();
}
