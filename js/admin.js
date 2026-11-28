// =====================================================
// 주보 관리자 페이지
// =====================================================
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s ?? "")
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#039;");

  const S = {
    rows: [],
    cur: null,        // { id, service_date, published, data }
    dirty: false,
    pendingDeletes: [],
    saving: false,
  };

  // ---------- 공통 ----------
  function toast(msg, isError) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.toggle("is-error", !!isError);
    t.classList.add("is-show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("is-show"), isError ? 4200 : 2000);
  }
  function getPath(obj, path) {
    return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);
  }
  function setPath(obj, path, val) {
    const keys = path.split(".");
    let o = obj;
    keys.slice(0, -1).forEach((k) => { if (o[k] == null) o[k] = {}; o = o[k]; });
    o[keys.at(-1)] = val;
  }
  function setDirty(v = true) {
    S.dirty = v;
    const st = $("#saveStatus");
    st.classList.toggle("is-dirty", v);
    st.textContent = v ? "저장하지 않은 변경사항이 있어요" : (S.cur?.updated_at ? "저장됨 · " + timeAgo(S.cur.updated_at) : "저장됨");
  }
  function timeAgo(iso) {
    const d = new Date(iso);
    return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }
  const clone = (o) => JSON.parse(JSON.stringify(o));

  // ---------- 템플릿 ----------
  const blankOrder = () => ({ title: "", leader: "", desc: "", link: "", show_verses: false, fold_title: "", fold_text: "" });
  function defaultOrder() {
    return [
      { ...blankOrder(), title: "예배의 시작", leader: "다같이", desc: "사도신경", fold_title: "사도신경 전문 보기", fold_text: Store.CREED },
      { ...blankOrder(), title: "찬양", leader: "인도자", link: "praise" },
      { ...blankOrder(), title: "성경봉독", leader: "다같이", show_verses: true },
      { ...blankOrder(), title: "말씀", leader: "", link: "sermon" },
      { ...blankOrder(), title: "축도", leader: "" },
      { ...blankOrder(), title: "소식 및 공지", leader: "", link: "news" },
      { ...blankOrder(), title: "목장모임", leader: "목장별", link: "sermon" },
    ];
  }

  // =====================================================
  // 시작 / 로그인
  // =====================================================
  async function init() {
    if (Store.mode === "demo") {
      $("#modeBadge").hidden = false;
      $("#demoNote").hidden = false;
      $("#logoutBtn").hidden = true;
      return showApp();
    }
    const session = await Store.getSession();
    if (session) {
      const ok = await Store.checkAdmin();
      if (ok) return showApp();
      $("#loginErr").textContent = "이 계정은 관리자 명단에 없어요. 담당자에게 등록을 요청해 주세요.";
      await Store.signOut();
    }
    $("#loginView").hidden = false;
  }

  $("#loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("#loginBtn");
    btn.disabled = true; btn.textContent = "로그인 중…";
    $("#loginErr").textContent = "";
    try {
      await Store.signIn($("#loginEmail").value.trim(), $("#loginPw").value);
      const ok = await Store.checkAdmin();
      if (!ok) {
        await Store.signOut();
        throw new Error("이 계정은 관리자 명단에 없어요. 담당자에게 등록을 요청해 주세요.");
      }
      $("#loginView").hidden = true;
      showApp();
    } catch (err) {
      const m = err.message || "";
      $("#loginErr").textContent = /Invalid login/i.test(m) ? "이메일 또는 비밀번호가 맞지 않아요." : m;
    } finally {
      btn.disabled = false; btn.textContent = "로그인";
    }
  });

  $("#logoutBtn").addEventListener("click", async () => {
    if (S.dirty && !confirm("저장하지 않은 변경사항이 있어요. 로그아웃할까요?")) return;
    S.dirty = false;
    await Store.signOut();
    location.reload();
  });
  $("#resetDemo").addEventListener("click", () => {
    if (!confirm("데모 데이터를 처음 상태로 되돌릴까요?")) return;
    Store.resetDemo();
    S.dirty = false;
    location.reload();
  });

  async function showApp() {
    $("#appView").hidden = false;
    await refreshList();
    if (S.rows.length) await openBulletin(S.rows[0].id);
    else showEmpty();
  }

  // =====================================================
  // 주보 목록
  // =====================================================
  async function refreshList(selectId) {
    try {
      S.rows = await Store.listAll();
    } catch (e) {
      toast("목록을 불러오지 못했어요: " + e.message, true);
      S.rows = [];
    }
    const sel = $("#bulletinSelect");
    sel.innerHTML = S.rows.map((r) =>
      `<option value="${esc(r.id)}">${esc(r.service_date)} ${r.published ? "● 공개" : "○ 비공개"}${r.title ? " · " + esc(r.title) : ""}</option>`
    ).join("");
    sel.disabled = !S.rows.length;
    if (selectId || S.cur?.id) sel.value = selectId || S.cur.id;
  }

  $("#bulletinSelect").addEventListener("change", async (e) => {
    const id = e.target.value;
    if (S.dirty && !confirm("저장하지 않은 변경사항이 있어요. 저장하지 않고 다른 주보로 이동할까요?")) {
      e.target.value = S.cur.id;
      return;
    }
    await openBulletin(id);
  });

  function showEmpty() {
    $("#editor").hidden = true;
    $("#saveBar").hidden = true;
    $("#emptyState").hidden = false;
  }

  async function openBulletin(id) {
    try {
      const row = await Store.getById(id);
      if (!row) throw new Error("주보를 찾을 수 없어요.");
      S.cur = { id: row.id, service_date: row.service_date, published: row.published, updated_at: row.updated_at, data: row.data };
      S.pendingDeletes = [];
      $("#bulletinSelect").value = id;
      fillEditor();
      setDirty(false);
    } catch (e) {
      toast(e.message, true);
    }
  }

  // =====================================================
  // 새 주보
  // =====================================================
  function openNewModal() {
    const latest = S.rows[0];
    const today = Store.todayISO();
    let date = Store.nextSundayISO();
    if (latest && latest.service_date >= date) date = Store.nextSundayISO(latest.service_date);
    $("#newDate").value = date;
    $("#newCopy").checked = !!latest;
    $("#newCopy").disabled = !latest;
    $("#newModal").showModal();
  }
  $("#newBtn").addEventListener("click", () => {
    if (S.dirty && !confirm("저장하지 않은 변경사항이 있어요. 저장하지 않고 새 주보를 만들까요?")) return;
    openNewModal();
  });
  $("#firstBtn").addEventListener("click", openNewModal);

  $("#newModal").addEventListener("close", async () => {
    if ($("#newModal").returnValue !== "ok") return;
    const date = $("#newDate").value;
    if (!date) return;
    if (S.rows.some((r) => r.service_date === date)) {
      toast("그 날짜의 주보가 이미 있어요.", true);
      return;
    }
    let data = Store.emptyBulletin();
    data.order = defaultOrder();
    if ($("#newCopy").checked && S.rows[0]) {
      try {
        const prev = await Store.getById(S.rows[0].id);
        const p = prev.data;
        data.welcome = p.welcome || data.welcome;
        data.order = clone(p.order || []);
        data.news = clone(p.news || []).map((n) => (n.image ? { ...n, image: { url: n.image.url, path: null } } : n));
        data.prayers = clone(p.prayers || []);
        data.servers = clone(p.servers || []);
        data.sermon.preacher = p.sermon?.preacher || "";
      } catch (e) {
        toast("지난 주보를 복사하지 못해서 빈 주보로 만들어요.", true);
      }
    }
    try {
      const saved = await Store.save({ service_date: date, published: false, data });
      S.dirty = false;
      await refreshList(saved.id);
      await openBulletin(saved.id);
      $("#emptyState").hidden = true;
      switchTab("basic");
      toast("새 주보를 만들었어요. 다 채운 뒤 ‘공개’를 켜고 저장하세요.");
    } catch (e) {
      toast(e.message, true);
    }
  });

  // =====================================================
  // 편집기
  // =====================================================
  function fillEditor() {
    $("#emptyState").hidden = true;
    $("#editor").hidden = false;
    $("#saveBar").hidden = false;
    $("#fDate").value = S.cur.service_date;
    $("#fPublished").checked = !!S.cur.published;
    updatePubLabel();
    $$("#panels [data-bind]").forEach((el) => {
      if (el.closest(".list")) return;
      el.value = getPath(S.cur.data, el.dataset.bind) ?? "";
    });
    $$("#panels [data-lines]").forEach((el) => {
      if (el.closest(".list")) return;
      el.value = (getPath(S.cur.data, el.dataset.lines) || []).join("\n");
    });
    renderOrder();
    renderSongs();
    renderNews();
    renderServers();
  }
  function updatePubLabel() {
    $("#pubLabel").textContent = $("#fPublished").checked ? "공개 중" : "비공개";
  }

  $("#fDate").addEventListener("change", (e) => { S.cur.service_date = e.target.value; setDirty(); });
  $("#fPublished").addEventListener("change", (e) => { S.cur.published = e.target.checked; updatePubLabel(); setDirty(); });

  // 입력값 → 데이터 (모든 입력칸 공통)
  function onInput(e) {
    const el = e.target;
    if (!S.cur) return;
    if (el.dataset.bind) {
      const val = el.type === "checkbox" ? el.checked : el.value;
      setPath(S.cur.data, el.dataset.bind, val);
      const item = el.closest(".item");
      if (item && el.dataset.label) {
        const lab = item.querySelector(".item__label");
        if (lab) lab.textContent = el.value || lab.dataset.empty;
      }
      setDirty();
    } else if (el.dataset.lines) {
      setPath(S.cur.data, el.dataset.lines, el.value.split("\n").map((s) => s.trim()).filter(Boolean));
      setDirty();
    }
  }
  $("#panels").addEventListener("input", onInput);
  $("#panels").addEventListener("change", onInput);

  // 탭
  function switchTab(name) {
    $$("#tabs button").forEach((b) => b.classList.toggle("is-active", b.dataset.tab === name));
    $$("#panels .panel").forEach((p) => p.classList.toggle("is-active", p.dataset.panel === name));
  }
  $("#tabs").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-tab]");
    if (b) switchTab(b.dataset.tab);
  });

  // ---------- 리스트 공통 (▲ ▼ ✕) ----------
  function itemHead(i, len, label, emptyLabel) {
    return `<div class="item__head">
      <span class="item__num">${i + 1}</span>
      <span class="item__label" data-empty="${esc(emptyLabel)}">${esc(label || emptyLabel)}</span>
      <span class="item__tools">
        <button class="tool" type="button" data-act="up" ${i === 0 ? "disabled" : ""} aria-label="위로">▲</button>
        <button class="tool" type="button" data-act="down" ${i === len - 1 ? "disabled" : ""} aria-label="아래로">▼</button>
        <button class="tool tool--del" type="button" data-act="del" aria-label="삭제">✕</button>
      </span>
    </div>`;
  }
  function bindListTools(container, key, rerender, onDelete) {
    container.onclick = (e) => {
      const b = e.target.closest("[data-act]");
      if (!b) return;
      const item = b.closest(".item");
      const i = +item.dataset.i;
      const arr = getPath(S.cur.data, key);
      const act = b.dataset.act;
      if (act === "up" && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
      else if (act === "down" && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
      else if (act === "del") {
        if (onDelete && onDelete(arr[i]) === false) return;
        arr.splice(i, 1);
      } else return;
      setDirty();
      rerender();
    };
  }

  // ---------- 예배 순서 ----------
  function renderOrder() {
    const arr = S.cur.data.order;
    const box = $("#orderList");
    box.innerHTML = arr.map((it, i) => `
      <div class="item" data-i="${i}">
        ${itemHead(i, arr.length, it.title, "새 순서")}
        <div class="item__body">
          <div class="grid2">
            <label class="field"><span>순서 이름</span><input type="text" data-bind="order.${i}.title" data-label value="${esc(it.title)}" placeholder="예) 찬양, 대표기도"></label>
            <label class="field"><span>인도 / 담당</span><input type="text" data-bind="order.${i}.leader" value="${esc(it.leader)}" placeholder="예) 다같이, 홍길동 청년"></label>
          </div>
          <label class="field"><span>설명 <em>선택</em></span><input type="text" data-bind="order.${i}.desc" value="${esc(it.desc)}" placeholder="예) 사도행전 19장 11~20절"></label>
          <div class="grid2">
            <label class="field"><span>연결 버튼</span>
              <select data-bind="order.${i}.link">
                ${[["", "없음"], ["praise", "찬양 악보로"], ["sermon", "말씀·나눔 질문으로"], ["news", "청년부 소식으로"], ["prayer", "기도제목으로"]]
                  .map(([v, t]) => `<option value="${v}" ${it.link === v ? "selected" : ""}>${t}</option>`).join("")}
              </select>
            </label>
            <div class="field"><span>성경 본문</span>
              <label class="inlineCheck"><input type="checkbox" data-bind="order.${i}.show_verses" ${it.show_verses ? "checked" : ""}> ‘말씀’ 탭의 본문 펼쳐 보이기</label>
            </div>
          </div>
          <details class="more" ${it.fold_text ? "open" : ""}>
            <summary>접었다 펴는 내용 (사도신경, 교독문, 신앙고백 등)</summary>
            <div>
              <label class="field"><span>버튼 글자</span><input type="text" data-bind="order.${i}.fold_title" value="${esc(it.fold_title)}" placeholder="예) 사도신경 전문 보기"></label>
              <label class="field"><span>내용</span><textarea rows="5" data-bind="order.${i}.fold_text" placeholder="펼쳤을 때 보일 내용">${esc(it.fold_text)}</textarea></label>
            </div>
          </details>
        </div>
      </div>`).join("");
    bindListTools(box, "order", renderOrder);
  }
  $("#addOrder").addEventListener("click", () => {
    S.cur.data.order.push(blankOrder());
    setDirty(); renderOrder();
    $("#orderList .item:last-child input")?.focus();
  });
  $("#addCreed").addEventListener("click", () => {
    S.cur.data.order.push({ ...blankOrder(), title: "신앙고백", leader: "다같이", desc: "사도신경", fold_title: "사도신경 전문 보기", fold_text: Store.CREED });
    setDirty(); renderOrder();
  });

  // ---------- 찬양 ----------
  function renderSongs() {
    const arr = S.cur.data.songs;
    const box = $("#songList");
    box.innerHTML = arr.map((s, i) => `
      <div class="item" data-i="${i}">
        ${itemHead(i, arr.length, s.title, "새 찬양")}
        <div class="item__body">
          <div class="grid2">
            <label class="field"><span>곡 제목</span><input type="text" data-bind="songs.${i}.title" data-label value="${esc(s.title)}" placeholder="예) 주 발 앞에 나 엎드려"></label>
            <label class="field"><span>메모 <em>선택</em></span><input type="text" data-bind="songs.${i}.note" value="${esc(s.note)}" placeholder="예) 찬송가 310장, G키"></label>
          </div>
          <div class="thumbs">
            ${(s.images || []).map((im, j) => `
              <div class="thumb">
                <img src="${esc(im.url)}" alt="">
                <div class="thumb__tools">
                  <button type="button" data-img-act="left" data-j="${j}" ${j === 0 ? "disabled" : ""} aria-label="앞으로">◀</button>
                  <button type="button" class="x" data-img-act="del" data-j="${j}" aria-label="악보 삭제">✕</button>
                  <button type="button" data-img-act="right" data-j="${j}" ${j === s.images.length - 1 ? "disabled" : ""} aria-label="뒤로">▶</button>
                </div>
              </div>`).join("")}
            <label class="thumb thumb--add">
              <input type="file" accept="image/png,image/jpeg,image/webp,image/heic,image/heif,.heic,.heif" multiple hidden data-upload="${i}">
              <span>＋<br>악보 이미지<br>추가</span>
            </label>
          </div>
        </div>
      </div>`).join("");

    bindListTools(box, "songs", renderSongs, (song) => {
      const n = (song.images || []).length;
      if (n && !confirm(`이 찬양과 악보 ${n}장을 삭제할까요?`)) return false;
      (song.images || []).forEach((im) => im.path && S.pendingDeletes.push(im.path));
    });

    // 업로드
    $$("[data-upload]", box).forEach((inp) => inp.addEventListener("change", async () => {
      const files = Array.from(inp.files || []);
      inp.value = "";
      if (files.length) await uploadToSong(+inp.dataset.upload, files);
    }));
  }
  $("#songList").addEventListener("click", (e) => onSongImgAct(e));
  function onSongImgAct(e) {
    const b = e.target.closest("[data-img-act]");
    if (!b) return;
    e.stopPropagation();
    const i = +b.closest(".item").dataset.i, j = +b.dataset.j;
    const imgs = S.cur.data.songs[i].images;
    const act = b.dataset.imgAct;
    if (act === "left" && j > 0) [imgs[j - 1], imgs[j]] = [imgs[j], imgs[j - 1]];
    else if (act === "right" && j < imgs.length - 1) [imgs[j + 1], imgs[j]] = [imgs[j], imgs[j + 1]];
    else if (act === "del") {
      if (!confirm("이 악보 이미지를 뺄까요?")) return;
      const [rm] = imgs.splice(j, 1);
      if (rm?.path) S.pendingDeletes.push(rm.path);
    } else return;
    setDirty();
    renderSongs();
  }

  async function uploadFiles(files, onEach) {
    let ok = 0;
    for (let k = 0; k < files.length; k++) {
      const f = files[k];
      toast(`악보 올리는 중… (${k + 1}/${files.length})`);
      try {
        const res = await Store.uploadImage(f, S.cur.id);
        onEach(res, f);
        ok++;
      } catch (err) {
        toast(err.message || "업로드 실패", true);
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
    return ok;
  }
  async function uploadToSong(i, files) {
    const song = S.cur.data.songs[i];
    showUploading($$("#songList .item")[i]?.querySelector(".thumb--add"));
    const ok = await uploadFiles(files, (res) => song.images.push(res));
    if (ok) { setDirty(); toast(`악보 ${ok}장 추가됨 · 저장을 눌러주세요`); }
    renderSongs();
  }
  function showUploading(el) {
    if (!el) return;
    el.classList.add("thumb--loading");
    el.innerHTML = `<div class="spinner"></div>`;
  }

  // 여러 장 한번에
  const naturalSort = (a, b) => a.name.localeCompare(b.name, "ko", { numeric: true });
  const titleFromFile = (name) => {
    const stem = name.replace(/\.[^.]+$/, "");
    return stem.replace(/^\d+[\s._-]*/, "").replace(/[_]+/g, " ").trim() || stem;
  };
  async function bulkUpload(files) {
    files = files.filter((f) => /^image\//.test(f.type) || /\.(heic|heif)$/i.test(f.name)).sort(naturalSort);
    if (!files.length) return toast("이미지 파일만 올릴 수 있어요.", true);
    const drop = $("#bulkDrop strong");
    drop.textContent = "올리는 중…";
    const ok = await uploadFiles(files, (res, f) => {
      S.cur.data.songs.push({ title: titleFromFile(f.name), note: "", images: [res] });
    });
    drop.textContent = "악보 여러 장 한번에 올리기";
    if (ok) { setDirty(); toast(`찬양 ${ok}곡 추가됨 · 제목 확인 후 저장해 주세요`); }
    renderSongs();
  }
  $("#bulkInput").addEventListener("change", (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    bulkUpload(files);
  });
  const drop = $("#bulkDrop");
  ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add("is-over"); }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove("is-over"); }));
  drop.addEventListener("drop", (e) => bulkUpload(Array.from(e.dataTransfer.files || [])));

  $("#addSong").addEventListener("click", () => {
    S.cur.data.songs.push({ title: "", note: "", images: [] });
    setDirty(); renderSongs();
    $("#songList .item:last-child input")?.focus();
  });

  // ---------- 소식 ----------
  function renderNews() {
    const arr = S.cur.data.news;
    const box = $("#newsList");
    box.innerHTML = arr.map((n, i) => `
      <div class="item" data-i="${i}">
        ${itemHead(i, arr.length, n.title, "새 소식")}
        <div class="item__body">
          <label class="field"><span>제목</span><input type="text" data-bind="news.${i}.title" data-label value="${esc(n.title)}" placeholder="예) 12월 청년부 수련회 신청"></label>
          <label class="field"><span>내용</span><textarea rows="4" data-bind="news.${i}.body" placeholder="자세한 안내 (줄바꿈 그대로 보여요)">${esc(n.body)}</textarea></label>
          <div class="grid2">
            <label class="field"><span>분류 <em>선택</em></span><input type="text" list="tagList" data-bind="news.${i}.tag" value="${esc(n.tag)}" placeholder="공지 / 행사 / 모집"></label>
            <label class="field"><span>날짜·시간 <em>선택</em></span><input type="text" data-bind="news.${i}.date" value="${esc(n.date)}" placeholder="예) 12/6(토) 오후 2시"></label>
          </div>
          <label class="inlineCheck"><input type="checkbox" data-bind="news.${i}.pin" ${n.pin ? "checked" : ""}> 📌 중요 — 홈 화면에도 보이기</label>
          <details class="more" ${(n.link || n.image) ? "open" : ""}>
            <summary>신청 링크 · 포스터 이미지</summary>
            <div>
              <div class="grid2">
                <label class="field"><span>링크 주소</span><input type="url" data-bind="news.${i}.link" value="${esc(n.link)}" placeholder="https://forms.gle/..."></label>
                <label class="field"><span>버튼 글자</span><input type="text" data-bind="news.${i}.link_label" value="${esc(n.link_label)}" placeholder="신청하기"></label>
              </div>
              <div class="field"><span>포스터 / 이미지</span>
                <div class="newsImg">
                  ${n.image?.url ? `<img src="${esc(n.image.url)}" alt=""><button class="btn btn--ghost btn--sm" type="button" data-news-img-del="${i}">이미지 빼기</button>`
                    : `<label class="btn btn--ghost btn--sm">이미지 올리기<input type="file" accept="image/*" hidden data-news-img="${i}"></label>`}
                </div>
              </div>
            </div>
          </details>
        </div>
      </div>`).join("") + `<datalist id="tagList"><option value="공지"><option value="행사"><option value="모집"><option value="일정"><option value="축하"><option value="새가족"></datalist>`;

    bindListTools(box, "news", renderNews, (n) => { if (n.image?.path) S.pendingDeletes.push(n.image.path); });
    $$("[data-news-img]", box).forEach((inp) => inp.addEventListener("change", async () => {
      const f = inp.files?.[0];
      if (!f) return;
      const i = +inp.dataset.newsImg;
      toast("이미지 올리는 중…");
      try {
        S.cur.data.news[i].image = await Store.uploadImage(f, S.cur.id);
        setDirty(); renderNews(); toast("이미지 추가됨 · 저장을 눌러주세요");
      } catch (e) { toast(e.message, true); }
    }));
    $$("[data-news-img-del]", box).forEach((b) => b.addEventListener("click", (e) => {
      e.stopPropagation();
      const n = S.cur.data.news[+b.dataset.newsImgDel];
      if (n.image?.path) S.pendingDeletes.push(n.image.path);
      n.image = null;
      setDirty(); renderNews();
    }));
  }
  $("#addNews").addEventListener("click", () => {
    S.cur.data.news.push({ tag: "", title: "", body: "", date: "", link: "", link_label: "", pin: false, image: null });
    setDirty(); renderNews();
    $("#newsList .item:last-of-type input")?.focus();
  });

  // ---------- 섬김 ----------
  function renderServers() {
    const arr = S.cur.data.servers;
    const box = $("#serverList");
    box.innerHTML = arr.map((s, i) => `
      <div class="item" data-i="${i}">
        ${itemHead(i, arr.length, s.role, "섬김")}
        <div class="item__body">
          <div class="grid2">
            <label class="field"><span>역할</span><input type="text" data-bind="servers.${i}.role" data-label value="${esc(s.role)}" placeholder="예) 찬양 인도"></label>
            <label class="field"><span>이름</span><input type="text" data-bind="servers.${i}.names" value="${esc(s.names)}" placeholder="예) 홍길동, 김철수"></label>
          </div>
        </div>
      </div>`).join("");
    bindListTools(box, "servers", renderServers);
  }
  $("#addServer").addEventListener("click", () => {
    S.cur.data.servers.push({ role: "", names: "" });
    setDirty(); renderServers();
  });

  // =====================================================
  // 저장 / 미리보기 / 삭제
  // =====================================================
  async function save() {
    if (!S.cur || S.saving) return false;
    if (!S.cur.service_date) { toast("예배 날짜를 넣어주세요.", true); return false; }
    S.saving = true;
    const btn = $("#saveBtn");
    btn.disabled = true; btn.textContent = "저장 중…";
    try {
      const saved = await Store.save(S.cur);
      S.cur.id = saved.id;
      S.cur.updated_at = saved.updated_at;
      const dels = S.pendingDeletes.splice(0);
      for (const p of dels) { try { await Store.deleteImage(p); } catch (e) {} }
      await refreshList(saved.id);
      setDirty(false);
      toast(S.cur.published ? "저장했어요 · 주보에 바로 반영돼요" : "저장했어요 (아직 비공개)");
      return true;
    } catch (e) {
      toast(e.message || "저장하지 못했어요", true);
      return false;
    } finally {
      S.saving = false;
      btn.disabled = false; btn.textContent = "저장";
    }
  }
  $("#saveBtn").addEventListener("click", save);
  window.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(); }
  });

  $("#previewBtn").addEventListener("click", async () => {
    if (S.dirty) {
      if (!confirm("미리보기 전에 저장할게요. 괜찮을까요?")) return;
      if (!(await save())) return;
    }
    window.open(`./?preview=${encodeURIComponent(S.cur.id)}#home`, "_blank");
  });

  $("#deleteBtn").addEventListener("click", async () => {
    if (!S.cur?.id) return;
    if (!confirm(`${S.cur.service_date} 주보를 삭제할까요?\n악보 이미지도 함께 지워지고 되돌릴 수 없어요.`)) return;
    try {
      await Store.remove(S.cur);
      S.cur = null; S.dirty = false;
      await refreshList();
      if (S.rows.length) await openBulletin(S.rows[0].id);
      else showEmpty();
      toast("삭제했어요");
    } catch (e) {
      toast(e.message, true);
    }
  });

  window.addEventListener("beforeunload", (e) => {
    if (S.dirty) { e.preventDefault(); e.returnValue = ""; }
  });

  init();
})();
