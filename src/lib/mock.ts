export const tutor = {
  name: "Kasun Wijesinghe",
  title: "B.Sc. (Hons) Mathematics · University of Peradeniya",
  motto: "Every integral has a story. Let's find it together.",
};

export const stats = [
  { label: "A passes (2019 to 2025)", value: 1240, suffix: "+" },
  { label: "Island ranks in top 100", value: 38, suffix: "" },
  { label: "Students taught", value: 6800, suffix: "+" },
  { label: "Years of teaching", value: 14, suffix: "" },
];

export const results = [
  { name: "Nethmi Perera", year: 2025, result: "A", rank: "Island 3rd", school: "Visakha Vidyalaya", hue: 320 },
  { name: "Ravindu Silva", year: 2025, result: "A", rank: "Colombo 1st", school: "Royal College", hue: 220 },
  { name: "Sachini Fernando", year: 2024, result: "A", rank: "Island 11th", school: "Musaeus College", hue: 30 },
  { name: "Tharindu Jayasuriya", year: 2024, result: "A", rank: "Gampaha 2nd", school: "Nalanda College", hue: 160 },
  { name: "Dinuli Rathnayake", year: 2023, result: "A", rank: "Kandy 1st", school: "Mahamaya Girls'", hue: 280 },
  { name: "Isuru Bandara", year: 2023, result: "A", rank: "Island 27th", school: "Ananda College", hue: 190 },
];

export const testimonials = [
  { name: "Nethmi Perera", text: "Sir turned vectors from my weakest topic into my favourite. The Problem of the Day kept me sharp every single morning.", meta: "2025 · Island 3rd" },
  { name: "Ravindu Silva", text: "The paper classes felt exactly like the real exam. By August, nothing in the paper could surprise me.", meta: "2025 · Colombo 1st" },
  { name: "Mrs. Fernando", text: "As a parent, the weekly progress reports gave me real peace of mind. Worth every rupee.", meta: "Parent" },
];

export const upcoming = [
  { title: "2027 Theory · Integration by Parts", day: "Sat", date: "Dec 12", time: "8:00 AM", place: "Colombo 07 Hall + Online", seats: 18 },
  { title: "2026 Revision · Statics Marathon", day: "Sun", date: "Dec 13", time: "1:30 PM", place: "Online (Zoom)", seats: 42 },
  { title: "2026 Paper Class #24", day: "Wed", date: "Dec 16", time: "4:00 PM", place: "Nugegoda Hall", seats: 9 },
];

export const potd = {
  q: "Evaluate $\\displaystyle\\int_0^{\\pi/2} \\frac{\\sin x}{\\sin x + \\cos x}\\,dx$",
  hint: "Try the substitution $x \\to \\frac{\\pi}{2} - x$ and add the two integrals.",
  answer: "\\frac{\\pi}{4}",
};

export const faqs = [
  { q: "Which batches are running right now?", a: "2026 Revision, 2027 Theory and 2028 Foundation. Each has a physical hall class and a live online stream." },
  { q: "How do I pay the class fee?", a: "Pay to the bank account shown in Enrollments, then upload a photo of your bank slip. We approve within 24 hours." },
  { q: "Are recordings available?", a: "Yes. Every enrolled student gets recordings for 14 days after each class inside My Classes." },
  { q: "Do you teach in Sinhala or English?", a: "Classes are in Sinhala with English terminology. Notes are bilingual." },
];

export const me = { id: "IA2026-0142", name: "Hasini Dissanayake", batch: "2026 A/L", average: 78.4, rank: 12, hue: 300, school: "Devi Balika Vidyalaya" };

export const topStudents = [
  { name: "Ravindu Silva", avg: 94.6, hue: 220 },
  { name: "Nethmi Perera", avg: 93.1, hue: 320 },
  { name: "Chamod Herath", avg: 91.8, hue: 160 },
];

export const announcements = [
  { title: "Paper #24 moved", body: "This Wednesday's paper class starts at 4:30 PM instead of 4:00 PM.", hue: 60 },
  { title: "New tute out", body: "Complex Numbers Tute 07 is now in Papers. Finish Q1 to Q12 before Saturday.", hue: 200 },
  { title: "Seminar 🎉", body: "Islandwide revision seminar on Jan 4 at BMICH. Free for enrolled students.", hue: 20 },
];

