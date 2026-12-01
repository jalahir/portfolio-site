/*  Project gallery strip
    - Thumbnails drift sideways in a loop; sweeping the mouse pushes the strip that way.
    - Press and hold, then drag, to move the strip either way (mouse, pen or touch).
    - Resting on a thumbnail pauses the strip and opens a large preview (video if provided).
    - A quick sweep, leaving the strip, or scrolling the page closes it. Touch: tap to open.
    - Keyboard: Tab/arrow keys move between projects; focus opens the preview; Esc closes.  */
(() => {
  "use strict";
  const S = window.SITE || {};
  const raiz = document.querySelector("[data-galeria]");
  if (!raiz) return;
  const janela = raiz.querySelector(".galeria-janela");
  const trilho = raiz.querySelector(".galeria-trilho");
  const preview = raiz.querySelector(".galeria-preview");
  const pMidia = preview.querySelector(".galeria-preview-midia");
  const pTipo = preview.querySelector(".projeto-tipo");
  const pTitulo = preview.querySelector(".galeria-preview-titulo");
  const pResumo = preview.querySelector(".galeria-preview-resumo");
  const estatico = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const reais = (Array.isArray(S.projects) ? S.projects : []).filter((p) => p && p.title);
  const itens = reais.length ? reais : Array.from({ length: 6 }, (_, i) => ({
    title: "Project name", type: "Project type",
    summary: "One or two sentences on what you made and who it was for.", pendente: true, _n: i,
  }));

  /* Build tiles (a second, hidden copy makes the loop seamless) */
  const criarTile = (item, i, copia) => {
    const li = document.createElement("li");
    if (copia) li.setAttribute("aria-hidden", "true");
    const b = document.createElement(item.url && !item.pendente ? "a" : "button");
    if (b.tagName === "A") { b.href = item.url; b.target = "_blank"; b.rel = "noopener"; } else b.type = "button";
    b.className = "tile" + (item.pendente ? " tile--pendente" : "");
    b.dataset.i = String(i);
    b.draggable = false;
    if (copia) b.tabIndex = -1;
    const capa = document.createElement("span");
    capa.className = "tile-capa";
    capa.style.setProperty("--i", String(i % 8));
    if (item.image) {
      const img = document.createElement("img");
      img.src = item.image; img.alt = ""; img.draggable = false; img.loading = "lazy"; img.decoding = "async";
      capa.append(img);
    } else {
      const s = document.createElement("span");
      s.className = "capa--" + "abc"[i % 3];
      capa.append(s);
    }
    const texto = document.createElement("span");
    texto.className = "tile-texto";
    texto.innerHTML = `<span class="projeto-tipo"></span><span class="tile-titulo"></span><span class="sr"></span>`;
    texto.children[0].textContent = item.type || "";
    texto.children[1].textContent = item.title;
    texto.children[2].textContent = item.summary ? `. ${item.summary}` : "";
    b.append(capa, texto);
    li.append(b);
    return li;
  };
  itens.forEach((it, i) => trilho.append(criarTile(it, i, false)));
  // Short lists need extra copies so the loop still fills wide screens.
  const copias = Math.max(1, Math.ceil(12 / itens.length) - 1);
  if (!estatico) for (let c = 0; c < copias; c++) itens.forEach((it, i) => trilho.append(criarTile(it, i, true)));
  const tilesReais = [...trilho.querySelectorAll("li:not([aria-hidden]) .tile")];

  /* Reveal (wipe-up) when the strip scrolls into view */
  new IntersectionObserver((es, io) => es.forEach((e) => {
    if (e.isIntersecting) { raiz.classList.add("visto"); io.disconnect(); }
  }), { threshold: 0.2 }).observe(raiz);

  /* Preview */
  let aberto = null, yAbertura = 0, video = null;
  function abrir(tile) {
    const item = itens[Number(tile.dataset.i)];
    if (aberto === tile) return;
    aberto = tile;
    pausado = true;
    yAbertura = scrollY;
    pMidia.textContent = "";
    if (video) { video.pause(); video = null; }
    if (item.video) {
      video = document.createElement("video");
      Object.assign(video, { src: item.video, muted: true, loop: true, playsInline: true, autoplay: true });
      if (item.image) video.poster = item.image;
      pMidia.append(video);
      video.play().catch(() => {});
    } else if (item.image) {
      const img = document.createElement("img"); img.src = item.image; img.alt = "";
      pMidia.append(img);
    } else {
      const v = document.createElement("div");
      v.className = "preview-vazio capa--" + "abc"[Number(tile.dataset.i) % 3];
      v.textContent = item.pendente ? "Project preview" : "";
      pMidia.append(v);
    }
    pTipo.textContent = item.type || "";
    pTitulo.textContent = item.title;
    pResumo.textContent = item.summary || "";
    // Grow out of the hovered thumbnail, clamped inside the strip.
    const rr = raiz.getBoundingClientRect(), tr = tile.getBoundingClientRect();
    const largura = preview.offsetWidth || Math.min(640, innerWidth * 0.88);
    const meio = clamp(tr.left + tr.width / 2 - rr.left, largura / 2 + 8, rr.width - largura / 2 - 8);
    preview.style.left = `${meio}px`;
    preview.style.top = `${tr.top + tr.height / 2 - rr.top}px`;
    preview.classList.add("aberto");
  }
  function fechar() {
    if (!aberto) return;
    aberto = null;
    preview.classList.remove("aberto");
    if (video) { video.pause(); }
    if (!raiz.contains(document.activeElement)) pausado = false;
    clearTimeout(tRepouso);
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* Motion */
  let x = 0, dir = -1, momento = 0, pausado = false, visivel = true, metade = 0, ultimo = 0, raf = 0;
  const VEL = 0.035; // px per ms
  const medir = () => {
    const segunda = trilho.querySelector("li[aria-hidden]");
    metade = segunda ? segunda.offsetLeft - trilho.firstElementChild.offsetLeft : 0;
  };
  function quadro(t) {
    raf = 0;
    if (!visivel) return;
    const dt = Math.min(48, ultimo ? t - ultimo : 16.7); ultimo = t;
    const f = dt / 16.7;
    if (!pausado && !arrasto) x += dir * VEL * dt + momento * f;
    momento *= Math.pow(0.92, f);
    if (metade > 0) { while (x <= -metade) x += metade; while (x > 0) x -= metade; }
    trilho.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
    raf = requestAnimationFrame(quadro);
  }
  const pedir = () => { if (!raf && visivel && !estatico) raf = requestAnimationFrame(quadro); };

  if (estatico) {
    raiz.classList.add("galeria--estatica");
  } else {
    medir();
    addEventListener("resize", medir);
    addEventListener("load", medir);
    new IntersectionObserver(([e]) => { visivel = e.isIntersecting; ultimo = 0; pedir(); }).observe(raiz);
    document.addEventListener("visibilitychange", () => { visivel = !document.hidden; ultimo = 0; pedir(); });
    pedir();
  }

  /* Press and hold to drag. A press that barely moves is still a click. */
  const LIMIAR = 6; // px before a press becomes a drag
  let arrasto = null, pressao = null, ignorarClique = false, aposArrasto = false;
  const mover = (dx) => {
    if (estatico) janela.scrollLeft -= dx;
    else x += dx; // drawn and wrapped in quadro()
  };
  janela.addEventListener("dragstart", (e) => e.preventDefault());
  // Pressing with the mouse must not focus a card, since focus opens its preview.
  janela.addEventListener("mousedown", (e) => { if (e.button === 0) e.preventDefault(); });
  janela.addEventListener("pointerdown", (e) => {
    ignorarClique = false;
    if (!e.isPrimary || e.button !== 0) return;
    if (e.pointerType === "touch") return; // handled by the touch events below
    clearTimeout(tRepouso);
    momento = 0;
    pressao = { id: e.pointerId, inicio: e.clientX, x: e.clientX, t: e.timeStamp, v: 0 };
  });
  janela.addEventListener("pointermove", (e) => {
    if (!pressao || e.pointerId !== pressao.id) return;
    if (!arrasto) {
      if (Math.abs(e.clientX - pressao.inicio) < LIMIAR) return;
      arrasto = pressao;
      janela.setPointerCapture(e.pointerId);
      if (raiz.contains(document.activeElement)) document.activeElement.blur();
      fechar();
      pausado = false;
      raiz.classList.add("arrastando");
    }
    const dx = e.clientX - arrasto.x, dt = Math.max(1, e.timeStamp - arrasto.t);
    mover(dx);
    arrasto.v = arrasto.v * 0.6 + (dx / dt) * 0.4;
    arrasto.x = e.clientX; arrasto.t = e.timeStamp;
  });
  const soltar = (e) => {
    if (!pressao || e.pointerId !== pressao.id) return;
    const a = arrasto;
    pressao = arrasto = null;
    if (!a) return;
    raiz.classList.remove("arrastando");
    ignorarClique = e.type === "pointerup";
    aposArrasto = e.pointerType === "mouse";
    // Glide on from the release speed; holding still first means no glide.
    if (!estatico && e.type === "pointerup" && e.timeStamp - a.t < 80) {
      momento = clamp(a.v * 16.7, -28, 28);
      if (Math.abs(a.v) > 0.05) dir = a.v > 0 ? 1 : -1;
    }
  };
  /* Touch has its own path: phones cancel pointer events for long presses and scrolling. */
  let toque = null, tocando = false;
  const acharToque = (lista) => [...lista].find((t) => toque && t.identifier === toque.id);
  const fimToque = (solto) => {
    const t = toque;
    toque = null; tocando = false;
    if (!t || !t.ativo) return;
    raiz.classList.remove("arrastando");
    arrasto = null;
    ignorarClique = solto;
    if (solto && performance.now() - t.t < 80) {
      momento = clamp(t.v * 16.7, -28, 28);
      if (Math.abs(t.v) > 0.05) dir = t.v > 0 ? 1 : -1;
    }
  };
  janela.addEventListener("touchstart", (e) => {
    ignorarClique = false;
    if (e.touches.length > 1) { fimToque(false); return; } // leave pinch zoom alone
    tocando = true;
    if (estatico) return; // native scrolling
    const p = e.touches[0];
    momento = 0;
    toque = { id: p.identifier, x0: p.clientX, y0: p.clientY, x: p.clientX, t: performance.now(), v: 0, ativo: false };
  }, { passive: true });
  janela.addEventListener("touchmove", (e) => {
    const p = acharToque(e.touches);
    if (!p) return;
    if (!toque.ativo) {
      const ax = Math.abs(p.clientX - toque.x0), ay = Math.abs(p.clientY - toque.y0);
      if (Math.max(ax, ay) < LIMIAR) return;
      if (ay > ax) { toque = null; return; } // vertical: the page scrolls
      toque.ativo = true;
      arrasto = toque; // pauses the drift
      if (raiz.contains(document.activeElement)) document.activeElement.blur();
      fechar();
      pausado = false;
      raiz.classList.add("arrastando");
    }
    if (e.cancelable) e.preventDefault();
    const agora = performance.now(), dx = p.clientX - toque.x, dt = Math.max(1, agora - toque.t);
    mover(dx);
    toque.v = toque.v * 0.6 + (dx / dt) * 0.4;
    toque.x = p.clientX; toque.t = agora;
  }, { passive: false });
  addEventListener("touchend", (e) => { if (!e.touches.length || (toque && !acharToque(e.touches))) fimToque(true); });
  addEventListener("touchcancel", () => fimToque(false));
  // A long press must not open the link menu and end the drag. Right-click still works.
  janela.addEventListener("contextmenu", (e) => { if (tocando || e.pointerType === "touch") e.preventDefault(); });

  addEventListener("pointerup", soltar);
  addEventListener("pointercancel", soltar);
  // Runs before the card's own handler, so a drag never opens a link or preview.
  janela.addEventListener("click", (e) => {
    if (!ignorarClique) return;
    ignorarClique = false;
    if (!e.detail) return; // keyboard activation
    e.preventDefault(); e.stopPropagation();
  }, true);

  /* Mouse: sweep pushes the strip; rest opens the preview */
  let tRepouso = 0, ultimoMov = 0;
  janela.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || pressao) return;
    const agora = performance.now();
    const dt = Math.max(1, agora - (ultimoMov || agora - 16)); ultimoMov = agora;
    const velocidade = Math.abs(e.movementX) / dt; // px/ms
    // After a drag the strip stays where it was put until the mouse leaves it.
    if (!estatico && !aposArrasto && Math.abs(e.movementX) > 1) {
      momento = clamp(momento + e.movementX * 0.22, -28, 28);
      dir = e.movementX > 0 ? 1 : -1;
    }
    if (velocidade > 1.1) { fechar(); pausado = false; }
    clearTimeout(tRepouso);
    const tile = e.target.closest(".tile");
    if (!tile) return;
    if (aberto && aberto !== tile && velocidade < 0.5) { abrir(tile); return; }
    tRepouso = setTimeout(() => abrir(tile), 280);
  });
  janela.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "mouse") return;
    aposArrasto = false;
    clearTimeout(tRepouso); fechar(); pausado = false;
  });

  /* Touch: tap opens; tap the same project again to follow its link */
  trilho.addEventListener("click", (e) => {
    const tile = e.target.closest(".tile");
    if (!tile) return;
    const porToque = e.pointerType ? e.pointerType !== "mouse" : matchMedia("(hover: none)").matches;
    if (porToque) {
      if (aberto === tile && tile.tagName === "A") return; // second tap: follow link
      e.preventDefault();
      abrir(tile);
    }
  });
  document.addEventListener("pointerdown", (e) => {
    if (aberto && e.pointerType !== "mouse" && !e.target.closest(".tile")) { fechar(); pausado = false; }
  });
  addEventListener("scroll", () => {
    if (aberto && Math.abs(scrollY - yAbertura) > 24 && !raiz.contains(document.activeElement)) { fechar(); pausado = false; }
  }, { passive: true });

  /* Keyboard */
  raiz.addEventListener("focusin", (e) => {
    const tile = e.target.closest(".tile");
    if (!tile) return;
    pausado = true;
    // Bring the focused tile fully into view.
    const jr = janela.getBoundingClientRect(), tr = tile.getBoundingClientRect();
    if (!estatico) {
      if (tr.left < jr.left + 16) x += jr.left + 16 - tr.left;
      else if (tr.right > jr.right - 16) x -= tr.right - (jr.right - 16);
      if (x > 0) x = Math.min(x, 0);
      trilho.style.transform = `translate3d(${x}px,0,0)`;
    }
    requestAnimationFrame(() => abrir(tile));
  });
  raiz.addEventListener("focusout", (e) => {
    if (!raiz.contains(e.relatedTarget)) { fechar(); pausado = false; }
  });
  raiz.addEventListener("keydown", (e) => {
    const atual = tilesReais.indexOf(document.activeElement);
    if (e.key === "Escape") { fechar(); return; }
    if (atual < 0) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const prox = tilesReais[(atual + (e.key === "ArrowRight" ? 1 : -1) + tilesReais.length) % tilesReais.length];
      prox.focus();
    }
  });
})();
