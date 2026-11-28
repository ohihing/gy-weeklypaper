// =====================================================
// 총회 진행 (관리자 화면)
// =====================================================
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  const STAGE_LABEL = {
    waiting: "대기 화면", agenda: "안건 투표 중", nominate: "후보 보여주는 중",
    officers: "임원 투표 중", result: "결과 공개 중",
  };
  let S = null;
  let busy = false;

  function toast(msg, isError) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.toggle("is-error", !!isError);
    t.classList.add("is-show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("is-show"), isError ? 4000 : 2200);
  }

  // ---------- 로그인 ----------
  async function init() {
    if (Store.mode === "demo") { $("#modeBadge").hidden = false; return start(); }
    const session = await Store.getSession();
    if (session && await Store.checkAdmin()) return start();
    $("#loginView").hidden = false;
  }
  $("#loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("#loginErr").textContent = "";
    try {
      await Store.signIn($("#loginEmail").value.trim(), $("#loginPw").value);
      if (!(await Store.checkAdmin())) { await Store.signOut(); throw new Error("관리자 명단에 없는 계정이에요."); }
      $("#loginView").hidden = true;
      start();
    } catch (err) {
      $("#loginErr").textContent = /Invalid login/i.test(err.message) ? "이메일 또는 비밀번호가 맞지 않아요." : err.message;
    }
  });

  async function start() {
    $("#appView").hidden = false;
    try {
      S = await Election.getState();
    } catch (e) {
      toast("투표 데이터를 불러오지 못했어요. 총회용 SQL을 실행했는지 확인해 주세요.", true);
      S = Election.defaultState();
    }
    fillForm();
    renderStatus();
    tick();
  }

  // ---------- 폼 ----------
  function fillForm() {
    $("#fTitle").value = S.title;
    $("#fSummary").value = S.summary;
    $("#fAttend").value = S.attendance || "";
    $("#fAgTitle").value = S.agenda.title;
    $("#fAgDesc").value = S.agenda.desc;
    $("#fAgTh").value = S.agenda.threshold;
    $("#fPos").value = S.positions.join(",");
    $("#fCand").value = S.candidates.join("\n");
  }
  function readForm() {
    S.title = $("#fTitle").value.trim();
    S.summary = $("#fSummary").value;
    S.attendance = Math.max(0, parseInt($("#fAttend").value, 10) || 0);
    S.agenda.title = $("#fAgTitle").value.trim();
    S.agenda.desc = $("#fAgDesc").value.trim();
    S.agenda.threshold = $("#fAgTh").value;
    S.positions = $("#fPos").value.split(/[,，]/).map((s) => s.trim()).filter(Boolean);
    S.candidates = [...new Set($("#fCand").value.split("\n").map((s) => s.trim()).filter(Boolean))];
  }
  async function push(msg) {
    if (busy) return false;
    busy = true;
    try {
      await Election.setState(S);
      renderStatus();
      if (msg) toast(msg);
      return true;
    } catch (e) {
      toast("저장 실패: " + (e.message || e), true);
      return false;
    } finally { busy = false; }
  }

  function renderStatus() {
    $("#nowStage").textContent = STAGE_LABEL[S.stage] || S.stage;
    const open = S.stage === "agenda" || S.stage === "officers";
    $("#nowCount").hidden = !open;
    $("#startAgenda").disabled = S.stage === "agenda";
    $("#closeAgenda").disabled = S.stage !== "agenda";
    $("#startOfficers").disabled = S.stage === "officers";
    $("#closeOfficers").disabled = S.stage !== "officers";
    const res = S.results.slice().reverse();
    const fin = Election.finalOfficers(S.results);
    const ties = S.stage === "officers" ? [] :
      Object.keys(fin).filter((k) => fin[k].tie).map((k) => ({ position: k, winners: fin[k].names }));
    $("#resultBox").innerHTML = res.length ? `
      <div class="resHead">투표 결과</div>
      ${ties.length ? `<div class="box revoteBox">
        <b>동점이 나왔어요</b>
        <p class="help" style="margin:4px 0 0">확정된 직책은 그대로 두고, 동점 직책만 동점자끼리 다시 투표해요.</p>
        <div class="revote">${ties.map((p) => `<button class="btn btn--primary" type="button" data-revote="${esc(p.position)}">${esc(p.position)} 재투표 시작 · ${p.winners.map(esc).join(", ")}</button>`).join("")}</div>
      </div>` : ""}
      ${Election.finalHTML(S.results)}
      ${res.map(Election.resultHTML).join("")}` : "";
    $$("[data-revote]").forEach((b) => b.addEventListener("click", () => startRevote(b.dataset.revote)));
  }

  // 실시간 투표 수
  async function tick() {
    try {
      const round = S.stage === "agenda" ? S.agenda.round : S.stage === "officers" ? S.officersRound : "";
      if (round) {
        const n = await Election.countVotes(round);
        $("#voteCount").textContent = n;
        $("#voteBase").textContent = S.attendance ? `/ ${S.attendance}명 투표` : "명 투표";
      }
    } catch (e) {}
    setTimeout(tick, 2000);
  }

  // ---------- 버튼 ----------
  $("#saveBasic").addEventListener("click", () => { readForm(); push("저장했어요"); });
  $("#toWaiting").addEventListener("click", () => { readForm(); S.stage = "waiting"; push("대기 화면으로 바꿨어요"); });

  $("#startAgenda").addEventListener("click", () => {
    readForm();
    if (!S.agenda.title) return toast("안건 제목을 넣어주세요.", true);
    if (!confirm("안건 투표를 시작할까요?\n(이전 안건 투표 기록은 새로 시작돼요)")) return;
    S.agenda.round = Election.newRound("agenda");
    S.stage = "agenda";
    push("안건 투표를 시작했어요");
  });
  $("#closeAgenda").addEventListener("click", async () => {
    if (!confirm("안건 투표를 마감하고 결과를 공개할까요?")) return;
    readForm();
    try {
      const votes = await Election.listVotes(S.agenda.round);
      const r = Election.tallyAgenda(S, votes);
      S.results.push(r);
      S.stage = "result";
      // 결과에 따라 직책 자동 세팅
      S.positions = r.passed ? ["회장", "회계"] : ["회장", "총무", "회계"];
      $("#fPos").value = S.positions.join(",");
      await push(`${r.passed ? "가결" : "부결"} · 직책을 ${S.positions.join("·")}로 맞춰뒀어요`);
    } catch (e) { toast("집계 실패: " + e.message, true); }
  });

  $$(".chipBtn[data-pos]").forEach((b) => b.addEventListener("click", () => { $("#fPos").value = b.dataset.pos; }));

  $("#showNominate").addEventListener("click", () => {
    readForm();
    S.stage = "nominate";
    push(`후보 ${S.candidates.length}명을 화면에 띄웠어요`);
  });
  $("#startOfficers").addEventListener("click", () => {
    readForm();
    if (!S.positions.length) return toast("뽑을 직책을 넣어주세요.", true);
    if (S.candidates.length < 1) return toast("후보를 한 명 이상 넣어주세요.", true);
    if (!confirm(`임원 투표를 시작할까요?\n\n직책: ${S.positions.join(", ")}\n후보: ${S.candidates.join(", ")}`)) return;
    S.officersRound = Election.newRound("officers");
    S.officersLabel = "";
    S.stage = "officers";
    push("임원 투표를 시작했어요");
  });

  // 동점 직책만 재투표
  function startRevote(position) {
    const fin = Election.finalOfficers(S.results);
    if (!fin[position]?.tie) return;
    let cands = fin[position].names.slice();
    // 이미 다른 직책에 확정된 사람
    const elected = Object.keys(fin).filter((k) => k !== position && fin[k].name).map((k) => fin[k].name);
    const overlap = cands.filter((n) => elected.includes(n));
    if (overlap.length && cands.length - overlap.length >= 1 &&
        confirm(`${overlap.join(", ")} 님은 이미 다른 직책에 선출됐어요.\n${position} 재투표 후보에서 뺄까요?\n\n[확인] 빼기   [취소] 그대로 포함`)) {
      cands = cands.filter((n) => !elected.includes(n));
    }
    if (!confirm(`${position} 재투표를 시작할까요?\n\n후보: ${cands.join(", ")}\n(확정된 다른 직책은 그대로 유지돼요)`)) return;
    S.positions = [position];
    S.candidates = cands;
    $("#fPos").value = S.positions.join(",");
    $("#fCand").value = S.candidates.join("\n");
    S.officersRound = Election.newRound("officers");
    S.officersLabel = `${position} 재투표`;
    S.stage = "officers";
    push(`${position} 재투표를 시작했어요`);
  }
  $("#closeOfficers").addEventListener("click", async () => {
    if (!confirm("임원 투표를 마감하고 결과를 공개할까요?")) return;
    readForm();
    try {
      const votes = await Election.listVotes(S.officersRound);
      S.results.push(Election.tallyOfficers(S, votes, S.officersLabel || ""));
      S.stage = "result";
      await push("결과를 공개했어요");
    } catch (e) { toast("집계 실패: " + e.message, true); }
  });

  $("#resetAll").addEventListener("click", async () => {
    if (!confirm("모든 투표 기록과 결과를 지울까요?\n되돌릴 수 없어요.")) return;
    try {
      await Election.resetAll();
      const keep = { title: $("#fTitle").value.trim(), summary: $("#fSummary").value };
      S = { ...Election.defaultState(), ...keep };
      await Election.setState(S);
      fillForm(); renderStatus();
      toast("초기화했어요");
    } catch (e) { toast("초기화 실패: " + e.message, true); }
  });

  // ---------- QR ----------
  $("#qrBtn").addEventListener("click", () => {
    const url = new URL("vote.html", location.href).href;
    $("#qrUrl").textContent = url;
    try {
      const q = qrcode(0, "M");
      q.addData(url);
      q.make();
      $("#qrImg").innerHTML = q.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
    } catch (e) {
      $("#qrImg").innerHTML = `<p style="font-size:14px;color:#888">QR을 만들지 못했어요. 아래 주소를 공유해 주세요.</p>`;
    }
    $("#qr").hidden = false;
  });
  $("#qrClose").addEventListener("click", () => { $("#qr").hidden = true; });

  Store.applySeason(Store.todayISO());
  init();
})();