export type Post =
  | { id: string; kind: "question"; author: string; time: string; text: string; tex: string; topic: string; likes: number; comments: { by: string; text: string }[] }
  | { id: string; kind: "reel"; author: string; time: string; text: string; tex: string; duration: string; views: string; likes: number; comments: { by: string; text: string }[] }
  | { id: string; kind: "article"; author: string; time: string; title: string; text: string; read: string; likes: number; comments: { by: string; text: string }[] }
  | { id: string; kind: "post"; author: string; time: string; text: string; likes: number; comments: { by: string; text: string }[] };

export const posts: Post[] = [
  {
    id: "p1", kind: "question", author: "Kasun Sir", time: "2h", topic: "Differentiation",
    text: "Quick one before the paper class 👀 If $y = x^x$, find $\\frac{dy}{dx}$. Drop your method below.",
    tex: "y = x^{x} \\implies \\ln y = x\\ln x",
    likes: 214, comments: [{ by: "Chamod", text: "dy/dx = x^x(1 + ln x) 🔥" }, { by: "Sanduni", text: "Log differentiation saves the day" }],
  },
  {
    id: "p2", kind: "reel", author: "Kasun Sir", time: "5h", duration: "0:58", views: "12.4k",
    text: "The 60-second trick for $\\int \\sec x\\,dx$ that examiners love.",
    tex: "\\int \\sec x\\,dx = \\ln|\\sec x + \\tan x| + C",
    likes: 980, comments: [{ by: "Isuru", text: "Never forgetting this now" }],
  },
  {
    id: "p3", kind: "article", author: "Kasun Sir", time: "1d", read: "6 min read",
    title: "Projectiles without fear: 5 patterns that repeat every year",
    text: "From 2015 to 2025, the projectile question has followed only five shapes. Here's how to spot which one you're facing in the first 30 seconds, and the exact equations to write down.",
    likes: 431, comments: [],
  },
  {
    id: "p4", kind: "post", author: "Integral Academy", time: "2d",
    text: "Congratulations to our 2025 batch: 214 A passes and 9 island ranks in the top 50! 🏆 Thank you for the passion, the late night questions and the courage.",
    likes: 2310, comments: [{ by: "Nethmi", text: "Forever grateful Sir 🙏" }],
  },
  {
    id: "p5", kind: "question", author: "Kasun Sir", time: "3d", topic: "Complex Numbers",
    text: "Find all $z$ such that $z^3 = 8i$. Represent them on an Argand diagram.",
    tex: "z = 2\\,e^{i(\\pi/6 + 2k\\pi/3)},\\quad k = 0,1,2",
    likes: 167, comments: [],
  },
];

export const marksHistory = [
  { paper: "P15", you: 62, avg: 54 }, { paper: "P16", you: 68, avg: 55 }, { paper: "P17", you: 65, avg: 57 },
  { paper: "P18", you: 74, avg: 56 }, { paper: "P19", you: 79, avg: 58 }, { paper: "P20", you: 76, avg: 59 },
  { paper: "P21", you: 84, avg: 60 }, { paper: "P22", you: 88, avg: 61 },
];

export const topics = [
  { topic: "Calculus", score: 88 }, { topic: "Algebra", score: 76 }, { topic: "Vectors", score: 70 },
  { topic: "Statics", score: 64 }, { topic: "Dynamics", score: 81 }, { topic: "Probability", score: 72 },
];

export const badges = [
  { name: "Integral Ninja", desc: "10 integration questions in a row", icon: "∫" },
  { name: "Streak 30", desc: "Solved POTD for 30 days", icon: "🔥" },
  { name: "Top 20", desc: "Ranked top 20 in a paper", icon: "🏅" },
  { name: "Vector Voyager", desc: "Completed all vector tutes", icon: "→" },
  { name: "Early Bird", desc: "First to answer 5 times", icon: "🌅" },
];

export const courses = [
  { id: "c1", name: "2026 A/L Revision", fee: 3500, schedule: "Sun 1:30 PM · Online + Hall", students: 842, status: "enrolled" as const },
  { id: "c2", name: "2026 Paper Class", fee: 2500, schedule: "Wed 4:00 PM · Nugegoda", students: 610, status: "pending" as const },
  { id: "c3", name: "2027 Theory", fee: 3000, schedule: "Sat 8:00 AM · Colombo 07", students: 1104, status: "open" as const },
  { id: "c4", name: "Statics Crash Course", fee: 4500, schedule: "Dec 20 to 24 · Online", students: 233, status: "open" as const },
];

