// =====================================================
// 금촌교회 청년부 · 온라인 주보 (보는 페이지)
// 내용은 관리자 페이지(admin.html)에서 수정합니다.
// =====================================================
(function () {
  const CFG = window.BULLETIN_CONFIG || {};
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s ?? "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#039;");
  const safeUrl = (u) => {
    const s = String(u || "").trim();
    return /^(https?:|mailto:|tel:|#)/i.test(s) ? s : "";
  };

  const ICON = {
    arrow: '<svg viewBox="0 0 24 24"><path d="M5 12h14m-5-5 5 5-5 5"/></svg>',
    chevron: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
    zoom: '<svg viewBox="0 0 24 24"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>',
    list: '<svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5m0-13c2-1.5 5-2 8-1.5v13c-3-.5-6 0-8 1.5m0-13v13"/></svg>',
    music: '<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm11-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"/></svg>',
    mega: '<svg viewBox="0 0 24 24"><path d="M4 9v6h3l6 4V5L7 9zm13-1a5 5 0 0 1 0 8"/></svg>',
    hands: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10Z"/></svg>',
    archive: '<svg viewBox="0 0 24 24"><path d="M4 7h16v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zm-1-3h18v3H3zm7 7h4"/></svg>',
  };
  const LINK_LABEL = {
    sermon: "말씀 · 나눔 질문 보기",
    praise: "이번 주 찬양 악보 보기",
    news: "이번 주 청년부 소식 보기",
    prayer: "기도제목 보기",
  };

  const params = new URLSearchParams(location.search);
  const state = { row: null, isLatest: true, viewerImages: [] };

  // ---------- 로딩 ----------
  async function load() {
    if (CFG.CHURCH_NAME) {
      $("#brandName").textContent = CFG.CHURCH_NAME;
      $("#footName").textContent = "© " + CFG.CHURCH_NAME;
    }
    try {
      const preview = params.get("preview");
      const date = params.get("date");
      let row = null;
      if (preview) row = await Store.getById(preview);
      else if (date) row = await Store.getByDate(date);
      const latest = await Store.getLatestPublished();
      if (!row) row = latest;
      state.row = row;
      state.isLatest = !!(row && latest && row.id === latest.id);
      state.isPreview = !!preview;
    } catch (e) {
      console.error(e);
      state.error = e.message || String(e);
    }
    $("#loading").classList.add("is-hidden");
    renderAll();
    route();
  }

  function renderAll() {
    const row = state.row;
    if (!row) {
      $('[data-view="home"]').innerHTML = `
        <div class="pageHead"><p class="eyebrow">Bulletin</p><h1 class="pageTitle">${esc(CFG.SITE_TITLE || "온라인 주보")}</h1></div>
        <div class="empty">${state.error ? "주보를 불러오지 못했어요.<br>잠시 후 다시 열어주세요." : "아직 올라온 주보가 없어요."}</div>`;
      $$(".view").forEach((v) => { if (v.dataset.view !== "home") v.innerHTML = ""; });
      return;
    }
    const d = row.data;
    document.title = `${Store.formatKDate(row.service_date, false)} · ${CFG.CHURCH_NAME || ""} 주보`;
    renderHome(row, d);
    renderOrder(d);
    renderSermon(row, d);
    renderPraise(d);
    renderNews(d);
    renderPrayer(d);
    renderArchive();
  }

  // ---------- 홈 ----------
  function renderHome(row, d) {
    const s = d.sermon || {};
    const songCount = (d.songs || []).length;
    const newsCount = (d.news || []).length;
    const pinned = (d.news || []).filter((n) => n.pin).slice(0, 2);

    let notice = "";
    if (state.isPreview) {
      notice = `<div class="oldBanner">👀 미리보기 화면이에요 ${row.published ? "" : "(아직 비공개)"}<a href="./">실제 주보로</a></div>`;
    } else if (!state.isLatest) {
      notice = `<div class="oldBanner">지난 주보를 보고 있어요<a href="./">최신 주보 보기 →</a></div>`;
    }

    $('[data-view="home"]').innerHTML = `
      ${notice}
      <div class="hero">
        <div class="hero__date"><i></i>${esc(Store.formatKDate(row.service_date))}</div>
        ${d.theme ? `<p class="hero__theme">${esc(d.theme)}</p>` : `<p class="hero__theme">${esc(CFG.SITE_TITLE || "온라인 주보")}</p>`}
        <h1 class="hero__title">${s.title ? esc(s.title) : "이번 주 주보"}</h1>
        ${(s.ref || s.preacher) ? `<p class="hero__meta">${s.ref ? `<span>${esc(s.ref)}</span>` : ""}${s.preacher ? `<span>${esc(s.preacher)}</span>` : ""}</p>` : ""}
        <a class="hero__cta" href="#order">예배 순서 보기 ${ICON.arrow}</a>
      </div>

      ${d.welcome ? `<p class="welcome">${esc(d.welcome).replaceAll("\n", "<br>")}</p>` : ""}

      <div class="tiles">
        ${tile("order", ICON.list, "예배 순서", "순서 · 인도", "")}
        ${tile("sermon", ICON.book, "말씀", "본문 · 나눔 질문", "")}
        ${tile("praise", ICON.music, "찬양", "악보 크게 보기", songCount ? songCount + "곡" : "")}
        ${tile("news", ICON.mega, "청년부 소식", "공지 · 행사 · 모임", newsCount ? String(newsCount) : "")}
        ${(d.prayers || []).length ? tile("prayer", ICON.hands, "기도제목", "함께 기도해요", "", true) : ""}
        ${tile("archive", ICON.archive, "지난 주보", "날짜별로 다시 보기", "", true)}
      </div>

      ${pinned.length ? `
        <div class="homeSection">
          <div class="homeSection__head">
            <h2 class="homeSection__title">꼭 확인해 주세요</h2>
            <a class="more" href="#news">전체 보기</a>
          </div>
          <div class="stack">${pinned.map(newsCard).join("")}</div>
        </div>` : ""}
    `;
  }
  function tile(view, icon, title, desc, badge, gold) {
    return `<a class="tile ${gold ? "tile--gold" : ""}" href="#${view}">
      <span class="tile__icon">${icon}</span>
      ${badge ? `<span class="tile__badge">${esc(badge)}</span>` : ""}
      <span class="tile__title">${esc(title)}</span>
      <span class="tile__desc">${esc(desc)}</span>
    </a>`;
  }

  // ---------- 예배 순서 ----------
  function renderOrder(d) {
    const verses = d.sermon?.verses || [];
    const items = (d.order || []).map((it, i) => `
      <li class="tl">
        <span class="tl__num">${i + 1}</span>
        <div class="tl__card">
          <div class="tl__head">
            <h3 class="tl__title">${esc(it.title)}</h3>
            ${it.leader ? `<span class="chip">${esc(it.leader)}</span>` : ""}
          </div>
          ${it.desc ? `<p class="tl__desc">${esc(it.desc).replaceAll("\n", "<br>")}</p>` : ""}
          ${it.show_verses && verses.length ? `
            <details class="fold">
              <summary>${esc(d.sermon.ref || "성경 본문")} 펼치기 ${ICON.chevron}</summary>
              <div class="fold__body" style="white-space:normal">${versesHTML(verses)}</div>
            </details>` : ""}
          ${it.fold_text ? `
            <details class="fold">
              <summary>${esc(it.fold_title || "내용 보기")} ${ICON.chevron}</summary>
              <div class="fold__body">${esc(it.fold_text)}</div>
            </details>` : ""}
          ${it.link && LINK_LABEL[it.link] ? `<a class="linkBtn" href="#${it.link}">${LINK_LABEL[it.link]} ${ICON.arrow}</a>` : ""}
        </div>
      </li>`).join("");

    const servers = (d.servers || []).filter((s) => s.role || s.names);
    $('[data-view="order"]').innerHTML = `
      <div class="pageHead">
        <p class="eyebrow">Order of Worship</p>
        <h1 class="pageTitle">예배 순서</h1>
      </div>
      ${items ? `<ol class="timeline">${items}</ol>` : `<div class="empty">예배 순서가 아직 없어요.</div>`}
      ${servers.length ? `
        <h2 class="sectionTitle">이번 주 섬기는 사람들</h2>
        <div class="card"><div class="servers">
          ${servers.map((s) => `<div class="server"><div class="server__role">${esc(s.role)}</div><div class="server__names">${esc(s.names || "-")}</div></div>`).join("")}
        </div></div>` : ""}
    `;
  }
  function versesHTML(verses) {
    return `<ul class="verses">${verses.map((v) => {
      const m = String(v).match(/^\s*(\d+)[.)]?\s+(.*)$/);
      return m ? `<li><span class="vn">${m[1]}</span><span>${esc(m[2])}</span></li>`
               : `<li><span class="vn"></span><span>${esc(v)}</span></li>`;
    }).join("")}</ul>`;
  }

  // ---------- 말씀 ----------
  function renderSermon(row, d) {
    const s = d.sermon || {};
    const noteKey = "note:" + row.service_date;
    let saved = "";
    try { saved = localStorage.getItem(noteKey) || ""; } catch (e) {}

    $('[data-view="sermon"]').innerHTML = `
      <div class="pageHead">
        <p class="eyebrow">The Word</p>
        <h1 class="pageTitle">말씀</h1>
      </div>
      <div class="sermonHead">
        ${s.ref ? `<span class="sermonHead__ref">${esc(s.ref)}</span>` : ""}
        <h2 class="sermonHead__title">${s.title ? esc(s.title) : "설교 제목"}</h2>
        ${s.preacher ? `<p class="sermonHead__by">${esc(s.preacher)}</p>` : ""}
      </div>

      ${(s.verses || []).length ? `
        <h2 class="sectionTitle">본문</h2>
        <div class="scripture">${versesHTML(s.verses)}</div>` : ""}

      ${s.summary ? `
        <h2 class="sectionTitle">말씀 요약</h2>
        <div class="card"><p class="summary">${esc(s.summary)}</p></div>` : ""}

      ${(s.questions || []).filter(Boolean).length ? `
        <h2 class="sectionTitle">목장 나눔 질문</h2>
        <ol class="questions">${s.questions.filter(Boolean).map((q) => `<li>${esc(q)}</li>`).join("")}</ol>` : ""}

      <h2 class="sectionTitle">나의 설교 노트</h2>
      <div class="note">
        <textarea id="noteArea" placeholder="말씀을 들으며 마음에 남는 것을 적어보세요.">${esc(saved)}</textarea>
        <p class="note__hint">이 노트는 내 휴대폰에만 저장돼요. 다른 사람은 볼 수 없어요.</p>
      </div>
    `;
    const area = $("#noteArea");
    let t;
    area?.addEventListener("input", () => {
      clearTimeout(t);
      t = setTimeout(() => { try { localStorage.setItem(noteKey, area.value); } catch (e) {} }, 300);
    });
  }

  // ---------- 찬양 ----------
  function renderPraise(d) {
    const songs = (d.songs || []).filter((s) => s.title || (s.images || []).length);
    state.viewerImages = [];
    songs.forEach((s, si) => (s.images || []).forEach((im) => state.viewerImages.push({ url: im.url, title: `${si + 1}. ${s.title || "찬양"}` })));

    let imgIndex = 0;
    const body = songs.map((s, si) => `
      <section class="song" id="song-${si}">
        <div class="song__head">
          <span class="song__num">${String(si + 1).padStart(2, "0")}</span>
          <div>
            <h3 class="song__title">${esc(s.title || "찬양")}</h3>
            ${s.note ? `<div class="song__note">${esc(s.note)}</div>` : ""}
          </div>
        </div>
        ${(s.images || []).map((im) => {
          const idx = imgIndex++;
          return `<button class="sheet" type="button" data-img="${idx}" aria-label="${esc(s.title)} 악보 크게 보기">
            <img src="${esc(im.url)}" alt="${esc(s.title)} 악보" loading="lazy" decoding="async" />
            <span class="sheet__zoom">${ICON.zoom}</span>
          </button>`;
        }).join("") || `<div class="empty">악보 이미지가 없어요</div>`}
      </section>`).join("");

    $('[data-view="praise"]').innerHTML = `
      <div class="pageHead">
        <p class="eyebrow">Praise</p>
        <h1 class="pageTitle">이번 주 찬양</h1>
        <p class="pageDesc">악보를 누르면 전체화면으로 크게 보고, 좌우로 넘길 수 있어요.</p>
      </div>
      ${songs.length > 1 ? `<div class="songNav">${songs.map((s, i) => `<a href="#" data-song="${i}"><b>${i + 1}</b>${esc(s.title || "찬양")}</a>`).join("")}</div>` : ""}
      ${body || `<div class="empty">이번 주 찬양이 아직 올라오지 않았어요.</div>`}
    `;
    $$('[data-view="praise"] [data-img]').forEach((b) => b.addEventListener("click", () => openViewer(+b.dataset.img)));
    $$('[data-view="praise"] [data-song]').forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault();
      $("#song-" + a.dataset.song)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }));
  }

  // ---------- 소식 ----------
  function newsCard(n) {
    const link = safeUrl(n.link);
    return `<article class="card news ${n.pin ? "is-pin" : ""}">
      ${(n.pin || n.tag || n.date) ? `<div class="news__top">
        ${n.pin ? `<span class="tag tag--pin">📌 중요</span>` : ""}
        ${n.tag ? `<span class="tag">${esc(n.tag)}</span>` : ""}
        ${n.date ? `<span class="news__date">${esc(n.date)}</span>` : ""}
      </div>` : ""}
      <h3 class="news__title">${esc(n.title)}</h3>
      ${n.body ? `<p class="news__body">${esc(n.body)}</p>` : ""}
      ${n.image?.url ? `<div class="news__img"><img src="${esc(n.image.url)}" alt="" loading="lazy"></div>` : ""}
      ${link ? `<a class="linkBtn" href="${esc(link)}" target="_blank" rel="noopener">${esc(n.link_label || "자세히 보기")} ${ICON.arrow}</a>` : ""}
    </article>`;
  }
  function renderNews(d) {
    const list = [...(d.news || [])].sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0));
    $('[data-view="news"]').innerHTML = `
      <div class="pageHead">
        <p class="eyebrow">News</p>
        <h1 class="pageTitle">청년부 소식</h1>
      </div>
      ${list.length ? `<div class="stack">${list.map(newsCard).join("")}</div>` : `<div class="empty">이번 주 소식이 아직 없어요.</div>`}
    `;
  }

  // ---------- 기도제목 ----------
  function renderPrayer(d) {
    const list = (d.prayers || []).filter(Boolean);
    $('[data-view="prayer"]').innerHTML = `
      <div class="pageHead">
        <p class="eyebrow">Prayer</p>
        <h1 class="pageTitle">함께 드리는 기도</h1>
        <p class="pageDesc">한 주 동안 청년부가 함께 마음을 모아 기도해요.</p>
      </div>
      ${list.length ? `<ul class="prayers">${list.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : `<div class="empty">이번 주 기도제목이 아직 없어요.</div>`}
    `;
  }

  // ---------- 지난 주보 ----------
  let archiveLoaded = false;
  async function renderArchive() {
    const el = $('[data-view="archive"]');
    el.innerHTML = `
      <div class="pageHead">
        <p class="eyebrow">Archive</p>
        <h1 class="pageTitle">지난 주보</h1>
      </div>
      <div id="archiveList"><div class="empty">불러오는 중…</div></div>`;
    archiveLoaded = false;
  }
  async function loadArchive() {
    if (archiveLoaded) return;
    archiveLoaded = true;
    const box = $("#archiveList");
    try {
      const list = await Store.listPublished();
      if (!list.length) { box.innerHTML = `<div class="empty">아직 지난 주보가 없어요.</div>`; return; }
      box.innerHTML = `<ul class="archive">${list.map((r) => {
        const dt = new Date(r.service_date + "T00:00:00");
        const cur = state.row && r.id === state.row.id;
        return `<li><a class="${cur ? "is-current" : ""}" href="?date=${r.service_date}#home">
          <span class="archive__date"><small>${dt.getFullYear()}.${dt.getMonth() + 1}</small><b>${dt.getDate()}</b></span>
          <span><div class="archive__title">${esc(r.title || "주보")}</div><div class="archive__sub">${esc(r.theme || Store.formatKDate(r.service_date, false))}${cur ? " · 보는 중" : ""}</div></span>
        </a></li>`;
      }).join("")}</ul>`;
    } catch (e) {
      box.innerHTML = `<div class="empty">목록을 불러오지 못했어요.</div>`;
      archiveLoaded = false;
    }
  }

  // ---------- 라우터 ----------
  const VIEWS = ["home", "order", "sermon", "praise", "news", "prayer", "archive"];
  function route() {
    let name = (location.hash || "#home").slice(1);
    if (!VIEWS.includes(name)) name = "home";
    $$(".view").forEach((v) => v.classList.toggle("is-active", v.dataset.view === name));
    $$(".tabbar a").forEach((a) => a.classList.toggle("is-active", a.dataset.tab === name));
    window.scrollTo(0, 0);
    if (name === "archive") loadArchive();
  }
  window.addEventListener("hashchange", route);

  // ---------- 상단 바 / 공유 ----------
  window.addEventListener("scroll", () => {
    $("#top").classList.toggle("is-scrolled", window.scrollY > 8);
  }, { passive: true });

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("is-show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("is-show"), 1800);
  }
  $("#shareBtn").addEventListener("click", async () => {
    const url = location.href.split("#")[0].replace(/[?&]preview=[^&]+/, "");
    const title = document.title;
    if (navigator.share) {
      try { await navigator.share({ title, url }); } catch (e) {}
      return;
    }
    try { await navigator.clipboard.writeText(url); toast("주보 링크를 복사했어요"); }
    catch (e) { prompt("아래 링크를 복사하세요", url); }
  });

  // ---------- 악보 뷰어 ----------
  const viewer = $("#viewer"), rail = $("#viewerRail");
  let current = 0;

  function openViewer(start) {
    const imgs = state.viewerImages;
    if (!imgs.length) return;
    rail.innerHTML = imgs.map((im, i) => `<div class="vslide" data-i="${i}"><img src="${esc(im.url)}" alt="${esc(im.title)} 악보" draggable="false"></div>`).join("");
    viewer.classList.add("is-open");
    viewer.setAttribute("aria-hidden", "false");
    document.body.classList.add("is-locked");
    history.pushState({ viewer: true }, "");
    requestAnimationFrame(() => {
      rail.scrollLeft = rail.clientWidth * start;
      setCurrent(start);
    });
    bindZoom();
  }
  function closeViewer(fromPop) {
    if (!viewer.classList.contains("is-open")) return;
    viewer.classList.remove("is-open", "is-zoomed");
    viewer.setAttribute("aria-hidden", "true");
    document.body.classList.remove("is-locked");
    rail.innerHTML = "";
    if (!fromPop && history.state && history.state.viewer) history.back();
  }
  function setCurrent(i) {
    current = Math.max(0, Math.min(state.viewerImages.length - 1, i));
    const im = state.viewerImages[current];
    $("#viewerTitle").textContent = im?.title || "";
    $("#viewerCounter").textContent = `${current + 1} / ${state.viewerImages.length}`;
    $("#viewerOpen").href = im?.url || "#";
  }
  function goTo(i) {
    unzoomAll();
    i = Math.max(0, Math.min(state.viewerImages.length - 1, i));
    rail.scrollTo({ left: rail.clientWidth * i, behavior: "smooth" });
  }
  let raf;
  rail.addEventListener("scroll", () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => setCurrent(Math.round(rail.scrollLeft / (rail.clientWidth || 1))));
  });

  function unzoomAll() {
    viewer.classList.remove("is-zoomed");
    $$(".vslide.is-zoomed", rail).forEach((s) => s.classList.remove("is-zoomed"));
  }
  function toggleZoom(slide, x, y) {
    if (slide.classList.contains("is-zoomed")) { unzoomAll(); return; }
    const img = slide.querySelector("img");
    const r = img.getBoundingClientRect();
    const rx = (x - r.left) / r.width, ry = (y - r.top) / r.height;
    slide.classList.add("is-zoomed");
    viewer.classList.add("is-zoomed");
    requestAnimationFrame(() => {
      slide.scrollLeft = img.offsetWidth * rx - slide.clientWidth / 2;
      slide.scrollTop = img.offsetHeight * ry - slide.clientHeight / 2;
    });
  }
  function bindZoom() {
    let lastTap = 0;
    $$(".vslide", rail).forEach((slide) => {
      slide.addEventListener("dblclick", (e) => { e.preventDefault(); toggleZoom(slide, e.clientX, e.clientY); });
      slide.addEventListener("touchend", (e) => {
        if (e.changedTouches.length !== 1 || e.touches.length) return;
        const now = Date.now();
        if (now - lastTap < 300) {
          e.preventDefault();
          const t = e.changedTouches[0];
          toggleZoom(slide, t.clientX, t.clientY);
          lastTap = 0;
        } else lastTap = now;
      });
    });
  }

  $("#viewerClose").addEventListener("click", () => closeViewer());
  $("#viewerPrev").addEventListener("click", () => goTo(current - 1));
  $("#viewerNext").addEventListener("click", () => goTo(current + 1));
  window.addEventListener("popstate", () => closeViewer(true));
  window.addEventListener("keydown", (e) => {
    if (!viewer.classList.contains("is-open")) return;
    if (e.key === "Escape") closeViewer();
    if (e.key === "ArrowRight") goTo(current + 1);
    if (e.key === "ArrowLeft") goTo(current - 1);
  });
  window.addEventListener("resize", () => {
    if (viewer.classList.contains("is-open")) rail.scrollLeft = rail.clientWidth * current;
  });

  load();
})();
