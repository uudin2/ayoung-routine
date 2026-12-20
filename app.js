/* 아영이 하루 루틴 — Firebase Realtime Database REST + SSE */
(() => {
  'use strict';

  const FB = 'https://ayoung-routine-default-rtdb.firebaseio.com';
  const IMG_BASE = 'assets/';
  const IMG_VER = '?v=20261221c';
  const ALLOWED_IMGS = ['lotion.png', 'hanja.png', 'homework.png', 'reading.png', 'desk.png', 'history.png', 'medicine.png', 'floss.png'];
  const KST_OFFSET_MIN = 9 * 60;

  const DEFAULT_SETTINGS = { bedtime: '21:00', wakeTime: '07:30', schoolTime: '08:30', rewardTitle: '원하는 소원 or 선물' };
  const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];
  const GO_LINKS = {
    hanja: { href: 'hanja/', label: '🀄 한자·사자성어 풀러 가기' },
    history_quiz: { href: 'history/', label: '📚 스토리 한국사 1 풀러 가기' },
    history_ebs: { href: 'history/', label: '📚 스토리 한국사 1 풀러 가기' },
    history: { href: 'history/', label: '📚 스토리 한국사 1 풀러 가기' },
  };

  let raw = {};
  let state = {
    missions: { morning: [], evening: [], weekend: [] },
    days: {},
    stamps: { total: 0, goal: 100, rewardsClaimed: 0 },
    chat: [],
    settings: { ...DEFAULT_SETTINGS },
  };

  let todayStr = '';
  let activeTab = 'tasks';
  let activeSection = 'morning';

  let es = null;
  let sseOk = false;
  let lastSync = 0;
  let fullBusy = false;
  let renderQueued = false;
  let lastChatCount = -1;

  let sheetMission = null;
  let sheetPhoto = null;

  /* ───────────── 시간/날짜 (한국 시간 기준) ───────────── */
  function pad2(n) { return String(n).padStart(2, '0'); }

  function kstNow() {
    const d = new Date();
    return new Date(d.getTime() + (d.getTimezoneOffset() + KST_OFFSET_MIN) * 60000);
  }

  function kstFromTs(ms) {
    const d = new Date(ms);
    return new Date(d.getTime() + (d.getTimezoneOffset() + KST_OFFSET_MIN) * 60000);
  }

  function dateStr(d) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function parseHM(v, fallback) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(v || ''));
    if (!m) return fallback;
    const h = Number(m[1]), mi = Number(m[2]);
    if (h > 23 || mi > 59) return fallback;
    return h * 60 + mi;
  }

  function fmtHM(mins) {
    const m = ((Math.round(mins) % 1440) + 1440) % 1440;
    return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60);
  }

  function fmtRemain(remMin) {
    if (remMin < 1) return '1분 미만';
    const total = Math.ceil(remMin);
    const h = Math.floor(total / 60), m = total % 60;
    if (h > 0) return m > 0 ? `${h}시간 ${m}분` : `${h}시간`;
    return `${m}분`;
  }

  /* ───────────── 데이터 정규화 ───────────── */
  function asArray(v) {
    if (Array.isArray(v)) return v;
    if (v && typeof v === 'object') return Object.values(v);
    return [];
  }

  function sanitizeImg(img) {
    return ALLOWED_IMGS.includes(img) ? img : 'reading.png';
  }

  function normMissions(rawM) {
    const grp = (v) => asArray(v)
      .filter((m) => m && typeof m === 'object' && m.id != null && String(m.id).trim() !== '')
      .map((m) => {
        const out = {
          id: String(m.id),
          title: String(m.title == null ? '' : m.title).trim() || '이름 없는 미션',
          img: sanitizeImg(m.img),
        };
        if (Array.isArray(m.days)) out.days = m.days.map(Number).filter((n) => n >= 0 && n <= 6);
        return out;
      });
    const m = rawM && typeof rawM === 'object' ? rawM : {};
    return { morning: grp(m.morning), evening: grp(m.evening), weekend: grp(m.weekend) };
  }

  function normStamps(s) {
    s = s && typeof s === 'object' ? s : {};
    const goal = Number(s.goal) > 0 ? Math.round(Number(s.goal)) : 100;
    return {
      total: Math.max(0, Math.round(Number(s.total) || 0)),
      goal,
      rewardsClaimed: Math.max(0, Math.round(Number(s.rewardsClaimed) || 0)),
    };
  }

  function normHM(v, fb) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(v || ''));
    if (!m) return fb;
    const h = Number(m[1]), mi = Number(m[2]);
    if (h > 23 || mi > 59) return fb;
    return pad2(h) + ':' + pad2(mi);
  }

  function normSettings(s) {
    s = s && typeof s === 'object' ? s : {};
    return {
      bedtime: normHM(s.bedtime, DEFAULT_SETTINGS.bedtime),
      wakeTime: normHM(s.wakeTime, DEFAULT_SETTINGS.wakeTime),
      schoolTime: normHM(s.schoolTime, DEFAULT_SETTINGS.schoolTime),
      rewardTitle: String(s.rewardTitle || '').trim() || DEFAULT_SETTINGS.rewardTitle,
    };
  }

  function normChat(c) {
    return asArray(c)
      .filter((x) => x && typeof x === 'object' && String(x.text == null ? '' : x.text).trim() !== '')
      .map((x) => ({
        id: String(x.id || ''),
        sender: x.sender === 'mom' ? 'mom' : 'ayoung',
        text: String(x.text),
        time: Number(x.time) || 0,
      }))
      .sort((a, b) => a.time - b.time);
  }

  function normalizeAll(d) {
    d = d && typeof d === 'object' ? d : {};
    state = {
      missions: normMissions(d.missions),
      days: d.days && typeof d.days === 'object' ? d.days : {},
      stamps: normStamps(d.stamps),
      chat: normChat(d.chat),
      settings: normSettings(d.settings),
    };
  }

  function statusOf(id) {
    const day = state.days[todayStr];
    const st = day && day.statuses && day.statuses[id];
    if (!st || typeof st !== 'object') return { state: 'todo', photo: '', updatedAt: 0 };
    return {
      state: ['todo', 'pending', 'approved'].includes(st.state) ? st.state : 'todo',
      photo: typeof st.photo === 'string' ? st.photo : '',
      updatedAt: Number(st.updatedAt) || 0,
    };
  }

  function dayApplies(m, dow) {
    return !m.days || !m.days.length || m.days.includes(dow);
  }

  function daysLabel(days) {
    const set = new Set(days || []);
    if (set.size === 4 && [1, 2, 3, 4].every((d) => set.has(d))) return '월~목';
    if (set.size === 3 && [5, 6, 0].every((d) => set.has(d))) return '금~일';
    return Array.from(set).map((d) => WEEKDAY[d]).join('·');
  }

  function todayMissions() {
    const dow = kstNow().getDay();
    const m = state.missions;
    const weekendList = m.weekend.map((x) => (x.days && x.days.length ? x : { ...x, days: [5, 6, 0] }));
    return {
      morning: m.morning.filter((x) => dayApplies(x, dow)),
      evening: m.evening.filter((x) => dayApplies(x, dow)),
      weekendToday: weekendList.filter((x) => dayApplies(x, dow)),
      dow,
    };
  }

  function allMissionsFlat() {
    return [...state.missions.morning, ...state.missions.evening, ...state.missions.weekend];
  }

  function findMission(id) {
    return allMissionsFlat().find((m) => m.id === id) || null;
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ───────────── Firebase 실시간(SSE) + 폴링 ───────────── */
  function applyPut(path, data) {
    const parts = String(path || '/').split('/').filter(Boolean);
    if (!parts.length) {
      raw = data && typeof data === 'object' ? data : {};
    } else {
      let cur = raw;
      for (let i = 0; i < parts.length - 1; i++) {
        const k = parts[i];
        if (cur[k] == null || typeof cur[k] !== 'object') cur[k] = {};
        cur = cur[k];
      }
      const last = parts[parts.length - 1];
      if (data === null || data === undefined) delete cur[last];
      else cur[last] = data;
    }
    normalizeAll(raw);
    schedRender();
  }

  function applyPatch(path, data) {
    if (data === null || typeof data !== 'object') { applyPut(path, data); return; }
    if (Array.isArray(data)) { applyPut(path, data); return; }
    const keys = Object.keys(data);
    if (keys.length && keys.every((k) => k.startsWith('/'))) {
      // 상대 경로 키로 온 patch
      const base = String(path || '/').replace(/\/+$/, '');
      for (const k of keys) applyPut((base === '' ? '' : base) + k, data[k]);
      return;
    }
    const parts = String(path || '/').split('/').filter(Boolean);
    let cur = raw;
    for (const p of parts) {
      if (cur[p] == null || typeof cur[p] !== 'object') cur[p] = {};
      cur = cur[p];
    }
    for (const k of keys) {
      if (data[k] === null) delete cur[k];
      else cur[k] = data[k];
    }
    normalizeAll(raw);
    schedRender();
  }

  function connectSSE() {
    if (typeof EventSource === 'undefined') return;
    try {
      es = new EventSource(`${FB}/routine.json`);
    } catch (e) { return; }
    es.addEventListener('open', () => {
      sseOk = true;
      markSync();
      updateConn();
    });
    es.addEventListener('put', (ev) => {
      try { const m = JSON.parse(ev.data); applyPut(m.path, m.data); markSync(); } catch (e) {}
    });
    es.addEventListener('patch', (ev) => {
      try { const m = JSON.parse(ev.data); applyPatch(m.path, m.data); markSync(); } catch (e) {}
    });
    es.addEventListener('error', () => {
      sseOk = false;
      updateConn();
    });
  }

  async function loadAll() {
    const r = await fetch(`${FB}/routine.json`, { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    raw = (await r.json()) || {};
    normalizeAll(raw);
    markSync();
    schedRender();
  }

  async function pollChat() {
    try {
      const r = await fetch(`${FB}/routine/chat.json`, { cache: 'no-store' });
      if (!r.ok) return;
      const j = await r.json();
      markSync();
      const chat = normChat(j);
      if (JSON.stringify(chat) !== JSON.stringify(state.chat)) {
        raw.chat = j;
        state.chat = chat;
        renderChat(false);
      }
    } catch (e) { /* 연결이 끊긴 동안은 조용히 넘어감 */ }
  }

  async function watchdog() {
    if (sseOk || fullBusy) return;
    if (Date.now() - lastSync < 2500) return;
    fullBusy = true;
    try {
      const r = await fetch(`${FB}/routine.json`, { cache: 'no-store' });
      if (r.ok) {
        raw = (await r.json()) || {};
        normalizeAll(raw);
        markSync();
        schedRender();
      }
    } catch (e) {}
    finally { fullBusy = false; }
  }

  function markSync() { lastSync = Date.now(); }

  function updateConn() {
    const badge = document.getElementById('connBadge');
    const text = document.getElementById('connText');
    if (!badge || !text) return;
    const ok = sseOk || (Date.now() - lastSync < 8000);
    if (ok) {
      badge.className = 'conn';
      text.textContent = '연결됨';
    } else if (!lastSync) {
      badge.className = 'conn conn-wait';
      text.textContent = '연결 중…';
    } else {
      badge.className = 'conn conn-off';
      text.textContent = '다시 연결 중…';
    }
  }

  async function fbPut(path, value) {
    const r = await fetch(`${FB}${path}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(value),
    });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }

  /* ───────────── 렌더 ───────────── */
  function schedRender() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      render();
    });
  }

  function render() {
    if (!todayStr) todayStr = dateStr(kstNow());
    updateChips();
    renderStamps();
    renderGrid();
    renderCountdown();
    renderChat(false);
    if (sheetMission && !document.getElementById('sheet').hidden) renderSheet();
  }

  function tickClock() {
    const n = kstNow();
    const h = n.getHours();
    const ap = document.getElementById('clockAmPm');
    const ct = document.getElementById('clockTime');
    const cs = document.getElementById('clockSec');
    if (ap) ap.textContent = h < 12 ? '오전' : '오후';
    if (ct) ct.textContent = `${h % 12 || 12}:${pad2(n.getMinutes())}`;
    if (cs) cs.textContent = pad2(n.getSeconds());

    const ds = dateStr(n);
    if (ds !== todayStr) {
      todayStr = ds;
      render();
    }
    renderCountdown(n);
    updateConn();
  }

  function renderCountdown(now) {
    const n = now || kstNow();
    const mins = n.getHours() * 60 + n.getMinutes() + n.getSeconds() / 60;
    const s = state.settings;
    const wake = parseHM(s.wakeTime, 7 * 60 + 30);
    const school = parseHM(s.schoolTime, 8 * 60 + 30);
    const bed = parseHM(s.bedtime, 21 * 60);

    let emoji, html, start, end, ratio;
    if (mins < 12 * 60) {
      emoji = '🎒';
      start = wake;
      end = school;
      const rem = end - mins;
      html = rem > 0
        ? `등교까지 <b>${fmtRemain(rem)}</b> 남았어요`
        : '등교 시간이 지났어요! 오늘도 신나게 시작해 보자 ✨';
      ratio = end > start ? (mins - start) / (end - start) : 1;
    } else {
      emoji = '🌙';
      start = 12 * 60;
      end = bed;
      const rem = end - mins;
      html = rem > 0
        ? `잘 시간까지 <b>${fmtRemain(rem)}</b> 남았어요`
        : '잘 시간이 됐어요! 오늘 하루도 수고했어 🌙';
      ratio = end > start ? (mins - start) / (end - start) : 1;
    }
    ratio = Math.max(0, Math.min(1, ratio));

    const em = document.getElementById('cdEmoji');
    const tx = document.getElementById('cdText');
    const st = document.getElementById('cdStart');
    const en = document.getElementById('cdEnd');
    const blocks = document.getElementById('cdBlocks');
    if (!em || !tx || !blocks) return;
    em.textContent = emoji;
    tx.innerHTML = html;
    st.textContent = fmtHM(start);
    en.textContent = fmtHM(end);
    if (blocks.children.length !== 20) blocks.innerHTML = '<span></span>'.repeat(20);
    const on = Math.round(ratio * 20);
    for (let i = 0; i < 20; i++) blocks.children[i].classList.toggle('on', i < on);
  }

  function updateChips() {
    const cm = document.getElementById('chipMorning');
    const ce = document.getElementById('chipEvening');
    if (!cm || !ce) return;
    cm.classList.toggle('active', activeSection === 'morning');
    ce.classList.toggle('active', activeSection === 'evening');
    cm.setAttribute('aria-pressed', String(activeSection === 'morning'));
    ce.setAttribute('aria-pressed', String(activeSection === 'evening'));
    const tm = todayMissions();
    const extraToday = [...tm.evening.filter((m) => m.days && m.days.length), ...tm.weekendToday];
    const hasExtra = extraToday.length > 0;
    const extraLabel = extraToday.some((m) => m.title.includes('한국사')) ? '＋한국사' : '＋오늘 미션';
    ce.innerHTML = hasExtra ? `🌙 저녁 <span class="chip-extra">${extraLabel}</span>` : '🌙 저녁';
    const note = document.getElementById('weekendNote');
    if (note) {
      note.hidden = !hasExtra;
      if (hasExtra) {
        note.innerHTML = `✨ 오늘은 <b>${WEEKDAY[tm.dow]}요일</b>! <b>${esc(extraToday.map((m) => m.title).join(', '))}</b> 미션이 함께 있어요`;
      }
    }
  }

  function renderStamps() {
    const tm = todayMissions();
    const all = [...tm.morning, ...tm.evening, ...tm.weekendToday];
    const sts = all.map((m) => statusOf(m.id));
    const approved = sts.filter((s) => s.state === 'approved').length;

    const sub = document.getElementById('stampSub');
    if (sub) sub.innerHTML = `승인 <b>${approved} / ${all.length}</b> · 엄마가 확인해 주시면 스탬프가 쌓여요!`;

    const row = document.getElementById('stampRow');
    if (row) {
      row.innerHTML = all.map((m, i) => {
        const s = sts[i];
        if (s.state === 'approved') return `<span class="stamp-dot ok" title="${esc(m.title)} 승인 완료"><img src="${IMG_BASE}${m.img}${IMG_VER}" alt=""></span>`;
        if (s.state === 'pending') return `<span class="stamp-dot wait" title="${esc(m.title)} 확인 중">⏳</span>`;
        return `<span class="stamp-dot" title="${esc(m.title)} 대기 중">${i + 1}</span>`;
      }).join('');
    }

    const { total, goal, rewardsClaimed } = state.stamps;
    const toward = Math.max(0, total - goal * rewardsClaimed);
    const remaining = Math.max(0, goal - toward);
    const ready = toward >= goal;
    const rewardTitle = state.settings.rewardTitle;

    const nameEl = document.getElementById('rewardName');
    if (nameEl) nameEl.textContent = '🎁 ' + rewardTitle;
    const pill = document.getElementById('rewardPill');
    if (pill) pill.textContent = `${total} / ${goal}`;
    const pct = Math.min(100, Math.round((Math.min(goal, toward) / goal) * 100));
    const bar = document.getElementById('rewardBar');
    const fill = document.getElementById('rewardFill');
    if (bar) bar.setAttribute('aria-valuenow', String(pct));
    if (fill) fill.style.width = pct + '%';
    if (bar) bar.classList.toggle('ready', ready);
    const rsub = document.getElementById('rewardSub');
    if (rsub) {
      if (ready) {
        rsub.textContent = `🎉 ${goal}개 달성! ${rewardTitle} 받을 차례예요!`;
        rsub.classList.add('ready');
      } else {
        rsub.textContent = `${rewardTitle}까지 ${remaining}개 남았어요!`;
        rsub.classList.remove('ready');
      }
    }
  }

  function renderGrid() {
    const grid = document.getElementById('missionGrid');
    if (!grid) return;
    const tm = todayMissions();
    const withTag = (m, fallbackTag) => ({ m, tag: m.days && m.days.length ? daysLabel(m.days) : (fallbackTag || '') });
    const items = activeSection === 'morning'
      ? tm.morning.map((m) => withTag(m))
      : [...tm.evening.map((m) => withTag(m)), ...tm.weekendToday.map((m) => withTag(m, '주말'))];

    if (!items.length) {
      grid.innerHTML = '<div class="nophoto-note" style="grid-column: 1 / -1">아직 이 시간대에 등록된 미션이 없어요.</div>';
      return;
    }

    grid.innerHTML = items.map(({ m, tag }, i) => {
      const st = statusOf(m.id);
      const badge = st.state === 'approved'
        ? '<span class="badge badge-ok">✓</span>'
        : `<span class="badge">${i + 1}</span>`;
      const label = st.state === 'approved' ? '✓ 승인 완료!' : st.state === 'pending' ? '⏳ 엄마 확인 중' : '대기 중';
      return `<button type="button" class="mission-card state-${st.state}" data-id="${esc(m.id)}" aria-label="${esc(m.title)} ${label}">
        ${badge}${tag ? `<span class="wk-tag">${esc(tag)}</span>` : ''}
        <img class="mission-img" src="${IMG_BASE}${m.img}${IMG_VER}" alt="" loading="lazy">
        <span class="mission-title">${esc(m.title)}</span>
        <span class="status-pill">${label}</span>
      </button>`;
    }).join('');
  }

  function fmtChatTime(ms) {
    const d = kstFromTs(ms || Date.now());
    return `${d.getMonth() + 1}/${d.getDate()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function renderChat(forceScroll) {
    const list = document.getElementById('chatList');
    if (!list) return;
    const msgs = state.chat;
    const prevCount = lastChatCount;
    if (!msgs.length) {
      list.innerHTML = '<div class="chat-empty">엄마에게 하고 싶은 말을 남겨 봐요! 💌</div>';
    } else {
      list.innerHTML = msgs.map((msg) => {
        const mine = msg.sender !== 'mom';
        return `<div class="msg ${mine ? 'msg-me' : 'msg-mom'}">
          <div class="msg-meta">${mine ? '🎀 아영' : '👩 엄마'} · ${fmtChatTime(msg.time)}</div>
          <div class="msg-bubble">${esc(msg.text)}</div>
        </div>`;
      }).join('');
    }
    const grew = prevCount >= 0 && msgs.length > prevCount;
    if (forceScroll || prevCount < 0 || grew) list.scrollTop = list.scrollHeight;
    lastChatCount = msgs.length;
  }

  /* ───────────── 탭/섹션 전환 ───────────── */
  function setTab(tab) {
    activeTab = tab;
    const t1 = document.getElementById('tabTasks');
    const t2 = document.getElementById('tabChat');
    const p1 = document.getElementById('panelTasks');
    const p2 = document.getElementById('panelChat');
    if (t1) { t1.classList.toggle('active', tab === 'tasks'); t1.setAttribute('aria-pressed', String(tab === 'tasks')); }
    if (t2) { t2.classList.toggle('active', tab === 'chat'); t2.setAttribute('aria-pressed', String(tab === 'chat')); }
    if (p1) p1.hidden = tab !== 'tasks';
    if (p2) p2.hidden = tab !== 'chat';
    if (tab === 'chat') {
      renderChat(true);
      pollChat();
      const inp = document.getElementById('chatInput');
      if (inp) inp.blur();
    }
  }

  function setSection(sec) {
    if (sec !== 'morning' && sec !== 'evening') return;
    activeSection = sec;
    updateChips();
    renderGrid();
  }

  /* ───────────── 미션 모달 ───────────── */
  function openSheet(id) {
    const m = findMission(id);
    if (!m) return;
    sheetMission = m;
    sheetPhoto = null;
    const sheet = document.getElementById('sheet');
    const back = document.getElementById('sheetBackdrop');
    if (back) back.hidden = false;
    if (sheet) sheet.hidden = false;
    document.body.style.overflow = 'hidden';
    renderSheet();
  }

  function closeSheet() {
    sheetMission = null;
    sheetPhoto = null;
    const sheet = document.getElementById('sheet');
    const back = document.getElementById('sheetBackdrop');
    if (sheet) sheet.hidden = true;
    if (back) back.hidden = true;
    document.body.style.overflow = '';
  }

  function renderSheet() {
    const m = sheetMission;
    if (!m) return;
    const st = statusOf(m.id);
    const img = document.getElementById('sheetImg');
    const title = document.getElementById('sheetTitle');
    const tag = document.getElementById('sheetStateTag');
    const body = document.getElementById('sheetBody');
    if (!body) return;
    if (img) img.src = IMG_BASE + m.img + IMG_VER;
    if (title) title.textContent = m.title;
    if (tag) {
      tag.textContent = st.state === 'approved' ? '✓ 승인 완료!' : st.state === 'pending' ? '⏳ 엄마 확인 중' : '아직 안 했어요';
      tag.className = 'sheet-eyebrow' + (st.state === 'pending' ? ' tag-pending' : st.state === 'approved' ? ' tag-approved' : '');
    }

    const go = GO_LINKS[m.id];
    const goHtml = go ? `<a class="sheet-link" href="${go.href}">${go.label} <span aria-hidden="true">→</span></a>` : '';

    if (st.state === 'todo') {
      if (sheetPhoto) {
        body.innerHTML = `
          ${goHtml}
          <p class="sheet-lead">이 사진으로 엄마에게 인증할까요?</p>
          <img class="photo-preview" src="${sheetPhoto}" alt="인증 사진 미리보기">
          <div class="btn-row">
            <button type="button" class="btn btn-ghost" id="btnRepick">다시 고르기</button>
            <button type="button" class="btn btn-primary" id="btnSendPhoto">이 사진으로 요청하기</button>
          </div>`;
        document.getElementById('btnRepick').addEventListener('click', () => { sheetPhoto = null; renderSheet(); });
        document.getElementById('btnSendPhoto').addEventListener('click', () => requestDone(m, sheetPhoto));
      } else {
        body.innerHTML = `
          ${goHtml}
          <p class="sheet-lead">다 했나요? 엄마에게 알려 주세요!</p>
          <div class="warn-box">
            <div class="warn-title">⚠️ 신체 사진 금지 안내</div>
            <p>얼굴이나 몸 등 <b>신체 사진</b>이 나오지 않도록 해 주세요.<br>물건만 보이게 찍어 주세요!</p>
          </div>
          <div class="btn-row btn-col">
            <button type="button" class="btn btn-primary" id="btnCamera">📷 사진 찍어 인증하기</button>
            <button type="button" class="btn btn-ghost" id="btnAlbum">🖼️ 앨범에서 고르기</button>
            <button type="button" class="btn btn-plain" id="btnNoPhoto">사진 없이 완료 요청하기</button>
          </div>`;
        document.getElementById('btnCamera').addEventListener('click', () => triggerPick('camInput'));
        document.getElementById('btnAlbum').addEventListener('click', () => triggerPick('galInput'));
        document.getElementById('btnNoPhoto').addEventListener('click', () => requestDone(m, null));
      }
    } else if (st.state === 'pending') {
      body.innerHTML = `
        ${goHtml}
        <p class="sheet-lead">엄마가 확인하고 있어요! 조금만 기다려 주세요 ⏳</p>
        ${st.photo
          ? `<img class="photo-preview" src="${st.photo}" alt="보낸 인증 사진">`
          : '<div class="nophoto-note">📨 사진 없이 완료 요청을 보냈어요</div>'}
        <div class="btn-row">
          <button type="button" class="btn btn-danger-ghost" id="btnCancelReq">요청 취소하기</button>
        </div>`;
      document.getElementById('btnCancelReq').addEventListener('click', () => cancelRequest(m));
    } else {
      body.innerHTML = `
        ${goHtml}
        <p class="sheet-lead approved-lead">🎉 엄마가 확인해 주셨어요! 칭찬 스탬프 +1</p>
        ${st.photo
          ? `<img class="photo-preview" src="${st.photo}" alt="인증 사진">`
          : '<div class="nophoto-note">✨ 멋지게 해냈어요!</div>'}
        <div class="btn-row">
          <button type="button" class="btn btn-ghost" id="btnSheetOk">확인</button>
        </div>`;
      document.getElementById('btnSheetOk').addEventListener('click', closeSheet);
    }
  }

  function triggerPick(inputId) {
    const input = document.getElementById(inputId);
    if (!input) return;
    input.value = '';
    input.click();
  }

  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        try {
          const iw = img.naturalWidth || img.width;
          const ih = img.naturalHeight || img.height;
          const maxSide0 = Math.max(iw, ih);
          const draw = (limit, quality) => {
            const scale = Math.min(1, limit / maxSide0);
            const w = Math.max(1, Math.round(iw * scale));
            const h = Math.max(1, Math.round(ih * scale));
            const c = document.createElement('canvas');
            c.width = w; c.height = h;
            const ctx = c.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            return c.toDataURL('image/jpeg', quality);
          };
          let out = draw(480, 0.72);
          if (out.length > 130000) out = draw(420, 0.62);
          if (out.length > 130000) out = draw(340, 0.55);
          if (out.length > 160000) out = draw(300, 0.45);
          resolve(out);
        } catch (err) { reject(err); }
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image load failed')); };
      img.src = url;
    });
  }

  async function onPickPhoto(e) {
    const input = e.target;
    const file = input.files && input.files[0];
    input.value = '';
    if (!file || !sheetMission) return;
    try {
      sheetPhoto = await compressImage(file);
      renderSheet();
    } catch (err) {
      showToast('사진을 불러오지 못했어요. 다른 사진으로 해 주세요.', true);
    }
  }

  async function requestDone(mission, photo) {
    const now = Date.now();
    const next = { state: 'pending', updatedAt: now };
    if (photo) next.photo = photo;
    try {
      await fbPut(`/routine/days/${todayStr}/statuses/${mission.id}`, next);
      if (!raw.days || typeof raw.days !== 'object') raw.days = {};
      if (!raw.days[todayStr] || typeof raw.days[todayStr] !== 'object') raw.days[todayStr] = {};
      if (!raw.days[todayStr].statuses || typeof raw.days[todayStr].statuses !== 'object') raw.days[todayStr].statuses = {};
      raw.days[todayStr].statuses[mission.id] = next;
      normalizeAll(raw);
      render();
      closeSheet();
      showToast(photo ? '사진과 함께 완료를 알렸어요! 💌' : '완료를 알렸어요! 엄마 확인을 기다려요 💌');
    } catch (err) {
      showToast('요청을 보내지 못했어요. 다시 시도해 주세요.', true);
    }
  }

  async function cancelRequest(mission) {
    const now = Date.now();
    const next = { state: 'todo', updatedAt: now };
    try {
      await fbPut(`/routine/days/${todayStr}/statuses/${mission.id}`, next);
      if (raw.days && raw.days[todayStr] && raw.days[todayStr].statuses) {
        raw.days[todayStr].statuses[mission.id] = next;
      }
      normalizeAll(raw);
      render();
      closeSheet();
      showToast('완료 요청을 취소했어요');
    } catch (err) {
      showToast('취소하지 못했어요. 다시 시도해 주세요.', true);
    }
  }

  /* ───────────── 채팅 전송 ───────────── */
  async function sendChat(e) {
    e.preventDefault();
    const input = document.getElementById('chatInput');
    const btn = document.getElementById('chatSend');
    const text = input ? input.value.trim() : '';
    if (!text) return;
    if (btn) btn.disabled = true;
    try {
      let cur = state.chat;
      try {
        const r = await fetch(`${FB}/routine/chat.json`, { cache: 'no-store' });
        if (r.ok) cur = await r.json();
      } catch (_) {}
      const arr = normChat(cur);
      const msg = {
        id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
        sender: 'ayoung',
        text,
        time: Date.now(),
      };
      const next = [...arr, msg].slice(-80);
      await fbPut('/routine/chat', next);
      raw.chat = next;
      state.chat = next;
      if (input) input.value = '';
      renderChat(true);
      markSync();
    } catch (err) {
      showToast('메시지를 보내지 못했어요. 다시 시도해 주세요.', true);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  /* ───────────── 토스트 ───────────── */
  let toastTimer = null;
  function showToast(msg, isErr) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast' + (isErr ? ' err' : '');
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2300);
  }

  /* ───────────── 초기화 ───────────── */
  function bindUI() {
    document.getElementById('tabTasks').addEventListener('click', () => setTab('tasks'));
    document.getElementById('tabChat').addEventListener('click', () => setTab('chat'));

    document.getElementById('chipMorning').addEventListener('click', () => setSection('morning'));
    document.getElementById('chipEvening').addEventListener('click', () => setSection('evening'));

    document.getElementById('missionGrid').addEventListener('click', (e) => {
      const card = e.target.closest('.mission-card');
      if (card) openSheet(card.dataset.id);
    });

    document.getElementById('sheetClose').addEventListener('click', closeSheet);
    document.getElementById('sheetBackdrop').addEventListener('click', closeSheet);

    document.getElementById('camInput').addEventListener('change', onPickPhoto);
    document.getElementById('galInput').addEventListener('change', onPickPhoto);

    document.getElementById('chatForm').addEventListener('submit', sendChat);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && sheetMission) closeSheet();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      pollChat();
      if (Date.now() - lastSync > 5000) watchdog();
      updateConn();
    });
  }

  async function init() {
    todayStr = dateStr(kstNow());
    activeSection = kstNow().getHours() < 12 ? 'morning' : 'evening';
    bindUI();
    render();
    tickClock();
    try { await loadAll(); } catch (e) { /* 연결되면 SSE/폴링으로 채워짐 */ }
    connectSSE();
    setInterval(tickClock, 500);
    setInterval(pollChat, 3000);
    setInterval(watchdog, 3000);
    setInterval(updateConn, 1000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
