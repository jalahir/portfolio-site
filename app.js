(() => {
  "use strict";
  const S = window.SITE || {};
  const reduzido = matchMedia("(prefers-reduced-motion: reduce)");

  /* ── Mobile menu ─────────────────────────────────────── */
  const menuBtn = document.querySelector(".menu-btn");
  const nav = document.getElementById("nav");
  const fecharMenu = (devolverFoco) => {
    nav.classList.remove("aberto");
    menuBtn.setAttribute("aria-expanded", "false");
    if (devolverFoco) menuBtn.focus();
  };
  menuBtn.addEventListener("click", () => {
    const abrir = menuBtn.getAttribute("aria-expanded") !== "true";
    nav.classList.toggle("aberto", abrir);
    menuBtn.setAttribute("aria-expanded", String(abrir));
    if (abrir) nav.querySelector("a").focus();
  });
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) fecharMenu(false); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav.classList.contains("aberto")) fecharMenu(true);
  });
  matchMedia("(min-width: 721px)").addEventListener("change", (m) => { if (m.matches) fecharMenu(false); });

  /* ── Split headings into letters (screen readers get the plain text) ── */
  document.querySelectorAll("[data-letras]").forEach((el) => {
    const texto = el.textContent.trim().replace(/\s+/g, " ");
    el.textContent = "";
    const leitor = document.createElement("span");
    leitor.className = "sr"; leitor.textContent = texto;
    const visual = document.createElement("span");
    visual.setAttribute("aria-hidden", "true");
    let i = 0;
    texto.split(" ").forEach((palavra, wi, todas) => {
      const w = document.createElement("span");
      w.className = "palavra";
      for (const ch of palavra) {
        const l = document.createElement("span");
        l.className = "letra"; l.textContent = ch; l.style.setProperty("--i", i++);
        w.append(l);
      }
      visual.append(w);
      if (wi < todas.length - 1) visual.append(" ");
    });
    el.append(leitor, visual);
    el.classList.add("pronto");
  });

  /* ── Split paragraphs into words, grouped by rendered line ── */
  const blocosLinhas = [...document.querySelectorAll("[data-linhas]")];
  blocosLinhas.forEach((el) => {
    const nos = [...el.childNodes];
    el.textContent = "";
    nos.forEach((n) => {
      if (n.nodeType === Node.TEXT_NODE) {
        n.textContent.split(/(\s+)/).forEach((parte) => {
          if (!parte) return;
          if (/^\s+$/.test(parte)) { el.append(" "); return; }
          const w = document.createElement("span");
          w.className = "w"; w.textContent = parte;
          el.append(w);
        });
      } else if (n.nodeType === Node.ELEMENT_NODE) {
        n.classList.add("w"); // keep inline elements (e.g. the gradient phrase) as one unit
        el.append(n);
      }
    });
    el.classList.add("pronto");
  });
  const marcarLinhas = () => blocosLinhas.forEach((el) => {
    let topo = null, linha = -1;
    el.querySelectorAll(":scope > .w").forEach((w) => {
      const t = w.offsetTop;
      if (topo === null || Math.abs(t - topo) > 4) { linha++; topo = t; }
      w.style.setProperty("--l", linha);
    });
  });
  marcarLinhas();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(marcarLinhas);
  let tRedim = 0;
  addEventListener("resize", () => { clearTimeout(tRedim); tRedim = setTimeout(marcarLinhas, 150); });

  /* ── Reveal on scroll ────────────────────────────────── */
  const alvos = document.querySelectorAll(".revelar, [data-letras], [data-linhas], .divisor");
  if ("IntersectionObserver" in window && !reduzido.matches) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("visto"); io.unobserve(e.target); }
    }), { threshold: 0.15, rootMargin: "0px 0px -40px 0px" });
    alvos.forEach((el) => io.observe(el));
  } else {
    alvos.forEach((el) => el.classList.add("visto"));
  }
  document.querySelectorAll("[data-ano]").forEach((el) => (el.textContent = new Date().getFullYear()));

  /* ── Contact links (hidden until configured) ─────────── */
  const num = String(S.whatsapp?.numero || "").replace(/\D/g, "");
  const whatsHref = num.length >= 10
    ? `https://wa.me/${num}?text=${encodeURIComponent(S.whatsapp.mensagem || "")}` : "";
  if (whatsHref) document.querySelectorAll("[data-whats]").forEach((a) => { a.href = whatsHref; a.hidden = false; });

  const email = String(S.contato?.email || "").trim();
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const lista = document.querySelector("[data-links-grandes]");
  const links = [];
  if (emailOk) links.push({ label: "Email", href: `mailto:${email}` });
  if (whatsHref) links.push({ label: "WhatsApp", href: whatsHref, externo: true });
  if (S.resume) links.push({ label: "Résumé", href: S.resume, baixar: true });
  (Array.isArray(S.social) ? S.social : []).forEach((s) => {
    if (s && s.url) links.push({ label: s.label || s.url, href: s.url, externo: true });
  });
  links.forEach((l) => {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = l.href; a.textContent = l.label;
    if (l.externo) { a.target = "_blank"; a.rel = "noopener"; }
    if (l.baixar) a.setAttribute("download", "");
    li.append(a); lista.append(li);
  });
  lista.hidden = !links.length;

  /* ── Contact form → email ────────────────────────────── */
  const form = document.querySelector(".form");
  if (form) {
    const status = form.querySelector(".form-status");
    const botao = form.querySelector("button[type=submit]");
    const ligado = emailOk || Boolean(S.contato?.web3formsChave);
    const avisar = (txt, tipo) => { status.textContent = txt; status.className = `form-status ${tipo || ""}`; };

    if (!ligado) {
      botao.disabled = true;
      avisar("The contact form isn't connected yet.");
    }

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if (!ligado) return;
      if (form.elements._honey.value) return; // bot
      let valido = true, primeiro = null;
      form.querySelectorAll("[required]").forEach((c) => {
        const ok = c.type === "email" ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.value.trim()) : c.value.trim().length > 1;
        c.closest(".campo").classList.toggle("erro", !ok);
        c.setAttribute("aria-invalid", String(!ok));
        if (!ok && !primeiro) primeiro = c;
        if (!ok) valido = false;
      });
      if (!valido) { primeiro.focus(); return avisar("Please check the highlighted fields.", "falha"); }

      const dados = Object.fromEntries(new FormData(form));
      delete dados._honey;
      const assunto = S.contato.assunto || "New message from your portfolio site";
      let url, corpo;
      if (S.contato.web3formsChave) {
        url = "https://api.web3forms.com/submit";
        corpo = { access_key: S.contato.web3formsChave, subject: assunto, from_name: S.nome, ...dados };
      } else {
        url = `https://formsubmit.co/ajax/${encodeURIComponent(email)}`;
        corpo = { _subject: assunto, _template: "table", _captcha: "false", ...dados };
      }

      botao.disabled = true;
      avisar("Sending…");
      try {
        const r = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(corpo),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || j.success === false || j.success === "false") throw new Error(j.message || r.status);
        form.reset();
        avisar("Thanks, your message was sent. I'll reply by email.", "ok");
      } catch (e) {
        console.warn("Form submission failed:", e);
        avisar(whatsHref ? "Sorry, it couldn't be sent right now. Please try WhatsApp instead." : "Sorry, it couldn't be sent right now. Please try again later.", "falha");
      } finally {
        botao.disabled = false;
      }
    });
  }
})();
