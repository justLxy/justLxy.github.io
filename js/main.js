/* ============================================================
   Xuanyi Lyu — homepage interactions
   - cinematic background-video switcher (crossfade)
   - mobile menu overlay
   - EN / 中 language toggle
   - fade-up reveals for lower sections
   ============================================================ */

(function () {
  "use strict";

  /* ---------- background video switcher ---------- */
  const videos = Array.from(document.querySelectorAll(".hero__video"));
  const switchBtns = Array.from(document.querySelectorAll(".hero__switch-btn"));
  const heroTheme = document.getElementById("heroTheme");
  const DARK_INDEX = 2; // "Deep Woods"
  const CROSSFADE = 1000;

  const AUTO_INTERVAL = 7000; // dwell time on each scene before auto-advancing
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let activeVideo = 0;
  let isTransitioning = false;
  let autoTimer = null;

  function setVideo(index) {
    if (index === activeVideo || isTransitioning || !videos.length) return;
    isTransitioning = true;

    videos.forEach((v, i) => v.classList.toggle("is-active", i === index));
    switchBtns.forEach((b, i) => b.classList.toggle("is-active", i === index));
    if (heroTheme) heroTheme.classList.toggle("is-dark", index === DARK_INDEX);

    activeVideo = index;
    setTimeout(() => { isTransitioning = false; }, CROSSFADE);
  }

  function stopAuto() {
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
  }
  function startAuto() {
    if (reduceMotion || videos.length < 2) return;
    stopAuto();
    autoTimer = setInterval(() => {
      setVideo((activeVideo + 1) % videos.length);
    }, AUTO_INTERVAL);
  }

  switchBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      setVideo(Number(btn.dataset.video));
      startAuto(); // reset the countdown after a manual pick
    });
  });

  // pause the carousel while the tab is hidden, resume on return
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopAuto();
    else startAuto();
  });

  startAuto();

  /* ---------- mobile menu ---------- */
  const burger = document.getElementById("burger");
  const hmenu = document.getElementById("hmenu");

  function closeMenu() {
    if (!hmenu) return;
    hmenu.classList.remove("is-open");
    burger.classList.remove("is-open");
    burger.setAttribute("aria-expanded", "false");
  }
  function toggleMenu() {
    if (!hmenu) return;
    const open = !hmenu.classList.contains("is-open");
    hmenu.classList.toggle("is-open", open);
    burger.classList.toggle("is-open", open);
    burger.setAttribute("aria-expanded", String(open));
  }
  if (burger) burger.addEventListener("click", toggleMenu);
  if (hmenu) {
    hmenu.querySelectorAll("a").forEach((a) => a.addEventListener("click", closeMenu));
    hmenu.querySelector(".hmenu__backdrop").addEventListener("click", closeMenu);
  }

  /* ---------- language toggle ---------- */
  const STORAGE_KEY = "lyu-lang";
  let lang = localStorage.getItem(STORAGE_KEY) || "en";

  function applyLang(next) {
    lang = next;
    document.documentElement.lang = next === "zh" ? "zh" : "en";
    document.querySelectorAll("[data-en]").forEach((el) => {
      const val = el.getAttribute("data-" + next);
      if (val !== null) el.innerHTML = val;
    });
    document.querySelectorAll("[data-placeholder-en]").forEach((el) => {
      const val = el.getAttribute("data-placeholder-" + next);
      if (val !== null) el.setAttribute("placeholder", val);
    });
    document.querySelectorAll("[data-lang]").forEach((span) => {
      span.classList.toggle("is-active", span.dataset.lang === next);
    });
    // switch fonts subtly for CJK legibility
    document.body.style.setProperty(
      "--sans",
      next === "zh"
        ? '"Jost", "PingFang SC", "Microsoft YaHei", sans-serif'
        : '"Jost", "Helvetica Neue", Arial, sans-serif'
    );
    localStorage.setItem(STORAGE_KEY, next);
  }

  function toggleLang() {
    applyLang(lang === "en" ? "zh" : "en");
  }
  const langToggle = document.getElementById("langToggle");
  const langToggleMobile = document.getElementById("langToggleMobile");
  if (langToggle) langToggle.addEventListener("click", toggleLang);
  if (langToggleMobile) langToggleMobile.addEventListener("click", toggleLang);
  applyLang(lang);

  /* ---------- fade-up reveals ---------- */
  const faders = document.querySelectorAll(
    ".about__head, .about__body, .edu__item, .about__label, .edu__label, .pub__label, .pub__item"
  );
  faders.forEach((el) => el.classList.add("fade-up"));

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px" }
    );
    faders.forEach((el) => io.observe(el));
  } else {
    faders.forEach((el) => el.classList.add("is-in"));
  }

  /* ---------- encrypted resume unlock ---------- */
  const RESUME_URL = "resume.enc";
  const RESUME_FILENAME = "Xuanyi_Lyu_Resume.pdf";
  const PBKDF2_ITERATIONS = 600000;
  const MAGIC = "LXY1";

  const resumeModal = document.getElementById("resumeModal");
  const resumeForm = document.getElementById("resumeForm");
  const resumeInput = document.getElementById("resumeInput");
  const resumeError = document.getElementById("resumeError");
  const resumeSubmit = document.getElementById("resumeSubmit");
  const resumeTriggers = document.querySelectorAll("[data-resume-trigger]");
  const resumeClosers = document.querySelectorAll("[data-resume-close]");

  const RESUME_MSG = {
    en: {
      empty: "Please enter my Chinese name first.",
      wrong: "Incorrect name. Please enter my real Chinese name.",
      unsupported: "Browser encryption API unavailable. Please request via email.",
      fetchErr: "Unable to load the résumé file. Please try again later.",
      idle: "Unlock & Download",
      busy: "Verifying..."
    },
    zh: {
      empty: "请先输入我的真实中文姓名。",
      wrong: "姓名不正确，请输入我的真实中文姓名。",
      unsupported: "当前浏览器环境不支持本地解密，请通过邮箱联系获取。",
      fetchErr: "简历文件加载失败，请稍后重试。",
      idle: "验证并下载",
      busy: "正在验证..."
    }
  };

  function msg(key) {
    return (RESUME_MSG[lang] || RESUME_MSG.en)[key];
  }

  function openResumeModal() {
    if (!resumeModal) return;
    closeMenu();
    resumeError.textContent = "";
    resumeInput.value = "";
    resumeModal.hidden = false;
    document.body.style.overflow = "hidden";
    setTimeout(() => resumeInput.focus(), 30);
  }

  function closeResumeModal() {
    if (!resumeModal || resumeModal.hidden) return;
    resumeModal.hidden = true;
    document.body.style.overflow = "";
    resumeError.textContent = "";
  }

  resumeTriggers.forEach((btn) => btn.addEventListener("click", openResumeModal));
  resumeClosers.forEach((el) => el.addEventListener("click", closeResumeModal));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeResumeModal();
  });

  async function decryptResume(passphrase) {
    if (!window.crypto || !window.crypto.subtle) {
      throw new Error("UNSUPPORTED");
    }
    const res = await fetch(RESUME_URL, { cache: "no-store" });
    if (!res.ok) throw new Error("FETCH_ERROR");

    const buf = new Uint8Array(await res.arrayBuffer());
    const header = String.fromCharCode(buf[0], buf[1], buf[2], buf[3]);
    if (header !== MAGIC || buf.length < 4 + 16 + 12 + 16) {
      throw new Error("FETCH_ERROR");
    }

    const salt = buf.slice(4, 20);
    const iv = buf.slice(20, 32);
    const ciphertext = buf.slice(32);

    const enc = new TextEncoder();
    const baseKey = await window.crypto.subtle.importKey(
      "raw",
      enc.encode(passphrase),
      "PBKDF2",
      false,
      ["deriveKey"]
    );
    const aesKey = await window.crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
      baseKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"]
    );

    try {
      return await window.crypto.subtle.decrypt(
        { name: "AES-GCM", iv },
        aesKey,
        ciphertext
      );
    } catch {
      throw new Error("WRONG_PASSPHRASE");
    }
  }

  if (resumeForm) {
    resumeForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const raw = resumeInput.value.trim().normalize("NFC");
      if (!raw) {
        resumeError.textContent = msg("empty");
        resumeInput.focus();
        return;
      }

      resumeError.textContent = "";
      resumeSubmit.disabled = true;
      resumeSubmit.textContent = msg("busy");

      try {
        const plain = await decryptResume(raw);
        const blob = new Blob([plain], { type: "application/pdf" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = RESUME_FILENAME;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        closeResumeModal();
      } catch (err) {
        if (err.message === "WRONG_PASSPHRASE") {
          resumeError.textContent = msg("wrong");
          resumeInput.select();
        } else if (err.message === "UNSUPPORTED") {
          resumeError.textContent = msg("unsupported");
        } else {
          resumeError.textContent = msg("fetchErr");
        }
      } finally {
        resumeSubmit.disabled = false;
        resumeSubmit.textContent = msg("idle");
      }
    });
  }
})();
