// Real-World Photographic Stories, Interactive Challenges, Polls & Institutional Insights
// - Photographs are fetched live from NASA Image & Video Library (Public Domain) or Wikimedia Commons
//   (CC / Public Domain) with exact photographer, license, and source URL, then cached server-side.
// - Every entry has a unique `starter_code` for 100% idempotent initialization without duplicates.
// - Never duplicates the 64-post evergreen library (`pm-*`, `am-*`, etc.).

export const REAL_WORLD_PHOTO_STORIES = [
  {
    starter_code: "rw-photo-01-f1-downforce",
    subject_category: "applied_maths",
    content_format: "physics_demo",
    media_format: "photo_story",
    topic: "Applied Maths · Circular Motion",
    title: "Could a Formula One Car Drive Upside Down? The Physics of Downforce",
    summary_en: `Imagine driving a Formula One car through a tunnel and gradually moving from the road onto its ceiling. Could the car remain attached without falling?

The answer lies in aerodynamic downforce. While an aircraft uses its wings to generate upward lift, a Formula One car uses inverted wings and shaped underfloor Venturi tunnels to push air upward and press the car downward toward the track.

The magnitude of aerodynamic downforce can be approximated by:

$$F = \\frac{1}{2}\\rho v^2 A C_L$$

This means doubling speed can theoretically produce four times the downforce when other factors stay constant. At high speed, downforce exceeds the car's weight ($mg$), raising tyre normal reaction $R = mg + F$ so static friction $F_s \\le \\mu R$ survives extreme cornering acceleration $a = \\frac{v^2}{r}$. While inverted driving becomes theoretically possible, practical engineering hurdles such as fuel and oil delivery under inverted gravity remain.`,
    summary_si:
      "ෆෝමියුලා 1 රථයක් අධික වේගයෙන් ධාවනය වන විට එහි පියාපත් සහ පතුලේ වායු ප්‍රවාහය මගින් උත්පාදනය කරන පහළ තෙරපුම් බලය (downforce $F = \\frac{1}{2}\\rho v^2 A C_L$) රථයේ බර ඉක්මවා යයි. ඒ නිසා සෛද්ධාන්තිකව උමගක සිවිලිමේ පවා උඩු යටිකුරුව ධාවනය කළ හැකි මට්ටමේ ග්‍රහණයක් ලැබේ.",
    discussion_prompt:
      "What would happen if the driver suddenly reduced speed while travelling along the ceiling of the tunnel?",
    guess_prompt: "Before revealing: if speed doubles ($2v$) on the same curve, does required centripetal force double or quadruple?",
    guess_reveal: "It QUADRUPLES ($4\\times$)! Because $a = \\frac{(2v)^2}{r} = 4\\frac{v^2}{r}$, aerodynamic downforce (which also scales with $v^2$!) is essential for high-speed corners.",
    media_source: { type: "wikimedia", query: "Formula 1 race car cornering", fallbackTitle: "File:Lewis Hamilton 2016 Malaysia FP2 1.jpg" },
    external_url: "https://en.wikipedia.org/wiki/Downforce",
    publisher: "Integral Academy · Wikimedia Commons",
  },
  {
    starter_code: "rw-photo-02-suspension-bridge",
    subject_category: "applied_maths",
    content_format: "engineering_app",
    media_format: "photo_story",
    topic: "Engineering · Parabolas & Statics",
    title: "How Suspension Bridges Turn Uniform Roadway Weight Into a Pure Parabola",
    summary_en: `Look closely at the graceful curve of a suspension bridge's main steel cables. Many people assume every hanging cable forms the same shape, yet bridge statics reveals a fascinating surprise.

A free chain supporting only its own weight hangs in a hyperbolic cosine curve called a **catenary** ($y = a\\cosh(x/a)$). On a suspension bridge, however, the heavy flat roadway deck carries a nearly uniform horizontal weight $w$ per metre, transferred upward through vertical suspender ropes. Balancing horizontal tension $H$ and vertical load $wx$ on a cable segment gives:

$$\\frac{dy}{dx} = \\frac{wx}{H} \\implies y = \\frac{wx^2}{2H}$$

A single integration turns static equilibrium into a pure parabola — the exact curve you study in A/L Coordinate Geometry!`,
    summary_si:
      "එල්ලෙන පාලමක තිරස් මාර්ග බර සිරස් කේබල් මගින් ඒකාකාරව බෙදා හැරෙන විට සමතුලිතතා සමීකරණය $\\frac{d^2y}{dx^2} = \\frac{w}{H}$ මගින් ප්‍රධාන කේබලය නිවැරදි පරාවලයක හැඩය ගනී.",
    discussion_prompt:
      "Where is tension $T = H\\sec\\theta$ greatest along a suspension bridge main cable — at the lowest mid-span point or at the towers?",
    guess_prompt: "Predict before reading: where does the main suspension cable experience MAXIMUM tension?",
    guess_reveal: "At the top of the towers! Since horizontal tension $H$ is constant everywhere and $T = H\\sec\\theta$, tension peaks where slope angle $\\theta$ is steepest — right at the tower saddles.",
    media_source: { type: "wikimedia", query: "Golden Gate Bridge suspension cables", fallbackTitle: "File:GoldenGateBridge-001.jpg" },
    external_url: "https://en.wikipedia.org/wiki/Suspension_bridge",
    publisher: "Integral Academy · Wikimedia Commons",
  },
  {
    starter_code: "rw-photo-03-rocket-equation",
    subject_category: "applied_maths",
    content_format: "space_astronomy",
    media_format: "photo_story",
    topic: "Space & Calculus · Variable Mass",
    title: "Why 85% of a Rocket at Liftoff Is Fuel: The Tsiolkovsky Rocket Equation",
    summary_en: `Stand beside an orbital rocket on the launch pad and almost everything you see is propellant — typically 85% to 90% of the vehicle's total liftoff mass. Why is reaching orbit so unforgiving?

Unlike a car pushing against asphalt, a rocket accelerates in vacuum by throwing exhaust mass backward at speed $v_e$. Every extra kilogram of payload requires extra fuel to accelerate it, and that fuel itself requires even more fuel to lift off the pad! Applying conservation of momentum to a variable-mass system ($m\\,dv = -v_e\\,dm$) and integrating from initial mass $m_0$ to final dry mass $m_f$ gives Konstantin Tsiolkovsky's rocket equation:

$$\\Delta v = v_e \\ln\\!\\left(\\frac{m_0}{m_f}\\right)$$

Because the logarithm grows slowly, required fuel mass increases *exponentially* with target velocity — which is why orbital rockets jettison empty stages mid-flight.`,
    summary_si:
      "රොකට්ටුවක් ගුවන්ගත වන විට ඉන්ධන දහනය වී ස්කන්ධය අඩු වන බැවින් ගම්‍යතා සංස්ථිතිය අනුකලනය කිරීමෙන් $\\Delta v = v_e \\ln(m_0/m_f)$ ලැබේ.",
    discussion_prompt:
      "Why do orbital rockets drop empty booster stages mid-flight instead of carrying one giant tank all the way to orbit?",
    media_source: { type: "nasa", query: "Artemis I rocket launch pad liftoff" },
    external_url: "https://www.nasa.gov/mission/artemis-i/",
    publisher: "NASA Public Domain",
  },
  {
    starter_code: "rw-photo-04-jwst-deep-field",
    subject_category: "physics",
    content_format: "space_astronomy",
    media_format: "photo_story",
    topic: "Space & Astronomy · Gravitational Lensing",
    title: "Curved Spacetime as a Cosmic Magnifying Glass in Webb's Deep Field",
    summary_en: `Look carefully at the bright galaxy cluster near the centre of the James Webb Space Telescope's deep-field photograph. Notice the stretched, glowing orange arcs curving around it? Those are not curved galaxies — they are distant background galaxies whose light was bent across billions of light-years.

In General Relativity, mass and energy curve the geometry of spacetime itself. Photons follow the straightest possible paths (geodesics) through that curved space, deflecting around a massive cluster by angle:

$$\\alpha = \\frac{4GM}{c^2 b}$$

Because this gravitational lens magnifies faint objects far behind the cluster, astronomers can study galaxies that formed just a few hundred million years after the Big Bang — and map invisible dark matter by measuring how strongly the light bends.`,
    summary_si:
      "දැවැන්ත මන්දාකිණි පොකුරු මගින් අවකාශ-කාලය නැමීම නිසා පිටුපසින් ඇති දුරස්ථ මන්දාකිණිවල ආලෝකය වක්‍ර වී විශාලනය වේ (ගුරුත්වාකර්ෂණ කාචකරණය).",
    discussion_prompt:
      "How does gravitational lensing help astronomers detect invisible dark matter inside galaxy clusters?",
    media_source: { type: "nasa", query: "James Webb Space Telescope first deep field SMACS 0723" },
    external_url: "https://science.nasa.gov/mission/webb/",
    publisher: "NASA / ESA / CSA / STScI",
  },
  {
    starter_code: "rw-photo-05-aircraft-windows",
    subject_category: "science_engineering",
    content_format: "engineering_app",
    media_format: "photo_story",
    topic: "Science in Real Life · Stress Concentration",
    title: "Why Are Airplane Windows Always Rounded Instead of Square?",
    summary_en: `Next time you board an airliner, glance at the cabin windows. Every pressurised commercial jet uses smoothly rounded oval corners — never sharp rectangles. That design rule was written through hard-won engineering calculus in the 1950s.

At 11 kilometres altitude, thin outside air forces the fuselage to inflate slightly on every flight like an aluminium balloon. Elasticity theory proves that around an elliptical opening of half-axes $a$ and $b$, local stress concentrates by the factor:

$$K_t = 1 + 2\\frac{a}{b}$$

At a sharp $90^\\circ$ square corner, the corner curvature radius approaches zero ($b \\to 0$), causing theoretical stress to skyrocket and nucleate microscopic metal-fatigue cracks. Rounding window corners channels cabin pressure smoothly around the opening across tens of thousands of flights.`,
    summary_si:
      "හතරැස් කොනක වක්‍රතා අරය ශුන්‍යයට ආසන්න වන විට ප්‍රත්‍යාබල සාන්ද්‍රණය අධික වී ලෝහ ඉරිතැලීම් ඇති වේ. වටකුරු කවුළු මගින් පීඩනය සුමටව බෙදා හරී.",
    guess_prompt: "Guess before reading: why did 1950s engineers ban rectangular windows on pressurized jetliners?",
    guess_reveal: "Sharp corners concentrate hoop stress dramatically during pressurization cycles, triggering fatigue fractures. Rounded corners keep stress smoothly distributed.",
    media_source: { type: "wikimedia", query: "airplane cabin window view sky wing", fallbackTitle: "File:Airplane window view.jpg" },
    external_url: "https://en.wikipedia.org/wiki/Stress_concentration",
    publisher: "Integral Academy · Wikimedia Commons",
  },
  {
    starter_code: "rw-photo-06-cricket-swing",
    subject_category: "physics",
    content_format: "physics_demo",
    media_format: "photo_story",
    topic: "Physics of Sports · Fluid Dynamics",
    title: "Why Does a Cricket Ball Swing Through the Air — and Reverse Swing Later?",
    summary_en: `Have you ever watched a Sri Lankan fast bowler make a new red leather ball drift sharply away from the batter — and then, 35 overs later with an older ball, make it swing the exact opposite way?

The secret is asymmetric boundary-layer physics. Bowlers polish one hemisphere smooth while letting the other roughen naturally. On a new ball angled slightly at the seam, laminar air separates early on the smooth side while turbulent air trips over the seam and clings longer on the rough side, deflecting the wake sideways and creating a net pressure force toward the rough side.

Later, when the rough side becomes sufficiently scuffed and ball speed exceeds ~135 km/h, turbulence trips earlier ahead of the seam, flipping the wake asymmetry and triggering **reverse swing** — pure fluid dynamics in action on the pitch.`,
    summary_si:
      "ක්‍රිකට් පන්දුවේ එක් පැත්තක් ඔප දමා අනෙක් පැත්ත රළුව තැබීමෙන් දෙපස වායු ප්‍රවාහයේ පීඩන වෙනසක් ඇති වී පන්දුව අහසේ වක්‍රව ගමන් කරයි.",
    discussion_prompt:
      "Why do fast bowlers polish only one hemisphere of the ball and angle the seam slightly toward slips?",
    media_source: { type: "wikimedia", query: "red leather cricket ball seam", fallbackTitle: "File:Cricketball.jpg" },
    external_url: "https://en.wikipedia.org/wiki/Swing_bowling",
    publisher: "Integral Academy · Wikimedia Commons",
  },
  {
    starter_code: "rw-photo-07-roller-coaster",
    subject_category: "applied_maths",
    content_format: "physics_demo",
    media_format: "photo_story",
    topic: "Applied Maths · Vertical Circular Motion",
    title: "Why Modern Roller Coaster Loops Are Teardrop-Shaped Instead of Perfect Circles",
    summary_en: `Early 19th-century roller coasters tried building perfectly circular vertical loops — and quickly injured riders with crushing forces at the bottom of the circle. Modern coasters always use a tall teardrop shape called a **clothoid loop**.

A/L Applied Mathematics explains why in two lines! To avoid losing contact at the top of a circle of radius $r$, energy conservation requires minimum entry speed $v_{\\text{bottom}} = \\sqrt{5gr}$. Plugging that into vertical circular motion $N - mg = \\frac{mv^2}{r}$ yields:

$$N_{\\text{bottom}} = mg + \\frac{m(5gr)}{r} = 6mg$$

Six times your own body weight is brutally uncomfortable! By using a tighter radius $r_{\\text{top}}$ at the peak (where speed is slowest) and a wider radius $r_{\\text{bottom}}$ at the base (where speed is highest), a clothoid loop keeps rider g-forces near a smooth, thrilling $3.5g$ throughout.`,
    summary_si:
      "සම්පූර්ණ වෘත්තාකාර ලූපයක පහළදී $6g$ තරම් අධික බලයක් දැනේ. කඳුළු හැඩැති (clothoid) ලූපයක ඉහළ අරය කුඩා කර පහළ අරය විශාල කිරීමෙන් ගමන ආරක්ෂිත කරයි.",
    discussion_prompt:
      "If a roller coaster enters a circular loop of radius $r$ at speed $\\sqrt{5gr}$, show using energy and $N - mg = mv^2/r$ that the bottom reaction is $6mg$.",
    media_source: { type: "wikimedia", query: "roller coaster loop", fallbackTitle: "" },
    external_url: "https://en.wikipedia.org/wiki/Vertical_loop",
    publisher: "Integral Academy · Wikimedia Commons",
  },
  {
    starter_code: "rw-photo-08-black-hole",
    subject_category: "physics",
    content_format: "space_astronomy",
    media_format: "photo_story",
    topic: "Space & Relativity · Black Holes",
    title: "The Event Horizon Shadow: Computing a Black Hole's Schwarzschild Radius",
    summary_en: `In 2019, the Event Horizon Telescope linked radio dishes across the globe into an Earth-sized virtual interferometer to capture the first direct image of a supermassive black hole's shadow at the heart of galaxy M87 — 55 million light-years away.

Even light cannot escape once it crosses the event horizon. Remarkably, setting the classical Newtonian escape velocity $\\sqrt{\\frac{2GM}{r}}$ equal to the speed of light $c$ produces the exact General Relativity formula for a non-rotating black hole's **Schwarzschild radius**:

$$r_s = \\frac{2GM}{c^2}$$

If you compressed Earth's entire mass to its Schwarzschild radius, it would shrink to roughly 9 millimetres — smaller than a marble. For M87* (6.5 billion solar masses), that dark boundary stretches wider than our entire solar system.`,
    summary_si:
      "විමුක්ති ප්‍රවේගය ආලෝකයේ වේගය $c$ ට සමාන වන අරය $r_s = \\frac{2GM}{c^2}$ කළු කුහරයක සිද්ධි ක්ෂිතිජය (Event Horizon) නිර්ණය කරයි.",
    discussion_prompt:
      "Estimate the Schwarzschild radius of the Sun ($M \\approx 2\\times 10^{30}\\text{ kg}$, $G \\approx 6.67\\times 10^{-11}$, $c \\approx 3\\times 10^8\\text{ m s}^{-1}$).",
    media_source: { type: "nasa", query: "Event Horizon Telescope M87 black hole shadow" },
    external_url: "https://science.nasa.gov/universe/black-holes/",
    publisher: "NASA / Event Horizon Telescope",
  },
  {
    starter_code: "rw-photo-09-spiral-galaxy",
    subject_category: "pure_maths",
    content_format: "everyday_math",
    media_format: "photo_story",
    topic: "Pure Maths · Polar Curves",
    title: "Logarithmic Spirals Across 100,000 Light-Years: Polar Geometry in Galaxies",
    summary_en:
      "Many spiral galaxy arms closely follow the polar curve $r(\\theta) = a e^{b\\theta}$. Its defining mathematical property is self-similarity: the angle $\\psi$ between the radius vector and the tangent stays constant everywhere ($\\tan\\psi = 1/b$)!",
    summary_si:
      "මන්දාකිණි බාහු $r(\\theta) = a e^{b\\theta}$ ලඝුගණක සර්පිලය අනුගමනය කරයි. එහි විශේෂත්වය වන්නේ අරය සහ ස්පර්ශකය අතර කෝණය සැමතැනම නියත වීමයි.",
    discussion_prompt:
      "Using polar calculus $\\tan\\psi = \\frac{r}{dr/d\\theta}$, verify that $r = ae^{b\\theta}$ has constant pitch angle.",
    media_source: { type: "nasa", query: "Whirlpool Galaxy M51 Hubble spiral arms" },
    external_url: "https://science.nasa.gov/mission/hubble/",
    publisher: "NASA / ESA / Hubble",
  },
  {
    starter_code: "rw-photo-10-wind-turbines",
    subject_category: "science_engineering",
    content_format: "engineering_app",
    media_format: "photo_story",
    topic: "Engineering & Calculus · Betz's Limit",
    title: "Why No Wind Turbine Can Ever Capture More Than 59.3% of Wind Energy",
    summary_en: `Could we design a super-efficient wind turbine that captures 90% of the wind's kinetic energy? Physics says no — and a quick A/L differentiation problem proves the exact universal ceiling.

Think about what would happen if a turbine captured 100% of wind energy: the air behind the blades would stop completely, blocking fresh wind from entering! In 1919, Albert Betz modelled the airflow speed reduction fraction $a$ across the rotor disc and showed that power extraction follows $P = \\frac{1}{2}\\rho A v^3 C_p(a)$ where:

$$C_p(a) = 4a(1 - a)^2$$

Differentiating $\\frac{dC_p}{da} = 4(1-a)(1 - 3a) = 0$ reveals the unique maximum at $a = \\frac{1}{3}$, yielding $C_{p,\\max} = \\frac{16}{27} \\approx 59.3\\%$ — **Betz's Law**. No blade shape or material can ever beat that calculus limit!`,
    summary_si:
      "$C_p(a) = 4a(1-a)^2$ ශ්‍රිතය අවකලනය කිරීමෙන් ඕනෑම සුළං ටර්බයිනයකට ලබාගත හැකි උපරිම කාර්යක්ෂමතාව $\\frac{16}{27} \\approx 59.3\\%$ (බෙට්ස් නියමය) බව ඔප්පු කළ හැක.",
    discussion_prompt:
      "Differentiate $f(a) = 4a(1-a)^2$ for $0 < a < 1$ and verify that its maximum occurs at $a = 1/3$.",
    media_source: { type: "wikimedia", query: "wind turbines renewable energy landscape", fallbackTitle: "File:Wind turbines in southern California 2016.jpg" },
    external_url: "https://en.wikipedia.org/wiki/Betz%27s_law",
    publisher: "Integral Academy · Wikimedia Commons",
  },
  {
    starter_code: "rw-photo-11-lightning-plasma",
    subject_category: "physics",
    content_format: "physics_demo",
    media_format: "photo_story",
    topic: "Physics · Electrostatics & Waves",
    title: "Lightning Bolts: 3 Million Volts per Metre & Why Thunder Arrives Later",
    summary_en:
      "Dry air is normally an insulator until electric field strength reaches dielectric breakdown ($E \\approx 3\\times 10^6\\text{ V m}^{-1}$), ionizing a glowing plasma channel at ~30,000 K. Because light travels $880,000\\times$ faster than sound ($340\\text{ m s}^{-1}$), counting seconds between flash and thunder divides by 3 to give distance in kilometres!",
    summary_si:
      "වාතයේ විද්‍යුත් ක්ෂේත්‍ර තීව්‍රතාව $3\\times 10^6\\text{ V m}^{-1}$ ඉක්මවූ විට විදුලි කෙටීම් හටගනී. ආලෝකය සහ ශබ්දය අතර කාල පරතරය තත්පර 3න් බෙදීමෙන් කිලෝමීටර දුර ඇස්තමේන්තු කළ හැක.",
    discussion_prompt:
      "If you hear thunder 7.5 seconds after seeing a lightning flash at $25^\\circ\\text{C}$ ($v_{\\text{sound}} \\approx 346\\text{ m s}^{-1}$), how far away did it strike?",
    media_source: { type: "wikimedia", query: "lightning bolt night storm sky", fallbackTitle: "File:Lightning over Oradea Romania 2.jpg" },
    external_url: "https://en.wikipedia.org/wiki/Lightning",
    publisher: "Integral Academy · Wikimedia Commons",
  },
  {
    starter_code: "rw-photo-12-foucault-pendulum",
    subject_category: "applied_maths",
    content_format: "math_history",
    media_format: "photo_story",
    topic: "Math History · Simple Harmonic Motion",
    title: "Foucault's Pendulum: Proving Earth Rotates Without Looking at the Sky",
    summary_en:
      "In 1851, Léon Foucault suspended a 67-metre pendulum inside the Panthéon in Paris. While gravity keeps its period at $T = 2\\pi\\sqrt{L/g} \\approx 16.4\\text{ s}$, Earth rotates beneath its fixed swing plane at angular rate $\\Omega\\sin\\phi$ (where $\\phi$ is latitude)!",
    summary_si:
      "1851 දී ෆූකෝගේ දිගු අවලම්බය මගින් අහස නොබලාම පෘථිවිය භ්‍රමණය වන බව පෙන්වීය. එහි භ්‍රමණ සීඝ්‍රතාව අක්ෂාංශය $\\phi$ මත $\\Omega\\sin\\phi$ ලෙස රඳා පවතී.",
    guess_prompt: "Guess before reading: how fast would a Foucault pendulum precess right on the Equator ($\\phi = 0^\\circ$)?",
    guess_reveal: "Zero precession! Because $\\sin(0^\\circ) = 0$, the swing plane does not rotate at the equator — whereas at Colombo ($\\phi \\approx 6.9^\\circ\\text{ N}$), a full precession takes about 8.3 days!",
    media_source: { type: "wikimedia", query: "Foucault pendulum", fallbackTitle: "" },
    external_url: "https://en.wikipedia.org/wiki/Foucault_pendulum",
    publisher: "Integral Academy · Wikimedia Commons",
  },
  {
    starter_code: "rw-photo-13-quantum-computer",
    subject_category: "science_engineering",
    content_format: "cs_algorithms",
    media_format: "photo_story",
    topic: "Maths Behind Technology · Linear Algebra",
    title: "Inside a Quantum Computer: Complex Vectors & Unitary Matrices at 15 Millikelvin",
    summary_en: `Deep inside a gleaming gold dilution refrigerator cooled to 15 millikelvin — colder than intergalactic space — superconducting circuits perform computations using the exact complex numbers and matrices you study in A/L Pure Mathematics.

While a classical computer bit is strictly $0$ or $1$, a **qubit** exists in a complex linear superposition state on the unit sphere:

$$|\\psi\\rangle = \\alpha|0\\rangle + \\beta|1\\rangle, \\qquad |\\alpha|^2 + |\\beta|^2 = 1$$

Quantum logic gates are literally $2\\times 2$ unitary matrices ($U^{\\dagger}U = I$) that rotate this complex vector without changing its total probability length. When measured, the qubit collapses to $|0\\rangle$ with probability $|\\alpha|^2$ or $|1\\rangle$ with probability $|\\beta|^2$. Mastering complex algebra and linear transformations is the real gateway to quantum engineering.`,
    summary_si:
      "ක්වොන්ටම් පරිගණකවල කියුබිට් (qubit) අවස්ථා සංකීර්ණ සංඛ්‍යා සහ න්‍යාස වීජ ගණිතය මගින් නිරූපණය වේ ($|\\alpha|^2 + |\\beta|^2 = 1$).",
    discussion_prompt:
      "If a qubit is prepared with $\\alpha = \\frac{1}{\\sqrt{3}}$ and real $\\beta > 0$, what is the probability $|\\beta|^2$ of measuring $|1\\rangle$?",
    media_source: { type: "wikimedia", query: "quantum computer dilution refrigerator gold chandelier", fallbackTitle: "File:IBM Q system (Fraunhofer 2).jpg" },
    external_url: "https://en.wikipedia.org/wiki/Quantum_computing",
    publisher: "Integral Academy · Wikimedia Commons",
  },
  {
    starter_code: "rw-photo-14-solar-arrays",
    subject_category: "science_engineering",
    content_format: "engineering_app",
    media_format: "photo_story",
    topic: "Engineering · Vectors & Dot Product",
    title: "Solar Panel Tilt Optimization: Why Power Output Follows a Dot Product",
    summary_en:
      "Sunlight flux intercepted by a solar panel of area $A$ with surface normal $\\hat{n}$ under sun direction $\\hat{s}$ is $P = I_0 A (\\hat{n}\\cdot\\hat{s}) = I_0 A\\cos\\theta$. Vector dot products tell Sri Lankan solar engineers the exact tilt angle (~$7^\\circ$–$10^\\circ$ south) that maximizes annual kilowatt-hours!",
    summary_si:
      "සූර්ය පැනලයකට ලැබෙන ශක්තිය සූර්ය කිරණ දිශාව සහ පෘෂ්ඨ අභිලම්බය අතර තිත් ගුණිතය ($I_0 A\\cos\\theta$) මත රඳා පවතී.",
    discussion_prompt:
      "At what angle $\\theta$ between sunlight and the panel normal does power drop to exactly 50% of direct perpendicular sunlight?",
    media_source: { type: "wikimedia", query: "solar photovoltaic power plant panels", fallbackTitle: "File:Solar panels in Ogiinuur.jpg" },
    external_url: "https://en.wikipedia.org/wiki/Solar_irradiance",
    publisher: "Integral Academy · Wikimedia Commons",
  },
  {
    starter_code: "rw-photo-15-chemistry-flame",
    subject_category: "chemistry",
    content_format: "chemistry_discovery",
    media_format: "photo_story",
    topic: "Chemistry Around Us · Quantum Transitions",
    title: "Why Metal Salts Paint Fireworks in Distinct Colours: $E = \\frac{hc}{\\lambda}$",
    summary_en:
      "Heating copper, sodium, or strontium salts excites electrons to higher discrete shells. As they fall back down, each element emits photons of exact wavelength $\\lambda = \\frac{hc}{\\Delta E}$ — sodium glows vivid yellow (589 nm), copper emits blue-green, and strontium shines crimson red!",
    summary_si:
      "ලෝහ ලවණ රත් කිරීමේදී ඉලෙක්ට්‍රෝන ශක්ති මට්ටම් අතර පැනීමෙන් එක් එක් මූලද්‍රව්‍යයට ආවේණික තරංග ආයාමයක් ($\\lambda = hc/\\Delta E$) සහිත වර්ණවත් ආලෝකය විමෝචනය වේ.",
    discussion_prompt:
      "Which colour emits higher-energy photons per transition: violet potassium flame (~404 nm) or red strontium flame (~650 nm)?",
    media_source: { type: "wikimedia", query: "fireworks colorful night sky", fallbackTitle: "" },
    external_url: "https://en.wikipedia.org/wiki/Flame_test",
    publisher: "Integral Academy · Wikimedia Commons",
  },
  {
    starter_code: "rw-photo-16-ocean-waves",
    subject_category: "physics",
    content_format: "everyday_math",
    media_format: "photo_story",
    topic: "Applied Maths · Wave Mechanics",
    title: "Deep Ocean Swells vs Shallow-Water Tsunamis: Wave Speed Equations",
    summary_en:
      "In deep ocean water, surface waves travel at $v = \\sqrt{\\frac{g\\lambda}{2\\pi}}$, so longer wavelengths outrun shorter ripples. For tsunamis ($\lambda \\gg$ ocean depth $h$), the wave feels the seabed and travels at $v = \\sqrt{gh} \\approx 700\\text{ km/h}$ — as fast as a passenger jet!",
    summary_si:
      "ගැඹුරු සාගරයේ තරංග වේගය $v = \\sqrt{g\\lambda/(2\\pi)}$ වන අතර සුනාමි තරංග සඳහා එය සාගර ගැඹුර මත $v = \\sqrt{gh}$ ලෙස පැයට කිලෝමීටර 700ක් තරම් වේගවත් වේ.",
    discussion_prompt:
      "Why do tsunami waves look tiny (<1 m) in deep ocean (4 km depth) yet tower high as they approach shallow Sri Lankan coastlines?",
    media_source: { type: "wikimedia", query: "breaking ocean wave blue sea", fallbackTitle: "File:Waves in pacifica 1.jpg" },
    external_url: "https://en.wikipedia.org/wiki/Dispersion_(water_waves)",
    publisher: "Integral Academy · Wikimedia Commons",
  },
];

