// Official Sri Lankan G.C.E. Advanced Level Combined Mathematics Syllabus Taxonomy
// Reference: National Institute of Education (NIE) Sri Lanka — Combined Mathematics Syllabus (2019 revision)
// Clearly distinguishes official syllabus topics (`syllabus`) from Olympiad/multi-chapter enrichment (`enrichment`).

export const SYLLABUS_VERSIONS = [
  { id: "2019-lk-al", label_en: "G.C.E. A/L Combined Mathematics (2019 Sri Lanka NIE)", label_si: "අ.පො.ස. උසස් පෙළ සංයුක්ත ගණිතය (2019 ශ්‍රී ලංකා නිර්දේශය)" },
  { id: "2019-lk-al-plus", label_en: "G.C.E. A/L + Olympiad Enrichment", label_si: "අ.පො.ස. උසස් පෙළ + ඔලිම්පියාඩ් පෝෂණ" },
];

export const WEEKLY_DIFFICULTY_DEFAULT = {
  monday: "medium",
  tuesday: "medium",
  wednesday: "hard",
  thursday: "hard",
  friday: "very_hard",
  saturday: "very_hard",
  sunday: "supreme",
};

export const DIFFICULTY_LEVELS = [
  { key: "foundation", label_en: "Foundation", label_si: "මූලික", min_minutes: 3, max_minutes: 6, color: "sky" },
  { key: "medium", label_en: "Medium", label_si: "මධ්‍යම", min_minutes: 5, max_minutes: 10, color: "blue" },
  { key: "hard", label_en: "Hard", label_si: "දුෂ්කර", min_minutes: 10, max_minutes: 20, color: "indigo" },
  { key: "very_hard", label_en: "Very Hard", label_si: "ඉතා දුෂ්කර", min_minutes: 15, max_minutes: 30, color: "amber" },
  { key: "supreme", label_en: "Supreme Challenge", label_si: "විශිෂ්ට අභියෝගය", min_minutes: 20, max_minutes: 45, color: "gold" },
];

