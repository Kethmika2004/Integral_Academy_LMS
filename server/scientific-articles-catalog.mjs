// Integral Academy — Sprint 01.2 Scientific Mini-Articles Catalog (42 Original Verified Articles)
// Covers:
//   - 7 Millennium Prize Problems (Clay Mathematics Institute official status clearly distinguished)
//   - 8 AI & Mathematics Explainers
//   - 5 AI Evaluation & Benchmark Explainers
//   - 5 Nobel Prize & Major Mathematics Award Explainers (Fields Medal & Abel Prize kept distinct from Nobel)
//   - 5 Real-World Physics Applications
//   - 5 Fascinating Mathematical Concepts
//   - 7 Engineering, Technology & Quantitative Finance Explainers
//
// Each article is 100–190 words of clear, human-written scientific storytelling with accurate LaTeX,
// bilingual Sinhala summary, thought-provoking discussion question, and verified official references.
// `featured_immediate: true` marks 14 showcase articles published on initial seeding (2 from each theme);
// the remaining 28 are rolled out progressively by the scheduled evergreen publisher without flooding.

export const SCIENTIFIC_ARTICLES_CATALOG = [
  // =========================================================================
  // A. MILLENNIUM PRIZE PROBLEMS (All 7 — Clay Mathematics Institute Reference)
  // =========================================================================
  {
    code: "mp-01-riemann-hypothesis",
    featured_immediate: true,
    subject_category: "math_research",
    content_format: "math_discovery",
    media_format: "photo_story",
    topic: "Millennium Prize · Number Theory",
    title: "The Riemann Hypothesis: Hidden Harmony Inside the Prime Numbers",
    body: `Prime numbers — 2, 3, 5, 7, 11, 13 — seem to scatter along the number line with no simple pattern. Yet in 1859, Bernhard Riemann discovered a startling bridge between primes and a complex function called the Riemann zeta function:

$$\\zeta(s) = \\sum_{n=1}^{\\infty} \\frac{1}{n^s} = \\prod_{p\\text{ prime}} \\frac{1}{1 - p^{-s}}$$

Riemann extended $\\zeta(s)$ across the complex plane and proposed that every "non-trivial" zero of $\\zeta(s) = 0$ lies precisely on the vertical critical line $\\operatorname{Re}(s) = \\frac{1}{2}$.

Why does that matter? Because the positions of these zeros act like musical harmonics controlling how tightly the true count of primes $\\pi(x)$ hugs the smooth logarithmic estimate $\\operatorname{Li}(x)$. Over ten trillion zeros have been computed numerically on the critical line, yet a proof for all infinitely many zeros remains elusive.

According to the Clay Mathematics Institute, the Riemann Hypothesis remains officially unsolved, with a $1 million prize open for a verified proof.`,
    summary_si:
      "ප්‍රථමක සංඛ්‍යා (prime numbers) ව්‍යාප්ත වන රටාව රීමන් සීටා ශ්‍රිතයේ ($\\zeta(s)$) සංකීර්ණ ශුන්‍යයන් සමඟ බැඳී පවතී. එම සියලුම ශුන්‍යයන් $\\operatorname{Re}(s) = 1/2$ රේඛාව මත පිහිටන බව කියන රීමන් කල්පිතය, Clay ගණිත ආයතනයට අනුව තවමත් නොවිසඳුණු සහස්‍ර ගැටලුවකි.",
    discussion_prompt:
      "Why is checking ten trillion zeros on a supercomputer still not enough to prove the Riemann Hypothesis in mathematics?",
    external_url: "https://www.claymath.org/millennium/riemann-hypothesis/",
    publisher: "Integral Academy · Clay Mathematics Institute Ref.",
    media_source: { type: "wikimedia", query: "Riemann zeta function complex domain coloring", fallbackTitle: "File:Riemann_zeta_function_polar_plot.png" },
    metadata: { series: "Millennium Prize Problems", official_status: "Clay Institute · Unsolved" },
  },
  {
    code: "mp-02-p-vs-np",
    featured_immediate: true,
    subject_category: "math_research",
    content_format: "cs_algorithms",
    media_format: "photo_story",
    topic: "Millennium Prize · Computer Science",
    title: "P versus NP: Is Checking a Solution Fundamentally Easier Than Finding One?",
    body: `Imagine being handed a completed 100-by-100 Sudoku grid. Within minutes you can check every row, column, and box to verify whether it is valid. Finding that completed grid from scratch, however, can take an astronomical number of steps.

In theoretical computer science, **P** is the class of problems a computer can solve efficiently in polynomial time ($O(n^k)$), while **NP** is the class of problems whose proposed solutions can be *verified* efficiently in polynomial time. Every problem in P is clearly in NP, so $\\text{P} \\subseteq \\text{NP}$.

The Clay Millennium question asks whether $\\text{P} = \\text{NP}$ or $\\text{P} \\neq \\text{NP}$. Most computer scientists strongly conjecture $\\text{P} \\neq \\text{NP}$, because a proof of $\\text{P} = \\text{NP}$ would imply fast algorithms for scheduling, protein folding, and breaking widely used public-key cryptography.

Despite major results in circuit complexity and barrier theorems (relativization, natural proofs, algebrization), the Clay Mathematics Institute lists P vs NP as officially unsolved.`,
    summary_si:
      "පිළිතුරක් ඉක්මනින් පරීක්ෂා කළ හැකි ගැටලුවකට (NP) සෑම විටම පිළිතුර ඉක්මනින් සොයාගත හැකිද (P)? නවීන ගුප්තකේතන විද්‍යාව සහ ප්‍රශස්තිකරණය කෙරෙහි බලපාන P vs NP ගැටලුව Clay ආයතනයට අනුව තවමත් නොවිසඳී පවතී.",
    discussion_prompt:
      "Can you think of a real-life task where checking an answer takes seconds, yet discovering the answer from scratch seems far harder?",
    external_url: "https://www.claymath.org/millennium/p-vs-np/",
    publisher: "Integral Academy · Clay Mathematics Institute Ref.",
    media_source: { type: "wikimedia", query: "supercomputer server cluster computing", fallbackTitle: "File:IBM_Blue_Gene_P_supercomputer.jpg" },
    metadata: { series: "Millennium Prize Problems", official_status: "Clay Institute · Unsolved" },
  },
  {
    code: "mp-03-poincare-perelman",
    featured_immediate: false,
    subject_category: "math_research",
    content_format: "math_history",
    media_format: "photo_story",
    topic: "Millennium Prize · Topology",
    title: "The Only Solved Millennium Problem: Grigori Perelman and the Poincaré Conjecture",
    body: `Take a rubber band stretched around an apple: you can shrink the loop smoothly down to a single point without tearing the skin. Try the same thing around a doughnut, and the hole stops you. In 1904, Henri Poincaré asked whether this simple loop test uniquely identifies a three-dimensional sphere ($S^3$) in four-dimensional space.

For nearly a century, topologists solved the analogous conjecture in dimensions 5 and higher (Stephen Smale, 1961) and dimension 4 (Michael Freedman, 1982), yet dimension 3 resisted every classical attack.

In 2002–2003, Russian mathematician Grigori Perelman posted three landmark preprints on arXiv building on Richard Hamilton's Ricci flow — a partial differential equation that smooths a curved manifold's geometry much like heat spreads through metal. After years of independent peer verification by multiple teams of topologists, the Clay Mathematics Institute officially confirmed the solution and awarded the Millennium Prize in 2010 (which Perelman famously declined, crediting Hamilton's foundational work).`,
    summary_si:
      "සහස්‍ර ගැටලු හත අතරින් මෙතෙක් නිල වශයෙන් විසඳා ඇති එකම ගැටලුව පොයින්කාරේ කල්පිතයයි (Poincaré Conjecture). රුසියානු ගණිතඥ ග්‍රිගෝරි පෙරෙල්මන් 2002–2003 දී Ricci flow භාවිතයෙන් එය ඔප්පු කළ අතර 2010 දී Clay ආයතනය එය තහවුරු කළේය.",
    discussion_prompt:
      "Why do mathematicians require years of independent verification before officially confirming a solution to a famous conjecture?",
    external_url: "https://www.claymath.org/millennium/poincare-conjecture/",
    publisher: "Integral Academy · Clay Mathematics Institute Ref.",
    media_source: { type: "wikimedia", query: "torus sphere topology geometry 3d", fallbackTitle: "File:Torus_from_rectangle.gif" },
    metadata: { series: "Millennium Prize Problems", official_status: "Clay Institute · Solved (2003 / 2010)" },
  },
  {
    code: "mp-04-navier-stokes",
    featured_immediate: false,
    subject_category: "math_research",
    content_format: "physics_demo",
    media_format: "photo_story",
    topic: "Millennium Prize · Fluid Dynamics",
    title: "Navier–Stokes Equations: Why Smooth Ocean Waves and Turbulence Hide a $1M Mystery",
    body: `Every weather forecast, jet-wing simulation, and Formula 1 wind-tunnel model relies on the Navier–Stokes equations — Newton's second law ($F = ma$) written for a continuous incompressible fluid:

$$\\rho\\left(\\frac{\\partial \\mathbf{u}}{\\partial t} + (\\mathbf{u}\\cdot\\nabla)\\mathbf{u}\\right) = -\\nabla p + \\mu \\nabla^2 \\mathbf{u} + \\mathbf{f}, \\quad \\nabla\\cdot\\mathbf{u} = 0$$

Engineers solve these equations numerically on supercomputers every day. Yet mathematicians still do not know a basic foundational fact about three-dimensional flow: starting from smooth, finite-energy initial conditions, do smooth solutions ALWAYS exist for all future time, or can tiny eddies concentrate energy into a sudden infinite-velocity "blow-up" singularity?

In two dimensions, global smoothness was proved decades ago. In three dimensions, partial regularity results (such as Caffarelli–Kohn–Nirenberg) bound where singularities could hide, but the full existence-and-smoothness problem remains officially unsolved at the Clay Mathematics Institute.`,
    summary_si:
      "කාලගුණ අනාවැකි සහ ගුවන් යානා නිර්මාණයේදී භාවිත වන නේවියර්-ස්ටෝක්ස් සමීකරණවලට ත්‍රිමාණ අවකාශයේදී සෑම විටම සුමට විසඳුම් පවතීද යන්න තවමත් ඔප්පු කර නැත. එය Clay ආයතනයේ නොවිසඳුණු සහස්‍ර ගැටලුවකි.",
    discussion_prompt:
      "What makes the nonlinear term $(\\mathbf{u}\\cdot\\nabla)\\mathbf{u}$ so much harder to analyse than linear wave or heat equations?",
    external_url: "https://www.claymath.org/millennium/navier-stokes-equation/",
    publisher: "Integral Academy · Clay Mathematics Institute Ref.",
    media_source: { type: "wikimedia", query: "fluid turbulence vortex karman street clouds", fallbackTitle: "File:Vortex-street-1.jpg" },
    metadata: { series: "Millennium Prize Problems", official_status: "Clay Institute · Unsolved" },
  },
  {
    code: "mp-05-yang-mills",
    featured_immediate: false,
    subject_category: "math_research",
    content_format: "physics_demo",
    media_format: "photo_story",
    topic: "Millennium Prize · Mathematical Physics",
    title: "Yang–Mills Existence and Mass Gap: Bridging Quantum Particles and Pure Rigour",
    body: `Inside every proton and neutron, quarks are bound together by gluons obeying non-Abelian Yang–Mills gauge theory — the mathematical backbone of the Standard Model of particle physics. Experiments at CERN and lattice supercomputer calculations confirm a striking fact: even though gluons themselves are massless, the strong nuclear force has a strictly positive minimum excitation energy, called the **mass gap** ($\\Delta > 0$).

Without a positive mass gap, the strong force would reach infinitely far like electromagnetism, and atomic nuclei would not exist as we know them.

The Millennium Problem asks mathematicians to construct a completely rigorous four-dimensional quantum Yang–Mills theory obeying accepted axioms of quantum field theory AND prove that its mass gap satisfies $\\Delta > 0$. Although physicists successfully compute predictions to extraordinary accuracy, a complete mathematical proof remains officially unsolved according to the Clay Mathematics Institute.`,
    summary_si:
      "ප්‍රෝටෝන හා නියුට්‍රෝන තුළ ක්වාක් අංශු බැඳ තබන ප්‍රබල න්‍යෂ්ටික බලය විස්තර කරන Yang–Mills ක්වොන්ටම් ක්ෂේත්‍ර වාදය ගණිතමය වශයෙන් සම්පූර්ණයෙන් ඔප්පු කර ස්කන්ධ පරතරය ($\\Delta > 0$) තහවුරු කිරීම තවමත් නොවිසඳුණු සහස්‍ර ගැටලුවකි.",
    discussion_prompt:
      "Why can a physics theory match experiments to 10 decimal places and still remain an open problem in pure mathematics?",
    external_url: "https://www.claymath.org/millennium/yang-mills-the-maths-gap/",
    publisher: "Integral Academy · Clay Mathematics Institute Ref.",
    media_source: { type: "wikimedia", query: "Large Hadron Collider CMS detector CERN", fallbackTitle: "File:CMS_Silicon_Tracker_Arnaud_Chieusse.jpg" },
    metadata: { series: "Millennium Prize Problems", official_status: "Clay Institute · Unsolved" },
  },
  {
    code: "mp-06-hodge-conjecture",
    featured_immediate: false,
    subject_category: "math_research",
    content_format: "math_discovery",
    media_format: "math_diagram",
    topic: "Millennium Prize · Algebraic Geometry",
    title: "The Hodge Conjecture: Building Complex High-Dimensional Shapes From Polynomials",
    body: `In A/L Coordinate Geometry, simple polynomial equations like $x^2 + y^2 = r^2$ carve out smooth circles and conics. Algebraic geometry extends this idea to systems of polynomial equations in many complex variables, creating rich higher-dimensional spaces called projective algebraic varieties.

To study the holes and cycles inside these complex shapes, mathematicians use cohomology classes — topological blueprints captured by calculus-like differential forms. W. V. D. Hodge conjectured in 1950 that on any smooth complex projective variety, every special "Hodge class" is a rational linear combination of simpler geometric pieces carved directly by polynomial sub-equations (algebraic cycles).

The conjecture is already proved in special cases (such as Lefschetz's $(1,1)$ theorem for divisors and dimensions up to 3), yet higher-dimensional cases remain fiercely mysterious. The Clay Mathematics Institute officially lists the Hodge Conjecture as unsolved.`,
    summary_si:
      "බහුපද සමීකරණ මගින් සෑදෙන ඉහළ-මාන සංකීර්ණ ජ්‍යාමිතික හැඩතලවල ඇති ස්ථල විද්‍යාත්මක කොටස් (Hodge classes) සියල්ලම සරල වීජීය උප-හැඩතලවලින් ගොඩනැගිය හැකිද යන්න විමසන Hodge කල්පිතය තවමත් නොවිසඳී ඇත.",
    discussion_prompt:
      "How does turning a geometric curve into an equation like $y^2 = x^3 - x$ let us use algebra to discover facts we could never sketch by hand?",
    external_url: "https://www.claymath.org/millennium/hodge-conjecture/",
    publisher: "Integral Academy · Clay Mathematics Institute Ref.",
    visual_spec: {
      template: "formula_card",
      aspect: "16:9",
      accent: "navy",
      badge: "Clay Millennium Problem · Unsolved",
      equation: "H^{2p}(X,\\mathbb{Q}) \\cap H^{p,p}(X)",
      subtitle: "Algebraic Geometry & Topology",
    },
    metadata: { series: "Millennium Prize Problems", official_status: "Clay Institute · Unsolved" },
  },
  {
    code: "mp-07-birch-swinnerton-dyer",
    featured_immediate: false,
    subject_category: "math_research",
    content_format: "math_discovery",
    media_format: "math_diagram",
    topic: "Millennium Prize · Elliptic Curves",
    title: "Birch and Swinnerton-Dyer Conjecture: Counting Rational Points on Cubic Curves",
    body: `Consider a deceptively simple cubic equation called an elliptic curve:

$$y^2 = x^3 + ax + b$$

How many pairs of rational numbers $(x, y)$ satisfy this equation — finitely many, or infinitely many? Unlike linear or quadratic equations, finding rational solutions on cubic curves is extraordinarily subtle (and forms the foundation of modern elliptic-curve cryptography protecting HTTPS websites).

In the 1960s, Bryan Birch and Peter Swinnerton-Dyer used an early Cambridge computer (EDSAC) to collect numerical evidence linking the number of independent rational solutions (the curve's algebraic *rank*) to the behaviour of a complex analytic $L$-function $L(E, s)$ right at $s = 1$: specifically, whether $L(E, 1) = 0$.

Landmark breakthroughs by Coates–Wiles, Gross–Zagier, and Kolyvagin proved the conjecture for ranks 0 and 1, and Bhargava–Shankar proved a positive proportion of curves obey it, yet the general conjecture remains officially unsolved at the Clay Mathematics Institute.`,
    summary_si:
      "$y^2 = x^3 + ax + b$ වැනි ඉලිප්සීය වක්‍ර මත පරිමේය ලක්ෂ්‍ය අනන්ත සංඛ්‍යාවක් තිබේද යන්න එහි $L(E, s)$ ශ්‍රිතය $s = 1$ හිදී ශුන්‍ය වීම සමඟ බැඳී ඇති බව කියන BSD කල්පිතය තවමත් නොවිසඳුණු සහස්‍ර ගැටලුවකි.",
    discussion_prompt:
      "Can you spot one obvious rational point $(x, y)$ on the curve $y^2 = x^3 - x$?",
    external_url: "https://www.claymath.org/millennium/birch-and-swinnerton-dyer-conjecture/",
    publisher: "Integral Academy · Clay Mathematics Institute Ref.",
    visual_spec: {
      template: "math_graph",
      aspect: "16:9",
      accent: "blue",
      badge: "Clay Millennium Problem · Unsolved",
      curve: "cubic",
      equation: "y^2 = x^3 + ax + b",
      subtitle: "Elliptic Curves & Analytic Rank",
    },
    metadata: { series: "Millennium Prize Problems", official_status: "Clay Institute · Unsolved" },
  },

  // =========================================================================
  // B. ARTIFICIAL INTELLIGENCE AND MATHEMATICS (8 Explainers)
  // =========================================================================
  {
    code: "ai-01-gradient-descent",
    featured_immediate: true,
    subject_category: "ai_cs",
    content_format: "cs_algorithms",
    media_format: "photo_story",
    topic: "AI & Calculus · Gradient Descent",
    title: "How Gradient Descent Navigates a Billion-Dimensional Loss Landscape",
    body: `Suppose you are blindfolded on a misty mountain slope and want to reach the lowest valley floor. You cannot see the whole map, so you feel which direction slopes downward steepest beneath your feet and take a measured step downhill.

That simple calculus idea is how virtually every modern neural network learns. A model's error across training examples is measured by a loss function $L(\\boldsymbol{\\theta})$ depending on millions or billions of adjustable weights $\\boldsymbol{\\theta}$. At each training step, we compute the gradient vector $\\nabla L(\\boldsymbol{\\theta})$ — all partial derivatives pointing uphill — and nudge every parameter slightly in the opposite direction:

$$\\boldsymbol{\\theta}_{t+1} = \\boldsymbol{\\theta}_t - \\eta \\nabla L(\\boldsymbol{\\theta}_t)$$

Here $\\eta$ is the learning rate: too large and updates overshoot the valley; too small and training stalls. Modern optimisers like Adam adapt $\\eta$ per parameter using running momentum and variance estimates, turning first-year calculus into the engine of modern AI.`,
    summary_si:
      "කෘත්‍රිම ස්නායු ජාල ඉගෙන ගන්නේ දෝෂ ශ්‍රිතයේ ($L$) අවකලන අනුක්‍රමණය ($\\nabla L$) ගණනය කරමින් පහළම අවමය වෙත පියවරෙන් පියවර ගමන් කිරීමෙනි (Gradient Descent: $\\theta_{t+1} = \\theta_t - \\eta\\nabla L$).",
    discussion_prompt:
      "In 1D calculus, what happens if you apply $x_{t+1} = x_t - \\eta f'(x_t)$ to $f(x) = x^2$ with $\\eta = 1.1$ instead of $\\eta = 0.2$?",
    external_url: "https://en.wikipedia.org/wiki/Gradient_descent",
    publisher: "Integral Academy · AI & Mathematics",
    media_source: { type: "wikimedia", query: "gradient descent 3d surface optimization saddle", fallbackTitle: "File:Gradient_descent.svg" },
    metadata: { series: "AI & Mathematics" },
  },
  {
    code: "ai-02-linear-algebra-matrices",
    featured_immediate: true,
    subject_category: "ai_cs",
    content_format: "cs_algorithms",
    media_format: "photo_story",
    topic: "AI & Linear Algebra · Matrices",
    title: "Why AI Supercomputers Are Really Giant Matrix-Multiplication Machines",
    body: `When you learn $2\\times 2$ and $3\\times 3$ matrix multiplication in A/L Pure Mathematics, it can feel like mechanical arithmetic. Yet inside every large language model, image recogniser, and scientific AI system, over 90% of the computation is literally matrix multiplication!

Each layer of a neural network takes an input vector of numbers $\\mathbf{x}$, transforms it by a learned weight matrix $W$, adds a bias vector $\\mathbf{b}$, and passes the result through a simple nonlinear activation function $\\sigma$:

$$\\mathbf{h} = \\sigma(W\\mathbf{x} + \\mathbf{b})$$

Geometrically, multiplying by $W$ rotates, stretches, and projects data into a new coordinate space where complex patterns — like separating handwritten digits or grouping related concepts in language — become linearly separable. Without the nonlinear function $\\sigma$, stacking ten matrices would collapse into a single matrix ($W_2 W_1 = W_{\\text{combined}}$). That is why GPUs are engineered specifically to run trillions of multiply-accumulate matrix operations per second.`,
    summary_si:
      "නවීන AI පද්ධතිවල ගණනය කිරීම්වලින් 90%කට වඩා වැඩි ප්‍රමාණයක් න්‍යාස ගුණනය ($\\mathbf{h} = \\sigma(W\\mathbf{x} + \\mathbf{b})$) මත පදනම් වේ. GPU පරිගණක චිප් නිර්මාණය කර ඇත්තේ මෙම න්‍යාස මෙහෙයුම් අධිවේගයෙන් සිදු කිරීමටයි.",
    discussion_prompt:
      "Why can't a deep neural network learn curved decision boundaries if we remove the nonlinear activation function $\\sigma$?",
    external_url: "https://en.wikipedia.org/wiki/Matrix_multiplication",
    publisher: "Integral Academy · AI & Mathematics",
    media_source: { type: "wikimedia", query: "GPU silicon microchip wafer processor circuit", fallbackTitle: "File:Wafer_2_Zoll_bis_8_Zoll.jpg" },
    metadata: { series: "AI & Mathematics" },
  },
  {
    code: "ai-03-backprop-chain-rule",
    featured_immediate: false,
    subject_category: "ai_cs",
    content_format: "cs_algorithms",
    media_format: "math_diagram",
    topic: "AI & Calculus · Chain Rule",
    title: "Backpropagation Demystified: It Is the A/L Chain Rule Applied Efficiently",
    body: `How does a 50-layer neural network know which weight inside layer 3 caused an error at layer 50? The answer is **backpropagation** — and mathematically, it is nothing more than the chain rule of differentiation you practise in A/L Combined Mathematics:

$$\\frac{\\partial L}{\\partial w} = \\frac{\\partial L}{\\partial y} \\cdot \\frac{\\partial y}{\\partial z} \\cdot \\frac{\\partial z}{\\partial w}$$

Instead of recomputing derivatives from scratch for every single weight (which would be impossibly slow for billions of parameters), backpropagation works backward from the output error to the input layer in a single reverse pass, caching intermediate local derivatives along the way.

This clever reverse-mode automatic differentiation makes computing all one billion partial derivatives roughly as fast as running the network forward once — turning deep learning from an academic curiosity into a practical scientific tool.`,
    summary_si:
      "ගැඹුරු ස්නායු ජාල පුහුණු කරන Backpropagation ඇල්ගොරිතමය සැබවින්ම උසස් පෙළ ගණිතයේ ඉගෙන ගන්නා අවකලන දාම නියමය ($\\frac{\\partial L}{\\partial w} = \\frac{\\partial L}{\\partial y}\\frac{\\partial y}{\\partial w}$) පසුපසට කාර්යක්ෂමව යෙදීමකි.",
    discussion_prompt:
      "Using the chain rule, find $\\frac{dL}{dw}$ if $z = wx$, $y = z^2$, and $L = (y - 4)^2$.",
    external_url: "https://en.wikipedia.org/wiki/Backpropagation",
    publisher: "Integral Academy · AI & Mathematics",
    visual_spec: {
      template: "formula_card",
      aspect: "16:9",
      accent: "blue",
      badge: "AI & Calculus",
      equation: "\\frac{\\partial L}{\\partial w} = \\frac{\\partial L}{\\partial y}\\cdot\\frac{\\partial y}{\\partial z}\\cdot\\frac{\\partial z}{\\partial w}",
      subtitle: "Reverse-Mode Chain Rule",
    },
    metadata: { series: "AI & Mathematics" },
  },
  {
    code: "ai-04-attention-softmax",
    featured_immediate: false,
    subject_category: "ai_cs",
    content_format: "cs_algorithms",
    media_format: "math_diagram",
    topic: "AI & Linear Algebra · Transformers",
    title: "Inside Large Language Models: Dot Products, Scaling & the Softmax Attention Formula",
    body: `Read the sentence: *"The trophy didn't fit in the suitcase because it was too big."* Instantly you know "it" refers to the trophy — not the suitcase. How does a Transformer language model resolve that link mathematically?

Every word token is converted into three vectors: a **Query** ($Q$), a **Key** ($K$), and a **Value** ($V$). To decide how strongly word $i$ should attend to word $j$, the model computes their dot product, divides by $\\sqrt{d_k}$ to keep variance stable, and converts scores into probabilities using the exponential softmax function:

$$\\operatorname{Attention}(Q, K, V) = \\operatorname{softmax}\\!\\left(\\frac{QK^T}{\\sqrt{d_k}}\\right)V$$

Why divide by $\\sqrt{d_k}$? If vector entries have variance 1, a dot product of length $d_k$ has variance $d_k$ (standard deviation $\\sqrt{d_k}$). Dividing by $\\sqrt{d_k}$ keeps inputs in the sensitive region of the exponential curve so gradients stay healthy during training.`,
    summary_si:
      "නවීන භාෂා ආකෘති (LLMs) වාක්‍යයක වචන අතර සම්බන්ධතා තේරුම් ගන්නේ දෛශික තිත් ගුණිතය සහ සම්භාවිතා ව්‍යාප්තිය භාවිත කරන Attention සූත්‍රය ($\\operatorname{softmax}(QK^T/\\sqrt{d_k})V$) මගිනි.",
    discussion_prompt:
      "If two unit vectors point in the exact same direction versus at $90^\\circ$, what are their dot products — and how does that measure similarity?",
    external_url: "https://arxiv.org/abs/1706.03762",
    publisher: "Integral Academy · Vaswani et al. (2017)",
    visual_spec: {
      template: "formula_card",
      aspect: "16:9",
      accent: "navy",
      badge: "Transformer Mathematics",
      equation: "\\operatorname{softmax}\\left(\\frac{QK^T}{\\sqrt{d_k}}\\right)V",
      subtitle: "Scaled Dot-Product Attention",
    },
    metadata: { series: "AI & Mathematics" },
  },
  {
    code: "ai-05-automated-theorem-proving",
    featured_immediate: false,
    subject_category: "ai_cs",
    content_format: "math_discovery",
    media_format: "math_diagram",
    topic: "AI & Proofs · Formal Verification",
    title: "Automated Theorem Proving: How AI + Proof Assistants Verify Olympiad Mathematics",
    body: `A language model writing an essay-style maths proof can easily make a subtle logical slip that sounds convincing at first glance. To solve this, researchers pair AI search systems with **formal proof assistants** such as Lean, Coq, and Isabelle.

In Lean, every single step of a proof — from applying the AM–GM inequality to invoking a theorem in number theory — is checked mechanically by a tiny trusted mathematical kernel. If a single assumption is missing, the compiler rejects the proof outright.

In July 2024, Google DeepMind reported that its combined AlphaProof (reinforcement learning coupled with Lean) and AlphaGeometry 2 systems solved 4 out of 6 problems from the 2024 International Mathematical Olympiad (28/42 points, silver-medal level), though computation took days on two problems and combinatorics remained unsolved. Formal verification ensures that when a machine-assisted proof passes, its logic is genuinely airtight.`,
    summary_si:
      "AI පද්ධති ගණිතමය ඔප්පු කිරීම්වලදී සිදු කරන තාර්කික දෝෂ වැළැක්වීමට Lean වැනි විධිමත් සත්‍යාපන මෘදුකාංග භාවිත කෙරේ. 2024 IMO තරගයේ ගැටලු 6න් 4ක් විසඳීමට AlphaProof හා AlphaGeometry 2 සමත් විය.",
    discussion_prompt:
      "Why is pairing an AI model with a formal proof checker like Lean far more trustworthy than asking a chatbot to write a free-text proof?",
    external_url: "https://deepmind.google/discover/blog/ai-solves-imo-problems-at-silver-medal-level/",
    publisher: "Integral Academy · Google DeepMind (Jul 2024)",
    visual_spec: {
      template: "formula_card",
      aspect: "16:9",
      accent: "emerald",
      badge: "Formal Proof Verification",
      equation: "\\forall\\,\\text{step}\\in\\text{Proof},\\;\\text{KernelCheck}(\\text{step}) = \\text{Valid}",
      subtitle: "Lean + Reinforcement Learning",
    },
    metadata: { series: "AI & Mathematics", evaluation_date: "July 2024" },
  },
  {
    code: "ai-06-bayes-probability-ml",
    featured_immediate: false,
    subject_category: "ai_cs",
    content_format: "cs_algorithms",
    media_format: "math_diagram",
    topic: "AI & Probability · Bayes' Theorem",
    title: "Bayes' Theorem in Machine Learning: Updating Beliefs With Evidence",
    body: `A medical AI detects a rare condition with 99% accuracy, and a patient tests positive. Does that mean there is a 99% chance the patient has the condition? Surprisingly, if the condition occurs in only 1 in 1,000 people, the true probability is under 10%!

This counterintuitive result comes straight from **Bayes' Theorem**, one of the core pillars of both A/L Probability and modern machine learning:

$$P(H \\mid E) = \\frac{P(E \\mid H)\\,P(H)}{P(E)}$$

Here $P(H)$ is our prior probability before seeing evidence, $P(E \\mid H)$ is the likelihood of observing the data if the hypothesis holds, and $P(H \\mid E)$ is the updated posterior probability. Bayesian methods power spam filters, autonomous vehicle sensor fusion, and uncertainty estimation — helping AI systems distinguish between what they genuinely know and where data is scarce.`,
    summary_si:
      "නව සාක්ෂි ලැබෙන විට සම්භාවිතාව යාවත්කාලීන කරන බේස් ප්‍රමේයය ($P(H|E) = P(E|H)P(H)/P(E)$) වෛද්‍ය රෝග විනිශ්චය AI, ස්වයංක්‍රීය රථවාහන සංවේදක සහ දත්ත විද්‍යාවේ මූලික පදනමකි.",
    discussion_prompt:
      "Verify the medical test example: out of 10,000 people (10 sick, 9,990 healthy) with 1% false positives, how many test positive in total?",
    external_url: "https://en.wikipedia.org/wiki/Bayes%27_theorem",
    publisher: "Integral Academy · AI & Probability",
    visual_spec: {
      template: "formula_card",
      aspect: "16:9",
      accent: "blue",
      badge: "Probability in AI",
      equation: "P(H \\mid E) = \\frac{P(E \\mid H)\\,P(H)}{P(E)}",
      subtitle: "Bayesian Inference & Uncertainty",
    },
    metadata: { series: "AI & Mathematics" },
  },
  {
    code: "ai-07-computer-vision-convolutions",
    featured_immediate: false,
    subject_category: "ai_cs",
    content_format: "cs_algorithms",
    media_format: "photo_story",
    topic: "AI & Vision · Convolutions",
    title: "How Computers Actually 'See': Sliding Matrices Over Pixel Grids",
    body: `To a computer, a photograph of a bridge or a handwritten integral is simply a giant grid of pixel brightness numbers between 0 and 255. How does a vision model detect edges, curves, and objects inside raw numbers?

It slides a small matrix called a **convolution kernel** (often $3\\times 3$) across every neighbourhood of the image, computing a weighted sum at each pixel:

$$(I * K)(x, y) = \\sum_{i=-1}^{1} \\sum_{j=-1}^{1} I(x+i, y+j)\\,K(i, j)$$

A simple Sobel edge kernel subtracts left pixels from right pixels — outputting zero on flat sky and a sharp spike right along a vertical edge. Deep convolutional networks learn hundreds of kernels automatically: early layers detect edges and textures, middle layers detect wheels or petals, and deeper layers combine them into complete visual concepts.`,
    summary_si:
      "පරිගණක දෘෂ්ටි ආකෘති (Computer Vision) රූපයක පික්සෙල් අගයන් මත කුඩා න්‍යාස (convolution kernels) ලිස්සා යමින් බරිත එකතු ගණනය කර දාර, හැඩතල සහ වස්තූන් හඳුනා ගනී.",
    discussion_prompt:
      "What output would a $3\\times 3$ kernel with left column $-1$, middle column $0$, and right column $+1$ produce on a completely uniform grey region?",
    external_url: "https://en.wikipedia.org/wiki/Convolutional_neural_network",
    publisher: "Integral Academy · AI & Mathematics",
    media_source: { type: "wikimedia", query: "Sobel edge detection image processing convolution", fallbackTitle: "File:Bikesgraysobel.jpg" },
    metadata: { series: "AI & Mathematics" },
  },
  {
    code: "ai-08-reinforcement-learning-bellman",
    featured_immediate: false,
    subject_category: "ai_cs",
    content_format: "cs_algorithms",
    media_format: "math_diagram",
    topic: "AI & Control · Reinforcement Learning",
    title: "Reinforcement Learning & the Bellman Equation: Learning Strategy From Trial and Error",
    body: `How did AI systems learn to master chess, Go, and robotic locomotion without being told every single rule of strategy? Through **Reinforcement Learning** — an agent interacts with an environment, receives numerical rewards, and maximises long-term cumulative value.

The mathematical heart of this process is Richard Bellman's recursive optimality equation:

$$V^*(s) = \\max_{a} \\left[ R(s, a) + \\gamma \\sum_{s'} P(s' \\mid s, a)\\, V^*(s') \\right]$$

Here $V^*(s)$ is the best long-term score achievable from state $s$, $R(s, a)$ is the immediate reward for action $a$, and $\\gamma \\in (0, 1)$ is a discount factor balancing immediate gains against future payoffs. Notice how geometric series appear naturally: a constant reward $r$ every step sums to $\\sum_{k=0}^{\\infty} \\gamma^k r = \\frac{r}{1-\\gamma}$!`,
    summary_si:
      "චෙස්, රොබෝ පාලනය වැනි ක්ෂේත්‍රවල AI පද්ධති අත්හදා බැලීම් මගින් උපාය මාර්ග ඉගෙන ගන්නේ Bellman සමීකරණය සහ ගුණෝත්තර ශ්‍රේණි මත පදනම් වූ Reinforcement Learning මගිනි.",
    discussion_prompt:
      "If $\\gamma = 0.9$ and an agent earns a constant reward of $r = 10$ at every step forever, what is the total discounted sum $\\sum_{k=0}^{\\infty} 10(0.9)^k$?",
    external_url: "https://en.wikipedia.org/wiki/Bellman_equation",
    publisher: "Integral Academy · AI & Mathematics",
    visual_spec: {
      template: "formula_card",
      aspect: "16:9",
      accent: "amber",
      badge: "Reinforcement Learning",
      equation: "V^*(s) = \\max_a\\big[R(s,a) + \\gamma\\,\\mathbb{E}[V^*(s')]\\big]",
      subtitle: "Bellman Optimality & Geometric Series",
    },
    metadata: { series: "AI & Mathematics" },
  },

  // =========================================================================
  // C. AI EVALUATION AND BENCHMARKS (5 Explainers)
  // =========================================================================
  {
    code: "eval-01-math-benchmarks",
    featured_immediate: true,
    subject_category: "ai_cs",
    content_format: "cs_algorithms",
    media_format: "math_diagram",
    topic: "AI Evaluation · Math Benchmarks",
    title: "How Scientists Test AI Mathematical Reasoning: From GSM8K to Olympiad Proofs",
    body: `When a research lab announces that a new AI model scored "90% on a mathematics benchmark," what does that number actually mean?

Not all maths tests measure the same skill. **GSM8K** (2021) tests multi-step primary and middle-school word problems; modern frontier models now exceed 90–95% on it, meaning the benchmark is nearly saturated. **MATH** (Hendrycks et al., 2021) raises the bar to high-school competition problems across algebra, geometry, and calculus. **AIME** (American Invitational Mathematics Examination) and **FrontierMath** (Epoch AI, 2024) go dramatically further — requiring creative multi-step synthesis on original, unpublished problems.

Crucially, evaluation methodology changes scores dramatically: a single-attempt score (pass@1) is very different from taking the majority vote of 64 samples (maj@64) or letting a model run a Python calculator. Always check the benchmark date, problem novelty, and sampling budget before comparing two models.`,
    summary_si:
      "AI ආකෘතිවල ගණිත හැකියාව මැනීමට GSM8K, MATH, AIME සහ FrontierMath වැනි පරීක්ෂණ භාවිත කෙරේ. ලකුණු සංසන්දනයේදී තනි උත්සාහයක්ද (`pass@1`), ගණක යන්ත්‍ර භාවිත කළේද යන්න පරීක්ෂා කිරීම ඉතා වැදගත් වේ.",
    discussion_prompt:
      "Why does an AI scoring 95% on `pass@64` (best of 64 tries with a checker) tell a very different story from 95% on `pass@1`?",
    external_url: "https://arxiv.org/abs/2103.03874",
    publisher: "Integral Academy · Hendrycks et al. / Epoch AI Ref.",
    visual_spec: {
      template: "financial_chart",
      aspect: "16:9",
      accent: "blue",
      badge: "AI Evaluation Literacy",
      subtitle: "GSM8K → MATH → AIME → FrontierMath",
    },
    metadata: { series: "AI Evaluation & Benchmarks" },
  },
  {
    code: "eval-02-hallucinations-verification",
    featured_immediate: false,
    subject_category: "ai_cs",
    content_format: "common_mistake",
    media_format: "math_diagram",
    topic: "AI Evaluation · Hallucinations",
    title: "Why AI Models Confidently Invent Wrong Proofs — And How to Spot It",
    body: `Have you ever asked an AI chatbot to solve a tricky A/L integration problem, only to watch it write ten sleek, authoritative lines of LaTeX that quietly drop a minus sign on line 4 and arrive at a completely false answer?

This happens because standard language models are trained to predict statistically plausible next tokens — not to maintain an internal algebraic truth table. When a derivation branches into an unfamiliar substitution, the model continues generating fluent mathematical prose even after its algebra breaks.

Researchers measure this gap between fluency and factual reliability through **process verification** (checking every intermediate step rather than just the final boxed number). As a student, treat AI explanations the same way an examiner marks a script: verify boundary cases, differentiate an indefinite integral back to check it, and never trust an unverified citation.`,
    summary_si:
      "භාෂා ආකෘති ඊළඟ වචනය සම්භාවිතාවෙන් අනුමාන කරන බැවින්, සමහර විට සුමට ලෙස පෙනෙන නමුත් වීජ ගණිතමය වශයෙන් වැරදි පියවර නිර්මාණය කරයි (Hallucinations). සෑම විටම පිළිතුරු ස්වාධීනව පරීක්ෂා කරන්න.",
    discussion_prompt:
      "What is the fastest mathematical way to verify whether an AI's proposed indefinite integral $\\int f(x)\\,dx = F(x) + C$ is actually right?",
    external_url: "https://en.wikipedia.org/wiki/Hallucination_(artificial_intelligence)",
    publisher: "Integral Academy · AI Evaluation",
    visual_spec: {
      template: "formula_card",
      aspect: "16:9",
      accent: "amber",
      badge: "Critical Thinking",
      equation: "\\frac{d}{dx}F(x) \\stackrel{?}{=} f(x)",
      subtitle: "Verify Every Step Independently",
    },
    metadata: { series: "AI Evaluation & Benchmarks" },
  },
  {
    code: "eval-03-training-vs-testing",
    featured_immediate: false,
    subject_category: "ai_cs",
    content_format: "cs_algorithms",
    media_format: "math_diagram",
    topic: "AI Evaluation · Generalisation",
    title: "Training vs Testing: Why Memorising Past Papers Is Not True Generalisation",
    body: `Suppose a student memorises the exact numerical answers to the last ten A/L past papers without learning the underlying calculus methods. On those ten papers they score 100%. On next year's unseen exam paper, their score collapses.

Machine learning engineers face the exact same phenomenon, called **overfitting**. A model with millions of parameters can memorise noise and surface patterns in its training set, driving training error near zero while performing poorly on unseen **test data**.

True **generalisation** means learning the underlying structure well enough to handle new numbers, shifted phrasings, and unfamiliar problem combinations. That is why rigorous benchmarks strictly separate training, validation, and held-out test sets — and why changing just one constant in a word problem can expose whether a model truly reasons or merely recalls.`,
    summary_si:
      "පුහුණු දත්ත කටපාඩම් කිරීම (overfitting) සැබෑ අවබෝධය නොවේ. කිසිදා නොදුටු නව පරීක්ෂණ ගැටලු නිවැරදිව විසඳීමට ඇති හැකියාව සාමාන්‍යකරණය (Generalisation) ලෙස හැඳින්වේ.",
    discussion_prompt:
      "How is an AI model overfitting its training set similar to a student who only memorises marking schemes without understanding derivations?",
    external_url: "https://en.wikipedia.org/wiki/Overfitting",
    publisher: "Integral Academy · AI Evaluation",
    visual_spec: {
      template: "math_graph",
      aspect: "16:9",
      accent: "blue",
      badge: "Generalisation vs Overfitting",
      curve: "sine",
      equation: "\\text{Gap} = \\mathcal{E}_{\\text{test}} - \\mathcal{E}_{\\text{train}}",
      subtitle: "Held-Out Evaluation Principle",
    },
    metadata: { series: "AI Evaluation & Benchmarks" },
  },
  {
    code: "eval-04-benchmark-contamination",
    featured_immediate: false,
    subject_category: "ai_cs",
    content_format: "cs_algorithms",
    media_format: "math_diagram",
    topic: "AI Evaluation · Data Integrity",
    title: "Benchmark Contamination: The Hidden Trap Behind Headline AI Scores",
    body: `Large AI models are pre-trained on trillions of web tokens scraped from public repositories, forums, textbooks, and PDFs. What happens when a public benchmark's test questions — and their worked solutions — already exist on websites included in that training crawl?

This problem is called **benchmark contamination**. Even unintentional overlap inflates evaluation numbers, making a model look far stronger on public leaderboards than it performs on genuinely fresh problems. Researchers demonstrated this with **GSM-Symbolic** (Mirzadeh et al., 2024): simply changing names, numbers, or adding one irrelevant sentence to GSM8K problems caused noticeable accuracy drops across multiple frontier models.

To combat contamination, modern evaluation teams now use **rolling live benchmarks** (such as newly published competition papers after a model's knowledge cutoff) and private held-out suites like FrontierMath.`,
    summary_si:
      "පොදු පරීක්ෂණ ප්‍රශ්න දැනටමත් AI ආකෘතිය පුහුණු කළ අන්තර්ජාල දත්ත තුළ අඩංගු වීම (Benchmark Contamination) නිසා සැබෑ හැකියාවට වඩා ඉහළ ලකුණු පෙනිය හැක. එබැවින් නව, ප්‍රකාශයට පත් නොවූ ගැටලු මගින් පරීක්ෂා කිරීම අත්‍යවශ්‍ය වේ.",
    discussion_prompt:
      "Why does testing an AI on competition questions published *after* its training cutoff date give a much cleaner signal of genuine reasoning?",
    external_url: "https://arxiv.org/abs/2410.05229",
    publisher: "Integral Academy · Mirzadeh et al. (2024)",
    visual_spec: {
      template: "formula_card",
      aspect: "16:9",
      accent: "navy",
      badge: "Evaluation Integrity",
      equation: "\\text{Train} \\cap \\text{Test} = \\varnothing",
      subtitle: "Zero-Overlap Requirement",
    },
    metadata: { series: "AI Evaluation & Benchmarks", evaluation_date: "October 2024" },
  },
  {
    code: "eval-05-human-vs-ai-math",
    featured_immediate: false,
    subject_category: "ai_cs",
    content_format: "cs_algorithms",
    media_format: "math_diagram",
    topic: "AI Evaluation · Human & Machine",
    title: "Human Mathematicians vs AI Systems: Where Each Excels and Where Limits Remain",
    body: `Can AI replace human mathematicians, or do humans and machines think in fundamentally different ways?

Modern AI excels at rapidly searching huge spaces of algebraic identities, scanning thousands of candidate constructions, checking formal Lean tactics, and spotting subtle numerical patterns in datasets far too large for any person to inspect by hand.

Human mathematicians, by contrast, excel at **conceptual framing**: inventing entirely new definitions, noticing deep analogies across separate fields (like linking modular forms to elliptic curves), judging which questions are worth asking, and learning a new concept from just two or three examples rather than billions of tokens. Leading mathematicians such as Terence Tao describe AI not as a replacement for human understanding, but as a powerful *co-pilot* that amplifies verification and exploration while human insight guides the big picture.`,
    summary_si:
      "AI පද්ධති අතිවිශාල ගණනය කිරීම් සහ විධිමත් සත්‍යාපන වේගයෙන් සිදු කරන අතර, නව සංකල්ප බිහි කිරීම, ගැඹුරු සාදෘශ්‍ය හඳුනා ගැනීම සහ ගැටලු නිර්මාණශීලීව රාමු කිරීම මානව ගණිතඥයන්ගේ ප්‍රබලතම හැකියාවයි.",
    discussion_prompt:
      "In your own A/L studies, where does working through a proof by hand build intuition that no calculator or AI output can replace?",
    external_url: "https://www.nature.com/articles/s41586-021-04086-x",
    publisher: "Integral Academy · Nature / DeepMind Ref.",
    visual_spec: {
      template: "formula_card",
      aspect: "16:9",
      accent: "emerald",
      badge: "Human + AI Mathematics",
      equation: "\\text{Human Intuition} + \\text{Formal Verification}",
      subtitle: "Complementary Strengths",
    },
    metadata: { series: "AI Evaluation & Benchmarks" },
  },

  // =========================================================================
  // D. NOBEL PRIZE DISCOVERIES & MAJOR MATHEMATICS AWARDS (5 Explainers)
  // =========================================================================
  {
    code: "nobel-01-2024-physics-hopfield-hinton",
    featured_immediate: true,
    subject_category: "science_engineering",
    content_format: "physics_demo",
    media_format: "photo_story",
    topic: "Nobel Prize 2024 · Physics & AI",
    title: "2024 Nobel Prize in Physics: How Statistical Physics Inspired Neural Networks",
    body: `Why did the 2024 Nobel Prize in Physics go to two pioneers of artificial intelligence — John J. Hopfield and Geoffrey E. Hinton?

The connection runs straight through statistical mechanics. In 1982, Hopfield modelled associative memory using the mathematics of magnetic atomic spins: a network of nodes settles into stored memories by sliding downhill along an **energy function**:

$$E = -\\frac{1}{2}\\sum_{i,j} w_{ij} s_i s_j + \\sum_i \\theta_i s_i$$

Hinton and colleagues extended this with **Boltzmann machines**, applying Ludwig Boltzmann's 19th-century probability law $P(\\mathbf{s}) \\propto e^{-E(\\mathbf{s})/T}$ so a network could learn statistical features directly from data without hand-coded rules.

The Royal Swedish Academy of Sciences honoured how tools forged to understand magnets and gases became the mathematical foundation of modern machine learning — now used right back inside physics to design materials and analyse collider data.`,
    summary_si:
      "2024 භෞතික විද්‍යාව සඳහා වූ නොබෙල් ත්‍යාගය ජෝන් හොප්ෆීල්ඩ් සහ ජෙෆ්රි හින්ටන් හට හිමි විය. සංඛ්‍යානමය භෞතික විද්‍යාවේ ශක්ති ශ්‍රිත සහ බෝල්ට්ස්මන් ව්‍යාප්තිය භාවිතයෙන් නවීන ස්නායු ජාලවල පදනම ඔවුන් ගොඩනැගූහ.",
    discussion_prompt:
      "How does minimising an energy function $E$ in physics resemble minimising a loss function $L$ when training a machine learning model?",
    external_url: "https://www.nobelprize.org/prizes/physics/2024/summary/",
    publisher: "NobelPrize.org · 2024 Nobel Prize in Physics",
    media_source: { type: "wikimedia", query: "Nobel Prize medal gold", fallbackTitle: "File:Nobel_Prize.png" },
    metadata: { series: "Nobel Prize Discoveries", award_year: 2024, official_status: "Nobel Prize · Physics 2024" },
  },
  {
    code: "nobel-02-2024-chemistry-alphafold",
    featured_immediate: true,
    subject_category: "chemistry",
    content_format: "chemistry_discovery",
    media_format: "photo_story",
    topic: "Nobel Prize 2024 · Chemistry & AI",
    title: "2024 Nobel Prize in Chemistry: Cracking the 50-Year Protein Folding Problem",
    body: `Every cell in your body runs on proteins — long chains of amino acids that fold within milliseconds into intricate three-dimensional molecular machines. For fifty years, predicting a protein's 3D shape from its 1D chemical sequence alone seemed impossibly difficult because the number of possible conformations is astronomical (Levinthal's paradox).

The 2024 Nobel Prize in Chemistry recognised two landmark breakthroughs: **David Baker** for computational de novo protein design, and **Demis Hassabis & John Jumper** for **AlphaFold2** — a geometric deep-learning architecture that predicts atomic-level protein structures directly from evolutionary sequences and 3D rotational symmetries ($SE(3)$ equivariance).

Since 2020, AlphaFold has predicted structures for over 200 million proteins known to science, accelerating research into antibiotic resistance, plastic-degrading enzymes, and targeted medicines worldwide.`,
    summary_si:
      "2024 රසායන විද්‍යා නොබෙල් ත්‍යාගය ඩේවිඩ් බේකර්, ඩෙමිස් හසාබිස් සහ ජෝන් ජම්පර් හට හිමි විය. AlphaFold2 මගින් වසර 50ක් පැරණි ප්‍රෝටීන් ත්‍රිමාණ ව්‍යුහය අනාවැකි පළ කිරීමේ ගැටලුව විසඳමින් ප්‍රෝටීන මිලියන 200කට වඩා ආකෘතිගත කළේය.",
    discussion_prompt:
      "Why must a 3D molecular neural network respect rotational symmetry (rotating a molecule in space must not change its predicted energy)?",
    external_url: "https://www.nobelprize.org/prizes/chemistry/2024/summary/",
    publisher: "NobelPrize.org · 2024 Nobel Prize in Chemistry",
    media_source: { type: "wikimedia", query: "protein 3d structure ribbon diagram biochemistry", fallbackTitle: "File:Myoglobin.png" },
    metadata: { series: "Nobel Prize Discoveries", award_year: 2024, official_status: "Nobel Prize · Chemistry 2024" },
  },
  {
    code: "nobel-03-2017-physics-ligo",
    featured_immediate: false,
    subject_category: "physics",
    content_format: "space_astronomy",
    media_format: "photo_story",
    topic: "Nobel Prize 2017 · Gravitational Waves",
    title: "2017 Nobel Prize in Physics: Measuring a Ripple Smaller Than a Proton's Width",
    body: `A century after Albert Einstein predicted gravitational waves in 1916, the LIGO observatories in Hanford and Livingston detected faint ripples in spacetime produced when two black holes 1.3 billion light-years away spiralled together and merged (GW150914).

The strain amplitude $h = \\frac{\\Delta L}{L}$ reaching Earth was roughly $10^{-21}$. Across LIGO's 4-kilometre vacuum laser arms, that shifted mirrors by $\\Delta L \\approx 4\\times 10^{-18}\\text{ m}$ — roughly one thousandth the diameter of a single proton!

Rainer Weiss, Barry Barish, and Kip Thorne shared the 2017 Nobel Prize in Physics for turning Michelson laser interferometry, quantum-noise suppression, and matched-filter signal processing into a brand-new way to listen to the universe.`,
    summary_si:
      "2017 භෞතික විද්‍යා නොබෙල් ත්‍යාගය හිමි වූ LIGO පරීක්ෂණය මගින් ආලෝක වර්ෂ බිලියන 1.3ක් ඈතින් කළු කුහර දෙකක් ඒකාබද්ධ වීමෙන් හටගත් ගුරුත්වාකර්ෂණ තරංග ප්‍රෝටෝනයක පළලටත් වඩා කුඩා විස්ථාපනයකින් මැන ගන්නා ලදී.",
    discussion_prompt:
      "Calculate $\\Delta L = h \\cdot L$ for a 4 km laser arm when the spacetime strain is $h = 10^{-21}$.",
    external_url: "https://www.nobelprize.org/prizes/physics/2017/summary/",
    publisher: "NobelPrize.org · 2017 Nobel Prize in Physics",
    media_source: { type: "nasa", query: "LIGO gravitational waves black hole merger simulation" },
    metadata: { series: "Nobel Prize Discoveries", award_year: 2017, official_status: "Nobel Prize · Physics 2017" },
  },
  {
    code: "nobel-04-1921-photoelectric",
    featured_immediate: false,
    subject_category: "physics",
    content_format: "physics_demo",
    media_format: "math_diagram",
    topic: "Nobel Prize 1921 · Quantum Physics",
    title: "1921 Nobel Prize in Physics: Einstein's Linear Equation That Launched Quantum Mechanics",
    body: `Many people assume Albert Einstein won his Nobel Prize for relativity. In fact, the 1921 Nobel Prize in Physics specifically honoured his 1905 explanation of the **photoelectric effect** — why shining bright red light on a clean metal surface ejects zero electrons, while dim ultraviolet light knocks them out instantaneously!

Classical wave theory could not explain this threshold frequency. Einstein proposed that light travels in discrete energy packets (photons) of energy $E = hf$, giving the maximum kinetic energy of an ejected electron as a crisp straight-line equation:

$$K_{\\max} = hf - \\phi$$

Plotting $K_{\\max}$ against frequency $f$ yields a straight line whose gradient is Planck's constant $h$ and whose $y$-intercept is $-\\phi$ (the metal's work function). Today that exact quantum law powers every solar panel and digital camera sensor on Earth.`,
    summary_si:
      "ඇල්බට් අයින්ස්ටයින් හට 1921 භෞතික විද්‍යා නොබෙල් ත්‍යාගය හිමි වූයේ ප්‍රකාශ විද්‍යුත් ආචරණය ($K_{\\max} = hf - \\phi$) පැහැදිලි කිරීම වෙනුවෙනි. නවීන සූර්ය කෝෂ සහ කැමරා සංවේදක සියල්ලම මෙම නියමය මත ක්‍රියා කරයි.",
    discussion_prompt:
      "In the graph of $K_{\\max} = hf - \\phi$ against frequency $f$, what physical quantity does the $x$-intercept $f_0 = \\phi/h$ represent?",
    external_url: "https://www.nobelprize.org/prizes/physics/1921/summary/",
    publisher: "NobelPrize.org · 1921 Nobel Prize in Physics",
    visual_spec: {
      template: "formula_card",
      aspect: "16:9",
      accent: "amber",
      badge: "Nobel Prize · Physics 1921",
      equation: "K_{\\max} = hf - \\phi",
      subtitle: "Light Quanta & Solar Cell Foundation",
    },
    metadata: { series: "Nobel Prize Discoveries", award_year: 1921, official_status: "Nobel Prize · Physics 1921" },
  },
  {
    code: "nobel-05-fields-abel-math-awards",
    featured_immediate: false,
    subject_category: "math_research",
    content_format: "math_history",
    media_format: "math_diagram",
    topic: "Mathematics Awards · Fields & Abel",
    title: "Why There Is No Nobel Prize in Mathematics — Meet the Fields Medal & Abel Prize",
    body: `Alfred Nobel's 1895 will established five prizes — Physics, Chemistry, Physiology or Medicine, Literature, and Peace (with Economic Sciences added by Sweden's central bank in 1968) — focusing on fields with immediate practical benefit as viewed in the 19th century. Mathematics was simply not included.

Instead, the international mathematical community honours transformative breakthroughs through its own distinct, highest-prestige awards (which should never be mislabelled as Nobel Prizes):

- **The Fields Medal** (International Mathematical Union, every 4 years since 1936): awarded to up to four mathematicians aged 40 or under for extraordinary research and future promise.
- **The Abel Prize** (Norwegian Academy of Science and Letters, annually since 2003): honours lifetime mathematical achievements across any age.
- **The Breakthrough Prize in Mathematics** (annually since 2014): recognises major discoveries across pure and applied mathematics.`,
    summary_si:
      "ඇල්ෆ්‍රඩ් නොබෙල්ගේ අන්තිම කැමති පත්‍රයේ ගණිතය සඳහා ත්‍යාගයක් ඇතුළත් නොවූ බැවින් ගණිතයේ ඉහළම ගෞරව සම්මාන වන්නේ වසර 4කට වරක් පිරිනැමෙන Fields Medal, වාර්ෂික Abel Prize සහ Breakthrough Prize යන සම්මානයි.",
    discussion_prompt:
      "Why is it helpful for mathematics to have BOTH an early-career prize (Fields Medal, age ≤ 40) and a lifetime achievement prize (Abel Prize)?",
    external_url: "https://www.mathunion.org/imu-awards/fields-medal",
    publisher: "Integral Academy · IMU & Abel Prize Ref.",
    visual_spec: {
      template: "university_ranking",
      aspect: "16:9",
      accent: "navy",
      badge: "Highest Honours in Mathematics",
      subtitle: "Fields Medal · Abel Prize · Breakthrough Prize",
    },
    metadata: { series: "Mathematics Awards", official_status: "IMU & Abel Prize Reference" },
  },

  // =========================================================================
  // E. REAL-WORLD PHYSICS APPLICATIONS (5 Explainers)
  // =========================================================================
  {
    code: "phys-01-football-magnus",
    featured_immediate: true,
    subject_category: "physics",
    content_format: "physics_demo",
    media_format: "photo_story",
    topic: "Physics of Sports · Magnus Effect",
    title: "How Football Free Kicks Bend Around a Defensive Wall: The Magnus Effect",
    body: `Watch a classic curling free kick sail outside the goalpost before swerving sharply back inside the top corner. No gust of wind touched it — the player engineered that curve using fluid mechanics.

When a footballer strikes the ball off-centre, it flies forward at velocity $\\mathbf{v}$ while spinning rapidly at angular velocity $\\boldsymbol{\\omega}$. On the side spinning *with* the oncoming airflow, thin boundary-layer air moves faster and pressure drops; on the side spinning *against* the airflow, air slows down and pressure rises. The resulting sideways **Magnus force** is perpendicular to both spin and velocity:

$$\\mathbf{F}_M \\propto \\boldsymbol{\\omega} \\times \\mathbf{v}$$

Notice the vector cross product! Just as in A/L Applied Mathematics, the cross product immediately tells you the exact direction the ball bends — sideways for sidespin, or dipping sharply downward for topspin.`,
    summary_si:
      "පාපන්දු නිදහස් පහරක් වාතයේ වක්‍ර වන්නේ භ්‍රමණය වන පන්දුව දෙපස වායු පීඩන වෙනසින් හටගන්නා මැග්නස් බලය ($\\mathbf{F}_M \\propto \\boldsymbol{\\omega} \\times \\mathbf{v}$) නිසාය.",
    discussion_prompt:
      "Using the right-hand rule for $\\boldsymbol{\\omega} \\times \\mathbf{v}$, which way does a ball curve when kicked forward with heavy topspin?",
    external_url: "https://en.wikipedia.org/wiki/Magnus_effect",
    publisher: "Integral Academy · Physics of Sports",
    media_source: { type: "wikimedia", query: "soccer football free kick stadium player", fallbackTitle: "File:Football_iu_1996.jpg" },
    metadata: { series: "Real-World Physics" },
  },
  {
    code: "phys-02-gps-relativity",
    featured_immediate: true,
    subject_category: "physics",
    content_format: "physics_demo",
    media_format: "photo_story",
    topic: "Relativity in Daily Life · GPS",
    title: "Why Your Phone's GPS Would Drift 11 Kilometres Every Day Without Einstein",
    body: `Every time you open Google Maps in Colombo or Kandy, your phone measures nanosecond arrival times of radio signals from at least four GPS satellites orbiting 20,200 km above Earth. Because light travels 30 centimetres in a single nanosecond, satellite atomic clocks must stay synchronised to extraordinary precision.

Here is the twist: two opposing relativistic effects warp satellite time every single second!
1. **Special Relativity:** Satellites move at ~14,000 km/h, making their clocks tick **7 microseconds slower** per day than clocks on Earth.
2. **General Relativity:** Higher altitude means weaker gravity, making their clocks tick **45 microseconds faster** per day.

The net offset is $+38\\text{ microseconds}$ per day. Multiplied by the speed of light ($c \\approx 3\\times 10^8\\text{ m s}^{-1}$), ignoring relativity would add roughly **11.4 kilometres of navigation error every single day**! Engineers deliberately offset satellite clock frequencies before launch to compensate.`,
    summary_si:
      "GPS චන්ද්‍රිකාවල අධික වේගය (විශේෂ සාපේක්ෂතාවාදය: $-7\\,\\mu\\text{s}$/දින) සහ අඩු ගුරුත්වය (සාමාන්‍ය සාපේක්ෂතාවාදය: $+45\\,\\mu\\text{s}$/දින) නිසා ඇතිවන $+38\\,\\mu\\text{s}$ වෙනස නිවැරදි නොකළහොත් GPS සිතියම් දිනකට කි.මී. 11කින් වරදිනු ඇත!",
    discussion_prompt:
      "Check the arithmetic: multiply $38 \\times 10^{-6}\\text{ s}$ by $c = 3 \\times 10^8\\text{ m s}^{-1}$. How many kilometres does that equal?",
    external_url: "https://www.nasa.gov/missions/tech-demonstration/how-einsteins-relativity-helps-you-navigate/",
    publisher: "Integral Academy · NASA / Relativity Ref.",
    media_source: { type: "nasa", query: "GPS satellite orbit Earth space" },
    metadata: { series: "Real-World Physics" },
  },
  {
    code: "phys-03-aircraft-lift",
    featured_immediate: false,
    subject_category: "physics",
    content_format: "engineering_app",
    media_format: "photo_story",
    topic: "Aerodynamics · Wing Lift",
    title: "How a 400-Tonne Jet Stays Aloft: Downwash, Circulation & Wing Lift",
    body: `Watch a fully loaded passenger airliner lift cleanly off the runway at Katunayake. How can invisible air support 400 tonnes of aluminium, fuel, and passengers?

Both Newton's laws and fluid pressure tell the same unified story. Tilted at a small angle of attack, an aerofoil deflects a massive ribbon of air downward behind the wing (downwash). By Newton's third law, pushing air down creates an equal upward lift force. Simultaneously, faster airflow across the curved upper surface creates lower pressure than beneath the wing, quantified by the aerodynamic lift equation:

$$L = \\frac{1}{2}\\rho v^2 A C_L$$

That $v^2$ factor explains why runways must be kilometres long: aircraft accelerate until airspeed $v$ generates enough lift to exceed weight $mg$, and extend wing flaps to boost area $A$ and lift coefficient $C_L$ during slower takeoffs and landings.`,
    summary_si:
      "ගුවන් යානා පියාපතක් වාතය පහළට තල්ලු කිරීමෙන් සහ ඉහළ-පහළ පීඩන වෙනසින් උත්පාදනය කරන එසවුම් බලය $L = \\frac{1}{2}\\rho v^2 A C_L$ ලෙස දැක්වේ. වේගයේ වර්ගය ($v^2$) මත එය රඳා පවතී.",
    discussion_prompt:
      "At high-altitude airports where air density $\\rho$ is lower, do aircraft need a LONGER or SHORTER runway to reach takeoff lift?",
    external_url: "https://www.grc.nasa.gov/www/k-12/VirtualAero/BottleRocket/airplane/lift1.html",
    publisher: "Integral Academy · NASA Glenn Research Ref.",
    media_source: { type: "nasa", query: "commercial jet aircraft wing flight clouds aerodynamics" },
    metadata: { series: "Real-World Physics" },
  },
  {
    code: "phys-04-hohmann-transfer",
    featured_immediate: false,
    subject_category: "applied_maths",
    content_format: "space_astronomy",
    media_format: "photo_story",
    topic: "Applied Maths · Orbital Mechanics",
    title: "Hohmann Transfer Orbits: Why Spacecraft Wait Two Years for a Mars Launch Window",
    body: `If you want to fly a spacecraft from Earth to Mars, you cannot simply point the nose at Mars and fire the engines in a straight line — the fuel cost would be astronomical.

Instead, mission planners use a **Hohmann transfer orbit**, discovered by Walter Hohmann in 1925. The spacecraft fires a brief thrust along Earth's direction of motion, shifting into an elliptical orbit around the Sun whose closest point (perihelion) touches Earth's orbit ($r_1$) and farthest point (aphelion) kisses Mars's orbit ($r_2$). By the vis-viva energy equation:

$$v^2 = GM\\left(\\frac{2}{r} - \\frac{1}{a}\\right), \\quad a = \\frac{r_1 + r_2}{2}$$

Because Mars must arrive at the exact rendezvous point roughly 8.5 months later, Earth and Mars align at the right relative angle only once every 26 months — making orbital geometry the ultimate timetable of space exploration.`,
    summary_si:
      "අඟහරු වෙත යානා යැවීමේදී අවම ඉන්ධන වැය වන ඉලිප්සීය Hohmann මාරු කක්ෂය භාවිත කෙරේ. පෘථිවිය සහ අඟහරු නිවැරදි කෝණික පිහිටීමට පැමිණෙන්නේ මාස 26කට වරක් පමණි.",
    discussion_prompt:
      "Using Kepler's third law $T^2 \\propto a^3$ with $r_1 = 1\\text{ AU}$ and $r_2 \\approx 1.52\\text{ AU}$, estimate half an orbital period (the one-way trip time to Mars).",
    external_url: "https://science.nasa.gov/mars/",
    publisher: "Integral Academy · NASA Orbital Mechanics",
    media_source: { type: "nasa", query: "Mars orbiter spacecraft planet red surface" },
    metadata: { series: "Real-World Physics" },
  },
  {
    code: "phys-05-regenerative-braking",
    featured_immediate: false,
    subject_category: "physics",
    content_format: "engineering_app",
    media_format: "photo_story",
    topic: "Physics & Energy · Electric Vehicles",
    title: "Regenerative Braking: How Electric Cars Turn Kinetic Energy Back Into Kilowatt-Hours",
    body: `In a conventional petrol car, every time you press the brake pedal at a traffic light, all of the car's kinetic energy $E_k = \\frac{1}{2}mv^2$ is thrown away as waste heat in the brake discs.

Electric and hybrid vehicles flip that physics on its head using **Faraday's law of electromagnetic induction** ($\\mathcal{E} = -N\\frac{d\\Phi}{dt}$). When the driver lifts off the accelerator, the electric traction motor switches roles into a generator: spinning wheels push coils through magnetic fields, creating opposing torque that slows the vehicle smoothly while pumping electrical energy back into the battery pack!

Because kinetic energy scales with $v^2$, slowing a 1,600 kg car from $20\\text{ m s}^{-1}$ (72 km/h) to rest releases $320\\text{ kJ}$ of energy. Recovering 65–70% of that energy in stop-and-go city traffic dramatically extends driving range while sparing mechanical brake pads from wear.`,
    summary_si:
      "විදුලි මෝටර් රථ තිරිංග යෙදීමේදී චාලක ශක්තිය ($\\frac{1}{2}mv^2$) තාපය ලෙස අපතේ නොයවා ෆැරඩේගේ ප්‍රේරණ නියමය මගින් මෝටරය ජනකයක් ලෙස ක්‍රියා කරවා නැවත බැටරියට ආරෝපණය කරයි.",
    discussion_prompt:
      "Why does regenerative braking recover far more percentage energy during hilly or city stop-start driving than during steady highway cruising?",
    external_url: "https://en.wikipedia.org/wiki/Regenerative_braking",
    publisher: "Integral Academy · Engineering Physics",
    media_source: { type: "wikimedia", query: "electric vehicle charging motor cutaway", fallbackTitle: "File:Tesla_Model_S_chassis.jpg" },
    metadata: { series: "Real-World Physics" },
  },

  // =========================================================================
  // F. FASCINATING MATHEMATICAL CONCEPTS (5 Explainers)
  // =========================================================================
  {
    code: "math-01-euler-identity",
    featured_immediate: true,
    subject_category: "pure_maths",
    content_format: "concept_of_day",
    media_format: "math_diagram",
    topic: "Pure Maths · Complex Numbers",
    title: "Euler's Identity $e^{i\\pi} + 1 = 0$: Why Five Unrelated Constants Meet in One Line",
    body: `At first glance, what could the circle ratio $\\pi$, compound-growth constant $e$, imaginary unit $i = \\sqrt{-1}$, additive identity $0$, and multiplicative identity $1$ possibly have in common? They come from geometry, calculus, algebra, and arithmetic — four totally different corners of mathematics.

Yet substituting $\\theta = \\pi$ into Euler's formula $e^{i\\theta} = \\cos\\theta + i\\sin\\theta$ unites all five constants in a single equation:

$$e^{i\\pi} + 1 = 0$$

Where does Euler's formula come from? Expand the Maclaurin series of $e^{i\\theta}$: even powers stay real and match $\\cos\\theta$, while odd powers carry $i$ and match $i\\sin\\theta$! Geometrically, multiplying any complex number by $e^{i\\theta}$ simply rotates it counter-clockwise by angle $\\theta$ on the Argand diagram — so $e^{i\\pi}$ rotates $1$ by $180^\\circ$ straight onto $-1$.`,
    summary_si:
      "වෘත්ත අනුපාතය $\\pi$, ඝාතීය නියතය $e$, අතාත්වික ඒකකය $i$, $1$ සහ $0$ යන ප්‍රධාන නියත පහම එකම සමීකරණයකින් යා කරන යුලර්ගේ අනන්‍යතාව ($e^{i\\pi} + 1 = 0$) සංකීර්ණ තලයේ $180^\\circ$ භ්‍රමණයක් නිරූපණය කරයි.",
    discussion_prompt:
      "Using $e^{i\\theta} = \\cos\\theta + i\\sin\\theta$, what single number does $e^{i\\pi/2}$ equal on the Argand plane?",
    external_url: "https://en.wikipedia.org/wiki/Euler%27s_identity",
    publisher: "Integral Academy · Pure Mathematics",
    visual_spec: {
      template: "formula_card",
      aspect: "16:9",
      accent: "navy",
      badge: "Pure Mathematics",
      equation: "e^{i\\pi} + 1 = 0",
      subtitle: "Rotation on the Argand Plane",
    },
    metadata: { series: "Fascinating Mathematics" },
  },
  {
    code: "math-02-birthday-paradox",
    featured_immediate: false,
    subject_category: "applied_maths",
    content_format: "math_puzzle",
    media_format: "math_diagram",
    topic: "Applied Maths · Probability Paradoxes",
    title: "The Birthday Paradox: Why Just 23 Students Give a Better-Than-50% Match Chance",
    body: `Walk into a classroom of 23 students. What are the odds that at least two students share the exact same birthday (day and month)? Most people guess around 10% or 15%, picturing 23 out of 365 days.

The actual probability is **50.7%** — and in a class of 50 students, it climbs above **97%**!

Why does our intuition miss so badly? Because we are not matching birthdays to *one specific person* — we are comparing **every pair** of students in the room! With $n = 23$ students, there are $\\binom{23}{2} = 253$ distinct pairs. Computing the complement (all birthdays distinct):

$$P(\\text{match}) = 1 - \\frac{365}{365}\\cdot\\frac{364}{365}\\cdots\\frac{343}{365} \\approx 0.5073$$

This exact same combinatorics governs cryptographic hash collisions ("birthday attacks") in cybersecurity, proving why secure hash functions need at least 256 bits.`,
    summary_si:
      "සිසුන් 23 දෙනෙකු සිටින පන්තියක අවම වශයෙන් දෙදෙනෙකුගේ උපන්දින සමාන වීමේ සම්භාවිතාව 50.7%කි! ඊට හේතුව සිසුන් අතර සැසඳිය හැකි යුගල $\\binom{23}{2} = 253$ක් පැවතීමයි.",
    discussion_prompt:
      "How many distinct pairs of students exist in a tuition hall of 40 students?",
    external_url: "https://en.wikipedia.org/wiki/Birthday_problem",
    publisher: "Integral Academy · Probability",
    visual_spec: {
      template: "math_puzzle",
      aspect: "16:9",
      accent: "amber",
      badge: "Probability Paradox",
      equation: "P(23) = 1 - \\prod_{k=0}^{22}\\left(1 - \\frac{k}{365}\\right) \\approx 50.7\\%",
      subtitle: "253 Pairs in a Room of 23",
    },
    metadata: { series: "Fascinating Mathematics" },
  },
  {
    code: "math-03-monty-hall",
    featured_immediate: false,
    subject_category: "applied_maths",
    content_format: "math_puzzle",
    media_format: "math_diagram",
    topic: "Applied Maths · Conditional Probability",
    title: "The Monty Hall Problem: Why Switching Doors Doubles Your Chance of Winning",
    body: `On a game show, a car sits behind one of three closed doors and goats sit behind the other two. You pick Door 1. The host — who *knows* where the car is — opens Door 3 to reveal a goat and offers you a choice: stay with Door 1, or switch to Door 2.

Most people insist both remaining doors have a 50–50 chance. Yet probability theory proves that **switching wins $\\frac{2}{3}$ of the time**, while staying wins only $\\frac{1}{3}$!

Why? Your original choice had a $\\frac{1}{3}$ chance of picking the car and a $\\frac{2}{3}$ chance of picking a goat. The host's reveal does *not* change the $\\frac{1}{3}$ probability on Door 1 — instead, it concentrates the entire remaining $\\frac{2}{3}$ probability onto the single unopened alternative door. Imagine the same game with 100 doors where the host opens 98 losing doors: would you ever stay with your original 1-in-100 guess?`,
    summary_si:
      "දොරවල් තුනේ Monty Hall ගැටලුවේදී සත්කාරකයා පරාජිත දොරක් විවෘත කළ පසු ඔබේ තේරීම මාරු කිරීමෙන් ජයග්‍රහණ සම්භාවිතාව $1/3$ සිට $2/3$ දක්වා දෙගුණ වේ.",
    discussion_prompt:
      "What happens to the probability if the host did NOT know where the car was and opened Door 3 purely at random (happening by luck to reveal a goat)?",
    external_url: "https://en.wikipedia.org/wiki/Monty_Hall_problem",
    publisher: "Integral Academy · Conditional Probability",
    visual_spec: {
      template: "math_puzzle",
      aspect: "16:9",
      accent: "blue",
      badge: "Conditional Probability",
      equation: "P(\\text{Win} \\mid \\text{Switch}) = \\frac{2}{3}, \\quad P(\\text{Win} \\mid \\text{Stay}) = \\frac{1}{3}",
      subtitle: "Information Updates Probability",
    },
    metadata: { series: "Fascinating Mathematics" },
  },
  {
    code: "math-04-game-theory-nash",
    featured_immediate: false,
    subject_category: "applied_maths",
    content_format: "everyday_math",
    media_format: "math_diagram",
    topic: "Applied Maths · Game Theory",
    title: "Game Theory & Nash Equilibrium: Why Traffic, Auctions & Sports Follow Maths",
    body: `Why do competing petrol stations often cluster right across the street from each other, and why can adding a brand-new highway lane occasionally make everyone's commute *slower* (Braess's paradox)?

The mathematics behind strategic interactions is **Game Theory**, pioneered by John von Neumann and Nobel laureate John Nash. A **Nash Equilibrium** is a combination of strategies where no player can improve their own outcome by unilaterally changing their choice alone.

In the classic Prisoner's Dilemma, individual self-interest locks both players into a worse outcome than mutual cooperation. Today, game theory helps engineers design fair wireless spectrum auctions, route internet packets efficiently, and even explain penalty-kick mixed strategies in football (where kickers and goalkeepers randomise left vs right to prevent exploitation).`,
    summary_si:
      "කිසිදු ක්‍රීඩකයෙකුට තනිවම තම උපාය මාර්ගය වෙනස් කිරීමෙන් වාසියක් ලබාගත නොහැකි සමතුලිත අවස්ථාව Nash සමතුලිතතාවයි. රථවාහන සැලසුම්, වෙන්දේසි සහ ආර්ථික විද්‍යාවේදී මෙය බහුලව යෙදේ.",
    discussion_prompt:
      "In penalty kicks, why would a striker who ALWAYS shoots to the top-left corner quickly become easy to stop?",
    external_url: "https://www.nobelprize.org/prizes/economic-sciences/1994/nash/facts/",
    publisher: "Integral Academy · Game Theory",
    visual_spec: {
      template: "formula_card",
      aspect: "16:9",
      accent: "navy",
      badge: "Game Theory",
      equation: "u_i(s_i^*, s_{-i}^*) \\ge u_i(s_i, s_{-i}^*)",
      subtitle: "Nash Equilibrium Condition",
    },
    metadata: { series: "Fascinating Mathematics" },
  },
  {
    code: "math-05-rsa-prime-numbers",
    featured_immediate: false,
    subject_category: "pure_maths",
    content_format: "cs_algorithms",
    media_format: "math_diagram",
    topic: "Pure Maths · Number Theory & RSA",
    title: "How Two Giant Prime Numbers Protect Every Online Bank Transfer",
    body: `Multiplying two 300-digit prime numbers $p$ and $q$ on a laptop takes less than a millisecond. Yet given only their 600-digit product $N = pq$, factoring $N$ back into $p$ and $q$ would take classical computers longer than the age of the universe.

In 1977, Rivest, Shamir, and Adleman turned that one-way mathematical asymmetry into **RSA public-key encryption**, powered by Euler's totient theorem in modular arithmetic:

$$M^{ed} \\equiv M \\pmod{N}, \\quad ed \\equiv 1 \\pmod{(p-1)(q-1)}$$

Anyone can lock a message using your public key $(N, e)$, yet only the holder of the secret prime factors $p$ and $q$ can compute the decryption exponent $d$ to unlock it. Number theory — once thought the "purest" branch of mathematics with zero practical use — now secures global banking and HTTPS communication every second.`,
    summary_si:
      "විශාල ප්‍රථමක සංඛ්‍යා දෙකක් ගුණ කිරීම පහසු වුවත් එම ගුණිතය නැවත සාධක කිරීම අතිශයින් අපහසුය. මෙම මාපාංක ගණිත (modular arithmetic) මූලධර්මය මත RSA අන්තර්ජාල ආරක්ෂණය ක්‍රියා කරයි.",
    discussion_prompt:
      "For tiny toy primes $p = 3, q = 11$ ($N = 33$, $\\phi(N) = 20$) and $e = 3$, find $d$ such that $3d \\equiv 1 \\pmod{20}$.",
    external_url: "https://en.wikipedia.org/wiki/RSA_(cryptosystem)",
    publisher: "Integral Academy · Number Theory",
    visual_spec: {
      template: "formula_card",
      aspect: "16:9",
      accent: "emerald",
      badge: "Applied Number Theory",
      equation: "M^{ed} \\equiv M \\pmod{pq}",
      subtitle: "Modular Arithmetic & HTTPS Security",
    },
    metadata: { series: "Fascinating Mathematics" },
  },

  // =========================================================================
  // G. ENGINEERING, TECHNOLOGY & QUANTITATIVE FINANCE (7 Explainers)
  // =========================================================================
  {
    code: "eng-01-social-feed-algorithms",
    featured_immediate: true,
    subject_category: "ai_cs",
    content_format: "cs_algorithms",
    media_format: "math_diagram",
    topic: "Technology · Recommendation Maths",
    title: "The Mathematics Behind Social Media Feeds: Cosine Similarity & Ranking Signals",
    body: `Ever wondered how a learning platform or video app predicts which topic you will want to explore next out of thousands of posts?

First, both your interests and every post are represented as numerical feature vectors $\\mathbf{u}$ and $\\mathbf{v}$ (topics, format preferences, difficulty). To measure alignment without biasing toward longer vectors, engineers compute **cosine similarity** — the exact vector dot-product formula from A/L Applied Mathematics:

$$\\cos\\theta = \\frac{\\mathbf{u}\\cdot\\mathbf{v}}{\\|\\mathbf{u}\\|\\,\\|\\mathbf{v}\\|}$$

A score near $+1$ means strong alignment; $0$ means unrelated. Production feeds then combine similarity with exponential freshness decay ($e^{-\\lambda t}$) and diversity constraints so you see both what you love and controlled exploration into new subjects — preventing "filter bubbles."`,
    summary_si:
      "සමාජ මාධ්‍ය සහ අධ්‍යාපනික පුවරු ඔබට ගැළපෙන අන්තර්ගතයන් තෝරන්නේ උසස් පෙළ දෛශික ගණිතයේ ඉගෙන ගන්නා කෝසයින් සමානතාව ($\\cos\\theta = \\frac{\\mathbf{u}\\cdot\\mathbf{v}}{\\|\\mathbf{u}\\|\\|\\mathbf{v}\\|}$) සහ නැවුම්බවේ ඝාතීය ක්ෂය වීම මගිනි.",
    discussion_prompt:
      "Why do responsible recommendation systems include a diversity/exploration term instead of showing only the single highest-scoring topic repeatedly?",
    external_url: "https://en.wikipedia.org/wiki/Cosine_similarity",
    publisher: "Integral Academy · Algorithms",
    visual_spec: {
      template: "formula_card",
      aspect: "16:9",
      accent: "blue",
      badge: "Vectors in Technology",
      equation: "\\cos\\theta = \\frac{\\mathbf{u}\\cdot\\mathbf{v}}{\\|\\mathbf{u}\\|\\,\\|\\mathbf{v}\\|}",
      subtitle: "Cosine Similarity & Diversity Ranking",
    },
    metadata: { series: "Engineering & Technology" },
  },
  {
    code: "eng-02-semiconductor-euv",
    featured_immediate: true,
    subject_category: "science_engineering",
    content_format: "engineering_app",
    media_format: "photo_story",
    topic: "Engineering · Semiconductors & Optics",
    title: "Carving 3-Nanometre Transistors: How Wave Optics Limits Modern Computer Chips",
    body: `The smartphone chip in your pocket packs tens of billions of transistors onto a fingernail-sized slice of silicon. How do semiconductor fabs print circuits thousands of times thinner than a human hair?

Optical physics sets a strict diffraction boundary known as the **Rayleigh resolution limit**:

$$\\text{CD} = k_1 \\frac{\\lambda}{\\text{NA}}$$

To print smaller critical dimensions ($\\text{CD}$), engineers must shrink the light wavelength $\\lambda$ and enlarge the numerical aperture ($\\text{NA}$). Modern Extreme Ultraviolet (EUV) lithography machines vaporise falling droplets of molten tin 50,000 times per second with high-power lasers to generate $13.5\\text{ nm}$ light — guided in vacuum by ultra-flat multi-layer mirrors accurate to fractions of an atom!`,
    summary_si:
      "නවීන පරිගණක චිප්වල නැනෝමීටර 3 තරම් කුඩා ට්‍රාන්සිස්ටර නිර්මාණය කිරීමේදී ආලෝක විවර්තන සීමාව ($\\text{CD} = k_1\\lambda/\\text{NA}$) ජය ගැනීමට 13.5 nm EUV කිරණ භාවිත කෙරේ.",
    discussion_prompt:
      "Why must EUV lithography operate inside a high vacuum instead of normal air, unlike ordinary visible-light photography?",
    external_url: "https://en.wikipedia.org/wiki/Extreme_ultraviolet_lithography",
    publisher: "Integral Academy · Semiconductor Physics",
    media_source: { type: "wikimedia", query: "silicon semiconductor wafer cleanroom microchip", fallbackTitle: "File:Silicon_Wafer_and_Chips.jpg" },
    metadata: { series: "Engineering & Technology" },
  },
  {
    code: "eng-03-pid-control-calculus",
    featured_immediate: false,
    subject_category: "applied_maths",
    content_format: "engineering_app",
    media_format: "math_diagram",
    topic: "Engineering & Calculus · Control Systems",
    title: "PID Control Loops: How Differentiation and Integration Keep Drones & Rockets Upright",
    body: `How does a quadcopter hover steadily in gusty wind, or a booster rocket land vertically on an ocean barge? Almost every feedback controller in engineering relies on a **PID (Proportional–Integral–Derivative)** equation driven by live error $e(t)$:

$$u(t) = K_p\\,e(t) + K_i \\int_0^t e(\\tau)\\,d\\tau + K_d \\frac{de(t)}{dt}$$

Look at the three calculus terms working together:
- **Proportional ($K_p e$):** pushes back harder the farther off-target you drift.
- **Integral ($K_i \\int e\\,dt$):** accumulates steady wind or bias errors over time and eliminates persistent offset.
- **Derivative ($K_d \\frac{de}{dt}$):** senses how fast the error is closing and applies damping so the rocket does not overshoot and oscillate!`,
    summary_si:
      "ඩ්‍රෝන යානා සහ රොකට් සමතුලිතව පාලනය කරන PID පාලකය ($u(t) = K_p e + K_i\\int e\\,dt + K_d\\frac{de}{dt}$) අනුකලනය සහ අවකලනය සැබෑ ලෝකයේ එක්ව ක්‍රියා කරන විශිෂ්ට උදාහරණයකි.",
    discussion_prompt:
      "What happens to a drone's hover stability if you set the derivative damping term $K_d = 0$ and make $K_p$ very large?",
    external_url: "https://en.wikipedia.org/wiki/Proportional%E2%80%93integral%E2%80%93derivative_controller",
    publisher: "Integral Academy · Control Engineering",
    visual_spec: {
      template: "formula_card",
      aspect: "16:9",
      accent: "blue",
      badge: "Calculus in Robotics",
      equation: "u(t) = K_p e(t) + K_i\\!\\int_0^t e(\\tau)\\,d\\tau + K_d\\frac{de}{dt}",
      subtitle: "Proportional · Integral · Derivative",
    },
    metadata: { series: "Engineering & Technology" },
  },
  {
    code: "eng-04-compound-interest-euler-e",
    featured_immediate: false,
    subject_category: "financial_maths",
    content_format: "financial_math",
    media_format: "financial_math",
    topic: "Financial Maths · Compound Growth",
    title: "Where Did Euler's Number $e \\approx 2.71828$ Actually Come From? Compound Interest!",
    body: `Most students first meet $e$ in calculus as the base whose derivative equals itself ($\\frac{d}{dx}e^x = e^x$). Surprisingly, Jacob Bernoulli discovered $e$ in 1683 while studying **compound interest**!

Suppose an educational savings model earns 100% nominal annual interest ($r = 1$). Compounded once a year, 1 unit grows to $2$. Compounded monthly ($n = 12$), it grows to $(1 + \\frac{1}{12})^{12} \\approx 2.613$. Compounded daily ($n = 365$), it reaches $2.7146$. Even if interest is compounded every microsecond ($n \\to \\infty$), growth hits a finite mathematical ceiling:

$$\\lim_{n\\to\\infty}\\left(1 + \\frac{r}{n}\\right)^{nt} = e^{rt}$$

Understanding compound growth versus simple linear growth is essential quantitative literacy for interpreting savings, inflation, student loans, and long-term economic data (purely educational — not investment advice).`,
    summary_si:
      "වැල් පොළී ගණනය කිරීමේ සීමාවෙන් ($\\lim_{n\\to\\infty}(1 + r/n)^{nt} = e^{rt}$) ගණිතයේ වැදගත්ම නියතයක් වන $e \\approx 2.71828$ සොයා ගැනුණි. මෙය මූල්‍ය හා ආර්ථික දත්ත අවබෝධ කරගැනීමට ඉතා වැදගත් වේ.",
    discussion_prompt:
      "At a constant 10% annual compound rate, roughly how many years does an amount take to double using $e^{0.10 t} = 2$ (compare with the Rule of 72)?",
    external_url: "https://en.wikipedia.org/wiki/Compound_interest",
    publisher: "Integral Academy · Financial Mathematics",
    visual_spec: {
      template: "financial_chart",
      aspect: "16:9",
      accent: "emerald",
      badge: "Financial Mathematics · Educational",
      equation: "\\lim_{n\\to\\infty}\\left(1 + \\frac{r}{n}\\right)^{nt} = e^{rt}",
      subtitle: "Discrete vs Continuous Compounding",
    },
    metadata: { series: "Financial Mathematics" },
  },
  {
    code: "eng-05-diversification-variance",
    featured_immediate: false,
    subject_category: "financial_maths",
    content_format: "financial_math",
    media_format: "financial_math",
    topic: "Financial Maths · Statistics & Risk",
    title: "The Statistics of Diversification: Why Variance Drops When Risks Are Uncorrelated",
    body: `In A/L Statistics, you calculate the variance of a random variable to measure spread around its mean. In 1952, Harry Markowitz applied that exact statistical formula to win the 1990 Nobel Memorial Prize in Economic Sciences — proving mathematically why "not putting all eggs in one basket" works.

For two components with weights $w_1, w_2$, standard deviations $\\sigma_1, \\sigma_2$, and correlation coefficient $\\rho \\in [-1, 1]$, the combined variance is:

$$\\sigma_p^2 = w_1^2\\sigma_1^2 + w_2^2\\sigma_2^2 + 2w_1 w_2 \\rho \\sigma_1 \\sigma_2$$

Notice the cross-term $2w_1 w_2 \\rho \\sigma_1 \\sigma_2$: whenever correlation $\\rho < 1$, the combined volatility $\\sigma_p$ is strictly *smaller* than the weighted average of the individual volatilities! The same math applies in engineering reliability and statistical sampling (educational concept only, not financial advice).`,
    summary_si:
      "සහසම්බන්ධතාව $\\rho < 1$ වන විට සංයුක්ත විචලතාව ($\\sigma_p^2 = w_1^2\\sigma_1^2 + w_2^2\\sigma_2^2 + 2w_1w_2\\rho\\sigma_1\\sigma_2$) තනි අවදානම්වල සාමාන්‍යයට වඩා අඩු වන බව සංඛ්‍යාන විද්‍යාවෙන් ඔප්පු වේ.",
    discussion_prompt:
      "If two independent variables ($\\rho = 0$) both have standard deviation $\\sigma$ and equal weights $w_1 = w_2 = 0.5$, what is the combined standard deviation $\\sigma_p$?",
    external_url: "https://www.nobelprize.org/prizes/economic-sciences/1990/markowitz/facts/",
    publisher: "Integral Academy · Quantitative Literacy",
    visual_spec: {
      template: "financial_chart",
      aspect: "16:9",
      accent: "amber",
      badge: "Statistics & Variance · Educational",
      equation: "\\sigma_p^2 = w_1^2\\sigma_1^2 + w_2^2\\sigma_2^2 + 2w_1w_2\\rho\\sigma_1\\sigma_2",
      subtitle: "Correlation & Risk Reduction",
    },
    metadata: { series: "Financial Mathematics" },
  },
  {
    code: "eng-06-fourier-transforms",
    featured_immediate: false,
    subject_category: "pure_maths",
    content_format: "visual_explanation",
    media_format: "math_diagram",
    topic: "Pure Maths · Fourier Analysis",
    title: "Fourier Transforms: How Calculus Unmixes Music, Wi-Fi and MRI Scans",
    body: `When a violinist and a pianist play together, your microphone records just ONE single wiggling pressure curve $f(t)$. How can software isolate the violin's pitch, compress MP3 audio, or decode 5G radio waves from a single combined waveform?

Joseph Fourier discovered in 1807 that almost any signal can be decomposed into a sum of pure sine and cosine frequencies using an integral:

$$\\hat{f}(\\xi) = \\int_{-\\infty}^{\\infty} f(t)\\,e^{-2\\pi i \\xi t}\\,dt$$

The Fast Fourier Transform (FFT) computes this decomposition in $O(N \\log N)$ steps instead of $O(N^2)$ — turning integration and complex exponentials into one of the most consequential algorithms in electrical engineering, medical MRI imaging, and earthquake analysis.`,
    summary_si:
      "සංකීර්ණ ශබ්ද, Wi-Fi සහ MRI සංඥා සරල සයින් සහ කෝසයින් තරංග සංඛ්‍යාතවලට වෙන් කර ගැනීමට අනුකලනය සහ සංකීර්ණ ඝාතීය භාවිත කරන ෆූරියර් පරිණාමනය (Fourier Transform) යොදා ගනී.",
    discussion_prompt:
      "Why does reducing complexity from $N^2$ to $N\\log_2 N$ for $N = 1{,}000{,}000$ audio samples make real-time streaming possible?",
    external_url: "https://en.wikipedia.org/wiki/Fourier_transform",
    publisher: "Integral Academy · Signal Mathematics",
    visual_spec: {
      template: "math_graph",
      aspect: "16:9",
      accent: "blue",
      badge: "Calculus in Signal Processing",
      curve: "sine",
      equation: "\\hat{f}(\\xi) = \\int_{-\\infty}^{\\infty} f(t)e^{-2\\pi i\\xi t}\\,dt",
      subtitle: "Time Domain ↔ Frequency Domain",
    },
    metadata: { series: "Engineering & Technology" },
  },
  {
    code: "eng-07-structural-trusses",
    featured_immediate: false,
    subject_category: "applied_maths",
    content_format: "engineering_app",
    media_format: "photo_story",
    topic: "Applied Maths · Statics & Trusses",
    title: "Why Steel Bridges & Stadium Roofs Are Built From Triangles, Never Squares",
    body: `Pin four wooden strips together into a square, and a gentle sideways nudge collapses it into a flat parallelogram — without stretching or shortening a single strip. Pin three strips into a triangle, however, and the shape becomes completely rigid: by the SSS congruence theorem, fixed side lengths lock all three angles immutably.

Structural engineers combine triangles into **trusses**, analysing every pin joint with the exact two equilibrium equations you solve in A/L Applied Mathematics Statics:

$$\\sum F_x = 0, \\qquad \\sum F_y = 0, \\qquad \\sum M = 0$$

Every diagonal steel beam carries pure axial tension or compression rather than weak bending stress, allowing railway bridges and crane booms to span vast distances while keeping steel weight remarkably low.`,
    summary_si:
      "ත්‍රිකෝණයක පාද දිග නියත විට කෝණ වෙනස් කළ නොහැකි බැවින් (SSS අංගසමතාව) පාලම් සහ වහල ත්‍රිකෝණාකාර ට්‍රස් (truss) ලෙස නිර්මාණය කර ස්ථිතික සමතුලිතතා සමීකරණ ($\\sum F_x = 0, \\sum F_y = 0$) මගින් විශ්ලේෂණය කෙරේ.",
    discussion_prompt:
      "In a symmetric roof truss supporting a downward load at the apex, are the two sloped top rafters in compression or tension?",
    external_url: "https://en.wikipedia.org/wiki/Truss",
    publisher: "Integral Academy · Structural Statics",
    media_source: { type: "wikimedia", query: "steel truss railway bridge structure engineering", fallbackTitle: "File:Forth_Bridge_2.jpg" },
    metadata: { series: "Engineering & Technology" },
  },
];
