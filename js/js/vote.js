// =====================================================
// 총회 투표 (청년용 화면)
// =====================================================
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

  let state = null;
  let lastKey = "";
  const picks = {};       // 라운드별 선택 내용 (화면이 새로 그려져도 유지)
  let sending = false;

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("is-show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("is-show"), 2200);
  }

  // ---------- 회칙 전문 ----------
  function renderBylaws() {
    const B = window.BYLAWS;
    $("#bylawBody").innerHTML = B.chapters.map((ch) => `
      <div class="bylaw__ch">${esc(ch.title)}</div>
      ${ch.articles.map(([h, t]) => `<div class="bylaw__art"><b>${esc(h)}</b><p>${esc(t)}</p></div>`).join("")}
    `).join("") + `<div class="bylaw__hist">${esc(B.history)}</div>`;
    $("#bylawFull summary").firstChild.textContent = `회칙 전문 보기 (${B.revised})`;
  }

  // ---------- 폴링 ----------
  async function poll() {
    try {
      const s = await Election.getState();
      $("#liveText").textContent = "실시간";
      const key = s.updated_at + "|" + Election.hasVoted(currentRound(s));
      if (key !== lastKey) {
        lastKey = key;
        state = s;
        render();
      }
    } catch (e) {
      $("#liveText").textContent = "다시 연결 중";
    }
    setTimeout(poll, 2000);
  }
  function currentRound(s) {
    if (s.stage === "agenda") return s.agenda.round;
    if (s.stage === "officers") return s.officersRound;
    return "";
  }

  // ---------- 화면 ----------
  function render() {
    const s = state;
    $("#eTitle").textContent = s.title;
    $("#eSummary").textContent = s.summary || "";
    document.title = s.title + " · 투표";

    const st = $("#stage");
    const round = currentRound(s);
    const latest = s.results[s.results.length - 1];

    if ((s.stage === "agenda" || s.stage === "officers") && Election.hasVoted(round)) {
      st.innerHTML = `<div class="stageCard done">
        <div class="done__check" aria-hidden="true"></div>
        <h3>투표했어요</h3>
        <p>개표가 끝나면 결과가 이 화면에 나와요.</p>
      </div>`;
    } else if (s.stage === "agenda") {
      st.innerHTML = agendaHTML(s);
      bindAgenda(s);
    } else if (s.stage === "nominate") {
      st.innerHTML = `<div class="stageCard">
        <p class="stageCard__eyebrow">후보 추천</p>
        <h3 class="stageCard__title">임원 후보를 추천받고 있어요</h3>
        <p class="stageCard__desc">뽑을 직책: ${s.positions.map(esc).join(" · ")}</p>
        ${s.candidates.length ? `<div class="candList">${s.candidates.map((n) => `<span>${esc(n)}</span>`).join("")}</div>`
          : `<p class="stageCard__desc" style="margin-top:16px">추천된 후보가 여기에 바로 나타나요.</p>`}
      </div>`;
    } else if (s.stage === "officers") {
      st.innerHTML = officersHTML(s);
      bindOfficers(s);
    } else if (s.stage === "result" && latest) {
      st.innerHTML = (latest.type === "officers" ? Election.finalHTML(s.results) : "") + Election.resultHTML(latest);
    } else {
      st.innerHTML = `<div class="stageCard waiting">
        <h3 class="stageCard__title">곧 시작합니다</h3>
        <p>진행에 맞춰 이 화면이 자동으로 바뀌어요.<br>창을 닫지 말고 기다려 주세요.</p>
      </div>`;
    }

    // 지난 결과
    const past = s.stage === "result" ? s.results.slice(0, -1) : s.results;
    $("#historyBox").innerHTML = past.length ? `
      <details class="history">
        <summary>지난 투표 결과 ${past.length}건 보기 ▾</summary>
        ${past.slice().reverse().map(Election.resultHTML).join("")}
      </details>` : "";
  }

  // ---------- 안건 ----------
  function agendaHTML(s) {
    const pick = picks[s.agenda.round];
    const opt = (v, label, cls) => `<button type="button" class="choice ${cls || ""} ${pick === v ? "is-on" : ""}" data-v="${v}"><span class="choice__dot"></span>${label}</button>`;
    return `<div class="stageCard">
      <p class="stageCard__eyebrow">안건 투표</p>
      <h3 class="stageCard__title">${esc(s.agenda.title)}</h3>
      ${s.agenda.desc ? `<p class="stageCard__desc">${esc(s.agenda.desc)}</p>` : ""}
      <div class="choices">
        ${opt("yes", "찬성")}
        ${opt("no", "반대", "choice--no")}
        ${opt("abstain", "기권", "choice--ab")}
      </div>
      <button class="submit" type="button" id="send" ${pick ? "" : "disabled"}>투표하기</button>
      <p class="submitNote">무기명 투표예요. 한 번 투표하면 바꿀 수 없어요.</p>
    </div>`;
  }
  function bindAgenda(s) {
    const r = s.agenda.round;
    $$("#stage .choice").forEach((b) => b.addEventListener("click", () => {
      picks[r] = b.dataset.v;
      $$("#stage .choice").forEach((x) => x.classList.toggle("is-on", x === b));
      $("#send").disabled = false;
    }));
    $("#send").addEventListener("click", async () => {
      const label = { yes: "찬성", no: "반대", abstain: "기권" }[picks[r]];
      if (!confirm(`‘${label}’(으)로 투표할까요?`)) return;
      await send(r, { agenda: picks[r] });
    });
  }

  // ---------- 임원 ----------
  function officersHTML(s) {
    const r = s.officersRound;
    const pick = picks[r] || (picks[r] = {});
    return `<div class="stageCard">
      <p class="stageCard__eyebrow">${esc(s.officersLabel || "임원 선출 투표")}</p>
      <h3 class="stageCard__title">직책마다 한 명씩 체크해 주세요</h3>
      <p class="stageCard__desc">한 사람은 한 직책에만 체크할 수 있어요.</p>
      <div class="ballot"><table>
        <thead><tr><th>후보</th>${s.positions.map((p) => `<th>${esc(p)}</th>`).join("")}</tr></thead>
        <tbody>${s.candidates.map((n, i) => `<tr><td class="name">${esc(n)}</td>${s.positions.map((p, j) =>
          `<td><button type="button" class="cell ${pick[p] === n ? "is-on" : ""}" data-c="${i}" data-p="${j}" aria-label="${esc(n)} ${esc(p)}"><span></span></button></td>`).join("")}</tr>`).join("")}
        </tbody>
      </table></div>
      <div class="ballotPick" id="pickSum"></div>
      <button class="submit" type="button" id="send">투표하기</button>
      <p class="submitNote">무기명 투표예요. 한 번 투표하면 바꿀 수 없어요.</p>
    </div>`;
  }
  function bindOfficers(s) {
    const r = s.officersRound;
    const pick = picks[r];
    const sum = () => {
      $("#pickSum").innerHTML = s.positions.map((p) => `<div><span>${esc(p)}</span>${pick[p] ? `<b>${esc(pick[p])}</b>` : `<span class="none">선택 안 함</span>`}</div>`).join("");
      $$("#stage .cell").forEach((c) => {
        const n = s.candidates[+c.dataset.c], p = s.positions[+c.dataset.p];
        c.classList.toggle("is-on", pick[p] === n);
      });
    };
    $$("#stage .cell").forEach((c) => c.addEventListener("click", () => {
      const n = s.candidates[+c.dataset.c], p = s.positions[+c.dataset.p];
      if (pick[p] === n) { delete pick[p]; return sum(); }
      // 같은 사람을 다른 직책에 체크했으면 해제
      Object.keys(pick).forEach((k) => { if (pick[k] === n) delete pick[k]; });
      pick[p] = n;
      sum();
    }));
    sum();
    $("#send").addEventListener("click", async () => {
      const missing = s.positions.filter((p) => !pick[p]);
      const lines = s.positions.map((p) => `${p}: ${pick[p] || "(기권)"}`).join("\n");
      if (missing.length === s.positions.length) return toast("한 명 이상 체크해 주세요.");
      if (!confirm(`이대로 투표할까요?\n\n${lines}${missing.length ? "\n\n체크하지 않은 직책은 기권 처리돼요." : ""}`)) return;
      const choice = {};
      s.positions.forEach((p) => { if (pick[p]) choice[p] = pick[p]; });
      await send(r, choice);
    });
  }

  async function send(round, choice) {
    if (sending) return;
    sending = true;
    const btn = $("#send");
    if (btn) { btn.disabled = true; btn.textContent = "보내는 중…"; }
    try {
      await Election.castVote(round, choice);
      toast("투표했어요!");
    } catch (e) {
      toast(e.message || "투표하지 못했어요. 다시 눌러주세요.");
    } finally {
      sending = false;
      lastKey = "";
      render();
    }
  }

  Store.applySeason(Store.todayISO());
  $("#eDate").textContent = Store.formatKDate(Store.todayISO());
  renderBylaws();
  poll();
})();
