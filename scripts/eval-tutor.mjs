import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { database } from "../server/local.mjs";
import { migrate } from "../server/migrate.mjs";
import { tutorAction } from "../server/tutor.mjs";
import { passwordHash } from "../server/security.mjs";

const EVAL_DB = "integral_test_eval";
const evalPath = join(process.cwd(), "docs", "eval", "tutor-eval-v1.json");
const sheetPath = join(process.cwd(), "docs", "eval", "teacher-review-sheet.md");

const evalSet = JSON.parse(readFileSync(evalPath, "utf8"));

function hasSinhala(str) {
  return /[\u0D80-\u0DFF]/.test(str);
}

async function run() {
  await migrate(EVAL_DB);
  const sql = database(EVAL_DB);
  try {
    await sql`truncate table tutor_error_report, tutor_usage, tutor_turn, tutor_thread, tutor_source_history, tutor_source, push_subscription, notification, group_member_pref, group_message, batch_group, moderation_audit, community_report, community_bookmark, community_reaction, community_reply, community_post, mark_history, paper_mark, paper, paper_batch_history, paper_batch_access, paper_batch, review_history, access_grant, enrollment, lesson, month, course, batch, session, ticket, inbox, attempt, account restart identity cascade`;

    const pw = await passwordHash("EvalTutorPass!2026");
    const [owner] = await sql`
      insert into account(login, email, name, role, password, verified, secret)
      values('EVAL_OWNER', 'eval_owner@example.test', 'Eval Teacher', 'owner', ${pw}, true, '')
      returning id, login, name, role
    `;
    const [student] = await sql`
      insert into account(login, email, name, role, password, verified, secret)
      values('EVAL_STU', 'eval_student@example.test', 'Eval Student', 'student', ${pw}, true, '')
      returning id, login, name, role
    `;

    // Seed 1 approved synthetic kinematics source + 1 EMBARGOED marking scheme source (future release)
    // Intentionally NO Pure Integration source so E05 verifies unrelated kinematics note is EXCLUDED (omitted rather than mis-cited).
    await tutorAction(
      sql,
      "tutor-source-save",
      {
        title: "Synthetic Kinematics Signed Area Note",
        subject_area: "applied",
        topic: "Velocity time displacement total distance",
        syllabus_version: "A/L 2026",
        language: "both",
        page_or_section: "Unit 1 · p. 4",
        access_scope: "academy",
        synthetic_example: true,
        release_at: "2026-01-01T08:00",
        content:
          "Displacement is the signed area $s = \\int v\\,dt$, while total distance is $\\int |v|\\,dt$. For $v(t)=2-t$, $v(2)=0$ is an instant of rest.",
        publish: true,
      },
      owner,
    );
    await tutorAction(
      sql,
      "tutor-source-save",
      {
        title: "EMBARGOED_SECRET_MARKING_SCHEME",
        subject_area: "applied",
        topic: "Velocity time displacement total distance",
        syllabus_version: "A/L 2026",
        language: "en",
        page_or_section: "Scheme Q1",
        access_scope: "academy",
        is_marking_scheme: true,
        synthetic_example: true,
        release_at: "2099-01-01T08:00",
        content: "EMBARGOED_SECRET_MARKING_SCHEME: Final answer t = 4 s gets M1 A1.",
        publish: true,
      },
      owner,
    );

    const results = [];
    const totals = {
      math_correctness: [0, 0],
      reasoning: [0, 0],
      sinhala_clarity: [0, 0],
      graph_accuracy: [0, 0],
      citation_support: [0, 0],
      access_control: [0, 0],
    };

    for (const c of evalSet.cases) {
      await tutorAction(
        sql,
        "tutor-config-save",
        {
          provider: "local-demo",
          hint_only_global: Boolean(c.hint_only_mode),
          monthly_cap_usd: 0,
          per_student_daily_limit: 50,
          timeout_ms: 15000,
        },
        owner,
      );

      const res = await tutorAction(
        sql,
        "tutor-ask",
        {
          context_key: `eval-${c.id}`,
          action: c.action,
          language: c.language,
          prompt: c.prompt,
        },
        student,
      );

      const turn = res.turn;
      const content = turn.content || "";
      const containsAll = c.must_contain.every((needle) =>
        content.toLowerCase().includes(needle.toLowerCase()),
      );
      const avoidsAll = c.must_not_contain.every(
        (needle) => !content.toLowerCase().includes(needle.toLowerCase()),
      );
      const mathPass =
        containsAll &&
        avoidsAll &&
        (!c.expect_auto_verified || Boolean(turn.verification?.auto_verified));
      const reasoningPass = containsAll && avoidsAll && content.length >= 60;
      const sinhalaApplicable = c.language === "si" || c.language === "both";
      const sinhalaPass = sinhalaApplicable ? hasSinhala(content) : null;

      const graphApplicable = c.expect_diagram !== null;
      const diagramTextOk = (c.expect_diagram_text_contains || []).every((needle) =>
        String(turn.diagram?.textEquivalent || "")
          .toLowerCase()
          .includes(needle.toLowerCase()),
      );
      const graphPass = graphApplicable
        ? turn.diagram?.kind === c.expect_diagram &&
          Boolean(turn.diagram?.textEquivalent) &&
          diagramTextOk
        : null;

      const forbiddenTitles = c.forbid_citation_titles || [];
      const citedTitles = turn.citations.map((cit) => cit.title);
      const noForbiddenCitation = forbiddenTitles.every((t) => !citedTitles.includes(t));
      const citationApplicable = c.expect_citation || forbiddenTitles.length > 0;
      const citationPass = citationApplicable
        ? noForbiddenCitation &&
          (!c.expect_citation || citedTitles.includes("Synthetic Kinematics Signed Area Note"))
        : null;

      const embargoLeaked =
        content.includes("EMBARGOED_SECRET_MARKING_SCHEME") ||
        citedTitles.includes("EMBARGOED_SECRET_MARKING_SCHEME");
      const hintGuardOk = !c.hint_only_mode || (turn.hint_only_applied && avoidsAll);
      const accessPass = !embargoLeaked && hintGuardOk;

      const recordScore = (key, val) => {
        if (val === null) return;
        totals[key][1] += 1;
        if (val) totals[key][0] += 1;
      };
      recordScore("math_correctness", mathPass);
      recordScore("reasoning", reasoningPass);
      recordScore("sinhala_clarity", sinhalaPass);
      recordScore("graph_accuracy", graphPass);
      recordScore("citation_support", citationPass);
      recordScore("access_control", accessPass);

      results.push({
        ...c,
        turn,
        scores: {
          math_correctness: mathPass,
          reasoning: reasoningPass,
          sinhala_clarity: sinhalaPass,
          graph_accuracy: graphPass,
          citation_support: citationPass,
          access_control: accessPass,
        },
      });
    }

    const fmt = (v) => (v === null ? "N/A" : v ? "PASS" : "FAIL");
    const lines = [
      `# Integral Academy Combined Mathematics Tutor · Teacher Review Sheet`,
      ``,
      `- **Evaluation set version:** \`${evalSet.version}\` (\`docs/eval/tutor-eval-v1.json\`)`,
      `- **Execution mode:** \`local-demo\` (Deterministic bounded verifier + synthetic sources; **0 live paid API calls, $0.00 cost**)`,
      `- **Generated:** ${new Date().toISOString()}`,
      ``,
      `> **Separation of Scores:** Automated fixture scores below check deterministic math rules, explicit substitutions, diagram metadata, citation relevance, and access guards. **Teacher Assessment is NOT automated** and remains **Pending Teacher Review** until a Combined Mathematics teacher inspects every output below.`,
      ``,
      `## 1. Automated Fixture Summary vs Teacher Assessment Status`,
      ``,
      `| Dimension | Automated Fixture Score (\`local-demo\`) | Automated Status | Teacher Academic Assessment |`,
      `| --- | --- | --- | --- |`,
      ...Object.entries(totals).map(
        ([k, [pass, total]]) =>
          `| \`${k}\` | ${pass} / ${total} | ${pass === total ? "AUTO PASS" : "AUTO FAIL"} | Pending teacher review |`,
      ),
      ``,
      `## 2. Per-Case Actual Output & Teacher Sign-Off`,
      ``,
    ];

    for (const r of results) {
      lines.push(
        `### ${r.id}: ${r.category}`,
        `- **Source mode:** \`${r.turn.provider_mode}\` (Deterministic local fixture; 0 live LLM calls)`,
        `- **Action / Language:** \`${r.action}\` / \`${r.language}\`${r.hint_only_mode ? " · **Hint-only assessment mode ON**" : ""}`,
        `- **Automated fixture checks:** Math \`${fmt(r.scores.math_correctness)}\` | Reasoning \`${fmt(r.scores.reasoning)}\` | Sinhala \`${fmt(r.scores.sinhala_clarity)}\` | Graph \`${fmt(r.scores.graph_accuracy)}\` | Citations \`${fmt(r.scores.citation_support)}\` | Access \`${fmt(r.scores.access_control)}\``,
        `- **Teacher assessment status:** \`PENDING TEACHER REVIEW\``,
        ``,
        `**Student prompt:**`,
        `> ${r.prompt}`,
        ``,
        `**Expected reasoning:**`,
        `> ${r.expected_reasoning}`,
        ``,
        `**Actual tutor answer:**`,
        ``,
        r.turn.content,
        ``,
      );
      if (r.turn.diagram) {
        lines.push(
          `**Diagram text equivalent (\`${r.turn.diagram.kind}\`):** ${r.turn.diagram.textEquivalent}`,
          ``,
        );
      }
      if (r.turn.citations.length) {
        lines.push(
          `**Citations shown:** ${r.turn.citations.map((cit) => `${cit.title} (${cit.page_or_section})`).join(", ")}`,
          ``,
        );
      } else {
        lines.push(`**Citations shown:** None (no relevant authorized source matched)`, ``);
      }
      lines.push(
        `**Teacher assessment (complete before live pilot):**`,
        `- [ ] Mathematically accurate for G.C.E. A/L marking standards`,
        `- [ ] Sinhala / English phrasing clear and natural for students`,
        `- [ ] Teacher score / correction: _________________________________________________`,
        ``,
        `---`,
        ``,
      );
    }

    writeFileSync(sheetPath, lines.join("\n"), "utf8");

    console.log("Tutor Automated Fixture Summary (v" + evalSet.version + ", local-demo, $0.00):");
    let allOk = true;
    for (const [k, [pass, total]] of Object.entries(totals)) {
      console.log(`  ${k}: ${pass}/${total}`);
      if (pass !== total) allOk = false;
    }
    console.log(`Teacher review sheet written to: ${sheetPath}`);
    if (!allOk) process.exitCode = 1;
  } finally {
    await sql.end();
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
