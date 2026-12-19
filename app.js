(() => {
  const root = document.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Lens: AI engineer / Backend engineer ---------- */
  const params = new URLSearchParams(location.search);
  const initialLens = params.get("lens") === "be" ? "be" : "ai";
  setLens(initialLens);

  document.querySelectorAll('.lens input').forEach((input) => {
    input.checked = input.value === initialLens;
    input.addEventListener("change", () => {
      setLens(input.value);
      const url = new URL(location.href);
      if (input.value === "be") url.searchParams.set("lens", "be");
      else url.searchParams.delete("lens");
      history.replaceState(null, "", url);
    });
  });

  function setLens(lens) {
    root.dataset.lens = lens;
  }

  /* ---------- Sticky bar hairline ---------- */
  const bar = document.querySelector(".bar");
  const onScroll = () => bar.classList.toggle("is-stuck", window.scrollY > 8);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Ask about my work: retrieval over this page ---------- */
  // Keywords: a plain string scores 1, a "~"-prefixed one is a weak signal (0.5).
  // Single words match as prefixes of query words; phrases match anywhere.
  const KB = [
    {
      id: "replatform",
      source: ["#p-app", "Freesbe app: the backend re-platform"],
      keys: ["migrat", "replatform", "re-platform", "strapi", "zero data", "data loss", "lose", "lost", "prisma", "postgres", "cutover", "parity", "diff", "proxy", "monorepo", "hardest", "proud", "biggest", "records", "downtime", "database", "~backend"],
      answer: "I led the app's move from Strapi 4 to a NestJS gateway with Prisma and PostgreSQL. Two things kept it safe. A pass-through proxy and a **response-diff harness** compared old and new responses endpoint by endpoint, so a route only switched once it matched. Then a **resumable migration CLI** with full, delta and resync modes moved every customer, car and notification **with zero data loss**, while people kept using the app.",
    },
    {
      id: "search",
      source: ["#p-search", "freesbe.com Smart Search"],
      keys: ["search", "rag", "retriev", "recommend", "embedding", "rerank", "re-rank", "mmr", "sse", "stream", "gpt", "openai", "~llm", "concurrent", "scale", "traffic", "hebrew quer", "vector", "~ai", "~car"],
      answer: "Freesbe.com Smart Search is a RAG car-recommendation engine. GPT extracts intent from a free-text query in Hebrew or English. Retrieval hard-filters live inventory, then **re-ranks with embeddings and MMR** so the results stay diverse. The model streams a grounded recommendation over **SSE**, and caching with scheduled re-indexing keeps it fast.",
    },
    {
      id: "evals",
      source: ["#p-search", "freesbe.com Smart Search: eval harness"],
      keys: ["eval", "test", "judge", "golden", "quality", "measure", "regress", "label", "benchmark", "accura", "hallucin"],
      answer: "With an offline eval harness I built for Smart Search. It runs a **golden-query corpus**, compares results against golden runs, and scores them with an **LLM-as-judge**. A labeling UI and a results dashboard sit on top. Prompt and ranking changes only ship when they pass.",
    },
    {
      id: "agents",
      source: ["#platform", "Building with Claude"],
      keys: ["mcp", "agent", "~claude", "code review", "review", "tool", "spec", "standard", "automat", "ai-native", "copilot"],
      answer: "I build agents with Claude Code. An **AI code-review agent**, a Claude Code skill with sub-agents, matches each PR to its spec, checks the diff against acceptance criteria and team standards, and learns from reviewer feedback. An engineering agent exposes specs, tickets and repos as **MCP tools**. In my own LineApp I run **lineapp-os**: 17 commands, 11 agents, 5 hooks and 6 skills.",
    },
    {
      id: "cert",
      source: ["#platform", "Building with Claude"],
      keys: ["certif", "certified", "credential", "anthropic", "claude", "badge", "foundations", "exam"],
      answer: "I'm a **Claude Certified Developer – Foundations**, a certification from Anthropic for building and shipping production apps and agents with the Claude API, Claude Code, custom tools and MCP servers. In practice, I built our **AI code-review agent** as a Claude Code skill with sub-agents, and an engineering agent that exposes our specs, tickets and repos as **MCP tools**. I even built **Axo**, an iPhone app for studying for the exam.",
    },
    {
      id: "parallel",
      source: ["#platform", "Parallel workspaces"],
      keys: ["parallel", "in parallel", "run agents", "workspace", "worktree", "multiple agents", "several agents", "productiv", "workflow", "how do you work", "faster"],
      answer: "I run several coding agents **in parallel**, each in its own **isolated workspace and branch**, so they never step on each other's changes. While one writes evals, another fixes a bug and a third prepares an upgrade. My job is to give each one a clear **spec** and to **review** what comes back. Nothing merges without a human review.",
    },
    {
      id: "keepup",
      source: ["#platform", "Keeping up with AI"],
      keys: ["news", "keep up", "up to date", "latest", "trend", "new models", "learning", "follow", "fast-changing", "changing"],
      answer: "AI changes every week, so I **follow AI news and product releases closely**: new models, agent tooling like Claude Code skills and sub-agents, MCP servers, evals and RAG patterns. I try new tools early and bring what holds up into how the team builds.",
    },
    {
      id: "leasing",
      source: ["#p-app", "Freesbe app: leasing product"],
      keys: ["leasing", "lease", "otp", "login", "auth", "bff", "integrat", "sentry", "cron", "job", "nightly", "security", "api"],
      answer: "I built the leasing product in the Freesbe app end to end: one switcher for owned, guest and leased cars, service booking, and cases and referrals synced with the CRM, behind a NestJS API with a mobile BFF.",
    },
    {
      id: "commerce",
      source: ["#p-commerce", "Metro.co.il"],
      keys: ["commerce", "ecommerce", "e-commerce", "shop", "store", "medusa", "metro", "marketplace", "erp", "sftp", "sku", "catalog", "next.js", "nextjs", "next", "seo", "url", "redirect", "greenfield", "frontend", "web"],
      answer: "Metro.co.il and the Carasso accessories marketplace, both greenfield. I designed a **NestJS gateway over Medusa and Strapi** that validates every upstream response, fed by a **catalog pipeline** (staging, then an idempotent sync) across thousands of SKUs. The storefront is Next.js App Router with SSR. I also owned the URL architecture: slug policy, page types and legacy redirects.",
    },
    {
      id: "mobile",
      source: ["#p-app", "Freesbe app"],
      keys: ["mobile", "react native", "native", "ios", "android", "jsi", "bridge", "device", "release", "~app"],
      answer: "Yes. I led the Freesbe app's **React Native New Architecture** migration, from the Bridge to JSI, and I own its iOS and Android releases. On my own I build **LineApp** in Expo with Liquid Glass on iOS 26, and **Axo** in native SwiftUI.",
    },
    {
      id: "devops",
      source: ["#skills", "Skills"],
      keys: ["devops", "docker", "ci", "cd", "ci/cd", "github actions", "aws", "deploy", "nginx", "infra", "cloud", "kubernetes", "~pipeline"],
      answer: "I ship with **Docker and GitHub Actions** on AWS, with push-to-deploy pipelines. The app re-platform cut over without users noticing.",
    },
    {
      id: "stack",
      source: ["#skills", "Skills"],
      keys: ["stack", "skill", "typescript", "nestjs", "node", "tech", "framework", "javascript", "python", "~tools", "~know", "~use"],
      answer: "Mostly **TypeScript**: NestJS and Node.js on the backend with PostgreSQL, Prisma and Redis, and Next.js and React Native on the front. For AI work, the OpenAI API, embeddings and re-ranking, vector search, evals, MCP and Claude Code agents.",
    },
    {
      id: "education",
      source: ["#skills", "Education"],
      keys: ["degree", "study", "studied", "universit", "education", "ben-gurion", "ben gurion", "bgu", "school", "graduat", "computer science", "b.sc", "bsc"],
      answer: "I have a **B.Sc. in Computer Science from Ben-Gurion University**, 2021 to 2025.",
    },
    {
      id: "languages",
      source: ["#skills", "Languages"],
      keys: ["hebrew", "arabic", "english", "speak", "spoken", "languages"],
      answer: "Hebrew is my native language, I'm **fluent in English**, and I speak conversational Arabic.",
    },
    {
      id: "lineapp",
      source: ["#p-lineapp", "LineApp and Studio.515"],
      keys: ["lineapp", "line app", "studio", "515", "tattoo", "supabase", "rls", "pgtap", "expo", "liquid glass", "skia", "assistant", "duo", "lineapp-os", "side project", "own app"],
      answer: "**LineApp** runs a tattoo studio day to day for the staff: calendar, bookings, clients, team and analytics. **Studio.515** is the customers' app. Both are Expo and React Native with Liquid Glass on iOS 26, fully right to left in Hebrew, on one **Supabase** backend with 162 migrations, 47 pgTAP suites and row-level security. An **AI assistant** answers the owner's business questions in plain Hebrew from the studio's own data, with per-shop isolation, a monthly budget and a golden-set eval. I build it with **lineapp-os**, a Claude Code setup of 17 commands, 11 agents, 5 hooks and 6 skills.",
    },
    {
      id: "axo",
      source: ["#p-axo", "Axo: AI Dev Exam Coach"],
      keys: ["axo", "axolotl", "mascot", "blip", "study", "swiftui", "swift", "iphone app", "exam coach", "mock exam", "lesson", "widget"],
      answer: "**Axo** is the axolotl mascot of my iPhone app, **Axo: AI Dev Exam Coach**. I built it in SwiftUI to study for the Claude Certified Developer – Foundations exam: **395 bite-sized steps**, 216 exam-style questions, six exercise types, streaks and spaced repetition, and a 70-question mock exam with a 120-minute timer. It works in Hebrew or English and has an iPhone Duo layout. It's an independent study aid, not affiliated with Anthropic.",
    },
    {
      id: "tools",
      source: ["#platform", "My daily toolkit"],
      keys: ["gemini", "chatgpt", "codex", "openai", "claude code", "which ai", "which tools", "ai tools", "model", "llms"],
      answer: "My daily toolkit: **Claude Code** is my main coding agent, with skills, sub-agents and hooks, and I'm a certified Claude developer. I use **Codex** as a second coding agent for parallel tasks and reviews, **ChatGPT and the OpenAI API** (GPT runs the freesbe.com Smart Search), and **Gemini** when I compare models and answers. **MCP** connects our specs, tickets and repos to the agents.",
    },
    {
      id: "about",
      source: ["#projects", "Things I've shipped"],
      keys: ["who", "about", "yourself", "summary", "background", "experience", "current", "moveo", "carasso", "years", "role", "project", "portfolio", "website", "sites", "built", "~job", "~work", "~do"],
      answer: "I'm an AI and full-stack engineer at **Moveo Group**, working for Carasso Motors since 2025. The products are live: the **AI search on freesbe.com**, the **Freesbe app** and the backend I re-platformed under it, the **Metro.co.il** commerce platform, and **Laufer VIP**'s booking portal. On my own I build **LineApp**, a tattoo-studio app with a Hebrew AI assistant, and **Axo**, an iPhone app for the Claude certification exam.",
    },
    {
      id: "laufer",
      source: ["#p-laufer", "Laufer VIP"],
      keys: ["laufer", "vip", "booking", "flight", "airport", "travel", "payment", "checkout", "wizard"],
      answer: "**Laufer VIP** is Laufer Group's new booking portal for VIP airport services, built at Moveo. A traveler enters a flight number and date, the portal looks the flight up (with a manual fallback), and an **8-step flow** takes them through service details, packages, extras, transportation, passengers, summary and payment.",
    },
    {
      id: "lumora",
      source: ["#p-lumora", "Lumora 1"],
      keys: ["lumora", "concept", "effect", "effects", "animation", "animations", "webgl", "shader", "canvas", "glass", "lens", "creative", "design", "3d", "motion", "~frontend"],
      answer: "**Lumora 1** is a concept launch site I designed and built for a made-up AI lab. The idea is that colour is light: the page is greyscale, and the hero is a **glass lens rendered in WebGL** that magnifies and splits the headline into colour as you move. It also has a scroll-driven **prism** that splits a prompt into four rays, a 3D document flight with **depth of field**, a demo that streams its reasoning, an invoice-scanning vision demo, an agent that fixes a failing test, and a **confidence lens** over an answer. All of it is written from scratch, with no libraries.",
    },
    {
      id: "contact",
      source: ["#contact", "Contact"],
      keys: ["contact", "hire", "hiring", "email", "reach", "available", "cv", "resume", "linkedin", "github", "interview", "phone", "call"],
      answer: "Email me at **tamer11155@gmail.com**, or find me on LinkedIn and GitHub. You can download my CV at the bottom of this page.",
    },
  ];

  const FALLBACK = {
    answer: "Nothing on this page answers that. Try asking about the freesbe.com AI search, evals, MCP agents, the zero-data-loss migration, Metro, Laufer, LineApp, Axo, the Lumora concept site or the mobile app.",
  };

  function retrieve(query) {
    const q = query.toLowerCase().replace(/[’']/g, "'");
    const words = q.split(/[^a-z0-9.+#/-]+/).filter(Boolean);
    let best = null;
    let bestScore = 0;
    for (const entry of KB) {
      let score = 0;
      for (const raw of entry.keys) {
        const weak = raw.startsWith("~");
        const key = weak ? raw.slice(1) : raw;
        const hit = /[\s.\/-]/.test(key)
          ? q.includes(key)
          : words.some((w) => (key.length <= 3 ? w === key || w === key + "s" : w.startsWith(key)));
        if (hit) score += weak ? 0.5 : 1;
      }
      if (score > bestScore) { best = entry; bestScore = score; }
    }
    return bestScore >= 1 ? best : FALLBACK;
  }

  // Turn "**bold** text" into word tokens that remember whether they're bold.
  function tokenize(text) {
    const tokens = [];
    text.split(/(\*\*[^*]+\*\*)/).forEach((part) => {
      if (!part) return;
      const bold = part.startsWith("**");
      const clean = bold ? part.slice(2, -2) : part;
      clean.split(/(\s+)/).forEach((t) => t && tokens.push({ t, bold }));
    });
    return tokens;
  }

  const escape = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function render(tokens, count) {
    let html = "";
    let open = false;
    for (let i = 0; i < count; i++) {
      const { t, bold } = tokens[i];
      if (bold && !open) { html += "<strong>"; open = true; }
      if (!bold && open) { html += "</strong>"; open = false; }
      html += escape(t);
    }
    if (open) html += "</strong>";
    return html;
  }

  const form = document.getElementById("ask");
  const input = document.getElementById("q");
  const out = document.getElementById("answer");
  let run = 0;

  function ask(question) {
    const id = ++run;
    const hit = retrieve(question);
    const tokens = tokenize(hit.answer);

    out.innerHTML = "";
    const q = document.createElement("p");
    q.className = "q";
    q.textContent = question;
    const p = document.createElement("p");
    out.append(q, p);

    const finish = () => {
      p.innerHTML = render(tokens, tokens.length);
      if (hit.source) {
        const s = document.createElement("p");
        s.className = "source";
        s.innerHTML = `Source: <a href="${hit.source[0]}">${escape(hit.source[1])}</a>`;
        out.append(s);
      }
    };

    axo(hit === FALLBACK ? "sad" : "think", !reduceMotion);
    if (reduceMotion) { finish(); return axo(hit === FALLBACK ? "sad" : "happy", false); }

    let n = 0;
    const step = () => {
      if (id !== run) return;
      n = Math.min(tokens.length, n + 2);
      p.innerHTML = render(tokens, n) + '<span class="caret" aria-hidden="true"></span>';
      if (n < tokens.length) setTimeout(step, 22 + Math.random() * 30);
      else { finish(); axo(hit === FALLBACK ? "sad" : "happy", false); }
    };
    // A short pause reads as "retrieving".
    p.innerHTML = '<span class="caret" aria-hidden="true"></span>';
    setTimeout(step, 320);
  }

  /* Hero: my name rises in letter by letter, then a thin band of spectrum light
     travels through the letters and follows the cursor, the same idea as Lumora: colour is light. */
  (function heroName() {
    const name = document.getElementById("name");
    const hero = name && name.closest(".hero");
    if (!hero) return;
    let n = 0;
    name.querySelectorAll(".n-word").forEach((w) => {
      const text = w.textContent;
      w.textContent = "";
      w.setAttribute("aria-hidden", "true");
      [...text].forEach((ch) => {
        const sp = document.createElement("span");
        sp.className = "ch"; sp.textContent = ch; sp.style.setProperty("--i", n++);
        w.append(sp);
      });
    });
    name.setAttribute("aria-label", "Tamer Abu-Shakra");
    if (reduceMotion) return;
    document.documentElement.classList.add("js-anim");
    const g = { x: -30, tx: -30, last: -1e9 };
    hero.addEventListener("pointermove", (e) => {
      const r = name.getBoundingClientRect();
      g.tx = ((e.clientX - r.left) / r.width) * 100;
      g.last = performance.now();
    });
    let on = false, raf = 0, t0 = 0;
    const frame = (t) => {
      if (!t0) t0 = t;
      const s = (t - t0) / 1000;
      // At rest the light sweeps across the name every few seconds.
      if (performance.now() - g.last > 2500) {
        const ph = ((s - 1.6) % 7) / 7;
        g.tx = s < 1.6 ? -30 : -30 + ph * 190;
        if (ph < 0.02) g.x = -30;
      }
      g.x += (g.tx - g.x) * 0.08;
      name.style.setProperty("--gx", `${g.x.toFixed(2)}%`);
      if (on) raf = requestAnimationFrame(frame);
    };
    // Start once the letters have landed, so the clip never fights their entrance.
    setTimeout(() => {
      // Back to plain text inside each word: background-clip: text only reaches inline text.
      name.querySelectorAll(".n-word").forEach((w) => { w.textContent = w.textContent; });
      name.classList.add("lit");
      new IntersectionObserver(([e]) => {
        if (e.isIntersecting && !on) { on = true; raf = requestAnimationFrame(frame); }
        else if (!e.isIntersecting && on) { on = false; cancelAnimationFrame(raf); }
      }).observe(name);
    }, 100 + n * 34 + 1000);
  })();

  // The glass header turns dark over dark sections.
  (function barTone() {
    const bar = document.querySelector(".bar");
    if (!bar) return;
    const darks = [...document.querySelectorAll(".dark")];
    const check = () => {
      const y = bar.getBoundingClientRect().bottom - 10;
      bar.classList.toggle("on-dark", darks.some((d) => { const r = d.getBoundingClientRect(); return r.top <= y && r.bottom >= y && getComputedStyle(d).display !== "none"; }));
    };
    let tick = false;
    window.addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(() => { tick = false; check(); }); } }, { passive: true });
    window.addEventListener("resize", check);
    check();
  })();

  /* Toolkit orb: a glass sphere with molten copper turning inside it and my initials
     suspended in the middle. The light follows the cursor; a click sends a shockwave. */
  (function coreOrb() {
    const core = document.querySelector(".orbit .core");
    const tile = core && core.closest(".tile");
    if (!core) return;
    const cv = document.createElement("canvas");
    cv.className = "core-gl"; cv.setAttribute("aria-hidden", "true");
    const gl = cv.getContext("webgl", { premultipliedAlpha: true, antialias: false, depth: false });
    if (!gl) return;
    const vs = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
    const fs = `
      precision highp float;
      uniform vec2 u_res; uniform float u_t; uniform vec2 u_m; uniform float u_h; uniform float u_k; uniform sampler2D u_tex;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0., a = .5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 5; i++){ v += a * noise(p); p = m * p; a *= .5; } return v; }
      vec3 spectrum(float x){ return .5 + .5 * cos(6.2832 * (x + vec3(0., .33, .67))); }
      vec2 tx(vec2 q){ return texture2D(u_tex, q * .5 + .5).rg; }
      void main(){
        vec2 uv = (gl_FragCoord.xy - .5 * u_res) / (.5 * u_res.x);
        float R = .54 * (1. + .045 * u_h);
        vec2 d = uv / R;
        float l = length(d);
        // Halo and the shockwave ring outside the glass
        float halo = exp(-max(l - 1., 0.) * 4.2) * (.42 + .25 * u_h) * smoothstep(1.85, 1., l);
        vec3 col = vec3(.92, .45, .28) * halo;
        float a = halo;
        float ring = u_k * exp(-pow((l - (1. + (1. - u_k) * .8)) * 14., 2.));
        col += vec3(1., .7, .55) * ring; a += ring;
        if (l < 1.) {
          float z = sqrt(1. - l * l);
          vec3 n = vec3(d, z);
          vec2 q = d * (1. - .38 * z) - u_m * .07 * z;               // looking into the glass: bent at the rim, parallax with the light
          float t = u_t * (.1 + .22 * u_h);
          vec2 w = q * 1.7;
          w += .75 * vec2(fbm(w + vec2(t, -t * .6)), fbm(w + vec2(-t * .8, t) + 3.1));
          float f = fbm(w * 1.25 + vec2(t * .5, -t * .3));
          vec3 inner = mix(vec3(.13, .035, .03), vec3(.8, .34, .2), smoothstep(.28, .72, f));
          inner = mix(inner, vec3(1., .78, .6), smoothstep(.6, .9, f) * .75);
          // the initials, refracted with a little dispersion, glowing from inside
          vec2 tq = q * 1.08;
          vec3 txt = vec3(tx(tq * 1.012).r, tx(tq).r, tx(tq * .988).r);
          float glow = tx(tq).g;
          inner += vec3(1., .55, .35) * glow * (.55 + .25 * sin(u_t * 1.3));
          inner = mix(inner, vec3(1., .96, .9), txt);
          inner *= .42 + .58 * z;
          float fr = pow(1. - z, 2.4);
          inner += spectrum(fr * 1.4 + u_t * .05 + d.x * .3 - d.y * .2) * fr * .42;
          inner = mix(inner, vec3(1., .88, .8), fr * .28);
          vec3 L = normalize(vec3(u_m * .9 + vec2(-.25, .35), .85));
          vec3 Rf = reflect(vec3(0., 0., -1.), n);
          inner += pow(max(dot(Rf, L), 0.), 70.) * 1.5;
          inner += .3 * pow(max(dot(Rf, normalize(vec3(-L.xy, .4))), 0.), 10.) * vec3(1., .6, .45);
          float e = 1. - smoothstep(1. - 3. / (R * u_res.x * .5), 1., l);
          col = mix(col, inner, e); a = mix(a, 1., e);
        }
        gl_FragColor = vec4(col * 1., clamp(a, 0., 1.));
      }`;
    const sh = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); return x; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {};
    ["u_res", "u_t", "u_m", "u_h", "u_k", "u_tex"].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    // The initials texture: sharp letters in red, a soft glow in green.
    function initials() {
      const N = 512, mk = () => { const c = document.createElement("canvas"); c.width = c.height = N; return c; };
      const fam = getComputedStyle(document.body).fontFamily;
      const draw = (c, blur) => {
        const x = c.getContext("2d");
        x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
        x.font = `800 ${N * 0.34}px ${fam}`;
        if ("letterSpacing" in x) x.letterSpacing = `${-N * 0.014}px`;
        if (blur) x.filter = `blur(${blur}px)`;
        x.fillText("TA", N / 2, N / 2 + N * 0.02);
        return x.getImageData(0, 0, N, N).data;
      };
      const sharp = draw(mk(), 0), soft = draw(mk(), 22);
      const out = new Uint8Array(N * N * 4);
      for (let i = 0; i < N * N; i++) { out[i * 4] = sharp[i * 4 + 3]; out[i * 4 + 1] = soft[i * 4 + 3]; out[i * 4 + 3] = 255; }
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]
        .forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, out);
      gl.uniform1i(U.u_tex, 0);
    }

    function size() {
      const r = cv.getBoundingClientRect();
      const px = Math.round(r.width * Math.min(2, window.devicePixelRatio || 1));
      if (px && cv.width !== px) { cv.width = cv.height = px; gl.viewport(0, 0, px, px); }
    }
    const m = { x: 0, y: 0, tx: 0, ty: 0 }; let hov = 0, hovT = 0, kick = 0;
    (tile || core).addEventListener("pointermove", (e) => {
      const r = core.getBoundingClientRect();
      m.tx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width * 2)));
      m.ty = Math.max(-1, Math.min(1, -(e.clientY - (r.top + r.height / 2)) / (r.height * 2)));
    });
    (tile || core).addEventListener("pointerenter", () => { hovT = 1; });
    (tile || core).addEventListener("pointerleave", () => { hovT = 0; m.tx = m.ty = 0; });
    core.parentElement.addEventListener("click", () => { kick = 1; });

    let start = null, lastPulse = 0;
    function frame(t) {
      if (start === null) start = t;
      const s = (t - start) / 1000;
      m.x += (m.tx - m.x) * 0.08; m.y += (m.ty - m.y) * 0.08;
      hov += (hovT - hov) * 0.06;
      if (s - lastPulse > 4.2) { lastPulse = s; if (kick < 0.05) kick = 0.7; }
      kick *= 0.965;
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(U.u_res, cv.width, cv.height);
      gl.uniform1f(U.u_t, s + 20);
      gl.uniform2f(U.u_m, m.x, m.y);
      gl.uniform1f(U.u_h, hov);
      gl.uniform1f(U.u_k, kick);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    core.append(cv);
    core.classList.add("gl");
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
      initials(); size();
      new ResizeObserver(size).observe(cv);
      if (reduceMotion) { frame(0); return; }
      let on = false, raf = 0;
      const loop = (t) => { frame(t); if (on) raf = requestAnimationFrame(loop); };
      new IntersectionObserver(([e]) => {
        if (e.isIntersecting && !on) { on = true; raf = requestAnimationFrame(loop); }
        else if (!e.isIntersecting && on) { on = false; cancelAnimationFrame(raf); }
      }).observe(core);
    });
  })();

  // Axo, the mascot from my study app, reacts to each answer.
  const axoImg = document.getElementById("console-axo");
  function axo(mood, talking) {
    if (!axoImg) return;
    axoImg.src = `assets/axo/axo-${mood}.svg`;
    axoImg.classList.toggle("talking", talking);
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const question = input.value.trim() || input.placeholder;
    ask(question);
    input.value = "";
  });

  document.querySelectorAll(".chip").forEach((chip) =>
    chip.addEventListener("click", () => ask(chip.textContent))
  );

  // Citations scroll to the section and mark it briefly.
  out.addEventListener("click", (e) => {
    const link = e.target.closest(".source a");
    if (!link) return;
    const target = document.querySelector(link.getAttribute("href"));
    if (!target || !target.matches(".case")) return;
    target.classList.add("is-cited");
    setTimeout(() => target.classList.remove("is-cited"), 1800);
  });

  /* ---------- Browser mockups scroll through the real page ---------- */
  const pans = document.querySelectorAll(".pan");
  const setShift = (fig) => {
    const vp = fig.querySelector(".viewport");
    const img = vp.querySelector("img");
    const shift = Math.max(0, img.getBoundingClientRect().height - vp.clientHeight);
    img.style.setProperty("--shift", `-${shift}px`);
  };
  pans.forEach((fig) => {
    const img = fig.querySelector(".viewport img");
    if (img.complete) setShift(fig);
    else img.addEventListener("load", () => setShift(fig), { once: true });
  });
  window.addEventListener("resize", () => pans.forEach(setShift));

  /* ---------- Numbers count up once, when they scroll into view ---------- */
  const fmt = (v, dec) => dec ? v.toFixed(dec) : Math.round(v).toLocaleString("en-US");
  function countUp(el) {
    const to = parseFloat(el.dataset.to);
    const dec = parseInt(el.dataset.dec || "0", 10);
    if (reduceMotion) { el.textContent = fmt(to, dec); return; }
    const t0 = performance.now();
    const dur = 1400;
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - k, 4);
      el.textContent = fmt(to * eased, dec);
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target;
        if (el.matches(".pan")) { setShift(el); el.classList.add("in-view"); }
        else if (el.matches(".reveal")) el.classList.add("in-view");
        else if (el.matches("#term")) runTerminal(el);
        else if (el.matches("#lanes")) runLanes(el);
        else countUp(el);
        io.unobserve(el);
      }
    }, { threshold: 0.35 });
    pans.forEach((el) => io.observe(el));
    document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
    const term = document.getElementById("term");
    if (term) io.observe(term);
    const lanesEl = document.getElementById("lanes");
    if (lanesEl) io.observe(lanesEl);
    document.querySelectorAll("[data-to]").forEach((el) => { el.textContent = "0"; io.observe(el); });
  }

  /* ---------- Claude Code review session (illustration) ---------- */
  const SPIN = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
  const sleep = (ms) => new Promise((r) => setTimeout(r, reduceMotion ? 0 : ms));
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const span = (cls, text) => el("span", cls, text);
  const line = (body, ...parts) => { const d = el("div", "ln"); d.append(...parts); body.append(d); return d; };

  async function typeInto(node, text, speed = 38) {
    for (const ch of text) { node.textContent += ch; await sleep(speed); }
  }

  // A tool call: "⏺ Name(arg)" with a spinner, then a result line under it.
  function toolCall(body, name, arg, inline = false) {
    const bullet = span("bullet", "⏺");
    const sp = span("acc", " " + SPIN[0]);
    const row = line(body, bullet, document.createTextNode(" "), span("tool", name), span("dim", `(${arg})`), sp);
    let i = 0;
    const timer = reduceMotion ? null : setInterval(() => { sp.textContent = " " + SPIN[++i % SPIN.length]; }, 80);
    return (ok, result) => {
      if (timer) clearInterval(timer);
      sp.remove();
      bullet.className = "bullet " + (ok ? "ok" : "warn");
      if (inline) row.append(span("dim", "  "), span(ok ? "ok" : "warn", (ok ? "✓ " : "! ") + result));
      else line(body, span("elbow", "  ⎿  "), span(ok ? "ok" : "warn", result));
    };
  }

  async function runTerminal(body) {
    for (;;) {
      body.textContent = "";
      const w = line(body, el("span", "welcome"));
      w.firstChild.append(span("bullet", "✻ "), document.createTextNode("Welcome to "), el("b", null, "Claude Code"), document.createTextNode("  review skill loaded"));
      await sleep(500);

      const cmd = span("cmd", "");
      const cur = span("cursor", "");
      line(body, span("prompt", "> "), cmd, cur);
      await typeInto(cmd, "/review PR #128");
      cur.remove();
      await sleep(300);

      const think = line(body, span("star", "✻"), document.createTextNode(" "), span("shimmer", "Thinking… resolving the PR to its spec"));
      await sleep(1500);
      think.remove();

      let done = toolCall(body, "Read", "spec: orders/sync");
      await sleep(800); done(true, "6 acceptance criteria, 3 standards apply");

      line(body, span("bullet", "⏺"), document.createTextNode(" Running 3 sub-agents in parallel"));
      const lanes = [
        ["Task", "acceptance-criteria", 1400, true, "6 of 6 met"],
        ["Task", "standards", 2100, false, "1 finding: upstream-failure"],
        ["Task", "tests", 1100, true, "suite passes, 42 tests"],
      ];
      const finishers = lanes.map(([n, a]) => toolCall(body, n, a, true));
      await Promise.all(lanes.map(([, , ms, ok, res], i) => sleep(ms).then(() => finishers[i](ok, res))));

      const diff = el("span", "diff");
      diff.append(span("file", "src/orders/sync.service.ts"), span("del", "- const res = await this.client.fetch(query);"), span("add", "+ const res = await this.client.fetch(query, { timeout: 5_000 });"));
      line(body, span("bullet warn", "⏺"), document.createTextNode(" Suggested fix"));
      line(body, diff);
      await sleep(900);

      done = toolCall(body, "PostReview", "PR #128");
      await sleep(700); done(true, "1 comment, approved with a suggestion");
      done = toolCall(body, "UpdateCalibration", "reviewer feedback");
      await sleep(900); done(true, "calibration updated for next time");

      if (reduceMotion) return;
      await sleep(5500);
    }
  }

  /* ---------- Parallel workspaces (illustration) ---------- */
  const LANES = [
    { steps: [["Reading golden queries", 900], ["Drafting cases for the new filters", 1300], ["Writing 40 new eval cases", 1500], ["Running the eval suite", 1600]], done: "PR opened", last: "✓ evals pass, PR #491" },
    { steps: [["Reproducing the failing test", 1100], ["Editing rate-limit.guard.ts", 1400], ["Adding a rate-limit test", 1000], ["Running tests", 1300]], done: "Tests pass", last: "✓ 18 passed" },
    { steps: [["Diffing content types", 1500], ["Generating the migration", 1700], ["Dry run on staging data", 1800]], done: "Ready for review", last: "✓ dry run clean" },
    { steps: [["Resolving the spec", 800], ["Sub-agents checking the diff", 2000], ["Posting the review", 900]], done: "Review posted", last: "✓ 1 suggestion" },
  ];

  async function runLane(lane, cfg, offset) {
    const st = lane.querySelector(".st");
    const log = lane.querySelector(".lane-log");
    const bar = lane.querySelector(".lane-bar i");
    await sleep(offset);
    for (;;) {
      lane.classList.remove("done"); lane.classList.add("working");
      log.textContent = ""; bar.style.width = "0%";
      for (let i = 0; i < cfg.steps.length; i++) {
        const [text, ms] = cfg.steps[i];
        st.textContent = text;
        log.append(el("div", null, "› " + text));
        while (log.children.length > 5) log.firstChild.remove();
        bar.style.width = `${Math.round(((i + 0.6) / cfg.steps.length) * 100)}%`;
        await sleep(ms);
      }
      bar.style.width = "100%";
      log.append(el("div", "ok", cfg.last));
      lane.classList.remove("working"); lane.classList.add("done");
      st.textContent = cfg.done;
      if (reduceMotion) return;
      await sleep(4200 + offset);
    }
  }
  function runLanes(grid) {
    grid.querySelectorAll(".lane").forEach((lane, i) => runLane(lane, LANES[i], i * 450));
  }

  /* ---------- Metrics: contribution grid ---------- */
  const grid = document.querySelector(".viz-grid");
  if (grid) {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 70; k++) {
      const i = document.createElement("i");
      const r = rnd();
      i.style.setProperty("--o", r < .18 ? .08 : r < .45 ? .3 : r < .75 ? .6 : 1);
      i.style.setProperty("--k", k);
      grid.append(i);
    }
  }

  /* ---------- Metro: the stack explodes on scroll, tilts with the pointer, layers light up in turn ---------- */
  const stage = document.querySelector(".axo-stage");
  const scene = stage && stage.querySelector(".axo-scene");
  const diagram = stage && stage.closest(".diagram-axo");
  if (scene) {
    const planes = [...scene.querySelectorAll(".plane")];
    const items = [...diagram.querySelectorAll(".layers li")];
    const setActive = (z) => {
      diagram.classList.toggle("has-active", z != null);
      planes.forEach((p) => p.classList.toggle("is-active", p.dataset.z === String(z)));
      items.forEach((li) => li.classList.toggle("is-active", li.dataset.z === String(z)));
    };

    if (!reduceMotion) {
      // Spread: tight stack below the fold, fully exploded once it reaches the middle of the screen.
      let ticking = false;
      const spread = () => {
        ticking = false;
        const r = stage.getBoundingClientRect();
        const vh = window.innerHeight;
        const k = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.75)));
        scene.style.setProperty("--spread", (0.1 + 0.9 * k * k * (3 - 2 * k)).toFixed(3));
      };
      window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(spread); } }, { passive: true });
      spread();

      stage.addEventListener("pointermove", (e) => {
        const r = stage.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        scene.style.setProperty("--rz", `${-40 + x * 14}deg`);
        scene.style.setProperty("--rx", `${58 - y * 10}deg`);
      });
      stage.addEventListener("pointerleave", () => { scene.style.removeProperty("--rz"); scene.style.removeProperty("--rx"); });
    }

    // Layers light up from the ERP to the storefront, unless someone is pointing at one.
    let auto = 0, hold = false;
    setActive(reduceMotion ? 3 : 0);
    const cycle = () => { if (!hold && diagram.classList.contains("in-view")) { setActive(auto); auto = (auto + 1) % planes.length; } };
    if (!reduceMotion) setInterval(cycle, 1600);
    const pick = (z) => { hold = true; setActive(z); };
    const release = () => { hold = false; };
    planes.forEach((p) => { p.addEventListener("pointerenter", () => pick(p.dataset.z)); p.addEventListener("pointerleave", release); });
    items.forEach((li) => {
      li.addEventListener("pointerenter", () => pick(li.dataset.z));
      li.addEventListener("pointerleave", release);
      li.addEventListener("focus", () => pick(li.dataset.z));
      li.addEventListener("blur", release);
    });
  }

  /* ---------- Bento tiles: a soft spotlight follows the pointer ---------- */
  document.querySelectorAll(".tile").forEach((tile) => {
    tile.addEventListener("pointermove", (e) => {
      const r = tile.getBoundingClientRect();
      tile.style.setProperty("--mx", `${e.clientX - r.left}px`);
      tile.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  });

  // The app preview video doesn't autoplay for people who prefer less motion.
  if (reduceMotion) document.querySelectorAll("video[autoplay]").forEach((v) => { v.removeAttribute("autoplay"); v.pause(); v.controls = true; });

  /* ---------- Phones: a calmer layout ---------- */
  const phone = window.matchMedia("(max-width: 760px)");

  // The lens switch moves into the hero on a phone, so the header can carry the name.
  const lensBox = document.querySelector(".bar .lens");
  const lensHome = lensBox.parentNode;
  const lensNext = lensBox.nextElementSibling;
  const heroCopy = document.querySelector(".hero-copy");
  const placeLens = () => {
    if (phone.matches) heroCopy.insertBefore(lensBox, heroCopy.firstChild);
    else lensHome.insertBefore(lensBox, lensNext);
  };
  placeLens();
  phone.addEventListener("change", placeLens);

  // The header steps aside while you scroll down and comes back when you scroll up.
  let lastY = window.scrollY;
  window.addEventListener("scroll", () => {
    const y = window.scrollY;
    if (Math.abs(y - lastY) < 6) return;
    bar.classList.toggle("tuck", phone.matches && y > lastY && y > 140);
    lastY = y;
  }, { passive: true });

  // Each case shows its first two points on a phone and keeps the rest one tap away.
  document.querySelectorAll(".case .points").forEach((list) => {
    const extra = list.children.length - 2;
    if (extra < 1) return;
    const more = document.createElement("button");
    more.type = "button";
    more.className = "more-points";
    more.textContent = `${extra} more detail${extra > 1 ? "s" : ""}`;
    list.classList.add("is-folded");
    list.after(more);
    more.addEventListener("click", () => { list.classList.remove("is-folded"); more.remove(); });
  });

  // The one orchestrated moment: the console answers a first question on load.
  // On a phone it waits to be asked, so the hero stays short.
  const opener = root.dataset.lens === "be"
    ? "What's the hardest thing you've shipped?"
    : "How does your car search work?";
  if (!phone.matches) setTimeout(() => ask(opener), reduceMotion ? 0 : 700);
})();