export const PURE_MATHS_CHAPTERS = [
  { id: "algebra", name_en: "Algebra", name_si: "වීජ ගණිතය", scope: "syllabus", subtopics: ["Identities", "Simultaneous systems", "Surds"] },
  { id: "quadratic_equations", name_en: "Quadratic Equations", name_si: "වර්ගජ සමීකරණ", scope: "syllabus", subtopics: ["Discriminant", "Sum and product of roots", "Symmetric functions"] },
  { id: "polynomials", name_en: "Polynomials", name_si: "බහුපද ශ්‍රිත", scope: "syllabus", subtopics: ["Remainder theorem", "Factor theorem", "Cubic roots"] },
  { id: "inequalities", name_en: "Inequalities", name_si: "අසමානතා", scope: "syllabus", subtopics: ["Rational inequalities", "Modulus inequalities", "AM-GM"] },
  { id: "partial_fractions", name_en: "Partial Fractions", name_si: "භාගික භාග", scope: "syllabus", subtopics: ["Distinct linear", "Repeated linear", "Irreducible quadratic"] },
  { id: "functions", name_en: "Functions", name_si: "ශ්‍රිත", scope: "syllabus", subtopics: ["Domain and range", "Composite functions", "Inverse functions"] },
  { id: "logarithms", name_en: "Logarithms", name_si: "ලඝුගණක", scope: "syllabus", subtopics: ["Change of base", "Logarithmic equations", "Natural log"] },
  { id: "indices", name_en: "Indices", name_si: "දර්ශක", scope: "syllabus", subtopics: ["Exponential equations", "Hidden quadratics"] },
  { id: "sequences_series", name_en: "Sequences and Series", name_si: "අනුක්‍රම හා ශ්‍රේණි", scope: "syllabus", subtopics: ["Arithmetic progression", "Geometric progression", "Method of differences"] },
  { id: "mathematical_induction", name_en: "Mathematical Induction", name_si: "ගණිත අභ්‍යුහනය", scope: "syllabus", subtopics: ["Summation identities", "Divisibility"] },
  { id: "binomial_expansion", name_en: "Binomial Expansion", name_si: "ද්විපද ප්‍රසාරණය", scope: "syllabus", subtopics: ["General term", "Term independent of x", "Rational index"] },
  { id: "permutations_combinations", name_en: "Permutations and Combinations", name_si: "සංකරණ හා සංයෝජන", scope: "syllabus", subtopics: ["Arrangements with restrictions", "Selections", "Circular arrangements"] },
  { id: "trigonometry", name_en: "Trigonometry", name_si: "ත්‍රිකෝණමිතිය", scope: "syllabus", subtopics: ["Compound angles", "Harmonic form", "Inverse trig"] },
  { id: "trigonometric_identities", name_en: "Trigonometric Identities", name_si: "ත්‍රිකෝණමිතික අනන්‍යතා", scope: "syllabus", subtopics: ["Sum to product", "Double and half angles"] },
  { id: "trigonometric_equations", name_en: "Trigonometric Equations", name_si: "ත්‍රිකෝණමිතික සමීකරණ", scope: "syllabus", subtopics: ["General solution", "Principal interval"] },
  { id: "coordinate_geometry", name_en: "Coordinate Geometry", name_si: "ඛණ්ඩාංක ජ්‍යාමිතිය", scope: "syllabus", subtopics: ["Section formula", "Locus", "Area of polygons"] },
  { id: "straight_lines", name_en: "Straight Lines", name_si: "සරල රේඛා", scope: "syllabus", subtopics: ["Perpendicular distance", "Angle between lines", "Reflections"] },
  { id: "circles", name_en: "Circles", name_si: "වෘත්ත", scope: "syllabus", subtopics: ["Tangents and normals", "Orthogonal circles", "Chord length"] },
  { id: "limits", name_en: "Limits", name_si: "සීමා", scope: "syllabus", subtopics: ["Trigonometric limits", "Algebraic indeterminate forms", "Limits at infinity"] },
  { id: "differentiation", name_en: "Differentiation", name_si: "අවකලනය", scope: "syllabus", subtopics: ["Chain, product, quotient", "Implicit differentiation", "Parametric differentiation"] },
  { id: "applications_differentiation", name_en: "Applications of Differentiation", name_si: "අවකලනයේ යෙදීම්", scope: "syllabus", subtopics: ["Maxima and minima", "Related rates", "Tangents and normals"] },
  { id: "integration", name_en: "Integration", name_si: "අනුකලනය", scope: "syllabus", subtopics: ["Substitution", "Integration by parts", "Partial fractions"] },
  { id: "definite_integrals", name_en: "Definite Integrals", name_si: "නිශ්චිත අනුකල", scope: "syllabus", subtopics: ["Symmetry properties", "King's rule", "Reduction"] },
  { id: "applications_integration", name_en: "Applications of Integration", name_si: "අනුකලනයේ යෙදීම්", scope: "syllabus", subtopics: ["Area between curves", "Volume of revolution"] },
  { id: "differential_equations", name_en: "Differential Equations", name_si: "අවකල සමීකරණ", scope: "syllabus", subtopics: ["Variable separable", "First-order linear", "Initial value problems"] },
  { id: "complex_numbers", name_en: "Complex Numbers", name_si: "සංකීර්ණ සංඛ්‍යා", scope: "syllabus", subtopics: ["Argand diagram", "De Moivre's theorem", "Complex loci"] },
  { id: "matrices", name_en: "Matrices", name_si: "න්‍යාස", scope: "syllabus", subtopics: ["Determinants", "Inverse matrices", "Linear systems"] },
  { id: "vectors", name_en: "Vectors", name_si: "දෛශික", scope: "syllabus", subtopics: ["Scalar product", "Projections", "Vector geometry"] },
  { id: "olympiad_enrichment", name_en: "Olympiad & Functional Enrichment", name_si: "ඔලිම්පියාඩ් සහ විශේෂ ගණිතය", scope: "enrichment", subtopics: ["Functional equations", "Symmetry integrals", "Number theory"] },
];

