import type { Lang } from "./prefs";

export type WeekdayKey = "monday" | "friday" | "sunday";

export interface TimetableSlot {
  id: string;
  day: WeekdayKey;
  /** 24-hour Sri Lanka time (Asia/Colombo) */
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
}

export interface TimetableGroup {
  id: string;
  category: "theory" | "paper";
  nameEn: string;
  nameSi: string;
  badgeEn: string;
  badgeSi: string;
  imageSrc: string;
  imageAltEn: string;
  imageAltSi: string;
  slots: TimetableSlot[];
}

const WEEKDAYS: Record<WeekdayKey, { en: string; si: string }> = {
  monday: { en: "Monday", si: "සඳුදා" },
  friday: { en: "Friday", si: "සිකුරාදා" },
  sunday: { en: "Sunday", si: "ඉරිදා" },
};

export function formatWeekday(day: WeekdayKey, lang: Lang): string {
  return WEEKDAYS[day][lang];
}

function padMinutes(minute: number): string {
  return String(minute).padStart(2, "0");
}

function formatClockPoint(hour24: number, minute: number, lang: Lang): string {
  const mm = padMinutes(minute);
  if (lang === "en") {
    const suffix = hour24 >= 12 ? "p.m." : "a.m.";
    const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
    return `${hour12}.${mm} ${suffix}`;
  }
  // Sinhala: make 12.00 noon explicit as "මධ්‍යහ්න 12.00"
  if (hour24 === 12 && minute === 0) {
    return `මධ්‍යහ්න 12.00`;
  }
  const prefix = hour24 >= 12 ? "ප.ව." : "පෙ.ව.";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${prefix} ${hour12}.${mm}`;
}

export function formatSlotTimeRange(slot: TimetableSlot, lang: Lang): string {
  const start = formatClockPoint(slot.startHour, slot.startMinute, lang);
  const end = formatClockPoint(slot.endHour, slot.endMinute, lang);
  return `${start} – ${end}`;
}

export const TIMETABLE_GROUPS: TimetableGroup[] = [
  {
    id: "2027-theory",
    category: "theory",
    nameEn: "2027 A/L THEORY",
    nameSi: "2027 උසස් පෙළ සිද්ධාන්ත",
    badgeEn: "Theory Class",
    badgeSi: "සිද්ධාන්ත පන්තිය",
    imageSrc: "/images/timetable/2027-theory.jpg",
    imageAltEn: "Classroom chalkboard with a classical mechanics diagram",
    imageAltSi: "යාන්ත්‍ර විද්‍යා සටහනක් ඇඳි කළු ලෑල්ල",
    slots: [
      {
        id: "2027-theory-fri",
        day: "friday",
        startHour: 17,
        startMinute: 0,
        endHour: 21,
        endMinute: 0,
      },
    ],
  },
  {
    id: "2028-theory",
    category: "theory",
    nameEn: "2028 A/L THEORY",
    nameSi: "2028 උසස් පෙළ සිද්ධාන්ත",
    badgeEn: "Theory Class",
    badgeSi: "සිද්ධාන්ත පන්තිය",
    imageSrc: "/images/timetable/2028-theory.jpg",
    imageAltEn: "Graph-paper notebook with a sketched curve and pencil",
    imageAltSi: "වක්‍රයක් ඇඳි ප්‍රස්තාර පොත සහ පැන්සල",
    slots: [
      {
        id: "2028-theory-sun",
        day: "sunday",
        startHour: 16,
        startMinute: 0,
        endHour: 20,
        endMinute: 0,
      },
    ],
  },
  {
    id: "2029-theory",
    category: "theory",
    nameEn: "2029 A/L THEORY",
    nameSi: "2029 උසස් පෙළ සිද්ධාන්ත",
    badgeEn: "Theory Class",
    badgeSi: "සිද්ධාන්ත පන්තිය",
    imageSrc: "/images/timetable/2029-theory.jpg",
    imageAltEn: "Compass and ruler beside a geometric construction",
    imageAltSi: "ජ්‍යාමිතික නිර්මාණයක් අසල කවකටුව සහ අඩිරූල",
    slots: [
      {
        id: "2029-theory-sun",
        day: "sunday",
        startHour: 8,
        startMinute: 0,
        endHour: 11,
        endMinute: 30,
      },
    ],
  },
  {
    id: "2027-paper-writing",
    category: "paper",
    nameEn: "2027 A/L PAPER WRITING SLOTS",
    nameSi: "2027 උසස් පෙළ ප්‍රශ්න පත්‍ර ලිවීම",
    badgeEn: "3 Weekly Slots",
    badgeSi: "සතිපතා සැසි 3ක්",
    imageSrc: "/images/timetable/2027-paper.jpg",
    imageAltEn: "Exam desk with answer sheets, a pen, and a clock",
    imageAltSi: "පිළිතුරු පත්‍ර, පෑන සහ ඔරලෝසුව සහිත විභාග මේසය",
    slots: [
      {
        id: "2027-paper-mon",
        day: "monday",
        startHour: 15,
        startMinute: 0,
        endHour: 18,
        endMinute: 10,
      },
      {
        id: "2027-paper-sun",
        day: "sunday",
        startHour: 8,
        startMinute: 30,
        endHour: 11,
        endMinute: 40,
      },
      {
        id: "2027-paper-fri",
        day: "friday",
        startHour: 12,
        startMinute: 0,
        endHour: 15,
        endMinute: 10,
      },
    ],
  },
];