export const papers = [
  { title: "2025 A/L Combined Maths · Paper I", type: "Past papers", size: "2.1 MB", tag: "Marking scheme" },
  { title: "2025 A/L Combined Maths · Paper II", type: "Past papers", size: "2.4 MB", tag: "Marking scheme" },
  { title: "Integral Model Paper #24", type: "Model papers", size: "1.3 MB", tag: "New" },
  { title: "Integral Model Paper #23", type: "Model papers", size: "1.2 MB", tag: "Answers" },
  { title: "Complex Numbers · Tute 07", type: "Tutorials", size: "860 KB", tag: "New" },
  { title: "Vectors · Tute 04", type: "Tutorials", size: "740 KB", tag: "" },
  { title: "2024 A/L Combined Maths · Paper I", type: "Past papers", size: "2.0 MB", tag: "" },
];

export const groups = [
  { id: "g1", name: "2026 Revision Batch", last: "Sir: Paper #24 is at 4:30 today", unread: 4, hue: 240 },
  { id: "g2", name: "Paper Class · Nugegoda", last: "Dilki: Q7 (b) anyone?", unread: 0, hue: 30 },
  { id: "g3", name: "Statics Doubts", last: "Kavindu: Thanks for the diagram!", unread: 1, hue: 160 },
];

export const groupMessages = [
  { by: "Kasun Sir", text: "Good morning everyone ☀️ Today's POTD is up. Hint: symmetry.", mine: false, time: "7:02" },
  { by: "Chamod", text: "Got π/4! Used the King's property 👑", mine: false, time: "7:15" },
  { by: "Hasini Dissanayake", text: "Sir, will Paper #24 cover projectiles?", mine: true, time: "7:20" },
  { by: "Kasun Sir", text: "Yes, projectiles and relative velocity. Revise tute 05.", mine: false, time: "7:31" },
];

export const notifications = [
  { text: "Your enrollment for 2026 Paper Class is pending approval.", time: "10m", kind: "warm" },
  { text: "Paper #22 marks released: you scored 88 (Rank 9). 🎉", time: "2h", kind: "primary" },
  { text: "Kasun Sir replied to your comment.", time: "5h", kind: "primary" },
  { text: "New tute: Complex Numbers Tute 07.", time: "1d", kind: "muted" },
];

export const pendingApprovals = [
  { id: "a1", student: "Pasindu Kumara", sid: "IA2026-0311", course: "2026 Paper Class", amount: 2500, bank: "BOC · Ref 88213", hue: 200 },
  { id: "a2", student: "Ishara Madushani", sid: "IA2027-0098", course: "2027 Theory", amount: 3000, bank: "Sampath · Ref 10293", hue: 330 },
  { id: "a3", student: "Hasini Dissanayake", sid: "IA2026-0142", course: "2026 Paper Class", amount: 2500, bank: "HNB · Ref 55120", hue: 300 },
  { id: "a4", student: "Yasiru Gunawardena", sid: "IA2027-0101", course: "Statics Crash Course", amount: 4500, bank: "Commercial · Ref 77731", hue: 120 },
];

export const students = [
  { sid: "IA2026-0001", name: "Ravindu Silva", batch: "2026", avg: 94.6, status: "Active" },
  { sid: "IA2026-0007", name: "Nethmi Perera", batch: "2026", avg: 93.1, status: "Active" },
  { sid: "IA2026-0019", name: "Chamod Herath", batch: "2026", avg: 91.8, status: "Active" },
  { sid: "IA2026-0142", name: "Hasini Dissanayake", batch: "2026", avg: 78.4, status: "Active" },
  { sid: "IA2027-0098", name: "Ishara Madushani", batch: "2027", avg: 71.2, status: "Pending" },
  { sid: "IA2026-0311", name: "Pasindu Kumara", batch: "2026", avg: 66.0, status: "Pending" },
  { sid: "IA2027-0044", name: "Kavindu Rajapaksha", batch: "2027", avg: 58.9, status: "Inactive" },
];

export const moderation = [
  { id: "m1", by: "Unknown_22", text: "Selling leaked papers DM me", reason: "Spam" },
  { id: "m2", by: "Sahan", text: "This question is wrong, the answer should be 2π not π", reason: "Flagged by 3 users" },
  { id: "m3", by: "Dilki", text: "Can someone share the zoom link in the comments?", reason: "Link request" },
];