// Original Mathematical Challenges, Polls, Unsolved Math, Technology & Career Spotlights (no duplicates with pm-*/am-*)
export const REAL_WORLD_INTERACTIVE_POSTS = [
  {
    starter_code: "rw-int-01-unsolved-riemann",
    subject_category: "pure_maths",
    content_format: "math_discovery",
    media_format: "problem_poll",
    kind: "article",
    topic: "Unsolved Mathematics · Prime Numbers",
    title: "Unsolved Mathematics ($1,000,000 Millennium Prize): The Riemann Hypothesis",
    summary_en:
      "Open since 1859! The Riemann zeta function $\\zeta(s) = \\sum_{n=1}^{\\infty} \\frac{1}{n^s}$ (analytically continued to complex numbers) holds the key to how prime numbers are distributed. The Riemann Hypothesis conjectures that every non-trivial zero has real part $\\operatorname{Re}(s) = \\frac{1}{2}$. Over $10^{13}$ zeros have been verified — yet a general proof remains UNSOLVED.",
    summary_si:
      "1859 සිට තවමත් නොවිසඳුණු රීමන් කල්පිතය ප්‍රථමක සංඛ්‍යාවල ව්‍යාප්තිය සංකීර්ණ විශ්ලේෂණය සමඟ සම්බන්ධ කරයි.",
    discussion_prompt: "Why do mathematicians care so deeply about prime number distribution (hint: modern RSA internet encryption)?",
    visual_spec: { template: "formula_card", aspect: "16:9", accent: "navy", badge: "Unsolved Problem · Open Research", equation: "\\zeta(s) = \\sum_{n=1}^{\\infty} \\frac{1}{n^s} = \\prod_{p\\text{ prime}} \\frac{1}{1 - p^{-s}}", subtitle: "Euler product formula links complex analysis directly to every prime number" },
    external_url: "https://www.claymath.org/millennium/riemann-hypothesis/",
    publisher: "Clay Mathematics Institute (Unsolved Problem Reference)",
  },
  {
    starter_code: "rw-int-02-unsolved-navier-stokes",
    subject_category: "applied_maths",
    content_format: "math_discovery",
    media_format: "problem_poll",
    kind: "article",
    topic: "Unsolved Mathematics · Fluid Mechanics",
    title: "Unsolved Mathematics: Why We Still Can't Prove Fluid Equations Never Blow Up",
    summary_en:
      "The Navier–Stokes equations apply Newton's Second Law ($F=ma$) to every drop of air and water — powering weather forecasts and aircraft design. Yet mathematically proving whether smooth 3D solutions ALWAYS exist without infinite-velocity 'blow-up' singularities remains an UNSOLVED Millennium Prize problem!",
    summary_si:
      "ද්‍රව සහ වායු ගලා යාම විස්තර කරන නේවියර්-ස්ටෝක්ස් සමීකරණවල සුමට ත්‍රිමාණ විසඳුම් සැමවිටම පවතීද යන්න තවමත් නොවිසඳුණු ගණිත ගැටලුවකි.",
    visual_spec: { template: "formula_card", aspect: "16:9", accent: "blue", badge: "Unsolved Problem · Fluid Mechanics", equation: "\\rho\\left(\\frac{\\partial \\vec{v}}{\\partial t} + (\\vec{v}\\cdot\\nabla)\\vec{v}\\right) = -\\nabla p + \\mu\\nabla^2\\vec{v} + \\vec{f}", subtitle: "Newton's Second Law for continuous fluids — Clay Millennium Prize Problem" },
    external_url: "https://www.claymath.org/millennium/navier-stokes-equation/",
    publisher: "Clay Mathematics Institute (Unsolved Problem Reference)",
  },
  {
    starter_code: "rw-int-03-google-maps-dijkstra",
    subject_category: "science_engineering",
    content_format: "cs_algorithms",
    media_format: "math_diagram",
    kind: "article",
    topic: "Maths Behind Technology · Graph Theory",
    title: "How Does Google Maps Find the Fastest Route Across Colombo in Milliseconds?",
    summary_en:
      "Road networks are modeled as weighted graphs $G = (V, E)$ where junctions are vertices and road segments have travel-time weights. Dijkstra's Algorithm and A* search greedily relax shortest distances $d(v) = \\min(d(v), d(u) + w(u,v))$ using a heuristic distance bound to avoid exploring irrelevant roads!",
    summary_si:
      "මාර්ග පද්ධතියක් බරිත ප්‍රස්තාරයක් (weighted graph) ලෙස සලකා Dijkstra සහ A* ඇල්ගොරිතම මගින් මිලි තත්පර කිහිපයකින් කෙටිම මාර්ගය සොයා ගනී.",
    discussion_prompt: "Why does Dijkstra's algorithm fail if an edge has a NEGATIVE weight?",
    visual_spec: { template: "engineering_card", aspect: "16:9", badge: "Maths Behind Tech · Algorithms", equation: "f(n) = g(n) + h(n) \\quad (A^* \\text{ Shortest Path})", subtitle: "Graph theory + heuristics power GPS navigation worldwide" },
    external_url: "https://en.wikipedia.org/wiki/Dijkstra%27s_algorithm",
    publisher: "Integral Academy Editorial",
  },
  {
    starter_code: "rw-int-04-poll-birthday-paradox",
    subject_category: "applied_maths",
    content_format: "poll",
    media_format: "problem_poll",
    kind: "poll",
    topic: "Can You Solve This? · Probability",
    title: "Guess Before You Calculate: How Many Students Make a 50% Chance of Shared Birthdays?",
    summary_en:
      "In a Combined Maths class of random students (ignoring Feb 29), what is the MINIMUM class size needed so the probability that AT LEAST TWO students share the exact same birthday exceeds 50%?",
    summary_si:
      "පන්තියක සිසුන් දෙදෙනෙකුටවත් එකම උපන්දිනය තිබීමේ සම්භාවිතාව 50% ඉක්මවීමට අවශ්‍ය අවම සිසුන් සංඛ්‍යාව කීයද?",
    guess_prompt: "Vote first, then reveal the exact probability proof!",
    guess_reveal: "Only **23 students**! Using the complement $P(\\text{match}) = 1 - \\frac{365!}{365^{23}(365-23)!} \\approx 50.73\\%$, because 23 students form $\\binom{23}{2} = 253$ distinct pairs!",
    metadata: {
      poll_options: ["23 students", "75 students", "183 students", "250 students"],
    },
  },
  {
    starter_code: "rw-int-05-poll-monty-hall",
    subject_category: "applied_maths",
    content_format: "poll",
    media_format: "problem_poll",
    kind: "poll",
    topic: "Can You Solve This? · Conditional Probability",
    title: "The Monty Hall Paradox: Should You Switch Doors or Stay?",
    summary_en:
      "One prize sits behind 3 closed doors. You pick Door 1. The host (who knows where the prize is) opens Door 3 to reveal it's empty, then asks if you want to switch to Door 2. What is your probability of winning if you SWITCH?",
    summary_si:
      "දොරවල් 3කින් 1ක් තේරූ පසු හිස් දොරක් විවෘත කළ විට අනෙක් දොරට මාරු වීමෙන් ජයග්‍රහණය කිරීමේ සම්භාවිතාව කොපමණද?",
    guess_prompt: "Vote first, then check why switching doubles your odds!",
    guess_reveal: "Switching wins with probability **$2/3$**! Your first choice had only $1/3$ chance of being right, meaning the prize was behind the other two doors with probability $2/3$ — and the host concentrates all $2/3$ onto the remaining closed door.",
    metadata: {
      poll_options: ["1/3 (worse to switch)", "1/2 (makes no difference)", "2/3 (doubles your odds!)", "3/4"],
    },
  },
  {
    starter_code: "rw-int-06-puzzle-gaussian-integral",
    subject_category: "pure_maths",
    content_format: "can_you_solve",
    media_format: "problem_poll",
    kind: "question",
    topic: "Pure Maths · Calculus Puzzle",
    title: "Can You Solve This? Evaluate $\\int_0^1 \\frac{\\ln(1+x)}{1+x^2}\\,dx$ Using Trig Substitution",
    summary_en:
      "A favourite Olympiad & scholarship integral! Substitute $x = \\tan\\theta$ (so $dx = \\sec^2\\theta\\,d\\theta$, $\\theta \\in [0, \\pi/4]$) and then apply King's Property $\\theta \\mapsto \\frac{\\pi}{4} - \\theta$. Remember $\\tan(\\frac{\\pi}{4} - \\theta) = \\frac{1 - \\tan\\theta}{1 + \\tan\\theta}$. Post your exact answer in the comments!",
    summary_si:
      "$x = \\tan\\theta$ ආදේශය සහ සමමිතික ගුණය භාවිතයෙන් $\\int_0^1 \\frac{\\ln(1+x)}{1+x^2}\\,dx$ හි නිවැරදි අගය සොයන්න.",
    visual_spec: { template: "math_puzzle", aspect: "1:1", badge: "Challenge Integral", equation: "I = \\int_0^1 \\frac{\\ln(1+x)}{1+x^2}\\,dx", subtitle: "Hint: Try x = tan θ followed by θ → π/4 − θ" },
  },
  {
    starter_code: "rw-int-07-puzzle-functional-eq",
    subject_category: "pure_maths",
    content_format: "math_puzzle",
    media_format: "problem_poll",
    kind: "question",
    topic: "Pure Maths · Functional Equations",
    title: "Can You Solve This? Find $f(x)$ Given $f(x) + 2f\\!\\left(\\frac{1}{x}\\right) = 3x$",
    summary_en:
      "For all non-zero real numbers $x \\neq 0$, a function satisfies $f(x) + 2f(1/x) = 3x$. Find an explicit closed formula for $f(x)$ in just three lines of algebra! (Hint: replace $x$ by $1/x$ to get a second simultaneous equation.)",
    summary_si:
      "$x \\neq 0$ සියලු තාත්වික $x$ සඳහා $f(x) + 2f(1/x) = 3x$ නම් $f(x)$ ශ්‍රිතය සොයන්න.",
    visual_spec: { template: "math_puzzle", aspect: "1:1", badge: "Algebra Puzzle", equation: "f(x) + 2f\\!\\left(\\frac{1}{x}\\right) = 3x \\implies f(x) = ?", subtitle: "Replace x with 1/x and solve the 2×2 linear system" },
  },
  {
    starter_code: "rw-int-08-poll-compound-rule72",
    subject_category: "financial_maths",
    content_format: "poll",
    media_format: "financial_math",
    kind: "poll",
    topic: "Financial Mathematics · Compounding & Inflation",
    title: "Financial Maths Quick Check: The Rule of 72 & Purchasing Power",
    summary_en:
      "From $(1 + r)^t = 2 \\implies t = \\frac{\\ln 2}{\\ln(1+r)} \\approx \\frac{0.693}{r}$, finance students use the Rule of 72 ($t \\approx 72/R\\%$) to estimate doubling time! If inflation averages 6% per year, roughly how many years until prices double? (Educational mathematics only — not financial advice.)",
    summary_si:
      "වාර්ෂික උද්ධමනය 6% නම් භාණ්ඩ මිල දෙගුණ වීමට ආසන්න වශයෙන් වසර කීයක් ගතවේද? (අධ්‍යාපනික ගණිත උදාහරණයකි)",
    guess_prompt: "Vote, then check the exact logarithmic calculation!",
    guess_reveal: "Approximately **12 years** ($72 / 6 = 12$; exact value $\\frac{\\ln 2}{\\ln 1.06} \\approx 11.90$ years).",
    metadata: {
      poll_options: ["6 years", "12 years", "18 years", "24 years"],
    },
  },
  {
    starter_code: "rw-int-09-poll-ai-engineering-career",
    subject_category: "study_careers",
    content_format: "poll",
    media_format: "problem_poll",
    kind: "poll",
    topic: "Engineering Careers · STEM Pathways",
    title: "Which Combined Mathematics Engineering or Tech Field Excites You Most?",
    summary_en:
      "Every single modern STEM breakthrough relies on A/L Combined Mathematics: Calculus powers AI backpropagation, Matrices power 3D graphics & robotics, Probability powers telecommunications, and Mechanics powers aerospace & civil structures!",
    summary_si:
      "සංයුක්ත ගණිතය හදාරන ඔබ වඩාත්ම කැමති ඉංජිනේරු හෝ තාක්ෂණික ක්ෂේත්‍රය කුමක්ද?",
    metadata: {
      poll_options: [
        "AI, Machine Learning & Software Engineering",
        "Robotics, Electronics & Mechatronics",
        "Civil, Structural & Aerospace Engineering",
        "Quantitative Finance, Data Science & Actuarial",
      ],
    },
  },
  {
    starter_code: "rw-int-10-poll-study-rhythm",
    subject_category: "study_careers",
    content_format: "poll",
    media_format: "problem_poll",
    kind: "poll",
    topic: "Study Strategy · A/L Preparation",
    title: "How Do You Practice Past Papers Best Using the Study Timer?",
    summary_en:
      "Consistent timed practice builds exam stamina. Share your favourite past-paper study routine with your classmates!",
    summary_si:
      "පසුගිය විභාග ප්‍රශ්න පත්‍ර පුහුණු වීමේදී ඔබ වඩාත් සාර්ථක යැයි සලකන ක්‍රමය කුමක්ද?",
    metadata: {
      poll_options: [
        "Full 3h 10m timed mock papers on weekends",
        "1 structured Part B question in 20 minutes daily",
        "Topic-by-topic past questions + Error Log",
        "Group problem-solving with classmates",
      ],
    },
  },
  // Verified Institutional Academic & Career Opportunity Guides (with real official portal links — zero fabricated deadlines!)
  {
    starter_code: "rw-opp-01-ugc-handbook",
    subject_category: "universities_scholarships",
    content_format: "university_spotlight",
    media_format: "university_scholarship",
    kind: "curated",
    topic: "Universities · Sri Lanka UGC",
    title: "Official Resource: University Grants Commission (UGC) Sri Lanka Admissions & Z-Score Portal",
    summary_en:
      "Before finalizing your A/L Physical Science degree preferences (Engineering, Computer Science, Physical Science, Transport & Logistics, Industrial Statistics), always consult the official UGC Sri Lanka Student Handbook and historical district Z-score cutoffs directly from ugc.ac.lk.",
    summary_si:
      "ශ්‍රී ලංකා රාජ්‍ය විශ්වවිද්‍යාල ප්‍රවේශ අත්පොත සහ දිස්ත්‍රික් Z-ලකුණු නිල වශයෙන් පරීක්ෂා කිරීම සඳහා විශ්වවිද්‍යාල ප්‍රතිපාදන කොමිෂන් සභාවේ (UGC) නිල වෙබ් අඩවිය භාවිතා කරන්න.",
    external_url: "https://www.ugc.ac.lk/",
    publisher: "University Grants Commission — Sri Lanka",
    visual_spec: { template: "university_ranking", aspect: "16:9", badge: "Official Sri Lanka Portal", subtitle: "Verify exact annual admission rules & Z-score cutoffs at ugc.ac.lk", highlights: ["Official UGC Handbook", "District Z-Score Tables", "State Engineering & STEM"] },
  },
  {
    starter_code: "rw-opp-02-mohe-scholarships",
    subject_category: "universities_scholarships",
    content_format: "scholarship",
    media_format: "university_scholarship",
    kind: "curated",
    topic: "Scholarships · Official Portal",
    title: "Official Portal: Ministry of Higher Education Sri Lanka Foreign Scholarship Notices",
    summary_en:
      "Foreign government undergraduate STEM scholarships for Sri Lankan A/L students (including MEXT Japan, Russian, Hungarian Stipendium Hungaricum, and Indian ICCR awards) are officially announced through the Ministry of Higher Education Scholarships Division. Always check active closing dates and eligibility directly on mohe.gov.lk.",
    summary_si:
      "ශ්‍රී ලාංකික උසස් පෙළ සිසුන් සඳහා විදේශීය රාජ්‍ය ශිෂ්‍යත්ව නිල නිවේදන සහ අවසන් දින උසස් අධ්‍යාපන අමාත්‍යාංශයේ නිල වෙබ් අඩවියෙන් පරීක්ෂා කරන්න.",
    external_url: "https://www.mohe.gov.lk/",
    publisher: "Ministry of Higher Education — Sri Lanka",
    metadata: { eligibility: "Sri Lankan G.C.E. A/L qualified students (verify per call on mohe.gov.lk)" },
    visual_spec: { template: "scholarship_card", aspect: "16:9", badge: "Official Scholarship Portal", subtitle: "Check live government scholarship notices directly on mohe.gov.lk", highlights: ["MEXT & Bilateral Awards", "Verified Ministry Notices", "Direct Application Links"] },
  },
  {
    starter_code: "rw-opp-03-uom-engineering",
    subject_category: "universities_scholarships",
    content_format: "university_spotlight",
    media_format: "university_scholarship",
    kind: "curated",
    topic: "Universities · Engineering",
    title: "Academic Pathway: Faculty of Engineering, University of Moratuwa",
    summary_en:
      "Explore official undergraduate programmes, research labs in Robotics, AI, Structural Engineering, and Telecommunications, and admission criteria published by the University of Moratuwa Faculty of Engineering.",
    summary_si:
      "මොරටුව විශ්වවිද්‍යාලයේ ඉංජිනේරු පීඨයේ උපාධි පාඨමාලා සහ පර්යේෂණ ක්ෂේත්‍ර පිළිබඳ නිල තොරතුරු uom.lk වෙතින් ලබා ගන්න.",
    external_url: "https://uom.lk/efac",
    publisher: "University of Moratuwa",
    visual_spec: { template: "university_ranking", aspect: "16:9", badge: "University Spotlight · UoM", subtitle: "B.Sc. (Hons) Engineering — Official Faculty Portal", highlights: ["9 Engineering Departments", "Washington Accord Accredited", "Research & Robotics Labs"] },
  },
  {
    starter_code: "rw-opp-04-cbsl-stats",
    subject_category: "financial_maths",
    content_format: "economic_viz",
    media_format: "financial_math",
    kind: "curated",
    topic: "Financial Maths · Macroeconomic Data",
    title: "Official Data Resource: Central Bank of Sri Lanka (CBSL) Statistical Releases",
    summary_en:
      "Applying A/L Statistics & Financial Mathematics to real data: CBSL publishes official monthly inflation (CCPI), interest rate benchmarks, and GDP indicators. Analyzing percentage change, compound indices, and moving averages on real Sri Lankan data builds strong quantitative intuition. (Educational literacy only.)",
    summary_si:
      "ශ්‍රී ලංකා මහ බැංකුවේ (CBSL) නිල උද්ධමන සහ පොලී අනුපාත දත්ත භාවිතයෙන් සංඛ්‍යානය සහ මූල්‍ය ගණිතය ප්‍රායෝගිකව අවබෝධ කර ගන්න.",
    external_url: "https://www.cbsl.gov.lk/en/statistics",
    publisher: "Central Bank of Sri Lanka",
    visual_spec: { template: "financial_chart", aspect: "16:9", badge: "CBSL Official Data", subtitle: "Analyze inflation indices, compound rates & time-series trends" },
  },
  {
    starter_code: "rw-opp-05-worldbank-lk",
    subject_category: "financial_maths",
    content_format: "economic_viz",
    media_format: "financial_math",
    kind: "curated",
    topic: "Financial Maths · World Bank Open Data",
    title: "Quantitative Literacy: Exploring Sri Lanka Economic Indicators via World Bank Open Data",
    summary_en:
      "How do economists compute compound annual growth rate (CAGR) $= \\left(\\frac{V_{\\text{end}}}{V_{\\text{start}}}\\right)^{1/n} - 1$ across decades of real GDP data? World Bank Open Data provides free, verified longitudinal datasets for Sri Lanka and 200+ economies.",
    summary_si:
      "ලෝක බැංකුවේ නිල විවෘත දත්ත භාවිතයෙන් සංයුක්ත වාර්ෂික වර්ධන වේගය (CAGR) සහ ආර්ථික ප්‍රවණතා ගණිතමය ලෙස විශ්ලේෂණය කරන්න.",
    external_url: "https://data.worldbank.org/country/sri-lanka",
    publisher: "World Bank Open Data",
    visual_spec: { template: "financial_chart", aspect: "16:9", badge: "World Bank Open Data", equation: "\\text{CAGR} = \\left(\\frac{V_{\\text{end}}}{V_{\\text{start}}}\\right)^{1/n} - 1", subtitle: "Verified longitudinal datasets for quantitative & statistical literacy" },
  },
];
