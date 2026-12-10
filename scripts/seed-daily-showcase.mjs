// Repeatable local showcase fixture for today's Asia/Colombo Question of the Day.
// Uses ON CONFLICT (scheduled_date) DO NOTHING so it NEVER overwrites a teacher-scheduled question.
import { migrate } from "../server/migrate.mjs";
import { database } from "../server/local.mjs";
import {
  colomboDateString,
  ensureShowcaseDailyQuestionFixture,
} from "../server/daily-question.mjs";

const targetDate = process.argv[2] || colomboDateString();
await migrate();
const sql = database();
try {
  const res = await ensureShowcaseDailyQuestionFixture(sql, targetDate);
  console.log(
    res.seeded
      ? `Seeded showcase Question of the Day #${res.id} for ${res.scheduled_date} (Asia/Colombo).`
      : `Preserved existing teacher-scheduled Question of the Day #${res.id} for ${res.scheduled_date}.`,
  );
} finally {
  await sql.end();
}
