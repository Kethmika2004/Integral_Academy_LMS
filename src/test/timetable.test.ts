import { describe, expect, it } from "vitest";
import {
  TIMETABLE_GROUPS,
  formatSlotTimeRange,
  formatWeekday,
} from "@/lib/timetable";

describe("Class Timetable structured bilingual schedule", () => {
  it("contains all four groups and all six weekly Sri Lanka slots with exact EN and SI text", () => {
    expect(TIMETABLE_GROUPS).toHaveLength(4);
    const totalSlots = TIMETABLE_GROUPS.reduce((sum, g) => sum + g.slots.length, 0);
    expect(totalSlots).toBe(6);

    const summaryEn = TIMETABLE_GROUPS.map((g) => ({
      name: g.nameEn,
      slots: g.slots.map((s) => `${formatWeekday(s.day, "en")} | ${formatSlotTimeRange(s, "en")}`),
    }));

    expect(summaryEn).toEqual([
      {
        name: "2027 A/L THEORY",
        slots: ["Friday | 5.00 p.m. – 9.00 p.m."],
      },
      {
        name: "2028 A/L THEORY",
        slots: ["Sunday | 4.00 p.m. – 8.00 p.m."],
      },
      {
        name: "2029 A/L THEORY",
        slots: ["Sunday | 8.00 a.m. – 11.30 a.m."],
      },
      {
        name: "2027 A/L PAPER WRITING SLOTS",
        slots: [
          "Monday | 3.00 p.m. – 6.10 p.m.",
          "Sunday | 8.30 a.m. – 11.40 a.m.",
          "Friday | 12.00 p.m. – 3.10 p.m.",
        ],
      },
    ]);

    const summarySi = TIMETABLE_GROUPS.map((g) => ({
      name: g.nameSi,
      slots: g.slots.map((s) => `${formatWeekday(s.day, "si")} | ${formatSlotTimeRange(s, "si")}`),
    }));

    expect(summarySi).toEqual([
      {
        name: "2027 උසස් පෙළ සිද්ධාන්ත",
        slots: ["සිකුරාදා | ප.ව. 5.00 – ප.ව. 9.00"],
      },
      {
        name: "2028 උසස් පෙළ සිද්ධාන්ත",
        slots: ["ඉරිදා | ප.ව. 4.00 – ප.ව. 8.00"],
      },
      {
        name: "2029 උසස් පෙළ සිද්ධාන්ත",
        slots: ["ඉරිදා | පෙ.ව. 8.00 – පෙ.ව. 11.30"],
      },
      {
        name: "2027 උසස් පෙළ ප්‍රශ්න පත්‍ර ලිවීම",
        slots: [
          "සඳුදා | ප.ව. 3.00 – ප.ව. 6.10",
          "ඉරිදා | පෙ.ව. 8.30 – පෙ.ව. 11.40",
          "සිකුරාදා | මධ්‍යහ්න 12.00 – ප.ව. 3.10",
        ],
      },
    ]);
  });
});
