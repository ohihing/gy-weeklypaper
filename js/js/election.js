// =====================================================
// 총회 투표 데이터 (Supabase 또는 데모 모드)
// =====================================================
(function () {
  const sb = Store.sb;
  const DEMO = Store.mode === "demo";
  const LS_STATE = "election_demo_state", LS_VOTES = "election_demo_votes";

  const DEFAULT_SUMMARY =
`· 선거권·피선거권: 정회원만 (준회원 X) — 제6조
· 임원 자격: 본 교회 등록 세례교인 + 회원 된 지 6개월 이상 — 제9조
· 회장 피선거권: 결혼하지 않은 청년회원 — 제10조
· 선출 방식: 총회 투표, 최다 득표자 선출 — 제10조
· 임원 구성: 회장·총무·회계 (운영상 필요에 따라 임원 수 조정 가능) — 제8조
· 임기: 1년 (1월 1일 ~ 12월 31일) — 제11조
· 회칙 개정: 총회 출석 2/3 이상 찬성 — 부칙 제2조`;

  function defaultState() {
    return {
      title: "2027년 청년부 임원 선출 총회",
      summary: DEFAULT_SUMMARY,
      stage: "waiting",            // waiting | agenda | nominate | officers | result
      attendance: 0,
      agenda: {
        title: "2027년 임원 체제 변경의 건",
        desc: "임원을 현재 3인(회장·총무·회계)에서 2인(회장·회계)으로 변경합니다.",
        threshold: "two_thirds",   // two_thirds | majority
        round: "",
      },
      candidates: [],
      positions: ["회장", "총무", "회계"],
      officersRound: "",
      results: [],                 // 결과 기록 (최신이 마지막)
      updated_at: new Date().toISOString(),
    };
  }

  const rid = (p) => p + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function voterToken() {
    let t = localStorage.getItem("voter_token");
    if (!t) {
      t = (crypto.randomUUID ? crypto.randomUUID() : rid("v"));
      localStorage.setItem("voter_token", t);
    }
    return t;
  }

  const Election = {
    demo: DEMO,
    defaultState,
    newRound: rid,
    voterToken,
    hasVoted(round) { return !!round && localStorage.getItem("voted:" + round) === "1"; },
    markVoted(round) { localStorage.setItem("voted:" + round, "1"); },

    async getState() {
      if (DEMO) {
        try { return { ...defaultState(), ...JSON.parse(localStorage.getItem(LS_STATE) || "{}") }; }
        catch (e) { return defaultState(); }
      }
      const { data, error } = await sb.from("election").select("state").eq("id", 1).maybeSingle();
      if (error) throw error;
      return { ...defaultState(), ...(data?.state || {}) };
    },
    async setState(state) {
      state.updated_at = new Date().toISOString();
      if (DEMO) { localStorage.setItem(LS_STATE, JSON.stringify(state)); return state; }
      const { error } = await sb.from("election").upsert({ id: 1, state });
      if (error) throw error;
      return state;
    },
    async castVote(round, choice) {
      const token = voterToken();
      if (DEMO) {
        const votes = JSON.parse(localStorage.getItem(LS_VOTES) || "[]");
        if (votes.some((v) => v.round === round && v.token === token)) throw new Error("이미 투표했어요.");
        votes.push({ round, token, choice });
        localStorage.setItem(LS_VOTES, JSON.stringify(votes));
        this.markVoted(round);
        return;
      }
      const { error } = await sb.from("votes").insert({ round, token, choice });
      if (error) {
        if (error.code === "23505" || /duplicate/i.test(error.message)) { this.markVoted(round); throw new Error("이미 투표했어요."); }
        if (/row-level security/i.test(error.message)) throw new Error("투표가 마감됐어요.");
        throw error;
      }
      this.markVoted(round);
    },
    async listVotes(round) {
      if (DEMO) return JSON.parse(localStorage.getItem(LS_VOTES) || "[]").filter((v) => v.round === round);
      const { data, error } = await sb.from("votes").select("choice").eq("round", round).limit(2000);
      if (error) throw error;
      return data || [];
    },
    async countVotes(round) {
      if (DEMO) return (await this.listVotes(round)).length;
      const { count, error } = await sb.from("votes").select("id", { count: "exact", head: true }).eq("round", round);
      if (error) throw error;
      return count || 0;
    },
    async resetAll() {
      if (DEMO) { localStorage.removeItem(LS_VOTES); localStorage.removeItem(LS_STATE); return; }
      await sb.from("votes").delete().neq("round", "");
    },

    // 지금까지의 임원 투표 결과를 모아 직책별 확정자 계산 (재투표 결과가 덮어씀)
    finalOfficers(results) {
      const final = {};
      (results || []).filter((r) => r.type === "officers").forEach((r) => {
        r.positions.forEach((p) => {
          if (p.winners.length === 1) final[p.position] = { name: p.winners[0], tie: false };
          else if (p.winners.length > 1) final[p.position] = { name: "", tie: true, names: p.winners };
          else if (!final[p.position]) final[p.position] = { name: "", tie: false };
        });
      });
      return final;
    },

    // ---------- 집계 ----------
    tallyAgenda(state, votes) {
      const c = { yes: 0, no: 0, abstain: 0 };
      votes.forEach((v) => { const k = v.choice?.agenda; if (k in c) c[k]++; });
      const total = c.yes + c.no + c.abstain;
      const base = state.attendance > 0 ? state.attendance : total;
      const two = state.agenda.threshold === "two_thirds";
      const need = two ? Math.ceil((base * 2) / 3) : Math.floor(base / 2) + 1;
      return {
        type: "agenda", title: state.agenda.title, desc: state.agenda.desc,
        counts: c, total, base, baseLabel: state.attendance > 0 ? "출석" : "투표",
        thresholdLabel: two ? "3분의 2 이상" : "과반수", need,
        passed: base > 0 && c.yes >= need,
        at: new Date().toISOString(),
      };
    },
    tallyOfficers(state, votes, label) {
      const positions = state.positions.map((p) => {
        const counts = {};
        state.candidates.forEach((n) => (counts[n] = 0));
        let abstain = 0;
        votes.forEach((v) => {
          const n = v.choice?.[p];
          if (n && n in counts) counts[n]++; else abstain++;
        });
        const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
        const top = sorted[0]?.[1] || 0;
        const winners = top > 0 ? sorted.filter(([, c]) => c === top).map(([n]) => n) : [];
        return { position: p, counts: sorted, abstain, winners, tie: winners.length > 1 };
      });
      // 한 사람이 여러 직책 1위인 경우 표시
      const firsts = {};
      positions.forEach((p) => p.winners.length === 1 && (firsts[p.winners[0]] = (firsts[p.winners[0]] || 0) + 1));
      const doubled = Object.keys(firsts).filter((n) => firsts[n] > 1);
      return { type: "officers", label: label || "", positions, total: votes.length, doubled, at: new Date().toISOString() };
    },
  };


  // ---------- 결과 화면 HTML (투표 페이지 · 관리 페이지 공용) ----------
  const esc = (s) => String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  function bar(label, n, max, cls) {
    const pct = max ? Math.round((n / max) * 100) : 0;
    return `<div class="bar ${cls || ""}"><div class="bar__top"><span>${esc(label)}</span><span>${n}표</span></div>
      <div class="bar__track"><div class="bar__fill" style="width:${pct}%"></div></div></div>`;
  }
  Election.finalHTML = function (results) {
    const f = Election.finalOfficers(results);
    const keys = Object.keys(f);
    if (!keys.length) return "";
    return `<div class="stageCard finalCard">
      <p class="stageCard__eyebrow">최종 선출 현황</p>
      <div class="finalList">${keys.map((k) => `<div class="finalRow">
        <span>${esc(k)}</span>
        ${f[k].name ? `<b>${esc(f[k].name)}</b>` : f[k].tie ? `<em>재투표 필요 (${f[k].names.map(esc).join(", ")})</em>` : `<em>미정</em>`}
      </div>`).join("")}</div>
    </div>`;
  };

  Election.resultHTML = function (r) {
    if (!r) return "";
    if (r.type === "agenda") {
      const max = Math.max(r.total, 1);
      return `<div class="stageCard result">
        <p class="stageCard__eyebrow">안건 결과</p>
        <h3 class="stageCard__title">${esc(r.title)}</h3>
        <span class="verdict ${r.passed ? "verdict--pass" : "verdict--fail"}">${r.passed ? "가결" : "부결"}</span>
        <div class="bars">
          ${bar("찬성", r.counts.yes, max)}
          ${bar("반대", r.counts.no, max, "bar--no")}
          ${bar("기권", r.counts.abstain, max, "bar--muted")}
        </div>
        <p class="resNote">총 ${r.total}표 · 기준: ${r.baseLabel} ${r.base}명의 ${r.thresholdLabel} 찬성 (${r.need}표 이상)</p>
      </div>`;
    }
    const blocks = r.positions.map((p) => {
      const max = Math.max(...p.counts.map(([, c]) => c), 1);
      return `<div class="posBlock">
        <div class="posBlock__head">
          <span class="posBlock__name">${esc(p.position)}</span>
          <span class="posBlock__winner">${p.tie ? "동점" : (p.winners[0] ? esc(p.winners[0]) : "-")}</span>
        </div>
        <div class="bars">${p.counts.map(([n, c]) => bar(n, c, max, p.winners.includes(n) && !p.tie ? "bar--win" : (c ? "" : "bar--muted"))).join("")}</div>
        ${p.abstain ? `<p class="resNote">기권/미선택 ${p.abstain}표</p>` : ""}
        ${p.tie ? `<div class="warn">${p.winners.map(esc).join(", ")} 동점 — 재투표가 필요해요</div>` : ""}
      </div>`;
    }).join("");
    return `<div class="stageCard result">
      <p class="stageCard__eyebrow">${r.label ? esc(r.label) + " 결과" : "임원 선출 결과"}</p>
      <h3 class="stageCard__title">총 ${r.total}명 투표</h3>
      ${r.doubled.length ? `<div class="warn">${r.doubled.map(esc).join(", ")} 님이 여러 직책에서 1위예요. 진행자 안내에 따라 정리할게요.</div>` : ""}
      <div style="margin-top:8px">${blocks}</div>
    </div>`;
  };

  window.Election = Election;
})();
