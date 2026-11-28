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
    sermon: "말씀과 나눔 질문 보기",
    praise: "찬양 악보 보기",
    news: "청년부 소식 보기",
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
      Store.applySeason(Store.todayISO());
      $('[data-view="home"]').innerHTML = `
        <div class="pageHead"><h1 class="pageTitle">${esc(CFG.SITE_TITLE || "온라인 주보")}</h1></div>
        <div class="empty">${state.error ? "주보를 불러오지 못했어요.<br>잠시 후 다시 열어주세요." : "아직 올라온 주보가 없어요."}</div>`;
      $$(".view").forEach((v) => { if (v.dataset.view !== "home") v.innerHTML = ""; });
      return;
    }
    const d = row.data;
    state.season = Store.applySeason(row.service_date, d.color);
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
  const chev = '<svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>';
  function renderHome(row, d) {
    const s = d.sermon || {};
    const dt = new Date(row.service_date + "T00:00:00");
    const days = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];
    const dow = dt.getDay() === 0 ? "주일" : days[dt.getDay()];
    const seasonLabel = d.theme || state.season.label || state.season.name || "주일 예배";
    const prayers = (d.prayers || []).filter(Boolean).length;
    const pinned = (d.news || []).filter((n) => n.pin).slice(0, 2);

    let notice = "";
    if (state.isPreview) notice = `<div class="oldBanner"><span>미리보기 화면이에요${row.published ? "" : " (아직 공개 전)"}</span><a href="./">실제 주보 보기</a></div>`;
    else if (!state.isLatest) notice = `<div class="oldBanner"><span>지난 주보를 보고 있어요</span><a href="./">이번 주 주보 보기</a></div>`;

    const item = (view, name, meta) => `<li><a href="#${view}"><span class="toc__name">${name}</span><span class="toc__meta">${meta}</span>${chev}</a></li>`;

    $('[data-view="home"]').innerHTML = `
      <section class="cover">
        <div class="cover__season">${esc(seasonLabel)}</div>
        <div class="cover__date">
          <span class="cover__md">${dt.getMonth() + 1}.${String(dt.getDate()).padStart(2, "0")}</span>
          <span class="cover__dow">${dt.getFullYear()}<br>${dow}</span>
        </div>
        <div class="cover__rule"></div>
        <h1 class="cover__title">${s.title ? esc(s.title) : "이번 주 주보"}</h1>
        ${(s.ref || s.preacher) ? `<p class="cover__meta">${s.ref ? `<span>${esc(s.ref)}</span>` : ""}${s.preacher ? `<span>${esc(s.preacher)}</span>` : ""}</p>` : ""}
      </section>
      ${notice}
      ${d.welcome ? `<p class="welcome">${esc(d.welcome).replaceAll("\n", "<br>")}</p>` : ""}

      <ul class="toc">
        ${item("order", "예배 순서", "순서 보기")}
        ${item("sermon", "말씀", s.ref ? esc(s.ref) : "")}
        ${item("praise", "찬양", "악보 보기")}
        ${item("news", "청년부 소식", "소식 보기")}
        ${prayers ? item("prayer", "기도제목", "기도제목 보기") : ""}
        ${item("archive", "지난 주보", "")}
      </ul>

      ${pinned.length ? `
        <section class="notice">
          <div class="homeSection__head">
            <h2 class="homeSection__title">꼭 확인해 주세요</h2>
            <a class="more" href="#news">소식 전체 보기</a>
          </div>
          <div class="newsList">${pinned.map(newsCard).join("")}</div>
        </section>` : ""}
    `;
  }

  // ---------- 예배 순서 ----------
  function renderOrder(d) {
    const verses = d.sermon?.verses || [];
    const items = (d.order || []).map((it) => `
      <li class="lit">
        <div class="lit__row">
          <h3 class="lit__title">${esc(it.title)}</h3>
          ${it.leader ? `<span class="lit__dots" aria-hidden="true"></span><span class="lit__who">${esc(it.leader)}</span>` : ""}
        </div>
        ${it.desc ? `<p class="lit__desc">${esc(it.desc).replaceAll("\n", "<br>")}</p>` : ""}
        ${it.show_verses && verses.length ? `
          <details class="fold">
            <summary>${esc(d.sermon.ref || "본문")} 펼쳐 읽기</summary>
            <div class="fold__body" style="white-space:normal">${versesHTML(verses)}</div>
          </details>` : ""}
        ${it.fold_text ? `
          <details class="fold">
            <summary>${esc(it.fold_title || "내용 보기")}</summary>
            <div class="fold__body">${esc(it.fold_text)}</div>
          </details>` : ""}
        ${it.link && LINK_LABEL[it.link] ? `<div><a class="lit__link" href="#${it.link}">${LINK_LABEL[it.link]}</a></div>` : ""}
      </li>`).join("");

    const servers = (d.servers || []).filter((s) => s.role || s.names);
    $('[data-view="order"]').innerHTML = `
      <div class="pageHead"><h1 class="pageTitle">예배 순서</h1></div>
      ${items ? `<ol class="liturgy">${items}</ol>` : `<div class="empty">예배 순서가 아직 올라오지 않았어요.</div>`}
      ${servers.length ? `
        <h2 class="sectionTitle">섬기는 사람들</h2>
        <dl class="servers">
          ${servers.map((s) => `<div class="server"><dt>${esc(s.role)}</dt><dd>${esc(s.names || "")}</dd></div>`).join("")}
        </dl>` : ""}
    `;
  }
  function parseVerse(v) {
    const m = String(v).match(/^\s*(\d+)[.)]?\s+(.*)$/);
    return m ? { n: m[1], text: m[2] } : { n: "", text: String(v) };
  }
  function versesHTML(verses, marks) {
    const pick = !!marks;
    return `<ul class="verses ${pick ? "verses--pick" : ""}">${verses.map((v, i) => {
      const { n, text } = parseVerse(v);
      const attrs = pick ? ` data-v="${i}" role="button" tabindex="0" aria-pressed="${marks.includes(i)}" class="${marks.includes(i) ? "is-marked" : ""}"` : "";
      return `<li${attrs}>${n ? `<span class="vn">${n}</span>` : ""}<span class="vt">${esc(text)}</span></li>`;
    }).join("")}</ul>`;
  }
  function getMarks(date) {
    try { return JSON.parse(localStorage.getItem("marks:" + date) || "[]"); } catch (e) { return []; }
  }
  function setMarks(date, arr) {
    try { localStorage.setItem("marks:" + date, JSON.stringify(arr)); } catch (e) {}
  }

  // ---------- 말씀 ----------
  function renderSermon(row, d) {
    const s = d.sermon || {};
    const noteKey = "note:" + row.service_date;
    let saved = "";
    try { saved = localStorage.getItem(noteKey) || ""; } catch (e) {}
    const qs = (s.questions || []).filter(Boolean);

    $('[data-view="sermon"]').innerHTML = `
      <div class="pageHead"><h1 class="pageTitle">말씀</h1></div>
      <section class="sermon">
        ${s.ref ? `<div class="sermon__ref">${esc(s.ref)}</div>` : ""}
        <h2 class="sermon__title">${s.title ? esc(s.title) : "설교 제목이 아직 없어요"}</h2>
        ${s.preacher ? `<p class="sermon__by">${esc(s.preacher)}</p>` : ""}
      </section>
      ${(s.verses || []).length ? `<h2 class="sectionTitle">본문</h2>
        <p class="markHint">마음에 남는 구절을 누르면 밑줄이 그어져요. 다시 누르면 지워져요.</p>
        <div class="scripture" id="scripture">${versesHTML(s.verses, getMarks(row.service_date))}</div>` : ""}
      ${s.summary ? `<h2 class="sectionTitle">말씀 요약</h2><p class="summary">${esc(s.summary)}</p>` : ""}
      ${qs.length ? `<h2 class="sectionTitle">목장 나눔</h2><ol class="questions">${qs.map((q) => `<li>${esc(q)}</li>`).join("")}</ol>` : ""}
      <h2 class="sectionTitle">설교 노트</h2>
      <div class="note">
        <textarea id="noteArea" aria-label="설교 노트" placeholder="마음에 남는 말씀을 적어보세요">${esc(saved)}</textarea>
        <p class="note__hint">이 휴대폰에만 저장되고, 다른 사람은 볼 수 없어요.</p>
        <button class="noteSave" type="button" id="noteImgBtn">이미지로 저장하기</button>
      </div>
    `;
    $("#noteImgBtn").addEventListener("click", () => saveNoteImage(row, d, $("#noteArea").value));
    const toggle = (li) => {
      const i = +li.dataset.v;
      let marks = getMarks(row.service_date);
      marks = marks.includes(i) ? marks.filter((x) => x !== i) : [...marks, i].sort((a, b) => a - b);
      setMarks(row.service_date, marks);
      li.classList.toggle("is-marked", marks.includes(i));
      li.setAttribute("aria-pressed", marks.includes(i));
    };
    $$("#scripture [data-v]").forEach((li) => {
      li.addEventListener("click", () => toggle(li));
      li.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(li); } });
    });
    const area = $("#noteArea");
    let t;
    area?.addEventListener("input", () => {
      clearTimeout(t);
      t = setTimeout(() => { try { localStorage.setItem(noteKey, area.value); } catch (e) {} }, 300);
    });
  }


  // ---------- 설교 노트 → 이미지 ----------
  function wrapLines(ctx, text, maxW) {
    const out = [];
    String(text).split("\n").forEach((para) => {
      if (!para.trim()) { out.push(""); return; }
      let line = "";
      para.split(/(\s+)/).forEach((word) => {
        if (!word) return;
        const test = line + word;
        if (ctx.measureText(test).width <= maxW) { line = test; return; }
        if (line.trim()) { out.push(line.trimEnd()); line = ""; }
        word = word.replace(/^\s+/, "");
        // 한 단어가 너무 길면 글자 단위로 자르기
        while (ctx.measureText(word).width > maxW) {
          let i = 1;
          while (i < word.length && ctx.measureText(word.slice(0, i + 1)).width <= maxW) i++;
          out.push(word.slice(0, i));
          word = word.slice(i);
        }
        line = word;
      });
      if (line.trim()) out.push(line.trimEnd());
    });
    return out;
  }

  async function renderNoteCanvas(row, d, note, marks = []) {
    const W = 1080, P = 96, maxW = W - P * 2;
    const se = state.season;
    const white = se.key === "white";
    const s = d.sermon || {};
    const display = '"Hahmlet", "Noto Serif KR", serif', sans = '"IBM Plex Sans KR", "Apple SD Gothic Neo", sans-serif';
    try {
      await Promise.all([
        document.fonts.load(`300 150px ${display}`), document.fonts.load(`600 60px ${display}`),
        document.fonts.load(`400 40px ${display}`), document.fonts.load(`500 30px ${sans}`),
      ]);
    } catch (e) {}

    const c = document.createElement("canvas");
    const ctx = c.getContext("2d");
    // 높이 계산
    ctx.font = `600 62px ${display}`;
    const titleLines = wrapLines(ctx, s.title || "설교 노트", maxW);
    ctx.font = `400 40px ${display}`;
    const noteLines = note.trim() ? wrapLines(ctx, note.trim(), maxW) : [];
    // 밑줄 그은 말씀
    const VIND = 62, verseLH = 66;
    ctx.font = `400 37px ${display}`;
    const verseBlocks = marks.map((i) => {
      const { n, text } = parseVerse(d.sermon.verses[i]);
      return { n, lines: wrapLines(ctx, text, maxW - VIND) };
    });
    const versesH = verseBlocks.reduce((h, b) => h + b.lines.length * verseLH + 26, 0);
    const coverH = 430, titleLH = 86, noteLH = 72;
    let H = coverH + 90 + titleLines.length * titleLH + 30 + 50 + 70
      + (verseBlocks.length ? versesH + (noteLines.length ? 90 : 0) : 0)
      + noteLines.length * noteLH + 200;
    H = Math.max(H, 1350);
    c.width = W; c.height = H;

    // 바탕
    ctx.fillStyle = "#FBFAF8"; ctx.fillRect(0, 0, W, H);
    // 표지
    ctx.fillStyle = se.coverBg; ctx.fillRect(0, 0, W, coverH);
    if (white) {
      ctx.fillStyle = se.color; ctx.fillRect(0, 0, W, 10); ctx.fillRect(0, coverH - 2, W, 2); ctx.fillRect(0, coverH - 10, W, 2);
    }
    const ink = se.coverInk, accent = white ? se.color : ink;
    const dt = new Date(row.service_date + "T00:00:00");
    ctx.textBaseline = "alphabetic";
    ctx.globalAlpha = white ? 1 : .85;
    ctx.fillStyle = accent; ctx.font = `600 34px ${sans}`;
    ctx.fillText(d.theme || se.label || se.name || "주일 예배", P, 128);
    ctx.globalAlpha = 1;
    ctx.font = `300 190px ${display}`;
    const md = `${dt.getMonth() + 1}.${String(dt.getDate()).padStart(2, "0")}`;
    ctx.fillText(md, P - 8, 330);
    const mdW = ctx.measureText(md).width;
    ctx.fillStyle = white ? "#5F5D5A" : ink; ctx.globalAlpha = white ? 1 : .85;
    ctx.font = `500 32px ${sans}`;
    ctx.fillText(String(dt.getFullYear()), P + mdW + 18, 290);
    ctx.fillText(dt.getDay() === 0 ? "주일" : ["일", "월", "화", "수", "목", "금", "토"][dt.getDay()] + "요일", P + mdW + 18, 332);
    ctx.globalAlpha = 1;

    // 제목
    let y = coverH + 120;
    ctx.fillStyle = "#1F1E1D"; ctx.font = `600 62px ${display}`;
    titleLines.forEach((l) => { ctx.fillText(l, P, y); y += titleLH; });
    // 본문 · 설교자
    y += 4;
    ctx.font = `500 32px ${sans}`;
    const meta = [s.ref, s.preacher].filter(Boolean).join("   ");
    if (meta) { ctx.fillStyle = se.color; ctx.fillText(s.ref || "", P, y); if (s.preacher) { ctx.fillStyle = "#5F5D5A"; ctx.fillText(s.preacher, P + (s.ref ? ctx.measureText(s.ref + "    ").width : 0), y); } y += 30; }
    // 구분선
    y += 34;
    ctx.fillStyle = "#1F1E1D"; ctx.fillRect(P, y, maxW, 3);
    y += 92;
    // 밑줄 그은 말씀
    if (verseBlocks.length) {
      verseBlocks.forEach((b) => {
        ctx.fillStyle = se.color; ctx.font = `700 26px ${sans}`;
        ctx.fillText(b.n, P, y - 8);
        ctx.font = `400 37px ${display}`;
        b.lines.forEach((l) => {
          const w = ctx.measureText(l).width;
          ctx.fillStyle = se.color; ctx.globalAlpha = .22;
          ctx.fillRect(P + VIND, y - 8, w, 16);           // 형광펜 느낌
          ctx.globalAlpha = 1;
          ctx.fillRect(P + VIND, y + 12, w, 3);            // 밑줄
          ctx.fillStyle = "#1F1E1D";
          ctx.fillText(l, P + VIND, y);
          y += verseLH;
        });
        y += 26;
      });
      if (noteLines.length) {
        y += 10;
        ctx.fillStyle = "#E4E1DB"; ctx.fillRect(P, y - 20, maxW, 2);
        y += 80;
      }
    }
    // 노트
    ctx.fillStyle = "#1F1E1D"; ctx.font = `400 40px ${display}`;
    noteLines.forEach((l) => { ctx.fillText(l, P, y); y += noteLH; });
    // 꼬리
    ctx.fillStyle = "#97948F"; ctx.font = `500 28px ${sans}`;
    ctx.fillText(`${CFG.CHURCH_NAME || "금촌교회 청년부"} · 나의 설교 노트`, P, H - 80);
    ctx.fillStyle = se.color; ctx.fillRect(W - P - 40, H - 98, 40, 20);
    return c;
  }

  function ensureNoteModal() {
    let m = $("#noteModal");
    if (m) return m;
    m = document.createElement("div");
    m.id = "noteModal"; m.className = "noteModal"; m.hidden = true;
    m.innerHTML = `<div class="noteModal__inner">
      <div class="noteModal__img"><img id="noteImg" alt="설교 노트 이미지"></div>
      <p class="noteModal__hint">이미지를 길게 눌러도 사진으로 저장할 수 있어요.</p>
      <div class="noteModal__btns">
        <button type="button" class="noteModal__close" id="noteClose">닫기</button>
        <button type="button" class="noteModal__save" id="noteShare">저장하기</button>
      </div></div>`;
    document.body.appendChild(m);
    $("#noteClose").addEventListener("click", () => { m.hidden = true; document.body.classList.remove("is-locked"); });
    return m;
  }

  async function saveNoteImage(row, d, note) {
    const marks = getMarks(row.service_date).filter((i) => (d.sermon?.verses || [])[i]);
    if (!note.trim() && !marks.length) { toast("밑줄을 긋거나 노트를 먼저 적어주세요"); $("#noteArea")?.focus(); return; }
    const btn = $("#noteImgBtn");
    btn.disabled = true; btn.textContent = "이미지 만드는 중";
    try {
      const canvas = await renderNoteCanvas(row, d, note, marks);
      const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
      const fileName = `설교노트_${row.service_date}.png`;
      const file = new File([blob], fileName, { type: "image/png" });
      const url = URL.createObjectURL(blob);
      const m = ensureNoteModal();
      $("#noteImg").src = url;
      m.hidden = false;
      document.body.classList.add("is-locked");
      const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
      $("#noteShare").textContent = isMobile ? "저장하기" : "이미지 다운로드";
      $(".noteModal__hint").textContent = isMobile
        ? "이미지를 길게 눌러도 사진으로 저장할 수 있어요."
        : "다운로드 폴더에 PNG 파일로 저장돼요.";
      $("#noteShare").onclick = async () => {
        if (isMobile && navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file], title: "설교 노트" }); return; } catch (e) { if (e.name === "AbortError") return; }
        }
        const a = document.createElement("a");
        a.href = url; a.download = fileName; document.body.appendChild(a); a.click(); a.remove();
        toast(isMobile ? "이미지를 저장했어요" : "다운로드 폴더에 저장했어요");
      };
    } catch (e) {
      console.error(e);
      toast("이미지를 만들지 못했어요. 다시 눌러주세요.");
    } finally {
      btn.disabled = false; btn.textContent = "이미지로 저장하기";
    }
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
          <span class="song__num">${si + 1}</span>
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
        }).join("") || `<div class="empty">악보 이미지가 아직 없어요.</div>`}
      </section>`).join("");

    $('[data-view="praise"]').innerHTML = `
      <div class="pageHead">
        <h1 class="pageTitle">찬양</h1>
        <p class="pageDesc">악보를 누르면 크게 볼 수 있어요.</p>
      </div>
      ${body || `<div class="empty">이번 주 찬양이 아직 올라오지 않았어요.</div>`}
    `;
    $$('[data-view="praise"] [data-img]').forEach((b) => b.addEventListener("click", () => openViewer(+b.dataset.img)));
  }

  // ---------- 소식 ----------
  function newsCard(n) {
    const link = safeUrl(n.link);
    return `<article class="news ${n.pin ? "is-pin" : ""}">
      ${(n.pin || n.tag || n.date) ? `<div class="news__top">
        ${n.pin ? `<span class="tag tag--pin">중요</span>` : ""}
        ${n.tag ? `<span class="tag">${esc(n.tag)}</span>` : ""}
        ${n.date ? `<span class="news__date">${esc(n.date)}</span>` : ""}
      </div>` : ""}
      <h3 class="news__title">${esc(n.title)}</h3>
      ${n.body ? `<p class="news__body">${esc(n.body)}</p>` : ""}
      ${n.image?.url ? `<div class="news__img"><img src="${esc(n.image.url)}" alt="" loading="lazy"></div>` : ""}
      ${link ? `<a class="linkBtn" href="${esc(link)}" target="_blank" rel="noopener">${esc(n.link_label || "자세히 보기")}</a>` : ""}
    </article>`;
  }
  function renderNews(d) {
    const list = [...(d.news || [])].sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0));
    $('[data-view="news"]').innerHTML = `
      <div class="pageHead"><h1 class="pageTitle">청년부 소식</h1></div>
      ${list.length ? `<div class="newsList" style="border-top:none">${list.map(newsCard).join("")}</div>` : `<div class="empty">이번 주 소식이 아직 없어요.</div>`}
    `;
  }

  // ---------- 기도제목 ----------
  function renderPrayer(d) {
    const list = (d.prayers || []).filter(Boolean);
    $('[data-view="prayer"]').innerHTML = `
      <div class="pageHead">
        <h1 class="pageTitle">기도제목</h1>
        <p class="pageDesc">한 주 동안 청년부가 함께 기도해요.</p>
      </div>
      ${list.length ? `<ul class="prayers">${list.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : `<div class="empty">이번 주 기도제목이 아직 없어요.</div>`}
    `;
  }

  // ---------- 지난 주보 ----------
  let archiveLoaded = false;
  function renderArchive() {
    $('[data-view="archive"]').innerHTML = `
      <div class="pageHead"><h1 class="pageTitle">지난 주보</h1></div>
      <div id="archiveList"><div class="empty">불러오는 중</div></div>`;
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
        const se = Store.season(r.service_date);
        const cur = state.row && r.id === state.row.id;
        return `<li><a class="${cur ? "is-current" : ""}" href="?date=${r.service_date}#home">
          <span class="archive__sw" style="--sw:${se.color}"></span>
          <span class="archive__date"><small>${dt.getFullYear()}</small>${dt.getMonth() + 1}.${String(dt.getDate()).padStart(2, "0")}</span>
          <span><div class="archive__title">${esc(r.title || "제목 없음")}</div><div class="archive__sub">${esc(r.theme || se.label || se.name || "")}${cur ? (r.theme || se.label || se.name ? ", " : "") + "지금 보는 주보" : ""}</div></span>
        </a></li>`;
      }).join("")}</ul>`;
    } catch (e) {
      box.innerHTML = `<div class="empty">목록을 불러오지 못했어요. 잠시 후 다시 열어주세요.</div>`;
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
