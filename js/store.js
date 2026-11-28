// =====================================================
// 데이터 저장소 (Supabase 또는 데모 모드)
// 주보 페이지(index.html)와 관리자(admin.html)가 함께 사용
// =====================================================
(function () {
  const CFG = window.BULLETIN_CONFIG || {};
  const USE_SB = !!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY && window.supabase);
  const BUCKET = "sheets";
  const LS_KEY = "bulletin_demo_v1";

  const CREED = `나는 전능하신 아버지 하나님,
천지의 창조주를 믿습니다.
나는 그의 유일하신 아들,
우리 주 예수 그리스도를 믿습니다.
그는 성령으로 잉태되어
동정녀 마리아에게서 나시고,
본디오 빌라도에게 고난을 받아
십자가에 못 박혀 죽으시고,
장사된 지 사흘만에
죽은 자 가운데서 다시 살아나셨으며,
하늘에 오르시어 전능하신 아버지 하나님
우편에 앉아 계시다가,
거기로부터 살아있는 자와
죽은 자를 심판하러 오십니다.
나는 성령을 믿으며,
거룩한 공교회와 성도의 교제와
죄를 용서 받는 것과 몸의 부활과
영생을 믿습니다.
아멘.`;

  // 빈 주보 기본 틀
  function emptyBulletin() {
    return {
      welcome: "환영합니다.\n금촌교회 청년부입니다.",
      theme: "",
      sermon: { title: "", preacher: "", ref: "", verses: [], summary: "", questions: [] },
      order: [],
      songs: [],
      news: [],
      prayers: [],
      servers: [],
    };
  }

  // 데모(첫 화면 확인용) 데이터 — 기존 주보 내용 그대로
  function demoBulletin() {
    return {
      welcome: "환영합니다.\n금촌교회 청년부입니다.",
      theme: "대림절 첫째 주일",
      sermon: {
        title: "하나님의 능력, 예수 그리스도",
        preacher: "심광일 목사님",
        ref: "사도행전 19장 11~20절",
        verses: [
          "11. 하나님이 바울의 손으로 놀라운 능력을 행하게 하시니",
          "12. 심지어 사람들이 바울의 몸에서 손수건이나 앞치마를 가져다가 병든 사람에게 얹으면 그 병이 떠나고 악귀도 나가더라",
          "13. 이에 돌아다니며 마술하는 어떤 유대인들이 시험삼아 악귀 들린 자들에게 주 예수의 이름을 불러 말하되 내가 바울이 전파하는 예수를 의지하여 너희에게 명하노라 하더라",
          "14. 유대의 한 제사장 스게와의 일곱 아들도 이 일을 행하더니",
          "15. 악귀가 대답하여 이르되 내가 예수도 알고 바울도 알거니와 너희는 누구냐 하며",
          "16. 악귀 들린 사람이 그들에게 뛰어올라 눌러 이기니 그들이 상하여 벗은 몸으로 그 집에서 도망하는지라",
          "17. 에베소에 사는 유대인과 헬라인들이 다 이 일을 알고 두려워하며 주 예수의 이름을 높이고",
          "18. 믿은 사람들이 많이 와서 자복하여 행한 일을 알리며",
          "19. 또 마술을 행하던 많은 사람이 그 책을 모아 가지고 와서 모든 사람 앞에서 불사르니 그 책 값을 계산한즉 은 오만이나 되더라",
          "20. 이와 같이 주의 말씀이 힘이 있어 흥왕하여 세력을 얻으니라",
        ],
        summary: "",
        questions: [
          "스게와의 아들들처럼, 예수님을 '남의 이야기'로만 알고 있던 부분은 없었나요?",
          "이번 한 주, 내가 내려놓고 '불살라야' 할 것은 무엇인가요?",
        ],
      },
      order: [
        { title: "예배의 시작", leader: "다같이", desc: "사도신경", link: "", fold_title: "사도신경 전문 보기", fold_text: CREED, show_verses: false },
        { title: "찬양", leader: "인도자", desc: "", link: "praise", fold_title: "", fold_text: "", show_verses: false },
        { title: "기도", leader: "", desc: "", link: "", fold_title: "", fold_text: "", show_verses: false },
        { title: "성경봉독", leader: "다같이", desc: "사도행전 19장 11~20절", link: "", fold_title: "", fold_text: "", show_verses: true },
        { title: "말씀", leader: "심광일 목사님", desc: "“하나님의 능력, 예수 그리스도”", link: "sermon", fold_title: "", fold_text: "", show_verses: false },
        { title: "축도", leader: "심광일 목사님", desc: "", link: "", fold_title: "", fold_text: "", show_verses: false },
        { title: "소식 및 공지", leader: "배태욱 청년", desc: "", link: "news", fold_title: "", fold_text: "", show_verses: false },
        { title: "목장모임", leader: "목장별", desc: "말씀 나눔 질문으로 함께 나눠요", link: "sermon", fold_title: "", fold_text: "", show_verses: false },
      ],
      songs: [
        { title: "주 발 앞에 나 엎드려", note: "", images: [{ url: "assets/001.png", path: null }] },
        { title: "주 하나님 독생자 예수", note: "", images: [{ url: "assets/002.jpg", path: null }] },
        { title: "생명의 양식", note: "", images: [{ url: "assets/003.jpg", path: null }] },
        { title: "아 하나님의 은혜로", note: "찬송가 310장", images: [{ url: "assets/004.jpg", path: null }] },
        { title: "슬픈 마음 있는 자", note: "", images: [{ url: "assets/005.jpg", path: null }] },
      ],
      news: [
        { tag: "공지", title: "소식 제목을 입력해 주세요", body: "관리자 페이지에서 이번 주 청년부 소식을 입력하면 여기에 보여요.", date: "", link: "", pin: true },
      ],
      prayers: [
        "청년부 공동체가 말씀 위에 바로 서도록",
        "대림절 기간, 기다림 속에 소망을 붙들도록",
      ],
      servers: [
        { role: "찬양 인도", names: "" },
        { role: "광고", names: "배태욱" },
      ],
    };
  }

  // ---------- 날짜 유틸 ----------
  function todayISO() {
    const d = new Date();
    const off = d.getTimezoneOffset();
    return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
  }
  function nextSundayISO(fromISO) {
    const d = fromISO ? new Date(fromISO + "T00:00:00") : new Date();
    const add = (7 - d.getDay()) % 7 || (fromISO ? 7 : 0);
    d.setDate(d.getDate() + add);
    const off = d.getTimezoneOffset();
    return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
  }
  function formatKDate(iso, withYear = true) {
    if (!iso) return "";
    const d = new Date(iso + "T00:00:00");
    const days = ["일", "월", "화", "수", "목", "금", "토"];
    const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
    const wd = d.getDay() === 0 ? "주일" : days[d.getDay()] + "요일";
    return (withYear ? `${y}년 ` : "") + `${m}월 ${day}일 ${wd}`;
  }

  // ---------- 데모 모드 저장소 (localStorage) ----------
  function lsLoad() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    const seed = [{ id: "demo-1", service_date: "2026-11-29", published: true, data: demoBulletin(), updated_at: new Date().toISOString() }];
    return seed;
  }
  function lsSave(rows) {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(rows));
    } catch (e) {
      throw new Error("데모 모드 저장 공간이 가득 찼어요. Supabase 연결 후 사용해 주세요.");
    }
  }
  const uid = () => "id-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

  // ---------- Supabase ----------
  let sb = null;
  if (USE_SB) {
    sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
  }

  function normalize(row) {
    if (!row) return null;
    const base = emptyBulletin();
    const d = row.data || {};
    return {
      ...row,
      data: {
        ...base,
        ...d,
        sermon: { ...base.sermon, ...(d.sermon || {}) },
      },
    };
  }

  // ---------- 이미지 준비 (크기 줄이기 / 형식 변환) ----------
  const MAX_SIDE = 2400;
  async function prepareImage(file) {
    const okTypes = ["image/png", "image/jpeg", "image/webp"];
    const isOk = okTypes.includes(file.type);
    let bmp;
    try {
      bmp = await createImageBitmap(file);
    } catch (e) {
      if (isOk) return { blob: file, type: file.type };
      throw new Error(`"${file.name}" 형식은 열 수 없어요. JPG나 PNG로 올려주세요.`);
    }
    const big = Math.max(bmp.width, bmp.height) > MAX_SIDE;
    const heavy = file.size > 2.5 * 1024 * 1024;
    if (isOk && !big && !heavy) return { blob: file, type: file.type };

    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    const outType = file.type === "image/png" && !heavy ? "image/png" : "image/jpeg";
    if (outType === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); }
    ctx.drawImage(bmp, 0, 0, w, h);
    const blob = await new Promise((res) => canvas.toBlob(res, outType, 0.9));
    return { blob, type: outType };
  }
  function blobToDataURL(blob) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = rej;
      r.readAsDataURL(blob);
    });
  }
  async function shrinkForDemo(blob) {
    // 데모 모드는 브라우저 저장공간이 작아서 작게 줄여 저장
    const bmp = await createImageBitmap(blob);
    const scale = Math.min(1, 1100 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.72);
  }


  // ---------- 교회력 (절기 색 · 예장 통합 기준) ----------
  // 보라: 대림절·사순절 / 흰색: 성탄절·주현절·수세주일·산상변모주일·부활절·삼위일체주일
  // 빨강: 종려주일·고난주간·성령강림주일 / 검정: 성금요일 / 초록: 그 밖의 주일(주현절 후·성령강림절 후)
  const SEASON_COLORS = {
    purple: { color: "#4A2C6D", tint: "#F3EFF7", coverBg: "#4A2C6D", coverInk: "#FFFFFF", colorName: "보라" },
    white:  { color: "#8A6620", tint: "#F8F3E7", coverBg: "#FFFFFF", coverInk: "#1F1E1D", colorName: "흰색" },
    green:  { color: "#22503C", tint: "#EEF4F0", coverBg: "#22503C", coverInk: "#FFFFFF", colorName: "초록" },
    red:    { color: "#8C2323", tint: "#F8EDEC", coverBg: "#8C2323", coverInk: "#FFFFFF", colorName: "빨강" },
    black:  { color: "#2A2928", tint: "#F0EFED", coverBg: "#2A2928", coverInk: "#FFFFFF", colorName: "검정" },
  };
  SEASON_COLORS.gold = SEASON_COLORS.white; // 예전 설정 호환
  function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(y, month - 1, day);
  }
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const ORD = ["첫째", "둘째", "셋째", "넷째", "다섯째", "여섯째", "일곱째"];
  function season(iso) {
    const d = iso ? new Date(iso + "T00:00:00") : new Date();
    d.setHours(0, 0, 0, 0);
    const y = d.getFullYear(), t = d.getTime(), sun = d.getDay() === 0;
    const same = (x) => x.getTime() === t;
    const xmas = new Date(y, 11, 25);
    const adv4 = addDays(xmas, -(xmas.getDay() === 0 ? 7 : xmas.getDay()));
    const adv1 = addDays(adv4, -21);
    const epi = new Date(y, 0, 6);
    const baptism = addDays(epi, 7 - epi.getDay());          // 주현절 다음 주일 = 수세주일
    const E = easter(y), ash = addDays(E, -46), lent1 = addDays(E, -42);
    const transfig = addDays(ash, -3);                        // 재의 수요일 전 주일 = 산상변모주일
    const palm = addDays(E, -7), goodFri = addDays(E, -2), pent = addDays(E, 49), trinity = addDays(E, 56);
    const wk = (start) => Math.floor((t - start.getTime()) / 6048e5);
    let key, name, label;
    if (t >= adv1.getTime() && t < xmas.getTime()) {
      key = "purple"; name = "대림절"; label = sun ? `대림절 ${ORD[wk(adv1)]} 주일` : name;
    } else if (t >= xmas.getTime() || t < epi.getTime()) {
      key = "white"; name = "성탄절"; label = (d.getMonth() === 11 && d.getDate() === 25) ? "성탄절" : sun ? "성탄절 후 주일" : name;
    } else if (same(epi)) {
      key = "white"; name = "주현절"; label = "주현절";
    } else if (same(baptism)) {
      key = "white"; name = "주현절"; label = "주님의 수세주일";
    } else if (same(transfig)) {
      key = "white"; name = "주현절"; label = "산상변모주일";
    } else if (t < ash.getTime()) {
      key = "green"; name = "주현절"; label = sun ? `주현절 후 ${ORD[Math.min(wk(baptism), 6)]} 주일` : "주현절 후";
    } else if (t < palm.getTime()) {
      key = "purple"; name = "사순절"; label = sun && t >= lent1.getTime() ? `사순절 ${ORD[wk(lent1)]} 주일` : name;
    } else if (same(goodFri)) {
      key = "black"; name = "고난주간"; label = "성금요일";
    } else if (t < E.getTime()) {
      key = "red"; name = "고난주간"; label = same(palm) ? "종려주일" : name;
    } else if (t < pent.getTime()) {
      key = "white"; name = "부활절"; label = same(E) ? "부활주일" : sun ? `부활절 ${ORD[wk(E)]} 주일` : name;
    } else if (same(pent)) {
      key = "red"; name = "성령강림절"; label = "성령강림주일";
    } else if (same(trinity)) {
      key = "white"; name = "성령강림절"; label = "삼위일체주일";
    } else {
      key = "green"; name = "성령강림절 후"; label = sun ? "성령강림절 후 주일" : "";
    }
    return { key, name, label, ...SEASON_COLORS[key] };
  }
  function applySeason(iso, override) {
    const s = season(iso);
    const k = SEASON_COLORS[override] ? (override === "gold" ? "white" : override) : s.key;
    const c = SEASON_COLORS[k];
    const html = document.documentElement;
    html.style.setProperty("--season", c.color);
    html.style.setProperty("--season-tint", c.tint);
    html.style.setProperty("--cover-bg", c.coverBg);
    html.style.setProperty("--cover-ink", c.coverInk);
    html.dataset.season = k;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", k === "white" ? "#FBFAF8" : c.color);
    return { ...s, key: k, color: c.color, tint: c.tint, coverBg: c.coverBg, coverInk: c.coverInk };
  }

  // =====================================================
  // 공개 API
  // =====================================================
  const Store = {
    mode: USE_SB ? "supabase" : "demo",
    sb,
    CREED,
    emptyBulletin,
    todayISO,
    nextSundayISO,
    formatKDate,
    season,
    applySeason,
    SEASON_COLORS,

    // --- 주보 페이지용 ---
    async getLatestPublished() {
      if (!USE_SB) {
        const rows = lsLoad().filter((r) => r.published).sort((a, b) => b.service_date.localeCompare(a.service_date));
        return normalize(rows[0]);
      }
      const { data, error } = await sb.from("bulletins").select("*").eq("published", true)
        .order("service_date", { ascending: false }).limit(1);
      if (error) throw error;
      return normalize(data && data[0]);
    },
    async getByDate(date) {
      if (!USE_SB) return normalize(lsLoad().find((r) => r.service_date === date && r.published));
      const { data, error } = await sb.from("bulletins").select("*").eq("service_date", date).eq("published", true).limit(1);
      if (error) throw error;
      return normalize(data && data[0]);
    },
    async getById(id) {
      // 미리보기(관리자 로그인 상태)에서만 비공개 주보도 보임
      if (!USE_SB) return normalize(lsLoad().find((r) => r.id === id));
      const { data, error } = await sb.from("bulletins").select("*").eq("id", id).limit(1);
      if (error) throw error;
      return normalize(data && data[0]);
    },
    async listPublished() {
      if (!USE_SB) {
        return lsLoad().filter((r) => r.published)
          .sort((a, b) => b.service_date.localeCompare(a.service_date))
          .map((r) => ({ id: r.id, service_date: r.service_date, title: r.data?.sermon?.title || "", theme: r.data?.theme || "" }));
      }
      const { data, error } = await sb.from("bulletins")
        .select("id,service_date,title:data->sermon->>title,theme:data->>theme")
        .eq("published", true).order("service_date", { ascending: false }).limit(200);
      if (error) throw error;
      return data || [];
    },

    // --- 관리자용 ---
    async getSession() {
      if (!USE_SB) return { user: { email: "데모 관리자" } };
      const { data } = await sb.auth.getSession();
      return data.session;
    },
    async signIn(email, password) {
      if (!USE_SB) return { user: { email: "데모 관리자" } };
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      return data.session;
    },
    async signOut() {
      if (USE_SB) await sb.auth.signOut();
    },
    async checkAdmin() {
      if (!USE_SB) return true;
      const { data, error } = await sb.rpc("is_admin");
      if (error) return false;
      return !!data;
    },
    async listAll() {
      if (!USE_SB) {
        return lsLoad().sort((a, b) => b.service_date.localeCompare(a.service_date))
          .map((r) => ({ id: r.id, service_date: r.service_date, published: r.published, title: r.data?.sermon?.title || "", updated_at: r.updated_at }));
      }
      const { data, error } = await sb.from("bulletins")
        .select("id,service_date,published,updated_at,title:data->sermon->>title")
        .order("service_date", { ascending: false }).limit(300);
      if (error) throw error;
      return data || [];
    },
    async save(row) {
      const payload = { service_date: row.service_date, published: !!row.published, data: row.data, updated_at: new Date().toISOString() };
      if (!USE_SB) {
        const rows = lsLoad();
        if (rows.some((r) => r.service_date === row.service_date && r.id !== row.id)) {
          throw new Error("같은 날짜의 주보가 이미 있어요.");
        }
        let saved;
        if (row.id) {
          const i = rows.findIndex((r) => r.id === row.id);
          saved = { ...rows[i], ...payload };
          rows[i] = saved;
        } else {
          saved = { id: uid(), ...payload };
          rows.push(saved);
        }
        lsSave(rows);
        return saved;
      }
      if (row.id) {
        const { data, error } = await sb.from("bulletins").update(payload).eq("id", row.id).select().single();
        if (error) throw friendly(error);
        return data;
      }
      const { data, error } = await sb.from("bulletins").insert(payload).select().single();
      if (error) throw friendly(error);
      return data;
    },
    async remove(row) {
      const paths = (row.data?.songs || []).flatMap((s) => (s.images || []).map((im) => im.path)).filter(Boolean);
      if (!USE_SB) {
        lsSave(lsLoad().filter((r) => r.id !== row.id));
        return;
      }
      if (paths.length) await sb.storage.from(BUCKET).remove(paths);
      const { error } = await sb.from("bulletins").delete().eq("id", row.id);
      if (error) throw friendly(error);
    },
    async uploadImage(file, folder) {
      const { blob, type } = await prepareImage(file);
      if (!USE_SB) {
        return { url: await shrinkForDemo(blob), path: null };
      }
      const ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
      const path = `${folder || "misc"}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: type, cacheControl: "31536000", upsert: false });
      if (error) throw friendly(error);
      const { data } = sb.storage.from(BUCKET).getPublicUrl(path);
      return { url: data.publicUrl, path };
    },
    async deleteImage(path) {
      if (!USE_SB || !path) return;
      await sb.storage.from(BUCKET).remove([path]);
    },
    resetDemo() {
      localStorage.removeItem(LS_KEY);
    },
  };

  function friendly(error) {
    const msg = error?.message || String(error);
    if (/duplicate key|unique/i.test(msg)) return new Error("같은 날짜의 주보가 이미 있어요.");
    if (/row-level security|violates|permission|not authorized|Unauthorized/i.test(msg)) {
      return new Error("권한이 없어요. 관리자 명단(admins)에 이 이메일이 등록돼 있는지 확인해 주세요.");
    }
    return new Error(msg);
  }

  window.Store = Store;
})();