export const APPLIED_MATHS_CHAPTERS = [
  { id: "rectilinear_motion", name_en: "Rectilinear Motion", name_si: "සරල රේඛීය චලිතය", scope: "syllabus", subtopics: ["Constant acceleration", "Two-body catch-up", "Vertical motion"] },
  { id: "displacement_time_graphs", name_en: "Displacement-Time Graphs", name_si: "විස්ථාපන-කාල ප්‍රස්තාර", scope: "syllabus", subtopics: ["Average vs instantaneous velocity", "Parabolic s-t curves"] },
  { id: "velocity_time_graphs", name_en: "Velocity-Time Graphs", name_si: "ප්‍රවේග-කාල ප්‍රස්තාර", scope: "syllabus", subtopics: ["Signed displacement", "Total distance", "Piecewise motion"] },
  { id: "acceleration_time_graphs", name_en: "Acceleration-Time Graphs", name_si: "ත්වරණ-කාල ප්‍රස්තාර", scope: "syllabus", subtopics: ["Area under a-t graph", "Velocity increments"] },
  { id: "relative_velocity", name_en: "Relative Velocity", name_si: "සාපේක්ෂ ප්‍රවේගය", scope: "syllabus", subtopics: ["River crossing", "Closest distance of approach", "Wind and aircraft"] },
  { id: "projectiles", name_en: "Projectiles", name_si: "ප්‍රක්ෂිප්ත", scope: "syllabus", subtopics: ["Range and max height", "Trajectory equation", "Elevated launch"] },
  { id: "newtons_laws", name_en: "Newton's Laws of Motion", name_si: "නිව්ටන්ගේ චලිත නියම", scope: "syllabus", subtopics: ["Force balance", "Accelerating frames", "Lifts"] },
  { id: "friction", name_en: "Friction", name_si: "ඝර්ෂණය", scope: "syllabus", subtopics: ["Limiting equilibrium", "Angle of friction", "Rough surfaces"] },
  { id: "connected_particles", name_en: "Connected Particles", name_si: "සම්බන්ධිත අංශු", scope: "syllabus", subtopics: ["Atwood machine", "Table-edge pulleys", "String tension"] },
  { id: "inclined_planes", name_en: "Inclined Planes", name_si: "ආනත තල", scope: "syllabus", subtopics: ["Smooth incline", "Rough incline", "Incline with pulley"] },
  { id: "work_energy_power", name_en: "Work, Energy and Power", name_si: "කාර්යය, ශක්තිය සහ ජවය", scope: "syllabus", subtopics: ["Work-energy theorem", "Mechanical power P=Fv", "Conservative forces"] },
  { id: "impulse_momentum", name_en: "Impulse and Momentum", name_si: "ආවේගය සහ ගම්‍යතාව", scope: "syllabus", subtopics: ["Wall rebound", "Conservation of momentum"] },
  { id: "collisions", name_en: "Collisions", name_si: "ගැටුම්", scope: "syllabus", subtopics: ["Newton's law of restitution", "Kinetic energy loss", "Successive impacts"] },
  { id: "circular_motion", name_en: "Circular Motion", name_si: "වෘත්තාකාර චලිතය", scope: "syllabus", subtopics: ["Conical pendulum", "Banked track", "Vertical circle"] },
  { id: "simple_harmonic_motion", name_en: "Simple Harmonic Motion", name_si: "සරල අනුවර්තී චලිතය", scope: "syllabus", subtopics: ["Period and amplitude", "Phase time intervals", "Energy in SHM"] },
  { id: "equilibrium", name_en: "Equilibrium", name_si: "සමතුලිතතාව", scope: "syllabus", subtopics: ["Coplanar forces", "Lami's theorem", "Force resolution"] },
  { id: "moments", name_en: "Moments", name_si: "ඝූර්ණ", scope: "syllabus", subtopics: ["Non-uniform rods", "Tipping point", "Support reactions"] },
  { id: "centre_of_gravity", name_en: "Centre of Gravity", name_si: "ගුරුත්ව කේන්ද්‍රය", scope: "syllabus", subtopics: ["Composite laminae", "Cutout bodies"] },
  { id: "statics", name_en: "Statics", name_si: "ස්ථිතිකය", scope: "syllabus", subtopics: ["Ladder equilibrium", "Friction & moments", "Jointed frameworks"] },
  { id: "probability", name_en: "Probability", name_si: "සම්භාවිතාව", scope: "syllabus", subtopics: ["Conditional probability", "Bayes' theorem", "Binomial probability"] },
  { id: "statistics", name_en: "Statistics", name_si: "සංඛ්‍යානය", scope: "syllabus", subtopics: ["Pooled mean & variance", "Linear scaling", "Standard deviation"] },
  { id: "mechanics_enrichment", name_en: "Applied Mechanics Enrichment", name_si: "ව්‍යවහාරික යාන්ත්‍ර විද්‍යා පෝෂණ", scope: "enrichment", subtopics: ["Coupled conservation", "Optimal launch on slope"] },
];

export const ALL_SYLLABUS_CHAPTERS = [
  ...PURE_MATHS_CHAPTERS.map((c) => ({ ...c, subject: "pure" })),
  ...APPLIED_MATHS_CHAPTERS.map((c) => ({ ...c, subject: "applied" })),
];

export function getChapterMeta(chapterNameOrId) {
  const q = String(chapterNameOrId || "").trim().toLowerCase();
  return (
    ALL_SYLLABUS_CHAPTERS.find(
      (c) => c.id === q || c.name_en.toLowerCase() === q || c.name_si === chapterNameOrId,
    ) || null
  );
}
