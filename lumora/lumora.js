(() => {
  const root = document.documentElement;
  root.classList.add("js");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const embed = new URLSearchParams(location.search).has("embed");
  if (embed) root.classList.add("embed");
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const $ = (s, r = document) => r.querySelector(s);

  // Run an animation loop only while its element is on screen.
  function whileVisible(el, frame) {
    let on = false, raf = 0;
    const loop = (t) => { frame(t); if (on) raf = requestAnimationFrame(loop); };
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !on) { on = true; raf = requestAnimationFrame(loop); }
      else if (!e.isIntersecting && on) { on = false; cancelAnimationFrame(raf); }
    }).observe(el);
  }
  // Progress (0 to 1) of a tall section scrolling past its sticky child.
  const progress = (sec) => { const r = sec.getBoundingClientRect(); return clamp(-r.top / (r.height - window.innerHeight), 0, 1); };
  function onScroll(fn) {
    let ticking = false;
    const run = () => { ticking = false; fn(); };
    window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(run); } }, { passive: true });
    window.addEventListener("resize", fn);
    fn();
  }
  // Scroll-linked scenes glide toward the scroll position instead of jumping with each wheel tick.
  function smooth(sec, render, ease = 0.09) {
    if (reduceMotion) { onScroll(() => render(progress(sec))); return; }
    let cur = progress(sec);
    render(cur);
    whileVisible(sec, () => {
      const d = progress(sec) - cur;
      if (Math.abs(d) < 0.00015) return;
      cur += d * ease;
      render(cur);
    });
    window.addEventListener("resize", () => render(cur));
  }
  // Scenes are split into events. Each event plays in the first part of its slice of the scroll, then holds still.
  const ease3 = (x) => x * x * (3 - 2 * x);
  const step = (p, n, i, move = 0.6) => ease3(clamp((p * n - i) / move, 0, 1));
  // A snap stop in the middle of each hold, so scrolling settles on every event.
  function stops(sec, n, move = 0.6) {
    for (let i = 0; i < n; i++) {
      const m = document.createElement("i");
      m.className = "stop"; m.setAttribute("aria-hidden", "true");
      m.style.top = `calc((100% - 100svh) * ${((i + (move + 1) / 2) / n).toFixed(4)})`;
      sec.append(m);
    }
  }
  // Progress dots on the right edge: one per event.
  function rail(stage, n) {
    const r = document.createElement("div");
    r.className = "rail"; r.setAttribute("aria-hidden", "true");
    const dots = Array.from({ length: n }, () => { const d = document.createElement("i"); r.append(d); return d; });
    stage.append(r);
    let last = -1;
    return (done) => {
      if (done === last) return;
      last = done;
      dots.forEach((d, i) => { d.classList.toggle("done", i < done); d.classList.toggle("now", i === Math.max(0, done - 1)); });
    };
  }

  // Hold: the section locks in place for a stretch of scrolling, so its moment gets full focus.
  // Its content sticks centred (or bottom-aligned when taller than the screen), with a snap point where it locks.
  function hold(sec, extra = 0.75, n = 1) {
    if (!sec || embed) return null;
    const inner = document.createElement("div");
    inner.className = "hold-in";
    while (sec.firstChild) inner.append(sec.firstChild);
    sec.append(inner);
    sec.classList.add("hold");
    const spacer = document.createElement("div");
    spacer.className = "hold-space"; spacer.setAttribute("aria-hidden", "true");
    const marks = Array.from({ length: n }, () => { const m = document.createElement("i"); m.className = "stop"; m.setAttribute("aria-hidden", "true"); return m; });
    sec.append(spacer, ...marks);
    const fit = () => {
      const vh = window.innerHeight, h = inner.offsetHeight;
      const top = h < vh ? (vh - h) / 2 : vh - h;
      inner.style.top = `${top}px`;
      spacer.style.height = `${Math.round(vh * extra)}px`;
      const lock = Math.max(0, spacer.offsetTop - h - top); // the spacer sits right after the content: its natural position
      marks.forEach((m, i) => { m.style.top = `${lock + (n > 1 ? (i / (n - 1)) * vh * extra : 0)}px`; });
    };
    fit();
    window.addEventListener("resize", fit);
    if (document.fonts) document.fonts.ready.then(fit);
    new ResizeObserver(fit).observe(inner);
    // 0 when it locks, 1 when it lets go.
    return () => {
      const r = sec.getBoundingClientRect(), top = parseFloat(inner.style.top) || 0;
      const lock = spacer.offsetTop - inner.offsetHeight - top;
      return (-r.top - lock) / (window.innerHeight * extra); // below 0 before it locks, above 1 after it lets go
    };
  }
  const holds = {};
  ["xray", "demo", "vision", "agents", "bench", "api"].forEach((id) => { holds[id] = id === "xray" ? hold(document.getElementById(id), 1.2, 4) : hold(document.getElementById(id), 0.7); });

  /* =========================================================
     Hero: a glass lens over the headline, rendered in WebGL.
     The type behind it is drawn to a texture, so the lens can
     magnify, invert and split it into colour like real glass.
     ========================================================= */
  (async function lens() {
    const sec = $("#hero");
    const cv = $(".lens-gl", sec);
    const ready = () => sec.classList.add("ready");
    const gl = cv.getContext("webgl", { antialias: false, depth: false, alpha: false });
    if (!gl) { ready(); return; } // the HTML headline stays visible

    const vs = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
    const fs = `
      precision highp float;
      uniform vec2 u_res; uniform float u_t; uniform vec2 u_c; uniform float u_r; uniform float u_txt; uniform sampler2D u_tex;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      vec3 spectrum(float x){ return .5 + .5 * cos(6.2832 * (x + vec3(0., .33, .67))); }

      // The flat world behind the lens: paper, studio light, the lens's shadow and caustic, and the type.
      vec3 scene(vec2 p){
        vec2 uv = p / u_res;
        vec3 col = mix(vec3(.902, .912, .928), vec3(.958, .963, .972), smoothstep(0., 1., uv.y));
        col += .03 * exp(-dot((uv - vec2(.28, .9)) * vec2(1.3, 2.2), (uv - vec2(.28, .9)) * vec2(1.3, 2.2)));
        vec2 s = (p - (u_c - vec2(-u_r * .1, u_r * 1.06))) / (u_r * vec2(1.1, .2));
        col *= 1. - .2 * exp(-dot(s, s) * 1.3);
        vec2 k = (p - (u_c - vec2(-u_r * .16, u_r * .99))) / (u_r * vec2(.46, .07));
        float ca = exp(-dot(k, k) * 1.7);
        col += ca * (.16 + .34 * spectrum(k.x * .16 + .05));
        float a = texture2D(u_tex, uv).a * u_txt;
        return mix(col, vec3(.047, .055, .071), a);
      }

      void main(){
        vec2 p = gl_FragCoord.xy;
        vec3 bg = scene(p);
        vec3 col = bg;
        vec2 d = (p - u_c) / max(u_r, 1.);
        float l = length(d);
        if (u_r > 2. && l < 1.) {
          float z = sqrt(1. - l * l);
          vec3 n = vec3(d, z);
          float k = .5 + .62 * l * l;              // inverted and magnified at the centre, bent hard at the rim
          vec2 o = d * u_r;
          vec3 g;
          g.r = scene(u_c - o * k * .962).r;          // a slightly different bend per channel: dispersion
          g.g = scene(u_c - o * k).g;
          g.b = scene(u_c - o * k * 1.038).b;
          float fr = pow(1. - z, 2.);
          g = mix(g, g * vec3(.95, .97, 1.), .7);
          g += spectrum(fr * 1.5 + u_t * .035 + d.x * .25 - d.y * .1) * fr * .2;  // thin-film shimmer
          g = mix(g, vec3(1.), fr * .3);                                            // fresnel
          vec3 R = reflect(vec3(0., 0., -1.), n);
          g += pow(max(dot(R, normalize(vec3(-.45, .55, .7))), 0.), 110.) * 1.5;    // key light
          vec2 hb = (d - vec2(-.36, .46)) / vec2(.24, .12);
          g += .3 * exp(-pow(dot(hb, hb), 2.));                                     // softbox
          g += .22 * pow(max(dot(R, normalize(vec3(.65, -.5, .45))), 0.), 14.);     // rim light
          g *= 1. - .32 * smoothstep(.86, 1., l);
          col = mix(bg, g, 1. - smoothstep(1. - 1.6 / u_r, 1., l));
        }
        col += (hash(p + fract(u_t * 7.) * 91.) - .5) * .022;
        gl_FragColor = vec4(col, 1.);
      }`;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { ready(); return; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {};
    ["u_res", "u_t", "u_c", "u_r", "u_txt", "u_tex"].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(U.u_tex, 0);

    try { await document.fonts.load('300 200px "Geist"'); } catch (e) { /* the system font is fine */ }

    const txt = document.createElement("canvas");
    const tctx = txt.getContext("2d");
    let W = 0, H = 0, S = 1, R = 0;
    const TEXT_Y = 0.46; // the headline's centre, from the top
    const lensPos = { x: 0, y: 0, tx: 0, ty: 0 };
    let lastReal = -1e9;

    function resize() {
      const r = sec.getBoundingClientRect();
      S = Math.min(2, window.devicePixelRatio || 1) * 0.8;
      W = Math.round(r.width * S); H = Math.round(r.height * S);
      cv.width = W; cv.height = H; gl.viewport(0, 0, W, H);
      R = Math.min(W, H) * (W < H ? 0.3 : 0.215);
      txt.width = W; txt.height = H;
      tctx.clearRect(0, 0, W, H);
      tctx.fillStyle = "#fff";
      tctx.textAlign = "center"; tctx.textBaseline = "middle";
      let size = H * 0.34;
      const setFont = () => { tctx.font = `300 ${size}px Geist, system-ui, sans-serif`; if ("letterSpacing" in tctx) tctx.letterSpacing = `${(-size * 0.06).toFixed(1)}px`; };
      setFont();
      size = Math.min(size, size * (W * 0.9) / tctx.measureText("Lumora 1").width);
      setFont();
      tctx.fillText("Lumora 1", W / 2, H * TEXT_Y);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, txt);
      if (!lensPos.x) { lensPos.x = lensPos.tx = W * 0.5; lensPos.y = lensPos.ty = H * (1 - TEXT_Y); }
    }
    sec.addEventListener("pointermove", (e) => {
      const r = sec.getBoundingClientRect();
      lensPos.tx = (e.clientX - r.left) * S; lensPos.ty = (r.height - (e.clientY - r.top)) * S;
      lastReal = performance.now();
    });
    let rt;
    window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(resize, 150); });
    resize();

    const ease = (x) => 1 - Math.pow(1 - x, 3);
    const back = (x) => { const c = 1.4; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
    let start = null;
    function render(t) {
      if (start === null) start = t;
      const s = (t - start) / 1000;
      const idle = performance.now() - lastReal > (embed ? 2500 : 4000);
      if (idle) {
        // At rest the lens drifts over the headline; in the CV preview it tours the whole word.
        const span = embed ? 0.3 : 0.05;
        lensPos.tx = W * (0.5 + Math.sin(s * (embed ? 0.45 : 0.22)) * span);
        lensPos.ty = H * (1 - TEXT_Y) + Math.sin(s * 0.31) * H * (embed ? 0.06 : 0.025);
      }
      const k = idle ? 0.03 : 0.085;
      lensPos.x += (lensPos.tx - lensPos.x) * k;
      lensPos.y += (lensPos.ty - lensPos.y) * k;
      const grow = reduceMotion ? 1 : back(clamp((s - 0.35) / 1.3, 0, 1));
      const txtIn = reduceMotion ? 1 : ease(clamp(s / 1.1, 0, 1));
      gl.uniform2f(U.u_res, W, H);
      gl.uniform1f(U.u_t, s);
      gl.uniform2f(U.u_c, lensPos.x, lensPos.y);
      gl.uniform1f(U.u_r, R * Math.max(0, grow));
      gl.uniform1f(U.u_txt, txtIn);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    root.classList.add("gl-on");
    if (reduceMotion) {
      render(0); ready();
      window.addEventListener("resize", () => setTimeout(() => render(0), 200));
      sec.addEventListener("pointermove", () => requestAnimationFrame(() => { lensPos.x = lensPos.tx; lensPos.y = lensPos.ty; render(0); }));
      return;
    }
    setTimeout(ready, 1300);
    whileVisible(sec, render);
  })();

  /* =========================================================
     Statement: words light up as you scroll
     ========================================================= */
  (function statement() {
    const sec = $("#statement");
    if (!sec || embed) return;
    const p = $(".statement-text", sec);
    const words = p.textContent.trim().split(/\s+/);
    p.textContent = "";
    const spans = words.map((w, i) => {
      const s = document.createElement("span"); s.className = "w"; s.textContent = w;
      p.append(s); if (i < words.length - 1) p.append(" ");
      return s;
    });
    if (reduceMotion) { spans.forEach((s) => s.style.setProperty("--o", 1)); return; }
    const split = words.findIndex((w) => /[.!?]$/.test(w)) + 1; // where the first sentence ends
    stops(sec, 2);
    smooth(sec, (p) => {
      spans.forEach((s, i) => {
        const j = i < split ? 0 : 1;
        const len = j ? spans.length - split : split, local = j ? i - split : i;
        const t = step(p, 2, j) * (len + 1);
        s.style.setProperty("--o", (0.13 + 0.87 * clamp(t - local, 0, 1)).toFixed(2));
      });
    }, 0.14);
  })();

  /* =========================================================
     Demo: a scripted model that reasons, streams and cites
     ========================================================= */
  (function demo() {
    const form = $("#prompt");
    if (!form || embed) return;
    const input = $("#q"), trace = $(".trace"), label = $("#think-label"), steps = $("#think-steps"), out = $("#answer");
    const tokEl = $("#tok"), tpsEl = $("#tps"), confEl = $("#conf");
    const attend = $("#attend"), sampler = $("#sampler"), cites = $("#cites"), runEl = $(".run");
    const SCRIPTS = [
      {
        keys: ["rag", "retriev", "ten", "kid", "child"],
        think: ["The reader is ten, so no jargon.", "A library is a picture they know.", "Three short steps, then why it helps."],
        text: "Imagine a friend who has read a lot, but never your school library.[1] RAG means that before answering, your friend runs to the library, grabs the few books that match your question and reads them.[2] Then they answer from what they just read, and tell you which books they used. The answer is fresher, and you can check it.",
        sources: ["What is retrieval? Lumora docs", "Explaining RAG with a library, teaching notes"],
      },
      {
        keys: ["haifa", "trip", "plan", "days", "travel"],
        think: ["Three days, so one idea per day.", "Mix the sea, the gardens and the food.", "Weekend opening hours are shorter."],
        text: "Day one: the Bahá'í Gardens terraces in the morning, then dinner in the German Colony.[1] Day two: the Carmel market, a swim at Dado beach and sunset from Stella Maris. Day three: a short train ride to Akko for the old city and the port.[2] Many places keep shorter hours on Friday and Saturday, so book ahead.",
        sources: ["Haifa city guide", "Israel Railways timetable"],
      },
      {
        keys: ["slow", "function", "bug", "code", "fast"],
        think: ["Look for work repeated inside a loop.", "A search inside a loop grows with the square of the list.", "Suggest a Map, then measure."],
        text: "Most likely a search inside a loop. If you call items.find() for every order, the work grows with the square of the list.[1] Build a Map from id to item once, then read from it inside the loop.[2] Thousands of scans become one pass. Measure before and after, so you know this was the fix.",
        sources: ["Profiling notes", "MDN Web Docs: Map"],
      },
    ];
    const FALLBACK = {
      think: ["This demo runs in your browser with three scripted answers.", "Point the reader to the suggestions."],
      text: "This demo is simulated in your browser, so it only knows the three suggested prompts. Pick one of them to watch Lumora 1 reason, cite and answer.",
      sources: [],
    };
    const pick = (q) => {
      const s = q.toLowerCase();
      let best = FALLBACK, score = 0;
      for (const sc of SCRIPTS) { const n = sc.keys.filter((k) => s.includes(k)).length; if (n > score) { best = sc; score = n; } }
      return best;
    };
    const wait = (ms) => new Promise((r) => setTimeout(r, reduceMotion ? 0 : ms));
    let run = 0;
    // Seeded randomness, so the same prompt always "thinks" the same way.
    const rnd = (a, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
    const POOL = [...new Set(SCRIPTS.flatMap((sc) => sc.text.replace(/\[\d\]/g, "").split(/\s+/)).map((w) => w.replace(/[.,:]/g, "")).filter((w) => w.length > 2))];

    // Attention: how hard the model is looking at each word of the prompt right now.
    let qWords = [];
    function setPrompt(q, sc) {
      attend.textContent = "";
      qWords = q.split(/\s+/).filter(Boolean).map((w) => {
        const sp = document.createElement("span"); sp.textContent = w;
        sp.dataset.key = sc.keys && sc.keys.some((k) => w.toLowerCase().includes(k)) ? "1" : "";
        attend.append(sp, " ");
        return sp;
      });
    }
    function look(seed, focusKeys) {
      qWords.forEach((sp, j) => {
        let w = 0.08 + 0.75 * Math.pow(rnd(seed + 1, j + 3), 2.2);
        if (focusKeys && sp.dataset.key) w = Math.max(w, 0.75 + 0.25 * rnd(seed, j));
        sp.style.setProperty("--w", w.toFixed(2));
      });
    }

    // Sampler: the three most likely next words, with the chosen one on top.
    function sample(word, i, caret) {
      const clean = word.replace(/[.,:]/g, "");
      const p = 0.42 + 0.55 * rnd(i, 7);
      const a1 = POOL[Math.floor(rnd(i, 11) * POOL.length)], a2 = POOL[Math.floor(rnd(i, 13) * POOL.length)];
      const p1 = (1 - p) * (0.45 + 0.35 * rnd(i, 17)), p2 = (1 - p - p1) * (0.3 + 0.5 * rnd(i, 19));
      sampler.innerHTML = "";
      [[clean, p, true], [a1, p1], [a2, p2]].forEach(([w, pr, pick]) => {
        const row = document.createElement("div");
        if (pick) row.className = "pick";
        const bar = document.createElement("i"); bar.style.setProperty("--p", pr.toFixed(3));
        const t = document.createElement("span"); t.textContent = w;
        const b = document.createElement("b"); b.textContent = `${Math.round(pr * 100)}%`;
        row.append(bar, t, b); sampler.append(row);
      });
      const box = sampler.parentElement;
      const x = Math.min(caret.offsetLeft, box.clientWidth - 210);
      sampler.style.transform = `translate(${Math.max(0, x)}px, ${caret.offsetTop + caret.offsetHeight + 10}px)`;
      sampler.classList.add("on");
      return p;
    }

    // Citation beams: from each [n] in the answer to its source.
    function drawCites() {
      [...cites.querySelectorAll("path")].forEach((p) => p.remove());
      const src = [...out.querySelectorAll(".sources li")];
      if (!src.length) return;
      const R = runEl.getBoundingClientRect();
      cites.setAttribute("viewBox", `0 0 ${R.width} ${R.height}`);
      out.querySelectorAll("sup").forEach((sup, k) => {
        const li = src[Number(sup.textContent) - 1];
        if (!li) return;
        const a = sup.getBoundingClientRect(), b = li.getBoundingClientRect();
        const x1 = a.right - R.left + 2, y1 = a.top + a.height / 2 - R.top;
        const x2 = b.right - R.left + 10, y2 = b.top + b.height / 2 - R.top;
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        const mx = Math.min(out.getBoundingClientRect().right - R.left + 28 + k * 18, window.innerWidth - R.left - 8 - k * 6); // out in the margin, then back to the source
        path.setAttribute("d", `M${x1},${y1} C${x1 + 30},${y1 - 26} ${mx},${y1 - 20} ${mx},${y1 + 30} L${mx},${y2 - 30} C${mx},${y2} ${x2 + 40},${y2} ${x2},${y2}`);
        path.style.animationDelay = `${0.15 + k * 0.2}s`;
        cites.append(path);
      });
    }
    window.addEventListener("resize", () => { if (cites.querySelector("path")) drawCites(); });

    async function ask(q) {
      const id = ++run;
      const sc = pick(q);
      steps.textContent = ""; out.textContent = "";
      [...cites.querySelectorAll("path")].forEach((p) => p.remove());
      sampler.classList.remove("on");
      trace.classList.add("thinking"); label.textContent = "Reasoning";
      tokEl.textContent = "0"; tpsEl.textContent = "0"; confEl.textContent = "0";
      setPrompt(q, sc);
      look(0, true);
      let k = 0;
      for (const s of sc.think) {
        for (let f = 0; f < 4; f++) { await wait(140); if (id !== run) return; look(k * 10 + f, k === 0); }
        const li = document.createElement("li"); li.textContent = s; steps.append(li);
        k++;
      }
      await wait(420);
      if (id !== run) return;
      trace.classList.remove("thinking");
      label.textContent = `Reasoned for ${(sc.think.length * 0.56 + 0.4).toFixed(1)} seconds`;

      const caret = document.createElement("span"); caret.className = "caret"; out.append(caret);
      const t0 = performance.now();
      let count = 0, confSum = 0;
      for (const part of sc.text.split(/(\s+)/)) {
        if (id !== run) return;
        if (/^\s+$/.test(part)) { caret.before(document.createTextNode(part)); continue; }
        const m = part.match(/^(.*?)\[(\d)\](.*)$/);
        const span = document.createElement("span"); span.className = "tk";
        if (m) {
          span.textContent = m[1] + m[3];
          const sup = document.createElement("sup"); sup.textContent = m[2]; span.append(sup);
        } else span.textContent = part;
        span.style.setProperty("--h", String([214, 258, 300, 330, 28][count % 5]));
        caret.before(span);
        count++;
        if (!reduceMotion) { confSum += sample(m ? m[1] + m[3] : part, count + q.length, caret); look(1000 + count, false); }
        else confSum += 0.8;
        confEl.textContent = String(Math.round((confSum / count) * 100));
        tokEl.textContent = String(Math.round(count * 1.3));
        tpsEl.textContent = String(Math.round((count * 1.3) / Math.max(0.05, (performance.now() - t0) / 1000)));
        await wait(26 + Math.random() * 34);
      }
      caret.remove();
      sampler.classList.remove("on");
      qWords.forEach((sp) => sp.style.setProperty("--w", sp.dataset.key ? ".6" : ".1"));
      if (sc.sources.length) {
        const ol = document.createElement("ol"); ol.className = "sources";
        sc.sources.forEach((s, i) => { const li = document.createElement("li"); li.textContent = s; li.style.animationDelay = `${i * 0.12}s`; ol.append(li); });
        out.append(ol);
        await wait(250);
        if (id === run) drawCites();
      }
    }
    form.addEventListener("submit", (e) => { e.preventDefault(); ask(input.value.trim() || input.placeholder); input.value = ""; });
    document.querySelectorAll(".chip").forEach((c) => c.addEventListener("click", () => ask(c.textContent)));
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); ask(input.placeholder); } }, { threshold: 0.35 });
    io.observe($(".console"));
  })();

  /* =========================================================
     Context: fly through the documents, with depth of field
     ========================================================= */
  (function tunnel() {
    const sec = $("#context");
    if (!sec || embed) return;
    // Depth of field without animating blur(): each card is drawn three times (sharp, soft, very soft)
    // once, and the frame only crossfades their opacity, which the GPU composites for free.
    const docs = [...sec.querySelectorAll(".doc")].map((d) => {
      const w = document.createElement("div");
      w.className = "dof";
      d.before(w);
      w.append(d);
      if (!reduceMotion) ["b1", "b2"].forEach((c) => { const k = d.cloneNode(true); k.classList.add(c); w.append(k); });
      return w;
    });
    const layers = docs.map((w) => [...w.children]);
    const setO = (el, v) => { const t = v < 0.01 ? "0" : v.toFixed(3); if (el._o !== t) { el.style.opacity = t; el.style.visibility = t === "0" ? "hidden" : "visible"; el._o = t; } };
    const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const count = $("#count"), now = $(".tunnel-now b", sec), nowWrap = $(".tunnel-now", sec);
    const GAP = 400, FOCUS = -170;
    const lay = docs.map((d, i) => ({
      x: (i % 2 ? 1 : -1) * (0.14 + ((i * 7) % 3) * 0.07),
      y: (((i * 3) % 5) - 2.4) * 0.09,
      ry: (i % 2 ? -1 : 1) * (10 + (i % 4) * 4),
      rz: (((i * 5) % 7) - 3) * 1.2,
    }));
    const fmt = new Intl.NumberFormat("en-US");
    let lastCount = "", lastNow = "";
    // The camera stops with each of these documents in the focus plane, then flies to the end.
    const FOCUS_ON = [0, 2, 4, 6, 9];
    const K = [0, ...FOCUS_ON.map((i) => FOCUS + 600 + i * GAP), docs.length * GAP + 900];
    const N = K.length - 1;
    stops(sec, N);
    const dots = rail($(".tunnel-stick", sec), N);
    smooth(sec, (p) => {
      const seg = Math.min(N - 1, Math.floor(p * N));
      const cam = K[seg] + (K[seg + 1] - K[seg]) * step(p, N, seg);
      const sTime = cam / K[N];
      let done = 0;
      for (let i = 0; i < N; i++) if (step(p, N, i) >= 1) done++;
      dots(done);
      const c = fmt.format(Math.round(Math.pow(sTime, 1.25) * 1000) * 1000);
      if (c !== lastCount) { count.textContent = c; lastCount = c; }
      const vw = window.innerWidth, vh = window.innerHeight;
      let near = null, nearD = 1e9;
      docs.forEach((d, i) => {
        const z = -i * GAP - 600 + cam;
        let o = 1;
        if (z > 200) o = clamp(1 - (z - 200) / 300, 0, 1);
        else if (z < -3000) o = clamp(1 - (-z - 3000) / 1400, 0, 1);
        if (o < 0.01) { setO(d, 0); return; }
        const blur = reduceMotion ? 0 : Math.min(8, Math.abs(z - FOCUS) / 180);
        setO(d, o * (1 - Math.min(0.45, blur / 18)));
        const [sharp, b1, b2] = layers[i];
        if (b1) {
          const t1 = clamp(blur / 2.5, 0, 1), t2 = clamp((blur - 2.5) / 5.5, 0, 1);
          setO(sharp, 1 - sstep(0.5, 1, t1));
          setO(b1, blur < 2.5 ? t1 : 1 - sstep(0.5, 1, t2));
          setO(b2, t2);
        }
        const L = lay[i];
        d.style.transform = `translate(-50%, -50%) translate3d(${(L.x * vw).toFixed(1)}px, ${(L.y * vh).toFixed(1)}px, ${z.toFixed(1)}px) rotateY(${L.ry}deg) rotateZ(${L.rz}deg)`;
        if (Math.abs(z - FOCUS) < nearD) { nearD = Math.abs(z - FOCUS); near = d; }
      });
      const title = near && nearD < 120 ? $(".doc-t", near).textContent : "";
      if (title !== lastNow) {
        if (title) now.textContent = title;
        nowWrap.classList.toggle("on", !!title);
        lastNow = title;
      }
    }, 0.075);
  })();

  /* =========================================================
     X-ray: confidence and citations under the answer
     ========================================================= */
  (function xray() {
    const fig = $(".xray");
    if (!fig || embed) return;
    const top = $("#xray-top"), under = $("#xray-under");
    // [word, confidence, citation]
    const TOKENS = [
      ["Take", .97], ["the", .99], ["coastal", .91], ["highway,", .88], ["Route", .95], ["2,", .93], ["and", .99], ["leave", .9], ["before", .84], ["13:00.", .58, 1],
      ["On", .98], ["Fridays", .9], ["traffic", .94], ["builds", .79], ["from", .97], ["midday", .68], ["as", .96], ["people", .95], ["head", .9], ["home", .93], ["for", .99], ["the", .99], ["weekend.", .87, 2],
      ["The", .98], ["train", .92], ["is", .97], ["a", .99], ["calm", .71], ["alternative,", .89], ["but", .96], ["check", .93], ["the", .99], ["Friday", .9], ["timetable,", .86], ["since", .92], ["service", .9], ["ends", .82], ["earlier.", .63, 3],
    ];
    // Confidence to colour: warm for unsure, cool for certain.
    const colour = (p) => { const k = clamp((p - 0.55) / 0.45, 0, 1); return `hsl(${Math.round(22 + k * 183)} ${Math.round(95 - k * 10)}% ${Math.round(62 + k * 8)}%)`; };
    const build = (layer, xr) => {
      TOKENS.forEach(([w, p, c], i) => {
        const s = document.createElement("span");
        s.textContent = w;
        if (xr) {
          s.className = "t";
          s.style.setProperty("--p", p);
          s.style.setProperty("--c", colour(p));
          if (p < 0.85) s.dataset.p = `${Math.round(p * 100)}%`;
        }
        layer.append(s);
        if (c) { const sup = document.createElement("sup"); sup.textContent = String(c); layer.append(sup); }
        if (i < TOKENS.length - 1) layer.append(document.createTextNode(" "));
      });
    };
    build(top, false);
    build(under, true);
    const small = () => Math.min(190, fig.clientWidth * 0.2);
    const set = (e) => { const r = fig.getBoundingClientRect(); fig.style.setProperty("--x", `${e.clientX - r.left}px`); fig.style.setProperty("--y", `${e.clientY - r.top}px`); };
    const ease = () => { fig.classList.add("lens-on"); setTimeout(() => fig.classList.remove("lens-on"), 450); };
    fig.addEventListener("pointerenter", (e) => { set(e); ease(); fig.style.setProperty("--r", `${small()}px`); });
    fig.addEventListener("pointermove", set);
    fig.addEventListener("pointerdown", (e) => { set(e); ease(); fig.style.setProperty("--r", `${small() * 1.9}px`); });
    fig.addEventListener("pointerup", () => { ease(); fig.style.setProperty("--r", `${small()}px`); });
    fig.addEventListener("pointerleave", () => { ease(); fig.style.setProperty("--r", "0px"); });
    if (window.matchMedia("(hover: none)").matches) fig.style.setProperty("--r", `${small()}px`);
    // While the section is held, scrolling sweeps the lens along the answer, line by line.
    const prog = holds.xray;
    if (!prog) return;
    let pointing = false;
    fig.addEventListener("pointerenter", () => { pointing = true; });
    fig.addEventListener("pointerleave", () => { pointing = false; });
    const toks = [...under.querySelectorAll(".t")];
    smooth(fig.closest("section"), () => {
      if (pointing) return;
      const raw = prog(), p = clamp(raw, 0, 1);
      const on = raw > -0.04 && raw < 1.06;
      fig.style.setProperty("--r", on ? `${small()}px` : "0px");
      if (!on) return;
      // Glide between neighbouring words; jump only when the next word starts a new line.
      const f = Math.min(toks.length - 1.001, p * 1.04 * (toks.length - 1));
      const k = Math.floor(f), a = f - k;
      const fr = fig.getBoundingClientRect(), A = toks[k].getBoundingClientRect(), B = toks[k + 1].getBoundingClientRect();
      const ax = A.left + A.width / 2, ay = A.top + A.height / 2, bx = B.left + B.width / 2, by = B.top + B.height / 2;
      const same = Math.abs(ay - by) < 4;
      const x = same ? ax + (bx - ax) * a : (a < 0.5 ? ax : bx), y = same ? ay : (a < 0.5 ? ay : by);
      fig.style.setProperty("--x", `${(x - fr.left).toFixed(1)}px`);
      fig.style.setProperty("--y", `${(y - fr.top).toFixed(1)}px`);
    }, 0.2);
  })();

  /* =========================================================
     Benchmarks and the closing word: one reveal each
     ========================================================= */
  (function reveals() {
    if (embed) return;
    const bars = $("#bars");
    const nums = [...bars.querySelectorAll("b[data-to]")];
    const once = (el, fn, threshold = 0.4) => {
      const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); fn(); } }, { threshold });
      io.observe(el);
    };
    once(bars, () => {
      bars.classList.add("in");
      if (reduceMotion) return;
      const t0 = performance.now();
      const tick = (t) => {
        const k = Math.min(1, (t - t0) / 1800), e = 1 - Math.pow(1 - k, 3);
        nums.forEach((n) => { n.textContent = (parseFloat(n.dataset.to) * e).toFixed(1); });
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const word = $(".close-word");
    once(word, () => word.classList.add("in"), 0.6);
  })();
  /* =========================================================
     How it thinks: one beam of light through a prism, split
     into four rays as you scroll. Drawn on a 2D canvas.
     ========================================================= */
  (function prism() {
    const sec = $("#prism");
    if (!sec || embed) return;
    const stick = $(".prism-stick", sec), cv = $(".prism-cv", sec), ctx = cv.getContext("2d");
    const inEl = $(".prism-in", sec);
    const rays = [...sec.querySelectorAll(".rays li")];
    const colours = rays.map((li) => li.style.getPropertyValue("--c").trim());
    let W = 0, H = 0, dpr = 1, g = null;
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

    function layout() {
      const r = stick.getBoundingClientRect();
      W = r.width; H = r.height; dpr = Math.min(1.5, window.devicePixelRatio || 1); // the glow is soft, so 1.5x is plenty
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const portrait = W < 760 || H > W * 1.05;
      sec.classList.toggle("portrait", portrait);
      const gut = Math.max(20, Math.min(72, W * 0.045));
      if (!portrait) {
        const s = Math.min(W * 0.24, H * 0.4), cx = W * 0.42, cy = H * 0.56;
        const A = [cx, cy - s * 0.58], B = [cx - s * 0.5, cy + s * 0.29], C = [cx + s * 0.5, cy + s * 0.29];
        const E = lerp(A, B, 0.56);
        const Xs = rays.map((_, i) => lerp(A, C, 0.5 + i * 0.05));
        // The rays leave the screen on the right; each label rides on its ray.
        const T = rays.map((_, i) => [W + 80, H * [-0.12, 0.3, 0.78, 1.2][i]]);
        const labelX = W - gut - 240;
        const L = rays.map((_, i) => { const f = (labelX - Xs[i][0]) / (T[i][0] - Xs[i][0]); return { f, at: lerp(Xs[i], T[i], f) }; });
        g = { tri: [A, B, C], S: [-10, E[1] + s * 0.16], E, Xs, T, L, w: s };
        inEl.style.left = `${gut}px`; inEl.style.top = `${E[1] + s * 0.16 + 22}px`; inEl.style.maxWidth = `${Math.max(180, B[0] - gut - 24)}px`;
        rays.forEach((li, i) => {
          const up = T[i][1] < Xs[i][1];
          li.style.left = `${L[i].at[0] - 6}px`; li.style.top = `${L[i].at[1]}px`;
          li.style.translate = up ? "0 16px" : "0 calc(-100% - 16px)";
        });
      } else {
        const s = Math.min(W * 0.42, H * 0.2), cx = W * 0.5, cy = H * 0.48;
        const A = [cx + s * 0.58, cy], B = [cx - s * 0.29, cy - s * 0.5], C = [cx - s * 0.29, cy + s * 0.5];
        const E = lerp(B, A, 0.42);
        const Xs = rays.map((_, i) => lerp(C, A, 0.3 + i * 0.1));
        const T = rays.map((_, i) => [W * (0.08 + i * 0.28), H * 0.72]);
        g = { tri: [A, B, C], S: [E[0] - s * 0.25, H * 0.3], E, Xs, T, L: null, w: s };
        inEl.style.left = `${gut}px`; inEl.style.top = `${H * 0.3 + 4}px`; inEl.style.maxWidth = `${Math.max(140, E[0] - s * 0.25 - gut - 18)}px`;
        rays.forEach((li) => { li.style.left = ""; li.style.top = ""; li.style.translate = ""; });
      }
    }

    // A beam of light: a wide soft halo, a tighter glow and a bright core, fading along its length.
    function beam(a, b, colour, w, fadeEnd = null) {
      const grad = (alpha) => {
        if (!fadeEnd) return colour + alpha;
        const gr = ctx.createLinearGradient(a[0], a[1], fadeEnd[0], fadeEnd[1]);
        gr.addColorStop(0, colour + alpha);
        gr.addColorStop(0.55, colour + alpha);
        gr.addColorStop(1, colour + "00");
        return gr;
      };
      ctx.lineCap = "round";
      const pass = (lw, alpha, blur) => {
        ctx.strokeStyle = grad(alpha); ctx.lineWidth = lw; ctx.shadowColor = colour; ctx.shadowBlur = blur;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      };
      pass(w * 7, "10", 44);
      pass(w * 2.6, "3a", 16);
      pass(w, "ff", 6);
      ctx.shadowBlur = 0;
    }

    function draw(p) {
      if (!g) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      // Six events: the beam arrives, the light splits, then Plan, Read, Check and Answer one at a time.
      const p1 = step(p, N, 0), p2 = step(p, N, 1);
      inEl.style.setProperty("--on", p > 0.01 ? 1 : 0);
      let done = 0;
      for (let i = 0; i < N; i++) if (step(p, N, i) >= 1) done++;
      dots(done);

      // The prism: a faint glass triangle that brightens when the light enters.
      const [A, B, C] = g.tri;
      const grad = ctx.createLinearGradient(B[0], A[1], C[0], B[1]);
      grad.addColorStop(0, `rgba(255,255,255,${0.025 + p2 * 0.05})`);
      grad.addColorStop(1, `rgba(255,255,255,${0.01 + p2 * 0.025})`);
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${0.2 + p2 * 0.4})`; ctx.lineWidth = 1; ctx.stroke();

      if (p1 > 0) beam(g.S, lerp(g.S, g.E, p1), "#ffffff", 1.8);
      if (p2 > 0) {
        colours.forEach((c, i) => beam(g.E, lerp(g.E, g.Xs[i], p2), c, 0.9));
        ctx.fillStyle = "#ffffff"; ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 30 * p2; ctx.globalAlpha = 0.8 * p2;
        ctx.beginPath(); ctx.arc(g.E[0], g.E[1], 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1; ctx.shadowBlur = 0;
      }
      const ks = colours.map((_, i) => step(p, N, 2 + i));
      const shown = ks.map((k, i) => (g.L ? k >= g.L[i].f : k > 0.97));
      const latest = shown.lastIndexOf(true);
      const all = ks[ks.length - 1] >= 1;
      colours.forEach((c, i) => {
        const k = ks[i];
        const X = g.Xs[i];
        rays[i].style.setProperty("--on", shown[i] ? 1 : 0);
        rays[i].style.setProperty("--lit", all || i === latest ? 1 : 0.4);
        if (k <= 0) return;
        // Fade out along the full ray, so the light trails off instead of ending in a block.
        const full = g.T[i];
        beam(X, lerp(X, full, k), c, 1.4, full);
      });
      ctx.globalCompositeOperation = "source-over";
    }

    const N = 6;
    const dots = rail(stick, N);
    stops(sec, N);
    layout();
    if (reduceMotion) { draw(1); window.addEventListener("resize", () => { layout(); draw(1); }); return; }
    let last = 0;
    window.addEventListener("resize", () => { layout(); draw(last); });
    smooth(sec, (p) => { last = p; draw(p); }, 0.1);
  })();

  /* =========================================================
     Vision: a beam scans the invoice and the fields fill in
     ========================================================= */
  (function vision() {
    const inv = $("#invoice");
    if (!inv || embed) return;
    const json = $("#json"), replay = $("#vision-replay");
    const DUR = 2800;
    // [field it waits for, line of output, warn]
    const LINES = [
      ["vendor", "{"],
      ["vendor", '  "vendor": "Carmel Bike Works",'],
      ["number", '  "invoice_number": "2291",'],
      ["date", '  "date": "2026-11-12",'],
      ["item1", '  "items": ['],
      ["item1", '    { "name": "Brake pads", "qty": 2, "total": 360.00 },'],
      ["item2", '    { "name": "Chain, 11-speed", "qty": 1, "total": 249.00 },'],
      ["item3", '    { "name": "Full tune-up", "qty": 1, "total": 1490.00 }'],
      ["item3", "  ],"],
      ["total", '  "total": 2476.82,'],
      ["total", '  "currency": "ILS",'],
      ["card", '  "card_last4": null,', true],
      ["card", '  "needs_review": ["card_last4: two digits are smudged"]', true],
      ["card", "}"],
    ];
    const LABEL = { vendor: "vendor", number: "invoice_number", date: "date", item1: "item", item2: "item", item3: "item", total: "total", card: "unsure" };
    const within = (el) => { let x = 0, y = 0, n = el; while (n && n !== inv) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return { x, y }; };
    let timers = [];

    function line(text, warn) {
      const ln = document.createElement("span"); ln.className = warn ? "ln warn" : "ln";
      const m = text.match(/^(\s*)("[^"]+":)(.*)$/);
      if (m && !warn) {
        const k = document.createElement("span"); k.className = "k"; k.textContent = m[2];
        ln.append(document.createTextNode(m[1]), k, document.createTextNode(m[3]));
      } else ln.textContent = text;
      json.append(ln);
    }
    function run() {
      timers.forEach(clearTimeout); timers = [];
      json.textContent = "";
      inv.querySelectorAll(".box").forEach((b) => b.remove());
      inv.classList.remove("scanning"); void inv.offsetWidth; inv.classList.add("scanning");
      const H = inv.offsetHeight;
      inv.querySelectorAll("[data-f]").forEach((el) => {
        const key = el.dataset.f, o = within(el);
        const box = document.createElement("i");
        box.className = key === "card" ? "box warn" : "box";
        box.dataset.k = LABEL[key];
        Object.assign(box.style, { left: `${o.x - 4}px`, top: `${o.y - 3}px`, width: `${el.offsetWidth + 8}px`, height: `${el.offsetHeight + 6}px` });
        inv.append(box);
        const at = reduceMotion ? 0 : ((o.y + el.offsetHeight / 2) / H) * DUR;
        timers.push(setTimeout(() => {
          box.classList.add("on");
          LINES.filter((l) => l[0] === key).forEach((l) => line(l[1], l[2]));
        }, at));
      });
    }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); run(); } }, { threshold: 0.45 });
    io.observe(inv);
    replay.addEventListener("click", run);
    let rt;
    window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (json.childElementCount) run(); }, 300); });
  })();

  /* =========================================================
     Agents: tool calls run one after another, then the PR
     ========================================================= */
  (function agent() {
    const list = $("#tool-steps");
    if (!list || embed) return;
    const steps = [...list.children], pr = $("#pr"), replay = $("#agent-replay");
    let timers = [];
    function run() {
      timers.forEach(clearTimeout); timers = [];
      steps.forEach((s) => s.classList.remove("run", "done"));
      pr.classList.remove("on");
      let t = 250;
      steps.forEach((s) => {
        timers.push(setTimeout(() => s.classList.add("run"), t));
        t += reduceMotion ? 0 : Number(s.dataset.ms);
        timers.push(setTimeout(() => { s.classList.remove("run"); s.classList.add("done"); }, t));
      });
      timers.push(setTimeout(() => pr.classList.add("on"), t + 200));
    }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); run(); } }, { threshold: 0.4 });
    io.observe(list);
    replay.addEventListener("click", run);
  })();

  /* =========================================================
     API: language tabs and copy
     ========================================================= */
  (function api() {
    const tabs = [...document.querySelectorAll("[data-tab]")];
    const pres = [...document.querySelectorAll("[data-code]")];
    const copy = $("#copy");
    if (!copy || embed) return;
    tabs.forEach((b) => b.addEventListener("click", () => {
      tabs.forEach((t) => t.setAttribute("aria-selected", String(t === b)));
      pres.forEach((p) => { p.hidden = p.dataset.code !== b.dataset.tab; });
    }));
    copy.addEventListener("click", async () => {
      const code = pres.find((p) => !p.hidden);
      try { await navigator.clipboard.writeText(code.textContent); copy.textContent = "Copied"; }
      catch (e) { copy.textContent = "Copy failed"; }
      setTimeout(() => { copy.textContent = "Copy"; }, 1600);
    });
  })();

  /* =========================================================
     Cursor: a small light that follows you and grows over
     anything you can click. Hidden where a lens takes over.
     ========================================================= */
  (function cursor() {
    if (embed || reduceMotion || !window.matchMedia("(pointer: fine)").matches) return;
    const c = document.createElement("div");
    c.className = "cursor hide"; c.setAttribute("aria-hidden", "true");
    document.body.append(c);
    root.classList.add("has-cursor");
    let x = -100, y = -100, cx = -100, cy = -100;
    window.addEventListener("pointermove", (e) => {
      x = e.clientX; y = e.clientY;
      const t = e.target instanceof Element ? e.target : null;
      c.classList.toggle("hide", !t || !!t.closest(".lens-gl, .xray, input"));
      c.classList.toggle("big", !!(t && t.closest("a, button")));
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => c.classList.add("hide"));
    const tick = () => {
      cx += (x - cx) * 0.28; cy += (y - cy) * 0.28;
      c.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
      requestAnimationFrame(tick);
    };
    tick();
  })();
  /* =========================================================
     Header: frosted glass that turns dark over the black
     chapters, tucks away on scroll down, and slides a soft
     highlight to the link you point at or the section you're in.
     ========================================================= */
  (function nav() {
    const bar = $(".nav");
    if (!bar || embed) return;
    const glow = $(".nav-glow", bar);
    const links = [...bar.querySelectorAll("nav a")];
    const targets = links.map((a) => document.querySelector(a.getAttribute("href")));
    const darkSecs = ["#prism", "#context", "#xray"].map((id) => $(id)).filter(Boolean);
    let active = null, hover = null, lastY = window.scrollY;
    const place = (a) => {
      if (!a) { glow.style.setProperty("--go", 0); return; }
      glow.style.setProperty("--gx", `${a.offsetLeft}px`);
      glow.style.setProperty("--gw", `${a.offsetWidth}px`);
      glow.style.setProperty("--go", 1);
    };
    links.forEach((a) => {
      a.addEventListener("pointerenter", () => { hover = a; place(a); });
      a.addEventListener("focus", () => place(a));
    });
    $("nav", bar).addEventListener("pointerleave", () => { hover = null; place(active); });
    bar.addEventListener("focusin", () => bar.classList.remove("tuck"));
    onScroll(() => {
      const y = window.scrollY, mid = window.innerHeight * 0.45, probe = 40;
      bar.classList.toggle("dark", darkSecs.some((sec) => { const r = sec.getBoundingClientRect(); return r.top <= probe && r.bottom >= probe; }));
      let now = null;
      targets.forEach((t, i) => { if (!t) return; const r = t.getBoundingClientRect(); if (r.top <= mid && r.bottom >= mid) now = links[i]; });
      if (now !== active) {
        links.forEach((a) => a.classList.toggle("is-on", a === now));
        active = now;
        if (!hover) place(active);
      }
      if (y > window.innerHeight * 0.8 && y > lastY + 6) bar.classList.add("tuck");
      else if (y < lastY - 6 || y < window.innerHeight * 0.8) bar.classList.remove("tuck");
      lastY = y;
    });
  })();
})();
