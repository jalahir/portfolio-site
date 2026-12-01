/*  Particle portrait: one giant figure running behind Home, About, Services and Skills.
    - Head in the hero, sneakers at Skills & Tools; the page content sits in front of it.
    - Each part assembles from a loose cloud the first time it scrolls into view.
    - Always alive: a slow sway, a soft cyan light that sweeps up the screen through the dots,
      and faint dust drifting upward.
    - Cursor: figure turns toward it; nearby dots part and swirl. Click/tap on empty space: ripple.
    - Fast scrolling loosens the dots a little; they settle when you stop.
    The canvas is viewport-sized (sticky) and draws the slice of the figure that is on screen,
    so memory stays low however tall the figure is. Dot data comes pre-computed from
    particulas-dados.js; reading the image is only a fallback.
    The still image (.hero-avatar) is the no-motion fallback and sets the figure's size.  */
(() => {
  "use strict";
  const S = window.SITE || {};
  const camada = document.querySelector(".cena-fundo");
  const canvas = document.querySelector(".particulas");
  const foto = document.querySelector(".hero-avatar");
  if (!camada || !canvas || !foto) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  const toque = matchMedia("(hover: none), (pointer: coarse)").matches;
  const cfg = S.portrait || {};
  const ALVO = Math.max(800, Number(toque ? cfg.particlesMobile : cfg.particles) || (toque ? 9000 : 32000));

  let N = 0, nTotal = 0, hx, hy, hz, px, py, vx, vy, chegada, k, fase, dirX, dirY, nuvemX, nuvemY;
  let grupos = [];
  let sw = 0, sh = 0;
  let W = 0, H = 0, dpr = 1;
  let escala = 1, cx = 0, topo = 0; // figure: centre x and top, in layer coordinates
  let inicio = 0, ultimo = 0, raf = 0, visivel = true;

  // Ambient dust (screen space)
  const NP = toque ? 70 : 150;
  const poX = new Float32Array(NP), poY = new Float32Array(NP), poV = new Float32Array(NP), poF = new Float32Array(NP), poA = new Float32Array(NP);
  const poCor = ["#9956FF", "#058EFF", "#22CFF4", "#F5F4FF"];

  let cliX = -1e4, cliY = -1e4, mouseDentro = false, toqueAte = 0;
  const ondas = [];
  let giro = 0, ultimoY = scrollY, velScroll = 0;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  /* Raw dots → [x, y, r, g, b, ...] on a sw×sh grid */
  function dadosProntos() {
    const D = window.PARTICULAS_DADOS;
    if (!D || !D.b64) return null;
    const bin = atob(D.b64), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const dv = new DataView(bytes.buffer);
    sw = D.sw; sh = D.sh; nTotal = D.n;
    const passo = Math.max(1, D.n / ALVO); // thin out evenly for smaller targets (phones)
    const raw = [];
    for (let f = 0; f < D.n; f += passo) {
      const o = Math.floor(f) * 7;
      raw.push(dv.getUint16(o, true), dv.getUint16(o + 2, true), bytes[o + 4], bytes[o + 5], bytes[o + 6]);
    }
    return raw;
  }
  function amostrarImagem(img) { // fallback only
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const c = document.createElement("canvas");
    const g = c.getContext("2d", { willReadFrequently: true });
    const qw = Math.ceil(iw / 4), qh = Math.ceil(ih / 4);
    c.width = qw; c.height = qh; g.drawImage(img, 0, 0, qw, qh);
    const d0 = g.getImageData(0, 0, qw, qh).data;
    let opacos = 0;
    for (let i = 3; i < d0.length; i += 4) if (d0[i] > 140) opacos++;
    const passo = Math.max(1.2, Math.sqrt((opacos * 16) / ALVO));
    sw = Math.max(8, Math.round(iw / passo)); sh = Math.max(8, Math.round(ih / passo));
    c.width = sw; c.height = sh; g.clearRect(0, 0, sw, sh); g.drawImage(img, 0, 0, sw, sh);
    const d = g.getImageData(0, 0, sw, sh).data;
    const raw = [];
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const o = (y * sw + x) * 4;
      if (d[o + 3] > 140) raw.push(x, y, d[o], d[o + 1], d[o + 2]);
    }
    nTotal = raw.length / 5;
    return raw;
  }

  /* Lift dark tones, add rounded-body depth per row → [x, y, z, r, g, b, ...] centred */
  function preparar(raw) {
    const esq = new Int32Array(sh).fill(1e9), dir = new Int32Array(sh).fill(-1);
    for (let i = 0; i < raw.length; i += 5) { const x = raw[i], y = raw[i + 1]; if (x < esq[y]) esq[y] = x; if (x > dir[y]) dir[y] = x; }
    const pts = [];
    for (let i = 0; i < raw.length; i += 5) {
      const x = raw[i], y = raw[i + 1];
      let r = raw[i + 2], g = raw[i + 3], b = raw[i + 4];
      const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (L < 58) { const e = 58 - L; r += e * 0.75; g += e * 0.7; b += e * 1.35; }
      const meio = (esq[y] + dir[y]) / 2, meia = Math.max(1, (dir[y] - esq[y]) / 2);
      const u = (x - meio) / meia;
      const z = Math.sqrt(Math.max(0, 1 - u * u)) * meia * 0.85;
      pts.push(x - sw / 2, y, z, clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255));
    }
    return pts;
  }

  function criar(pts) {
    N = pts.length / 6;
    hx = new Float32Array(N); hy = new Float32Array(N); hz = new Float32Array(N);
    px = new Float32Array(N); py = new Float32Array(N); vx = new Float32Array(N); vy = new Float32Array(N);
    chegada = new Float64Array(N).fill(Infinity); k = new Float32Array(N); fase = new Float32Array(N);
    dirX = new Float32Array(N); dirY = new Float32Array(N); nuvemX = new Float32Array(N); nuvemY = new Float32Array(N);
    const mapa = new Map();
    for (let i = 0; i < N; i++) {
      const o = i * 6;
      hx[i] = pts[o] + (Math.random() - 0.5) * 0.7; // jitter breaks up the grid (no moiré)
      hy[i] = pts[o + 1] + (Math.random() - 0.5) * 0.7;
      hz[i] = pts[o + 2];
      k[i] = 0.05 + Math.random() * 0.035;
      fase[i] = Math.random() * Math.PI * 2;
      const a = Math.random() * Math.PI * 2, m = 0.35 + Math.abs(gauss()) * 0.65;
      dirX[i] = Math.cos(a) * m; dirY[i] = Math.sin(a) * m;
      nuvemX[i] = gauss(); nuvemY[i] = gauss();
      const chave = ((pts[o + 3] >> 4) << 8) | ((pts[o + 4] >> 4) << 4) | (pts[o + 5] >> 4);
      if (!mapa.has(chave)) mapa.set(chave, []);
      mapa.get(chave).push(i);
    }
    grupos = [...mapa].map(([chave, idx]) => {
      const r = ((chave >> 8) & 15) * 16 + 8, g = ((chave >> 4) & 15) * 16 + 8, b = (chave & 15) * 16 + 8;
      return { cor: `rgb(${r},${g},${b})`, idx: Int32Array.from(idx) };
    });
  }

  let primeiraMedida = true;
  function medir() {
    const c = canvas.getBoundingClientRect();
    W = c.width; H = c.height;
    dpr = Math.min(devicePixelRatio || 1, toque ? 1.5 : 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    // Same maths as object-fit: contain + object-position: top on the still image.
    const l = camada.getBoundingClientRect(), a = foto.getBoundingClientRect();
    const fw = Math.min(a.width, a.height * sw / sh);
    escala = fw / sw;
    cx = a.left - l.left + a.width / 2;
    topo = a.top - l.top;
    if (primeiraMedida) { primeiraMedida = false; semear(); }
  }
  const casaX = (i) => cx + hx[i] * escala;
  const casaY = (i) => topo + hy[i] * escala;

  function semear() {
    for (let i = 0; i < N; i++) {
      px[i] = casaX(i) + nuvemX[i] * 110;
      py[i] = casaY(i) + nuvemY[i] * 110 + 80;
      vx[i] = vy[i] = 0;
    }
    for (let j = 0; j < NP; j++) {
      poX[j] = cx + gauss() * W * 0.22; poY[j] = Math.random() * H;
      poV[j] = 0.008 + Math.random() * 0.02; poF[j] = Math.random() * Math.PI * 2; poA[j] = 0.3 + Math.random() * 0.45;
    }
  }

  function quadro(t) {
    raf = 0;
    if (!visivel) return;
    if (!ultimo) ultimoY = scrollY;
    const dt = Math.min(48, ultimo ? t - ultimo : 16.7); ultimo = t;
    const f = dt / 16.7;

    // Layer → canvas offset (the canvas is sticky, the layer scrolls).
    const l = camada.getBoundingClientRect(), c = canvas.getBoundingClientRect();
    const oy = l.top - c.top;
    const vMin = -oy - 220, vMax = -oy + H + 220; // simulate only what's on (or near) the screen

    const y = scrollY, v = Math.abs(y - ultimoY) / Math.max(1, dt); ultimoY = y;
    velScroll += (v - velScroll) * 0.12 * f;
    const espalhar = Math.min(velScroll * 0.22, 0.75), raio = 90;

    // Mouse in layer coordinates (recomputed every frame so scrolling keeps it right).
    const mx = cliX - l.left, my = cliY - l.top;
    const cursorAtivo = mouseDentro || t < toqueAte;

    // Always a slow sway; the cursor adds a turn toward it.
    let alvoGiro = Math.sin(t / 3400) * 0.12;
    if (mouseDentro) alvoGiro = alvoGiro * 0.4 + clamp((mx - cx) / (W * 0.45), -1, 1) * 0.3;
    giro += (alvoGiro - giro) * 0.05 * f;
    const cosA = Math.cos(giro), sinA = Math.sin(giro);
    const D = sw * 4;

    // Light sweep: a band travels up the screen every ~5.5 s.
    const ciclo = ((t - inicio - 2600) % 5500 + 5500) % 5500;
    const faixaAtiva = t - inicio > 2600 && ciclo < 2600;
    const faixaY = H + 60 - (ciclo / 2600) * (H + 120); // canvas y
    const LB = 70;

    const R = toque ? 80 : 120, R2 = R * R;
    for (let j = ondas.length - 1; j >= 0; j--) if (t - ondas[j].t0 > 1200) ondas.splice(j, 1);
    const amort = Math.pow(0.82, f);
    const cedo = t - inicio < 1500;

    for (let i = 0; i < N; i++) {
      const hyL = casaY(i);
      if (hyL < vMin || hyL > vMax) continue;
      if (chegada[i] === Infinity) {
        // First time on screen: assemble from the cloud, lower dots first on first load.
        const sy = clamp((hyL + oy) / H, 0, 1);
        chegada[i] = t + (cedo ? (1 - sy) * 900 : 0) + Math.random() * 350;
      }
      let tx, ty;
      if (t < chegada[i]) {
        tx = casaX(i) + nuvemX[i] * 110 + Math.sin(t * 0.0011 + fase[i]) * 10;
        ty = hyL + nuvemY[i] * 110 + 80 + Math.cos(t * 0.0009 + fase[i]) * 8;
      } else {
        const x0 = hx[i], z0 = hz[i];
        const xr = x0 * cosA + z0 * sinA;
        const zr = -x0 * sinA + z0 * cosA;
        tx = cx + xr * (D / (D - zr)) * escala;
        ty = hyL;
        if (espalhar > 0.002) { tx += dirX[i] * espalhar * raio; ty += dirY[i] * espalhar * raio; }
        // Gentle shimmer, plus a small outward push where the light band passes.
        tx += Math.sin(t * 0.0016 + fase[i]) * 0.7;
        ty += Math.cos(t * 0.0013 + fase[i]) * 0.7;
        if (faixaAtiva) {
          const dB = Math.abs(hyL + oy - faixaY);
          if (dB < LB * 0.55) tx += Math.sign(hx[i] || 1) * (1 - dB / (LB * 0.55)) * 4;
        }
      }
      let ax = (tx - px[i]) * k[i], ay = (ty - py[i]) * k[i];

      if (cursorAtivo) {
        const dx = px[i] - mx, dy = py[i] - my, d2 = dx * dx + dy * dy;
        if (d2 < R2 && d2 > 0.01) {
          const d = Math.sqrt(d2), q = 1 - d / R, F = q * q * 6;
          ax += (dx / d) * F - (dy / d) * F * 0.7;
          ay += (dy / d) * F + (dx / d) * F * 0.7;
        }
      }
      for (let j = 0; j < ondas.length; j++) {
        const o = ondas[j], idade = t - o.t0, rr = idade * 0.75, vida = 1 - idade / 1200;
        const dx = px[i] - o.x, dy = py[i] - o.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        const faixa = 1 - Math.abs(d - rr) / 38;
        if (faixa > 0) { const F = faixa * vida * 7; ax += (dx / d) * F; ay += (dy / d) * F; }
      }
      vx[i] = (vx[i] + ax * f) * amort;
      vy[i] = (vy[i] + ay * f) * amort;
      px[i] += vx[i] * f;
      py[i] += vy[i] * f;
    }

    // Draw
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Dust: rises slowly, sways, wraps.
    for (let j = 0; j < NP; j++) {
      poY[j] -= poV[j] * dt;
      if (poY[j] < -10) { poY[j] = H + 10; poX[j] = cx + gauss() * W * 0.22; }
      const x = poX[j] + Math.sin(t * 0.0006 + poF[j]) * 18, yy = poY[j];
      if (cursorAtivo) { const dx = x - mx, dy = yy - (my + oy), d2 = dx * dx + dy * dy; if (d2 < R2 * 1.6) { const d = Math.sqrt(d2) || 1; poX[j] += (dx / d) * 1.2 * f; } }
      ctx.globalAlpha = poA[j] * (0.6 + 0.4 * Math.sin(t * 0.002 + poF[j]));
      ctx.fillStyle = poCor[j & 3];
      ctx.fillRect(x, yy, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;

    // Dot size follows the spacing (phones get fewer, slightly bigger dots).
    const tam = clamp(escala * Math.sqrt(nTotal / N) * 0.85, 1.1, 6), meio = tam / 2;
    const yMin = -oy - tam, yMax = -oy + H + tam;
    ctx.setTransform(dpr, 0, 0, dpr, 0, oy * dpr);
    for (let g = 0; g < grupos.length; g++) {
      const gr = grupos[g];
      ctx.fillStyle = gr.cor;
      const idx = gr.idx;
      for (let n = 0; n < idx.length; n++) {
        const i = idx[n];
        if (py[i] < yMin || py[i] > yMax || chegada[i] === Infinity) continue;
        ctx.fillRect(px[i] - meio, py[i] - meio, tam, tam);
      }
    }

    // Light band: cyan glints on the dots it passes through.
    if (faixaAtiva) {
      ctx.fillStyle = "#22CFF4";
      for (let i = 0; i < N; i++) {
        if (t < chegada[i]) continue;
        const dB = Math.abs(py[i] + oy - faixaY);
        if (dB < LB) {
          const q = 1 - dB / LB;
          ctx.globalAlpha = q * q * 0.55;
          ctx.fillRect(px[i] - meio, py[i] - meio, tam, tam);
        }
      }
      ctx.globalAlpha = 1;
    }
    pedir();
  }
  const pedir = () => { if (!raf && visivel) raf = requestAnimationFrame(quadro); };

  const interativo = "a, button, input, textarea, select, label, summary, [tabindex]";

  async function iniciar() {
    let raw = dadosProntos();
    if (!raw) {
      try {
        const img = new Image();
        img.src = foto.currentSrc || foto.src;
        await img.decode();
        raw = amostrarImagem(img);
      } catch (e) {
        console.info("Particle portrait unavailable, showing the still image.", e);
        return;
      }
    }
    if (!raw || !raw.length) return;
    criar(preparar(raw));
    medir();
    document.documentElement.classList.add("particulas-ativas");
    inicio = performance.now();

    const dentro = (x, y) => {
      const c = canvas.getBoundingClientRect(), l = camada.getBoundingClientRect();
      return x >= c.left && x <= c.right && y >= Math.max(c.top, l.top) && y <= Math.min(c.bottom, l.bottom);
    };
    addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      cliX = e.clientX; cliY = e.clientY;
      mouseDentro = dentro(cliX, cliY);
    }, { passive: true });
    document.addEventListener("pointerleave", () => { mouseDentro = false; });
    addEventListener("scroll", () => { if (mouseDentro || cliX > -1e3) mouseDentro = dentro(cliX, cliY); }, { passive: true });
    document.addEventListener("pointerdown", (e) => {
      if (e.target.closest(interativo) || !dentro(e.clientX, e.clientY)) return;
      const l = camada.getBoundingClientRect();
      const x = e.clientX - l.left, y = e.clientY - l.top;
      ondas.push({ x, y, t0: performance.now() });
      if (e.pointerType !== "mouse") { cliX = e.clientX; cliY = e.clientY; toqueAte = performance.now() + 700; }
    });

    let tR = 0;
    const remedir = () => { clearTimeout(tR); tR = setTimeout(medir, 120); };
    addEventListener("resize", remedir);
    // Section heights change as fonts load and text reveals settle; keep the figure sized to them.
    if ("ResizeObserver" in window) new ResizeObserver(remedir).observe(camada);

    let naTela = true;
    const atualizar = () => { visivel = naTela && !document.hidden; ultimo = 0; pedir(); };
    new IntersectionObserver(([e]) => { naTela = e.isIntersecting; atualizar(); }).observe(camada);
    document.addEventListener("visibilitychange", atualizar);
    pedir();
  }

  // The still image only needs to be laid out (for sizing), not decoded, when baked data exists.
  if (window.PARTICULAS_DADOS || (foto.complete && foto.naturalWidth)) iniciar();
  else foto.addEventListener("load", iniciar, { once: true });
})();
