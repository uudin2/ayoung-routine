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
  const CACHE_V = '20261229d';
  const QUIZ_MISSIONS = ['hanja', 'history_quiz', 'history_ebs', 'english_prep', 'english_prep_am', 'history_ebs_vac', 'history_quiz_sun', 'korean_reading_vac', 'korean_quiz_sat', 'korean_quiz_sun'];
  // 방학 미션 중 기존 퀴즈 결과 키(Firebase quizResults/{키})를 함께 쓰는 미션
  const QUIZ_SOURCE = {
    english_prep_am: 'english_prep',
    history_ebs_vac: 'history_ebs',
  };
  function quizKeyOf(id) { return QUIZ_SOURCE[id] || id; }
  const QUIZ_SHEET_DEFAULT = {
    locked: "오늘 문제를 끝까지 풀고 틀린 문제까지 다시 풀어야 '완료 요청하기' 버튼이 생겨요!",
    ready: '문제를 모두 풀고 오답 복습까지 마쳤어요! 완료를 요청해 볼까요?',
  };
  const QUIZ_SHEET_TEXT = {
    english_prep: {
      locked: '먼저 영어회화 예습을 끝까지 완료해 주세요! ‘영어회화 예습하러 가기’에서 표현 따라 읽기와 문장 퀴즈를 모두 끝내고 ‘오늘 예습 완료!’를 누르면 ‘완료 요청하기’ 버튼이 열려요.',
      ready: '영어회화 예습을 끝까지 마쳤어요! 완료를 요청해 볼까요?',
    },
    history_ebs: {
      locked: 'EBS 강의 목차에서 오늘 본 강의 2개를 체크한 뒤 루틴에서 승인 요청을 눌러 주세요! ‘📺 EBS 강의 목차 보러 가기’에서 오늘 본 강의를 2개 이상 체크하면 ‘완료 요청하기’ 버튼이 열려요.',
      ready: '오늘 본 EBS 한국사 강의를 2강 이상 체크했어요! 완료를 요청해 볼까요?',
    },
    korean_reading_vac: {
      locked: '국어 독해 문제집 목차에서 오늘 푼 회차 1개를 체크한 뒤 루틴에서 승인 요청을 눌러 주세요! ‘📖 국어 독해 문제집 목차 보러 가기’에서 오늘 푼 회차를 1개 이상 체크하면 ‘완료 요청하기’ 버튼이 열려요.',
      ready: '오늘 푼 국어 독해 회차를 체크했어요! 완료를 요청해 볼까요?',
    },
    korean_quiz_sat: {
      locked: '국어 독해 복습 퀴즈를 끝까지 풀고 틀린 문제까지 다시 풀어야 ‘완료 요청하기’ 버튼이 생겨요! ‘🧠 국어 독해 복습 퀴즈 풀러 가기’에서 오늘의 복습 문제를 모두 맞히면 ‘완료 요청하기’ 버튼이 열려요.',
      ready: '오늘의 국어 독해 복습 퀴즈를 다 풀었어요! 완료를 요청해 볼까요?',
    },
    korean_quiz_sun: {
      locked: '국어 독해 복습 퀴즈를 끝까지 풀고 틀린 문제까지 다시 풀어야 ‘완료 요청하기’ 버튼이 생겨요! ‘🧠 국어 독해 복습 퀴즈 풀러 가기’에서 오늘의 복습 문제를 모두 맞히면 ‘완료 요청하기’ 버튼이 열려요.',
      ready: '오늘의 국어 독해 복습 퀴즈를 다 풀었어요! 완료를 요청해 볼까요?',
    },
  };
  const READING_MISSIONS = ['reading', 'reading_am'];
  // 주 1회 미션: 월~일 한 주 동안 활성 요일 중 한 번만 완료해도 그 주는 미완료·패널티 없음
  const WEEKLY_ONCE_MISSIONS = ['library'];
  const GO_LINKS = {
    hanja: { href: 'hanja/?v=' + CACHE_V, label: '🀄 한자·사자성어 풀러 가기' },
    history_quiz: { href: 'history/?v=' + CACHE_V, label: '📚 스토리 한국사 1 풀러 가기' },
    history_ebs: { href: 'ebs-history/?v=' + CACHE_V, label: '📺 EBS 강의 목차 보러 가기' },
    history: { href: 'history/?v=' + CACHE_V, label: '📚 스토리 한국사 1 풀러 가기' },
    english_prep: { href: 'english-prep/?v=' + CACHE_V, label: '💬 영어회화 예습하러 가기' },
    english_prep_am: { href: 'english-prep/?v=' + CACHE_V, label: '💬 영어회화 예습하러 가기' },
    history_ebs_vac: { href: 'ebs-history/?v=' + CACHE_V, label: '📺 EBS 강의 목차 보러 가기' },
    history_quiz_sun: { href: 'history/?v=' + CACHE_V, label: '📚 스토리 한국사 1 풀러 가기' },
    korean_reading_vac: { href: 'korean-reading/?v=' + CACHE_V, label: '📖 국어 독해 문제집 목차 보러 가기' },
    korean_quiz_sat: { href: 'korean-reading/quiz.html?mode=sat&v=' + CACHE_V, label: '🧠 국어 독해 복습 퀴즈 풀러 가기' },
    korean_quiz_sun: { href: 'korean-reading/quiz.html?mode=sun&v=' + CACHE_V, label: '🧠 국어 독해 복습 퀴즈 풀러 가기' },
  };

  let raw = {};
  let state = {
    missions: { morning: [], evening: [], weekend: [] },
    days: {},
    stamps: { total: 0, goal: 100, rewardsClaimed: 0 },
    bonuses: {},
    chat: [],
    settings: { ...DEFAULT_SETTINGS },
    ebsHistoryProgress: null,
    historyProgress: null,
    koreanReadingProgress: null,
    koreanReadingReview: null,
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
  let sheetSig = '';
  let readingDraft = { id: '', date: '', coverPhotoData: '', photoData: '' };
  let photoBusy = false;
  let coverPhotoBusy = false;
  let dayEtag = '';
  const requesting = new Set();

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
        // 기간 한정 미션(예: 12/24~12/27 영어보강 숙제하기): startDate/endDate(YYYY-MM-DD, 양끝 포함)
        const sd = String(m.startDate == null ? '' : m.startDate).trim();
        const ed = String(m.endDate == null ? '' : m.endDate).trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(sd)) out.startDate = sd;
        if (/^\d{4}-\d{2}-\d{2}$/.test(ed)) out.endDate = ed;
        if (out.startDate && out.endDate && out.startDate > out.endDate) {
          delete out.startDate;
          delete out.endDate;
        }
        if (m.schoolEveOnly === true) out.schoolEveOnly = true;
        if (Number(m.penaltyAfterDays) === 1) out.penaltyAfterDays = 1;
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
      bonuses: d.bonuses && typeof d.bonuses === 'object' ? d.bonuses : {},
      chat: normChat(d.chat),
      settings: normSettings(d.settings),
      ebsHistoryProgress: d.ebsHistoryProgress && typeof d.ebsHistoryProgress === 'object' ? d.ebsHistoryProgress : null,
      historyProgress: d.historyProgress && typeof d.historyProgress === 'object' ? d.historyProgress : null,
      koreanReadingProgress: d.koreanReadingProgress && typeof d.koreanReadingProgress === 'object' ? d.koreanReadingProgress : null,
      koreanReadingReview: d.koreanReadingReview && typeof d.koreanReadingReview === 'object' ? d.koreanReadingReview : null,
    };
  }

  function statusOf(id) {
    const day = state.days[todayStr];
    const st = day && day.statuses && day.statuses[id];
    if (!st || typeof st !== 'object') return { state: 'todo', updatedAt: 0 };
    return {
      state: ['todo', 'pending', 'approved', 'checked', 'ai_reviewing', 'ai_reviewed'].includes(st.state) ? st.state : 'todo',
      updatedAt: Number(st.updatedAt) || 0,
    };
  }

  function normLectureNums(v) {
    const arr = Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.values(v) : []);
    const nums = arr.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n >= 1 && n <= 36);
    return [...new Set(nums)].sort((a, b) => a - b);
  }

  function normRoundNums(v) {
    const arr = Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.values(v) : []);
    const nums = arr.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n >= 1 && n <= 40);
    return [...new Set(nums)].sort((a, b) => a - b);
  }

  function quizResultOf(id) {
    const day = state.days[todayStr];
    const qr = day && day.quizResults && day.quizResults[quizKeyOf(id)];
    if (!qr || typeof qr !== 'object' || qr.completed !== true) return null;
    return {
      completed: true,
      total: Math.max(0, Math.round(Number(qr.total) || 0)),
      firstCorrect: Math.max(0, Math.round(Number(qr.firstCorrect) || 0)),
      wrongCount: Math.max(0, Math.round(Number(qr.wrongCount) || 0)),
      retryCleared: qr.retryCleared === true,
      completedAt: Number(qr.completedAt) || 0,
      label: String(qr.label || ''),
      count: Math.max(0, Math.round(Number(qr.count) || 0)),
      lectures: normLectureNums(qr.lectures),
      totalWatched: Math.max(0, Math.round(Number(qr.totalWatched) || 0)),
      mode: String(qr.mode || ''),
      unit: (qr.unit === undefined || qr.unit === null) ? -1 : Math.round(Number(qr.unit) || 0),
      unitTitle: String(qr.unitTitle || ''),
      firstTryCorrect: Math.max(0, Math.round(Number(qr.firstTryCorrect != null ? qr.firstTryCorrect : qr.firstCorrect) || 0)),
      reviewCompleted: qr.reviewCompleted === true,
      rounds: normRoundNums(qr.rounds),
      roundTitles: Array.isArray(qr.roundTitles) ? qr.roundTitles.map((s) => String(s)).slice(0, 40) : [],
      totalDone: Math.max(0, Math.round(Number(qr.totalDone) || 0)),
    };
  }

  function safePhotoData(v) {
    const s = typeof v === 'string' ? v : '';
    return /^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : '';
  }

  function ymdLabel(v) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ''));
    if (!m) return '';
    return `${Number(m[2])}월 ${Number(m[3])}일`;
  }

  function readingKeyOf(id) {
    if (!READING_MISSIONS.includes(id)) return id;
    const day = state.days[todayStr];
    const logs = day && day.readingLogs && typeof day.readingLogs === 'object' ? day.readingLogs : {};
    if (logs[id]) return id;
    // 엄마 미니앱·옛 기록과 호환: readingLogs/reading 또는 readingLogs/{missionId} 어느 쪽에 있어도 찾는다
    if (id === 'reading_am' && logs.reading) return 'reading';
    if (id === 'reading' && logs.reading_am) return 'reading_am';
    return id;
  }

  function readingLogOf(id) {
    const day = state.days[todayStr];
    const rl = day && day.readingLogs && day.readingLogs[readingKeyOf(id)];
    if (!rl || typeof rl !== 'object') return null;
    const bookTitle = String(rl.bookTitle == null ? '' : rl.bookTitle).trim();
    const review = String(rl.review == null ? '' : rl.review).trim();
    const coverPhotoData = safePhotoData(rl.coverPhotoData);
    const photoData = safePhotoData(rl.photoData);
    const aiFeedback = String(rl.aiFeedback == null ? '' : rl.aiFeedback).trim();
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(rl.date || '')) ? String(rl.date) : '';
    if (!bookTitle && !review && !coverPhotoData && !photoData && !aiFeedback) return null;
    return {
      date,
      bookTitle,
      review,
      coverPhotoData,
      photoData,
      aiFeedback,
      submittedAt: Number(rl.submittedAt) || 0,
      reviewedAt: Number(rl.reviewedAt) || 0,
    };
  }

  function historyEbsBadgeText(qr) {
    const count = qr.count || (qr.lectures ? qr.lectures.length : 0);
    const bits = [];
    if (qr.lectures && qr.lectures.length) bits.push(qr.lectures.map((n) => `${n}강`).join(', '));
    if (qr.totalWatched > 0) bits.push(`누적 ${qr.totalWatched}/36강`);
    return `오늘 EBS 한국사 ${count}강 시청 완료${bits.length ? ` (${bits.join(' · ')})` : ''}`;
  }

  function koreanReadingBadgeText(qr) {
    const nums = qr.rounds || [];
    const titles = qr.roundTitles || [];
    const label = nums.map((n, i) => `${String(n).padStart(2, '0')}회${titles[i] ? ` 《${titles[i]}》` : ''}`).join(', ');
    const bits = [];
    bits.push(label ? `오늘 국어 독해 ${label} 완료` : `오늘 국어 독해 ${qr.count || 0}회 완료`);
    if (qr.totalDone > 0) bits.push(`누적 ${qr.totalDone}/40회`);
    return bits.join(' · ');
  }

  function koreanReviewBadgeText(qr, id) {
    const dayTxt = id === 'korean_quiz_sat' ? '토요일' : '일요일';
    const nums = qr.rounds || [];
    const label = nums.map((n) => String(n).padStart(2, '0') + '회').join('·');
    const total = qr.total || 0;
    if (total === 0 && !label) return `국어 독해 ${dayTxt} 복습 · 복습할 회차 없음`;
    const bits = [`국어 독해 ${dayTxt} 복습`];
    if (label) bits.push(label);
    bits.push(`${total}문제 중 첫 시도 ${qr.firstCorrect}개 정답`);
    if (qr.wrongCount > 0) bits.push(`오답 ${qr.wrongCount}개 복습 끝`);
    else bits.push('모두 정답!');
    return bits.join(' · ');
  }

  function quizBadgeHtml(qr, id) {
    if (id === 'history_quiz_sun') {
      const hs = historySunStatus();
      const txt = hs.mode === 'review'
        ? (hs.reviewDone ? '배운 단원 랜덤 복습 완료!' : '배운 단원 랜덤 복습 10문제를 풀면 열려요')
        : (hs.ready ? `열린 ${hs.unlocked.length}단원 모두 완료!` : `열린 단원 중 아직 안 푼 ${hs.remaining.length}단원(${hs.remaining.join('·')}단원)`);
      return `<div class="quiz-badge"><span class="quiz-badge-ico" aria-hidden="true">📚</span><span>${esc(txt)}</span></div>`;
    }
    if (!qr) return '';
    const qid = quizKeyOf(id);
    if (qid === 'english_prep') {
      const prepDetail = qr.label ? `영어회화 예습 완료 · ${qr.label}` : '영어회화 예습 완료!';
      return `<div class="quiz-badge"><span class="quiz-badge-ico" aria-hidden="true">💬</span><span>${esc(prepDetail)}</span></div>`;
    }
    if (qid === 'history_ebs') {
      return `<div class="quiz-badge"><span class="quiz-badge-ico" aria-hidden="true">📺</span><span>${esc(historyEbsBadgeText(qr))}</span></div>`;
    }
    if (qid === 'korean_reading_vac') {
      return `<div class="quiz-badge"><span class="quiz-badge-ico" aria-hidden="true">📖</span><span>${esc(koreanReadingBadgeText(qr))}</span></div>`;
    }
    if (qid === 'korean_quiz_sat' || qid === 'korean_quiz_sun') {
      return `<div class="quiz-badge"><span class="quiz-badge-ico" aria-hidden="true">🧠</span><span>${esc(koreanReviewBadgeText(qr, qid))}</span></div>`;
    }
    if (qid === 'history_quiz' && (qr.mode === 'review' || qr.unit === 0)) {
      const firstTry = Math.min(qr.total, qr.firstTryCorrect != null ? qr.firstTryCorrect : qr.firstCorrect);
      const reviewTxt = qr.wrongCount > 0
        ? `배운 단원 랜덤 복습 완료 · 첫 시도 ${firstTry}/${qr.total} · 오답 ${qr.wrongCount}개 복습 끝`
        : `배운 단원 랜덤 복습 완료 · 첫 시도 ${firstTry}/${qr.total}`;
      return `<div class="quiz-badge"><span class="quiz-badge-ico" aria-hidden="true">🎲</span><span>${esc(reviewTxt)}</span></div>`;
    }
    const detail = qr.wrongCount > 0
      ? `${qr.total}문제 중 첫 시도 ${qr.firstCorrect}개 정답 · 오답 ${qr.wrongCount}개 복습 끝`
      : `${qr.total}문제 모두 첫 시도에 정답!`;
    return `<div class="quiz-badge"><span class="quiz-badge-ico" aria-hidden="true">📝</span><span>${esc(detail)}</span></div>`;
  }

  function readingFeedbackHtml(rl) {
    if (!rl || !rl.aiFeedback) return '';
    return `<div class="ai-feedback">
      <div class="ai-feedback-head">💌 봄순이의 첨삭</div>
      <div class="ai-feedback-text">${esc(rl.aiFeedback)}</div>
    </div>`;
  }

  function readingLogHtml(id) {
    if (!READING_MISSIONS.includes(id)) return '';
    const rl = readingLogOf(id);
    if (!rl) return '';
    const dateTxt = ymdLabel(rl.date);
    return `<div class="reading-log">
      ${dateTxt ? `<p class="reading-log-date">📅 ${esc(dateTxt)}</p>` : ''}
      ${rl.bookTitle ? `<p class="reading-log-title">📖 《${esc(rl.bookTitle)}》</p>` : ''}
      ${rl.coverPhotoData ? `<div class="reading-photo-wrap"><p class="reading-photo-cap">📕 책 표지</p><img class="reading-photo" src="${rl.coverPhotoData}" alt="아영이가 찍은 책 표지 사진"></div>` : ''}
      ${rl.photoData ? `<div class="reading-photo-wrap">${rl.coverPhotoData ? '<p class="reading-photo-cap">📝 독후감</p>' : ''}<img class="reading-photo" src="${rl.photoData}" alt="아영이가 찍은 독후감 사진"></div>` : ''}
      ${rl.review ? `<p class="reading-log-review">${esc(rl.review)}</p>` : ''}
    </div>${readingFeedbackHtml(rl)}`;
  }

  function dayApplies(m, dow) {
    return !m.days || !m.days.length || m.days.includes(dow);
  }

  /* 기간 한정 미션: startDate/endDate(YYYY-MM-DD, 양끝 포함)가 오늘 날짜에 들어 있을 때만 true */
  function inDateRange(m, dateKey) {
    const d = String(dateKey || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
    if (m.startDate && d < m.startDate) return false;
    if (m.endDate && d > m.endDate) return false;
    return true;
  }

  const KR_HOLIDAYS = new Set([
    '2026-12-25',
    '2027-01-01', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09',
    '2027-03-01', '2027-05-01', '2027-05-03', '2027-05-05', '2027-05-13',
    '2027-06-06', '2027-07-17', '2027-07-19', '2027-08-15', '2027-08-16',
    '2027-09-14', '2027-09-15', '2027-09-16', '2027-10-03', '2027-10-04',
    '2027-10-09', '2027-10-11', '2027-12-25', '2027-12-27',
  ]);

  function nextDateKey(dateKey) {
    const p = String(dateKey || '').split('-').map(Number);
    if (p.length !== 3 || !p[1] || !p[2]) return '';
    const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  }

  function isSchoolDay(dateKey) {
    if (!dateKey) return false;
    const dow = utcDow(dateKey);
    if (dow === 0 || dow === 6) return false;
    return !KR_HOLIDAYS.has(dateKey);
  }

  /* 요일(days) + 기간(startDate/endDate) 모두 통과해야 그 날짜의 활성 미션 */
  function missionAppliesOn(m, dateKey) {
    if (!inDateRange(m, dateKey)) return false;
    if (!dayApplies(m, utcDow(dateKey))) return false;
    if ((m.id === 'desk' || m.schoolEveOnly) && !isSchoolDay(nextDateKey(dateKey))) return false;
    if (m.id === 'lotion' && !isSchoolDay(dateKey)) return false;
    return true;
  }

  function rangeLabel(m) {
    const short = (s) => {
      const p = String(s || '').split('-').map(Number);
      return (p.length === 3 && p[1] && p[2]) ? `${p[1]}/${p[2]}` : '';
    };
    const a = m.startDate ? short(m.startDate) : '';
    const b = m.endDate ? short(m.endDate) : '';
    if (a && b) return a === b ? a : `${a}~${b}`;
    if (a) return `${a}~`;
    if (b) return `~${b}`;
    return '';
  }

  function daysLabel(days, m) {
    const set = new Set(days || []);
    if (m && m.schoolEveOnly) return '학원 전날';
    if (m && m.id === 'library') return '화·목 (주 1회)';
    if (set.size === 7) return '매일';
    if (set.size === 5 && [0, 1, 2, 3, 4].every((d) => set.has(d))) return '학교 전날';
    if (set.size === 5 && [1, 2, 3, 4, 5].every((d) => set.has(d))) return (m && m.id === 'lotion') ? '학교 가는 날' : '월~금';
    if (set.size === 4 && [1, 2, 3, 4].every((d) => set.has(d))) return '월~목';
    if (set.size === 6 && [1, 2, 3, 4, 5, 6].every((d) => set.has(d))) return '월~토';
    if (set.size === 3 && [5, 6, 0].every((d) => set.has(d))) return '금~일';
    if (set.size === 2 && set.has(2) && set.has(4)) return '화·목';
    return Array.from(set).map((d) => WEEKDAY[d]).join('·');
  }

  /* ───────────── 국어 독해 문제집 마감 시간 & 주말 복습 퀴즈 배분 ─────────────
     - 국어 독해 문제집 1회 풀기(korean_reading_vac) 완료 요청 마감: 월·수·금 16:30, 화·목 15:00 (KST)
     - 주말 복습 퀴즈: 이번 주(월~일) 체크한 회차 N개를 토=올림(N/2), 일=내림(N/2)로 나눠 출제 */
  function koreanReadingDeadline(dateKey) {
    const dow = utcDow(dateKey);
    if (dow === 2 || dow === 4) return { hour: 15, min: 0, label: '오후 3시' };
    return { hour: 16, min: 30, label: '오후 4시 30분' };
  }
  function koreanReadingClosedNow(dateKey) {
    const dl = koreanReadingDeadline(dateKey);
    const n = kstNow();
    return n.getHours() > dl.hour || (n.getHours() === dl.hour && n.getMinutes() >= dl.min);
  }
  function koreanReadingDeadlineText(dateKey) {
    const dk = dateKey || todayStr || dateStr(kstNow());
    const dl = koreanReadingDeadline(dk);
    if (koreanReadingClosedNow(dk)) return `⏰ 마감 시간(${dl.label})이 지나서 완료 요청할 수 없어요`;
    return `⏰ ${dl.label}까지 완료요청!`;
  }

  function koreanQuizPlanFor(mode) {
    const dateKey = todayStr || dateStr(kstNow());
    const prog = state.koreanReadingProgress;
    const rev = state.koreanReadingReview;
    const done = [];
    if (prog && prog.rounds && typeof prog.rounds === 'object') {
      Object.keys(prog.rounds).forEach((k) => {
        const v = prog.rounds[k];
        const m = /^r(\d{1,2})$/.exec(k) || /^(\d{1,2})$/.exec(k);
        if (!v || typeof v !== 'object' || !m) return;
        if (v.done !== true && v.done !== 1) return;
        const no = Number(m[1]);
        if (!(no >= 1 && no <= 40)) return;
        const date = /^\d{4}-\d{2}-\d{2}$/.test(String(v.date || '')) ? String(v.date) : '';
        done.push({ no: no, date: date });
      });
    }
    done.sort((a, b) => a.no - b.no);
    const reviewed = new Set();
    if (rev && rev.rounds && typeof rev.rounds === 'object') {
      Object.keys(rev.rounds).forEach((k) => {
        const m = /^r(\d{1,2})$/.exec(k) || /^(\d{1,2})$/.exec(k);
        if (m && rev.rounds[k]) reviewed.add(Number(m[1]));
      });
    }
    const dow = utcDow(dateKey);
    const weekStart = addDaysStr(dateKey, -((dow + 6) % 7));
    const weekEnd = addDaysStr(weekStart, 6);
    const weekItems = done.filter((r) => r.date && r.date >= weekStart && r.date <= weekEnd).sort((a, b) => a.no - b.no);
    let source = 'week';
    let items = weekItems;
    if (!weekItems.length) {
      source = 'older';
      items = done.filter((r) => !reviewed.has(r.no)).sort((a, b) => a.no - b.no);
    }
    const N = items.length;
    const satCount = Math.ceil(N / 2);
    let rounds = [];
    if (source === 'week') rounds = (mode === 'sat') ? items.slice(0, satCount) : items.slice(satCount);
    else if (mode === 'sat') rounds = items.slice(0, Math.min(3, satCount));
    else rounds = items.length <= 2 ? items.slice() : items.slice(-2);
    return { source, weekCount: N, satCount, sunCount: N - satCount, rounds: rounds.map((r) => r.no), items: items.map((r) => r.no) };
  }

  function koreanQuizPlanText(mode) {
    const p = koreanQuizPlanFor(mode);
    const listLabel = p.rounds.length ? ' (' + p.rounds.map((n) => pad2(n) + '회').join('·') + ')' : '';
    if (p.source === 'week') {
      if (p.rounds.length) return `이번 주 ${p.weekCount}회 풀어서 오늘 ${p.rounds.length}일치!${listLabel}`;
      return mode === 'sun' ? `이번 주 ${p.weekCount}회 풀어서 일요일 복습 분량이 없어요 · 바로 완료 처리!` : '이번 주에 푼 회차가 없어요 · 평일 목차에 먼저 체크!';
    }
    if (p.rounds.length) return `아직 복습 안 한 지난 회차 ${p.rounds.length}회 복습하기${listLabel}`;
    return mode === 'sun' ? '복습할 회차가 없어요 · 바로 완료 처리!' : '이번 주에 푼 회차가 없어요 · 평일 목차에 먼저 체크!';
  }

  function koreanQuizLockedNote(id) {
    if (id !== 'korean_quiz_sat' && id !== 'korean_quiz_sun') return '';
    return `<p class="sheet-sub kr-plan-note">🧠 ${esc(koreanQuizPlanText(id === 'korean_quiz_sat' ? 'sat' : 'sun'))}</p>`;
  }

  /* ───────────── 방학 한국사 일요일 미션 (history_quiz_sun) ─────────────
     - EBS 3강을 모두 본 단원(해금 단원)이 전부 historyProgress에서 done이어야 완료 요청 가능
     - 해금된 단원이 하나도 없으면 배운 단원 랜덤 복습(10문제) 완료가 조건 (fallback)
     - 열린 단원을 다 안 풀면 1일 만에 바로 스탬프 -1 패널티 대상 */
  const HISTORY_UNITS = 12;
  const HISTORY_LECTURES_PER_UNIT = 3;

  function ebsWatchedLectureSet() {
    const out = new Set();
    const root = state.ebsHistoryProgress;
    const watched = root && typeof root === 'object' && root.watched && typeof root.watched === 'object' ? root.watched : null;
    if (!watched) return out;
    Object.keys(watched).forEach((k) => {
      const mt = /^l(\d{1,2})$/.exec(k) || /^(\d{1,2})$/.exec(k);
      if (!mt) return;
      const no = Number(mt[1]);
      if (!(no >= 1 && no <= HISTORY_UNITS * HISTORY_LECTURES_PER_UNIT)) return;
      const v = watched[k];
      if (!v || typeof v !== 'object') return;
      if (v.done === true || v.done === 1) out.add(no);
    });
    return out;
  }

  function historyUnlockedUnits() {
    const w = ebsWatchedLectureSet();
    const out = [];
    for (let n = 1; n <= HISTORY_UNITS; n++) {
      const base = (n - 1) * HISTORY_LECTURES_PER_UNIT;
      if (w.has(base + 1) && w.has(base + 2) && w.has(base + 3)) out.push(n);
    }
    return out;
  }

  function historyDoneUnitSet() {
    const done = new Set();
    const hp = state.historyProgress && typeof state.historyProgress === 'object' ? state.historyProgress : null;
    if (!hp) return done;
    for (let n = 1; n <= HISTORY_UNITS; n++) {
      const u = hp['u' + n];
      const c = u && typeof u === 'object' ? u.c : null;
      if (c && typeof c === 'object' && c.done === true) done.add(n);
    }
    return done;
  }

  function historyReviewDoneToday() {
    const day = state.days[todayStr];
    const qr = day && day.quizResults && day.quizResults.history_quiz;
    if (!qr || typeof qr !== 'object') return false;
    return qr.mode === 'review' || qr.reviewCompleted === true || qr.todayReview === true;
  }

  function historySunStatus() {
    const unlocked = historyUnlockedUnits();
    const reviewDone = historyReviewDoneToday();
    if (!unlocked.length) {
      return { mode: 'review', unlocked: [], doneUnits: [], remaining: [], reviewDone, ready: reviewDone };
    }
    const done = historyDoneUnitSet();
    const doneUnits = unlocked.filter((n) => done.has(n));
    const remaining = unlocked.filter((n) => !done.has(n));
    return { mode: 'units', unlocked, doneUnits, remaining, reviewDone, ready: remaining.length === 0 };
  }

  function todayMissions() {
    const dateKey = todayStr || dateStr(kstNow());
    const dow = utcDow(dateKey);
    const m = state.missions;
    const weekendList = m.weekend.map((x) => (x.days && x.days.length ? x : { ...x, days: [5, 6, 0] }));
    return {
      morning: m.morning.filter((x) => missionAppliesOn(x, dateKey)),
      evening: m.evening.filter((x) => missionAppliesOn(x, dateKey)),
      weekendToday: weekendList.filter((x) => missionAppliesOn(x, dateKey)),
      dow,
    };
  }

  function allMissionsFlat() {
    return [...state.missions.morning, ...state.missions.evening, ...state.missions.weekend];
  }

  function findMission(id) {
    return allMissionsFlat().find((m) => m.id === id) || null;
  }

  /* ───────────── 연속 미완료 일수 (엄마 미니앱과 같은 규칙) ─────────────
     - confirmedStreak: 어제부터 거슬러 올라가며 연속 미완료였던 '활성 요일' 일수
     - displayStreak: 오늘이 활성 요일이고 오늘 아직 approved가 아니면 confirmedStreak + 1,
       오늘 이미 approved이거나 오늘이 비활성 요일이면 0
     - 비활성 요일은 세지도 않고, 연속을 끊지도 않는다. todo/pending/미기록은 모두 미완료
     - 이 웹앱은 스탬프를 깎지 않고 표시만 한다(차감은 엄마 미니앱 백엔드에서만). */
  function ymdToUtc(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return null;
    return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  }

  function utcYmd(d) {
    return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
  }

  function utcDow(s) {
    const d = ymdToUtc(s);
    return d ? d.getUTCDay() : -1;
  }

  function addDaysStr(s, delta) {
    const d = ymdToUtc(s);
    if (!d) return '';
    d.setUTCDate(d.getUTCDate() + delta);
    return utcYmd(d);
  }

  /* 완료로 인정하는 상태: 승인(스티커 +1)과 확인(스티커 없음, checked). */
  function isDoneState(s) {
    return s === 'approved' || s === 'checked';
  }

  function missionStateOn(dateStrKey, mid) {
    const node = state.days[dateStrKey];
    const st = node && node.statuses && node.statuses[mid];
    if (st && typeof st === 'object') {
      if (st.state === 'approved' || st.state === 'checked') return st.state;
      if (st.state === 'pending') return 'pending';
    }
    return 'todo';
  }

  function computeStreaks() {
    const today = todayStr || dateStr(kstNow());
    const dayKeys = Object.keys(state.days || {}).filter((k) => ymdToUtc(k)).sort();
    let earliest = dayKeys.length ? dayKeys[0] : today;
    if (earliest > today) earliest = today;

    const out = {};
    const list = [
      ...state.missions.morning.map((m) => ({ m, sec: 'morning' })),
      ...state.missions.evening.map((m) => ({ m, sec: 'evening' })),
      ...state.missions.weekend.map((m) => ({
        m: (m.days && m.days.length) ? m : { ...m, days: [5, 6, 0] },
        sec: 'weekend',
      })),
    ];
    for (const { m, sec } of list) {
      if (out[m.id]) continue;
      // 요일(days)과 기간(startDate/endDate)을 모두 반영: 기간 밖 날짜는 비활성 요일처럼 세지도, 연속을 끊지도 않는다.
      const isActive = (ds) => missionAppliesOn(m, ds);
      const activeToday = isActive(today);
      const todayState = activeToday ? missionStateOn(today, m.id) : 'off';
      const penaltyAfterDays = (m.id === 'history_quiz_sun' || Number(m.penaltyAfterDays) === 1) ? 1 : 0;

      /* 주 1회 미션(library): 월~일 한 주 기준으로 화·목 중 한 번이라도 완료하면 그 주는 목표 달성.
         한 번도 안 했으면 화·목 미완료가 쌓여, 목요일이 지난 뒤(금요일부터) 그 주 실패로 본다. */
      if (WEEKLY_ONCE_MISSIONS.includes(m.id)) {
        const dow = utcDow(today);
        const weekStart = addDaysStr(today, -((dow + 6) % 7)); // 이번 주 월요일
        const weekEnd = addDaysStr(weekStart, 6);              // 이번 주 일요일
        const activeDays = [];
        for (let i = 0; i < 7; i++) {
          const ds = addDaysStr(weekStart, i);
          if (isActive(ds)) activeDays.push(ds);
        }
        const doneDays = activeDays.filter((ds) => isDoneState(missionStateOn(ds, m.id)));
        const weekGoalMet = doneDays.length > 0;
        const missedPast = activeDays.filter((ds) => ds < today && !isDoneState(missionStateOn(ds, m.id)));
        let confirmed = 0;
        let display = 0;
        let streakStart = '';
        const weekFailed = !weekGoalMet && activeDays.length > 0 && activeDays[activeDays.length - 1] < today;
        if (!weekGoalMet) {
          confirmed = missedPast.length;
          if (activeToday && !isDoneState(todayState)) {
            display = confirmed + 1;
            streakStart = missedPast.length ? missedPast[0] : today;
          } else if (missedPast.length) {
            streakStart = missedPast[0];
          }
        }
        out[m.id] = {
          missionId: m.id,
          title: m.title,
          section: sec,
          activeToday,
          todayState,
          confirmedStreak: confirmed,
          displayStreak: display,
          streakStart,
          penaltyAfterDays,
          weeklyOnce: true,
          weekStart,
          weekEnd,
          weekGoalMet,
          weekDoneDate: doneDays.length ? doneDays[0] : '',
          weekFailed,
        };
        continue;
      }

      let confirmed = 0;
      let streakStart = '';
      let cur = addDaysStr(today, -1);
      while (cur && cur >= earliest) {
        if (isActive(cur)) {
          if (isDoneState(missionStateOn(cur, m.id))) break;
          confirmed += 1;
          streakStart = cur;
        }
        cur = addDaysStr(cur, -1);
      }
      let display = 0;
      if (activeToday && !isDoneState(todayState)) {
        display = confirmed + 1;
        if (confirmed === 0) streakStart = today;
      } else if (!(penaltyAfterDays === 1 && confirmed > 0)) {
        streakStart = '';
      }
      out[m.id] = {
        missionId: m.id,
        title: m.title,
        section: sec,
        activeToday,
        todayState,
        confirmedStreak: confirmed,
        displayStreak: display,
        streakStart,
        penaltyAfterDays,
      };
    }
    return out;
  }

  /* 패널티 기준일: 2026-12-23까지는 3일, 2026-12-24부터는 2일 (엄마 미니앱과 같은 규칙) */
  const PENALTY_SWITCH_DATE = '2026-12-23';
  function penaltyThresholdForDate(dateKey) {
    const d = String(dateKey || '');
    if (/^\d{4}-\d{2}-\d{2}$/.test(d) && d <= PENALTY_SWITCH_DATE) return 3;
    return 2;
  }

  function penaltyThreshold() {
    return penaltyThresholdForDate(todayStr || dateStr(kstNow()));
  }

  /* 기준(threshold)별 배지 단계:
     - danger: 어제까지 기준일+ 연속 미완료(확정) → 오늘 활성·미승인이면 이미 스탬프 -1 대상
     - warn: 어제까지 기준일-1일 확정 + 오늘 포함 기준일째 → 오늘 안 하면 내일 -1
     - early(기준 3일일 때): 2일째 미완료 → 아직 차감 대상 아님
     - displayStreak === 1 (오늘만 미완료)은 경고 없음 */
  function effectivePenaltyDays(s, threshold) {
    if (s && Number(s.penaltyAfterDays) >= 1) return Number(s.penaltyAfterDays);
    return Number(threshold) || penaltyThreshold();
  }

  function streakLevel(s, threshold) {
    if (!s) return '';
    if (s.weeklyOnce) {
      // 주 1회 미션: 이번 주에 한 번이라도 했으면 경고 없음, 화·목 둘 다 지나도록 안 했으면 -1 대상
      if (s.weekGoalMet) return '';
      if (s.weekFailed) return 'danger';
    }
    const T = effectivePenaltyDays(s, threshold);
    if (T <= 1) {
      // 하루만 미완료여도 바로 -1 (예: history_quiz_sun — 일요일을 넘기면 월요일에 바로 차감)
      if (isDoneState(s.todayState)) return '';
      const c = Number(s.confirmedStreak) || 0;
      if (c >= 1) return 'danger';
      if (s.activeToday && Number(s.displayStreak) >= 1) return 'warn';
      return '';
    }
    if (!s.activeToday || isDoneState(s.todayState)) return '';
    const c = Number(s.confirmedStreak) || 0;
    const d = Number(s.displayStreak) || 0;
    if (c >= T) return 'danger';
    if (c >= T - 1 && d >= T) return 'warn';
    if (T >= 3 && c >= 1 && d >= 2) return 'early';
    return '';
  }

  function renderPenaltyWatch(streaks) {
    const el = document.getElementById('penaltyWatch');
    if (!el) return;
    const T = penaltyThreshold();
    const order = [...state.missions.morning, ...state.missions.evening, ...state.missions.weekend];
    const seen = new Set();
    const danger = new Map();
    const warn = new Map();
    const early = new Map();
    const add = (map, t, title) => {
      if (!map.has(t)) map.set(t, []);
      map.get(t).push(title);
    };
    for (const m of order) {
      if (seen.has(m.id)) continue;
      seen.add(m.id);
      const sk = streaks[m.id];
      const mt = effectivePenaltyDays(sk, T);
      const level = streakLevel(sk, T);
      const title = (sk && sk.weeklyOnce && level === 'danger') ? m.title + ' (이번 주 1회 미완료)' : m.title;
      if (level === 'danger') add(danger, mt, title);
      else if (level === 'warn') add(warn, mt, title);
      else if (level === 'early') add(early, mt, title);
    }
    const lines = [];
    for (const [t, titles] of danger) lines.push(`🚨 ${t === 1 ? '1일 미완료' : `${t}일+ 미완료`} (-1): ${titles.join(', ')}`);
    for (const [t, titles] of warn) lines.push(`⚠️ ${t === 1 ? '오늘 안 하면 -1' : `${t}일째 미완료 (오늘 안 하면 -1)`}: ${titles.join(', ')}`);
    for (const [t, titles] of early) lines.push(`⚠️ 2일째 미완료 (아직 차감 대상 아님): ${titles.join(', ')}`);
    if (!lines.length) {
      el.hidden = true;
      el.innerHTML = '';
      return;
    }
    el.hidden = false;
    el.innerHTML = lines.map((l) => `<div class="pw-line">${esc(l)}</div>`).join('');
  }

  function penaltyRuleHtml(todayKey, threshold) {
    if (Number(threshold) >= 3) {
      const until = todayKey === PENALTY_SWITCH_DATE ? '오늘(12/23)' : '12/23(내일)';
      return `⚠️ <b>루틴 약속</b> · ${until}까지 <b>3일</b> · 12/24부터는 <b>2일</b> 지나면 스티커 <b>-1개</b> (자동 차감)`;
    }
    return '⚠️ <b>루틴 약속</b> · 완료하지 않은 항목이 <b>2일</b> 지나면 칭찬 스티커 <b>-1개</b> (자동 차감)';
  }

  function updatePenaltyBanner() {
    const el = document.getElementById('penaltyRule');
    if (!el) return;
    el.innerHTML = penaltyRuleHtml(todayStr || dateStr(kstNow()), penaltyThreshold());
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

  function setDayField(field, value) {
    if (!todayStr) return;
    if (!raw.days || typeof raw.days !== 'object') raw.days = {};
    if (!raw.days[todayStr] || typeof raw.days[todayStr] !== 'object') raw.days[todayStr] = {};
    const cur = raw.days[todayStr][field];
    const curStr = JSON.stringify(cur == null ? null : cur);
    const nextStr = JSON.stringify(value == null ? null : value);
    if (curStr === nextStr) return;
    if (value == null) delete raw.days[todayStr][field];
    else raw.days[todayStr][field] = value;
    normalizeAll(raw);
    schedRender();
  }

  // 오늘의 퀴즈 결과·독서 기록을 주기적으로 확인해 다른 탭에서 막 끝낸 경우에도 바로 반영
  // (독후감 사진이 커질 수 있어 ETag로 변경된 때만 내려받는다)
  async function pollDayExtras() {
    if (!todayStr) return;
    try {
      const headers = { 'X-Firebase-ETag': 'true' };
      if (dayEtag) headers['If-None-Match'] = dayEtag;
      const r = await fetch(`${FB}/routine/days/${todayStr}.json`, { cache: 'no-store', headers });
      if (r.status === 304) return;
      if (!r.ok) return;
      dayEtag = r.headers.get('ETag') || dayEtag;
      const day = (await r.json()) || {};
      setDayField('quizResults', day.quizResults || null);
      setDayField('readingLogs', day.readingLogs || null);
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
    updatePenaltyBanner();
    const streaks = computeStreaks();
    renderPenaltyWatch(streaks);
    renderGrid(streaks);
    renderCountdown();
    renderChat(false);
    if (sheetMission && !document.getElementById('sheet').hidden) {
      if (sheetSigOf(sheetMission.id) !== sheetSig) renderSheet();
    }
  }

  let lastDeadlineClosed = null;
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
    // 국어 독해 마감 시각(화·목 15:00 / 월·수·금 16:30)을 지나는 순간 카드·모달을 다시 그린다
    const dlSig = koreanReadingClosedNow(ds) ? '1' : '0';
    if (lastDeadlineClosed === null) lastDeadlineClosed = dlSig;
    else if (dlSig !== lastDeadlineClosed) {
      lastDeadlineClosed = dlSig;
      render();
      if (sheetMission && !document.getElementById('sheet').hidden) renderSheet();
    }
    renderCountdown(n);
    updateConn();
  }

  function renderCountdown(now) {
    // 남은 시간 카드가 화면에 없으면 아무것도 하지 않는다.
    if (!document.getElementById('cdText')) return;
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
    ce.innerHTML = '🌙 오후';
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
    const checked = sts.filter((s) => s.state === 'checked').length;

    const sub = document.getElementById('stampSub');
    if (sub) sub.innerHTML = `승인 <b>${approved} / ${all.length}</b>${checked ? ` · 확인(스티커 없음) <b>${checked}</b>` : ''} · 엄마가 확인해 주시면 스탬프가 쌓여요!`;

    const row = document.getElementById('stampRow');
    if (row) {
      row.innerHTML = all.map((m, i) => {
        const s = sts[i];
        if (s.state === 'approved') return `<span class="stamp-dot ok" title="${esc(m.title)} 승인 완료"><img src="${IMG_BASE}${m.img}${IMG_VER}" alt=""></span>`;
        if (s.state === 'checked') return `<span class="stamp-dot ok-soft" title="${esc(m.title)} 확인 완료 (스티커 없음)">✓</span>`;
        if (s.state === 'pending') return `<span class="stamp-dot wait" title="${esc(m.title)} 확인 중">⏳</span>`;
        if (s.state === 'ai_reviewing') return `<span class="stamp-dot wait" title="${esc(m.title)} 봄순이 첨삭 중">📝</span>`;
        if (s.state === 'ai_reviewed') return `<span class="stamp-dot ai-done" title="${esc(m.title)} 봄순이 첨삭 도착">💌</span>`;
        return `<span class="stamp-dot" title="${esc(m.title)} 대기 중">${i + 1}</span>`;
      }).join('');
    }

    const { total, goal, rewardsClaimed } = state.stamps;
    // 50개 보너스는 첫 회차(rewardsClaimed === 0)까지만 안내·지급한다. 새 회차부터는 숨김.
    const bonusRound = rewardsClaimed === 0;
    const ruleBonus = document.querySelector('.penalty-rule-bonus');
    if (ruleBonus) ruleBonus.hidden = !bonusRound;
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

    const bonusEl = document.getElementById('rewardBonus');
    if (bonusEl && !bonusRound) {
      bonusEl.hidden = true;
      bonusEl.textContent = '';
      bonusEl.classList.remove('done');
    } else if (bonusEl) {
      bonusEl.hidden = false;
      const has50 = !!(state.bonuses && state.bonuses.milestone_50);
      if (has50) {
        bonusEl.textContent = '🎁 스티커 50개 달성 보너스 +2개 지급 완료!';
        bonusEl.classList.add('done');
      } else {
        const left50 = Math.max(0, 50 - total);
        bonusEl.textContent = left50 > 0
          ? `🎁 스티커 50개 모으면 보너스 +2개! (지금 ${total}개 · ${left50}개 남음)`
          : '🎁 스티커 50개 달성! 보너스 +2개가 곧 추가돼요!';
        bonusEl.classList.remove('done');
      }
    }
  }

  function renderGrid(streaks) {
    const grid = document.getElementById('missionGrid');
    if (!grid) return;
    const sk = streaks || computeStreaks();
    const tm = todayMissions();
    const withTag = (m, fallbackTag) => {
      if (m.days && m.days.length) {
        const rl = rangeLabel(m);
        return { m, tag: rl ? `${daysLabel(m.days, m)} · ${rl}` : daysLabel(m.days, m) };
      }
      const rl = rangeLabel(m);
      if (rl) return { m, tag: rl };
      return { m, tag: fallbackTag || '' };
    };
    const items = activeSection === 'morning'
      ? tm.morning.map((m) => withTag(m))
      : [...tm.evening.map((m) => withTag(m)), ...tm.weekendToday.map((m) => withTag(m, '주말'))];

    if (!items.length) {
      grid.innerHTML = '<div class="empty-note" style="grid-column: 1 / -1">아직 이 시간대에 등록된 미션이 없어요.</div>';
      return;
    }

    grid.innerHTML = items.map(({ m, tag }, i) => {
      const st = statusOf(m.id);
      let badge = `<span class="badge">${i + 1}</span>`;
      let label = '대기 중';
      let noteHtml = '';
      if (st.state === 'approved') {
        badge = '<span class="badge badge-ok">✓</span>';
        label = '✓ 승인 완료!';
      } else if (st.state === 'checked') {
        badge = '<span class="badge badge-check">✓</span>';
        label = '✓ 엄마 확인 완료 · 스티커 없음';
      } else if (st.state === 'pending') {
        label = '⏳ 엄마 확인 중';
      } else if (st.state === 'ai_reviewing') {
        badge = '<span class="badge badge-ai">📝</span>';
        label = '📝 봄순이 첨삭 중';
        noteHtml = '<span class="mission-note">봄순이가 독후감을 읽고 첨삭을 쓰는 중이에요! (최대 5분 정도 걸려요)</span>';
      } else if (st.state === 'ai_reviewed') {
        badge = '<span class="badge badge-ai-done">💌</span>';
        label = '💌 봄순이 첨삭 도착!';
        noteHtml = '<span class="mission-note note-done">눌러서 봄순이 첨삭을 확인해요!</span>';
      }
      if (m.id === 'korean_reading_vac' && st.state === 'todo') {
        const krClosed = koreanReadingClosedNow(todayStr || dateStr(kstNow()));
        noteHtml = `<span class="mission-note ${krClosed ? 'note-closed' : 'note-deadline'}">${esc(koreanReadingDeadlineText())}</span>`;
      }
      if ((m.id === 'korean_quiz_sat' || m.id === 'korean_quiz_sun') && st.state === 'todo') {
        noteHtml = `<span class="mission-note note-quizplan">🧠 ${esc(koreanQuizPlanText(m.id === 'korean_quiz_sat' ? 'sat' : 'sun'))}</span>`;
      }
      const s = sk[m.id];
      const weekDoneToday = !!(s && s.weeklyOnce && s.weekGoalMet && st.state === 'todo');
      if (weekDoneToday) {
        badge = '<span class="badge badge-ok">🎉</span>';
        label = '이번 주 1회 완료!';
        const wd = s.weekDoneDate ? (WEEKDAY[utcDow(s.weekDoneDate)] + '요일에 다녀왔어요') : '이번 주에 다녀왔어요';
        noteHtml = `<span class="mission-note note-done">${esc(wd)} · 이번 주는 더 안 가도 돼요!</span>`;
      }
      const T = effectivePenaltyDays(s, penaltyThreshold());
      const level = streakLevel(s, T);
      let streakCls = '';
      let streakHtml = '';
      if (level === 'danger') {
        streakCls = ' streak-danger';
        const txt = T === 1 ? '🚨 1일 미완료 (-1)' : `🚨 ${T}일+ 미완료 (-1)`;
        streakHtml = `<span class="streak-badge streak-danger">${esc(txt)}</span>`;
      } else if (level === 'warn') {
        streakCls = ' streak-warn';
        const txt = T === 1 ? '⚠️ 오늘 안 하면 -1' : `⚠️ ${T}일째 미완료 (오늘 안 하면 -1)`;
        streakHtml = `<span class="streak-badge streak-warn">${esc(txt)}</span>`;
      } else if (level === 'early') {
        streakCls = ' streak-warn';
        streakHtml = '<span class="streak-badge streak-warn">⚠️ 2일째 미완료</span>';
      }
      return `<button type="button" class="mission-card state-${st.state}${streakCls}${weekDoneToday ? ' week-done' : ''}" data-id="${esc(m.id)}" aria-label="${esc(m.title)} ${label}">
        ${badge}${tag ? `<span class="wk-tag">${esc(tag)}</span>` : ''}
        <img class="mission-img" src="${IMG_BASE}${m.img}${IMG_VER}" alt="" loading="lazy">
        <span class="mission-title">${esc(m.title)}</span>
        <span class="status-pill">${label}</span>
        ${noteHtml}
        ${streakHtml}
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

  /* ───────────── 미션 누르기 / 상태 모달 ───────────── */
  function weeklyGoalMetStreak(id) {
    if (!WEEKLY_ONCE_MISSIONS.includes(id)) return null;
    const s = computeStreaks()[id];
    return s && s.weeklyOnce && s.weekGoalMet ? s : null;
  }

  function handleMissionTap(id) {
    const m = findMission(id);
    if (!m) return;
    if (statusOf(m.id).state === 'todo') {
      if (GO_LINKS[m.id] || READING_MISSIONS.includes(m.id)) {
        // 한자·한국사처럼 풀러 가기 링크가 있는 미션과 책 읽기 기록은 먼저 모달을 연다
        openSheet(m.id);
      } else if (weeklyGoalMetStreak(m.id)) {
        // 주 1회 미션을 이번 주에 이미 완료했으면 오늘은 완료 요청 대신 안내 모달을 연다
        openSheet(m.id);
      } else {
        // 사진 첨부 없이 누르면 바로 완료 요청(pending)
        requestDone(m);
      }
    } else {
      openSheet(m.id);
    }
  }

  function openSheet(id) {
    const m = findMission(id);
    if (!m) return;
    sheetMission = m;
    sheetSig = '';
    if (READING_MISSIONS.includes(m.id)) {
      const rl = readingLogOf(m.id);
      readingDraft = {
        id: m.id,
        date: rl && rl.date ? rl.date : todayStr,
        coverPhotoData: rl ? rl.coverPhotoData : '',
        photoData: rl ? rl.photoData : '',
      };
    }
    const sheet = document.getElementById('sheet');
    const back = document.getElementById('sheetBackdrop');
    if (back) back.hidden = false;
    if (sheet) sheet.hidden = false;
    document.body.style.overflow = 'hidden';
    renderSheet();
    pollDayExtras();
  }

  function closeSheet() {
    sheetMission = null;
    sheetSig = '';
    const sheet = document.getElementById('sheet');
    const back = document.getElementById('sheetBackdrop');
    if (sheet) sheet.hidden = true;
    if (back) back.hidden = true;
    document.body.style.overflow = '';
  }

  function sheetSigOf(id) {
    return JSON.stringify([id, statusOf(id), quizResultOf(id), readingLogOf(id), id === 'history_quiz_sun' ? historySunStatus() : null]);
  }

  function resizeReadingPhoto(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(String(file.type || ''))) {
        reject(new Error('not_image'));
        return;
      }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          URL.revokeObjectURL(url);
          const MAX = 1280;
          let w = img.naturalWidth || img.width || 0;
          let h = img.naturalHeight || img.height || 0;
          if (!w || !h) { reject(new Error('empty_image')); return; }
          const scale = Math.min(1, MAX / Math.max(w, h));
          w = Math.max(1, Math.round(w * scale));
          h = Math.max(1, Math.round(h * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) { reject(new Error('no_canvas')); return; }
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        } catch (e) { reject(e); }
      };
      img.onerror = () => { try { URL.revokeObjectURL(url); } catch (e) {} reject(new Error('load_failed')); };
      img.src = url;
    });
  }

  function bindReadingForm() {
    const form = document.getElementById('readingForm');
    const dateEl = document.getElementById('bookDate');
    const coverFileEl = document.getElementById('bookCoverPhoto');
    const coverPreview = document.getElementById('coverPhotoPreview');
    const coverPreviewImg = document.getElementById('coverPhotoPreviewImg');
    const coverStatusEl = document.getElementById('coverPhotoStatus');
    const btnCoverPick = document.getElementById('btnCoverPhotoPick');
    const fileEl = document.getElementById('bookPhoto');
    const preview = document.getElementById('photoPreview');
    const previewImg = document.getElementById('photoPreviewImg');
    const statusEl = document.getElementById('photoStatus');
    const row = document.getElementById('readBtnRow');
    const hint = document.getElementById('readHint');
    const btnPick = document.getElementById('btnPhotoPick');
    if (!form || !dateEl || !coverFileEl || !fileEl) return;

    const setCoverStatus = (msg) => {
      if (!coverStatusEl) return;
      coverStatusEl.textContent = msg || '';
      coverStatusEl.hidden = !msg;
    };
    const setStatus = (msg) => {
      if (!statusEl) return;
      statusEl.textContent = msg || '';
      statusEl.hidden = !msg;
    };
    const showCoverPreview = () => {
      const has = !!readingDraft.coverPhotoData;
      if (coverPreview) coverPreview.hidden = !has;
      if (coverPreviewImg) {
        if (has) coverPreviewImg.src = readingDraft.coverPhotoData;
        else coverPreviewImg.removeAttribute('src');
      }
    };
    const showPreview = () => {
      const has = !!readingDraft.photoData;
      if (preview) preview.hidden = !has;
      if (previewImg) {
        if (has) previewImg.src = readingDraft.photoData;
        else previewImg.removeAttribute('src');
      }
    };
    const sync = () => {
      readingDraft.date = dateEl.value || todayStr || '';
      const ok = !!(dateEl.value && readingDraft.coverPhotoData && readingDraft.photoData && !photoBusy && !coverPhotoBusy);
      if (row) row.hidden = !ok;
      if (hint) hint.hidden = ok;
    };
    dateEl.addEventListener('input', sync);
    dateEl.addEventListener('change', sync);
    if (btnCoverPick) btnCoverPick.addEventListener('click', () => coverFileEl.click());
    coverFileEl.addEventListener('change', async () => {
      const file = coverFileEl.files && coverFileEl.files[0];
      if (!file) return;
      coverPhotoBusy = true;
      sync();
      setCoverStatus('표지 사진을 준비하는 중…');
      try {
        const dataUrl = await resizeReadingPhoto(file);
        if (!safePhotoData(dataUrl)) throw new Error('bad_photo');
        readingDraft.coverPhotoData = dataUrl;
        showCoverPreview();
        setCoverStatus('');
      } catch (err) {
        readingDraft.coverPhotoData = '';
        showCoverPreview();
        setCoverStatus('사진을 불러오지 못했어요. 다른 사진으로 다시 해 보세요.');
      } finally {
        coverPhotoBusy = false;
        coverFileEl.value = '';
        sync();
      }
    });
    if (btnPick) btnPick.addEventListener('click', () => fileEl.click());
    fileEl.addEventListener('change', async () => {
      const file = fileEl.files && fileEl.files[0];
      if (!file) return;
      photoBusy = true;
      sync();
      setStatus('사진을 준비하는 중…');
      try {
        const dataUrl = await resizeReadingPhoto(file);
        if (!safePhotoData(dataUrl)) throw new Error('bad_photo');
        readingDraft.photoData = dataUrl;
        showPreview();
        setStatus('');
      } catch (err) {
        readingDraft.photoData = '';
        showPreview();
        setStatus('사진을 불러오지 못했어요. 다른 사진으로 다시 해 보세요.');
      } finally {
        photoBusy = false;
        fileEl.value = '';
        sync();
      }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (sheetMission) submitReading(sheetMission);
    });
    showCoverPreview();
    showPreview();
    setCoverStatus('');
    setStatus('');
    sync();
  }

  function renderSheet() {
    const m = sheetMission;
    if (!m) return;
    sheetSig = sheetSigOf(m.id);
    const st = statusOf(m.id);
    const img = document.getElementById('sheetImg');
    const title = document.getElementById('sheetTitle');
    const tag = document.getElementById('sheetStateTag');
    const body = document.getElementById('sheetBody');
    if (!body) return;
    if (img) img.src = IMG_BASE + m.img + IMG_VER;
    if (title) title.textContent = m.title;
    if (tag) {
      const tagInfo = st.state === 'approved' ? ['✓ 승인 완료!', ' tag-approved']
        : st.state === 'checked' ? ['✓ 확인 완료 · 스티커 없음', ' tag-checked']
        : st.state === 'pending' ? ['⏳ 엄마 확인 중', ' tag-pending']
        : st.state === 'ai_reviewing' ? ['📝 봄순이 첨삭 중', ' tag-ai']
        : st.state === 'ai_reviewed' ? ['💌 봄순이 첨삭 도착!', ' tag-ai-done']
        : ['아직 안 했어요', ''];
      tag.textContent = tagInfo[0];
      tag.className = 'sheet-eyebrow' + tagInfo[1];
    }

    const go = GO_LINKS[m.id];
    const goHtml = go ? `<a class="sheet-link" href="${go.href}">${go.label} <span aria-hidden="true">→</span></a>` : '';
    const qr = quizResultOf(m.id);
    const isQuiz = QUIZ_MISSIONS.includes(m.id);
    const isReading = READING_MISSIONS.includes(m.id);
    const rl = isReading ? readingLogOf(m.id) : null;

    if (st.state === 'ai_reviewing') {
      body.innerHTML = `
        ${readingLogHtml(m.id)}
        <p class="sheet-lead">봄순이가 독후감을 읽고 첨삭을 쓰는 중이에요! (최대 5분 정도 걸려요)</p>
        <p class="sheet-sub">첨삭이 도착하면 카드에 💌 표시가 뜨고, 여기에서 바로 읽을 수 있어요.</p>
        <div class="btn-row">
          <button type="button" class="btn btn-ghost" id="btnSheetOk">확인</button>
        </div>`;
      document.getElementById('btnSheetOk').addEventListener('click', closeSheet);
    } else if (st.state === 'ai_reviewed') {
      const hasFb = !!(rl && rl.aiFeedback);
      body.innerHTML = hasFb
        ? `
        ${readingLogHtml(m.id)}
        <p class="sheet-lead">첨삭을 다 읽었으면 엄마에게 완료를 부탁해요!</p>
        <div class="btn-row">
          <button type="button" class="btn btn-primary" id="btnConfirmFeedback">첨삭 확인했어요 · 엄마에게 승인 요청하기</button>
        </div>`
        : `
        ${readingLogHtml(m.id)}
        <p class="sheet-lead">봄순이 첨삭을 불러오는 중이에요… 잠시 후 다시 열어 주세요!</p>
        <div class="btn-row">
          <button type="button" class="btn btn-ghost" id="btnSheetOk">확인</button>
        </div>`;
      const fbBtn = document.getElementById('btnConfirmFeedback');
      if (fbBtn) fbBtn.addEventListener('click', () => confirmReadingFeedback(m));
      const okBtn = document.getElementById('btnSheetOk');
      if (okBtn) okBtn.addEventListener('click', closeSheet);
    } else if (st.state === 'pending') {
      body.innerHTML = `
        ${goHtml}
        ${readingLogHtml(m.id)}
        ${isQuiz ? quizBadgeHtml(qr, m.id) : ''}
        <p class="sheet-lead">엄마가 확인하고 있어요! 조금만 기다려 주세요 ⏳</p>
        <div class="btn-row">
          <button type="button" class="btn btn-danger-ghost" id="btnCancelReq">요청 취소하기</button>
        </div>`;
      document.getElementById('btnCancelReq').addEventListener('click', () => cancelRequest(m));
    } else if (st.state === 'checked') {
      body.innerHTML = `
        ${goHtml}
        ${readingLogHtml(m.id)}
        ${isQuiz ? quizBadgeHtml(qr, m.id) : ''}
        <p class="sheet-lead checked-lead">✓ 엄마가 오늘은 확인만 하고 넘어갔어요. 스티커는 쌓이지 않아요.</p>
        <div class="btn-row">
          <button type="button" class="btn btn-ghost" id="btnSheetOk">확인</button>
        </div>`;
      document.getElementById('btnSheetOk').addEventListener('click', closeSheet);
    } else if (st.state === 'approved') {
      body.innerHTML = `
        ${goHtml}
        ${readingLogHtml(m.id)}
        ${isQuiz ? quizBadgeHtml(qr, m.id) : ''}
        <p class="sheet-lead approved-lead">🎉 엄마가 확인해 주셨어요! 칭찬 스탬프 +1</p>
        <div class="btn-row">
          <button type="button" class="btn btn-ghost" id="btnSheetOk">확인</button>
        </div>`;
      document.getElementById('btnSheetOk').addEventListener('click', closeSheet);
    } else if (weeklyGoalMetStreak(m.id)) {
      const ws = weeklyGoalMetStreak(m.id);
      const doneTxt = ws.weekDoneDate ? `${ymdLabel(ws.weekDoneDate)} ${WEEKDAY[utcDow(ws.weekDoneDate)]}요일` : '이번 주';
      body.innerHTML = `
        <div class="quiz-badge"><span class="quiz-badge-ico" aria-hidden="true">📚</span><span>${esc(`이번 주 도서관 1회 완료! (${doneTxt} 다녀옴)`)}</span></div>
        <p class="sheet-lead">이번 주 도서관은 이미 다녀왔어요! 오늘은 안 가도 패널티가 없어요 🎉</p>
        <div class="btn-row">
          <button type="button" class="btn btn-primary" id="btnDoneRequest">오늘도 다녀왔어요 · 완료 요청하기</button>
        </div>
        <div class="btn-row">
          <button type="button" class="btn btn-ghost" id="btnSheetOk">확인</button>
        </div>`;
      document.getElementById('btnDoneRequest').addEventListener('click', () => requestDone(m));
      document.getElementById('btnSheetOk').addEventListener('click', closeSheet);
    } else if (isReading) {
      body.innerHTML = `
        <p class="sheet-lead">오늘 읽은 책 표지와 독후감을 사진 찍어 올려 주세요! 봄순이가 읽고 첨삭을 써 줄 거예요 ✨</p>
        <form class="reading-form" id="readingForm" autocomplete="off" novalidate>
          <label class="read-label" for="bookDate">📅 읽은 날짜</label>
          <input class="read-input" id="bookDate" type="date" value="${esc(readingDraft.date || todayStr)}">
          <label class="read-label" for="bookCoverPhoto">📕 책 표지 사진 <span class="read-sub">(읽은 책의 앞표지를 찍어 주세요)</span></label>
          <input class="read-file" id="bookCoverPhoto" type="file" accept="image/*" aria-label="책 표지 사진 선택">
          <p class="read-photo-status" id="coverPhotoStatus" hidden></p>
          <div class="read-photo-preview" id="coverPhotoPreview" hidden>
            <img id="coverPhotoPreviewImg" alt="책 표지 사진 미리보기">
            <button type="button" class="mini-text-btn" id="btnCoverPhotoPick">📷 표지 다시 고르기</button>
          </div>
          <label class="read-label" for="bookPhoto">📷 독후감 사진 <span class="read-sub">(공책에 쓴 독후감을 찍어 주세요)</span></label>
          <input class="read-file" id="bookPhoto" type="file" accept="image/*" aria-label="독후감 사진 선택">
          <p class="read-photo-status" id="photoStatus" hidden></p>
          <div class="read-photo-preview" id="photoPreview" hidden>
            <img id="photoPreviewImg" alt="독후감 사진 미리보기">
            <button type="button" class="mini-text-btn" id="btnPhotoPick">📷 독후감 다시 고르기</button>
          </div>
          <p class="read-hint" id="readHint">날짜·책 표지 사진·독후감 사진을 모두 넣으면 보내기 버튼이 생겨요!</p>
          <div class="btn-row" id="readBtnRow" hidden>
            <button type="submit" class="btn btn-primary" id="btnReadingSubmit">봄순이에게 독후감 보내기</button>
          </div>
        </form>`;
      bindReadingForm();
    } else if (go) {
      const qid = quizKeyOf(m.id);
      const quizText = QUIZ_SHEET_TEXT[qid] || QUIZ_SHEET_DEFAULT;
      if (m.id === 'history_quiz_sun') {
        const hs = historySunStatus();
        const penaltyNote = '<p class="sheet-sub">열린 단원을 다 풀면 스티커 +1! 열린 단원을 다 안 풀면 바로 -1이에요.</p>';
        if (!hs.ready) {
          const lead = hs.mode === 'review'
            ? '지금은 EBS 강의로 열린 단원이 없어요. 한국사 앱에서 배운 단원 랜덤 복습 10문제를 다 풀면 완료 요청할 수 있어요!'
            : `지금 EBS 강의로 열린 단원 중 아직 안 푼 ${hs.remaining.length}단원(${hs.remaining.join('·')}단원)을 모두 풀면 완료 요청할 수 있어요!`;
          body.innerHTML = `
            ${goHtml}
            <p class="sheet-lead">${esc(lead)}</p>
            ${penaltyNote}`;
        } else {
          const badgeTxt = hs.mode === 'review' ? '배운 단원 랜덤 복습 10문제 완료!' : `열린 ${hs.unlocked.length}단원 모두 완료!`;
          const lead = hs.mode === 'review' ? '배운 단원 랜덤 복습을 끝까지 마쳤어요! 완료를 요청해 볼까요?' : '지금 EBS 강의로 열린 단원을 모두 풀었어요! 완료를 요청해 볼까요?';
          const btnLabel = hs.mode === 'review' ? '오늘 랜덤 복습 완료! · 완료 요청하기' : '열린 단원 모두 완료! · 완료 요청하기';
          body.innerHTML = `
            ${goHtml}
            <div class="quiz-badge"><span class="quiz-badge-ico" aria-hidden="true">📚</span><span>${esc(badgeTxt)}</span></div>
            <p class="sheet-lead">${esc(lead)}</p>
            ${penaltyNote}
            <div class="btn-row">
              <button type="button" class="btn btn-primary" id="btnDoneRequest">${esc(btnLabel)}</button>
            </div>`;
          document.getElementById('btnDoneRequest').addEventListener('click', () => requestDone(m));
        }
      } else if (isQuiz && !qr) {
        body.innerHTML = `
          ${goHtml}
          ${koreanQuizLockedNote(m.id)}
          <p class="sheet-lead">${esc(quizText.locked)}</p>`;
      } else if (isQuiz) {
        const isKrRead = m.id === 'korean_reading_vac';
        const krClosed = isKrRead && koreanReadingClosedNow(todayStr || dateStr(kstNow()));
        const doneBtnLabel = qid === 'history_ebs'
          ? `오늘 ${qr.count || (qr.lectures ? qr.lectures.length : 0)}강 시청 완료! · 완료 요청하기`
          : qid === 'korean_reading_vac'
          ? `오늘 ${qr.count || (qr.rounds ? qr.rounds.length : 0)}회 풀었어요! · 완료 요청하기`
          : qid === 'korean_quiz_sat' || qid === 'korean_quiz_sun'
          ? (Number(qr.total) > 0 ? `오늘 ${qr.total}문제 복습 완료! · 완료 요청하기` : '오늘 복습할 회차 없음 · 완료 요청하기')
          : '다 풀었어요 · 완료 요청하기';
        if (krClosed) {
          body.innerHTML = `
            ${goHtml}
            ${quizBadgeHtml(qr, m.id)}
            <p class="sheet-lead deadline-closed">${esc(koreanReadingDeadlineText())}</p>
            <p class="sheet-sub">⏰ 마감 시간이 지나 오늘은 완료 요청을 할 수 없어요. 이미 요청한 것은 그대로 유지돼요.</p>`;
        } else {
          body.innerHTML = `
            ${goHtml}
            ${isKrRead ? `<p class="sheet-sub deadline-open">${esc(koreanReadingDeadlineText())}</p>` : ''}
            ${quizBadgeHtml(qr, m.id)}
            <p class="sheet-lead">${esc(quizText.ready)}</p>
            <div class="btn-row">
              <button type="button" class="btn btn-primary" id="btnDoneRequest">${esc(doneBtnLabel)}</button>
            </div>`;
          document.getElementById('btnDoneRequest').addEventListener('click', () => requestDone(m));
        }
      } else {
        body.innerHTML = `
          ${goHtml}
          <p class="sheet-lead">먼저 다 풀고 나서 완료 요청해 주세요!</p>
          <div class="btn-row">
            <button type="button" class="btn btn-primary" id="btnDoneRequest">다 풀었어요 · 완료 요청하기</button>
          </div>`;
        document.getElementById('btnDoneRequest').addEventListener('click', () => requestDone(m));
      }
    } else {
      closeSheet();
    }
  }

  function ensureDayNode() {
    if (!raw.days || typeof raw.days !== 'object') raw.days = {};
    if (!raw.days[todayStr] || typeof raw.days[todayStr] !== 'object') raw.days[todayStr] = {};
    const day = raw.days[todayStr];
    if (!day.statuses || typeof day.statuses !== 'object') day.statuses = {};
    if (!day.quizResults || typeof day.quizResults !== 'object') day.quizResults = {};
    if (!day.readingLogs || typeof day.readingLogs !== 'object') day.readingLogs = {};
    return day;
  }

  async function submitReading(mission) {
    if (!mission || !READING_MISSIONS.includes(mission.id)) return;
    if (requesting.has(mission.id) || photoBusy || coverPhotoBusy) return;
    const dateEl = document.getElementById('bookDate');
    const date = (dateEl && dateEl.value) || readingDraft.date || todayStr;
    const coverPhotoData = safePhotoData(readingDraft.coverPhotoData);
    const photoData = safePhotoData(readingDraft.photoData);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { showToast('읽은 날짜를 골라 주세요.', true); return; }
    if (!coverPhotoData) { showToast('책 표지 사진을 넣어 주세요.', true); return; }
    if (!photoData) { showToast('독후감 사진을 넣어 주세요.', true); return; }
    requesting.add(mission.id);
    const btn = document.getElementById('btnReadingSubmit');
    if (btn) { btn.disabled = true; btn.textContent = '보내는 중…'; }
    const now = Date.now();
    const log = { date, coverPhotoData, photoData, submittedAt: now };
    const next = { state: 'ai_reviewing', updatedAt: now };
    try {
      await fbPut(`/routine/days/${todayStr}/readingLogs/${mission.id}`, log);
      await fbPut(`/routine/days/${todayStr}/statuses/${mission.id}`, next);
      const day = ensureDayNode();
      day.readingLogs[mission.id] = log;
      day.statuses[mission.id] = next;
      normalizeAll(raw);
      render();
      closeSheet();
      showToast('독후감을 보냈어요! 봄순이가 읽고 첨삭을 쓸 거예요 💌');
    } catch (err) {
      if (btn) { btn.disabled = false; btn.textContent = '봄순이에게 독후감 보내기'; }
      showToast('독후감을 보내지 못했어요. 다시 시도해 주세요.', true);
    } finally {
      requesting.delete(mission.id);
    }
  }

  async function confirmReadingFeedback(mission) {
    if (!mission || requesting.has(mission.id)) return;
    requesting.add(mission.id);
    const btn = document.getElementById('btnConfirmFeedback');
    if (btn) btn.disabled = true;
    const now = Date.now();
    const next = { state: 'pending', updatedAt: now };
    try {
      await fbPut(`/routine/days/${todayStr}/statuses/${mission.id}`, next);
      const day = ensureDayNode();
      day.statuses[mission.id] = next;
      normalizeAll(raw);
      render();
      closeSheet();
      showToast('엄마에게 승인 요청을 보냈어요! 💌');
    } catch (err) {
      if (btn) btn.disabled = false;
      showToast('승인 요청을 보내지 못했어요. 다시 시도해 주세요.', true);
    } finally {
      requesting.delete(mission.id);
    }
  }

  async function requestDone(mission) {
    if (requesting.has(mission.id)) return;
    requesting.add(mission.id);
    const now = Date.now();
    const next = { state: 'pending', updatedAt: now };
    try {
      await fbPut(`/routine/days/${todayStr}/statuses/${mission.id}`, next);
      const day = ensureDayNode();
      day.statuses[mission.id] = next;
      normalizeAll(raw);
      render();
      closeSheet();
      showToast('완료를 알렸어요! 엄마 확인을 기다려요 💌');
    } catch (err) {
      showToast('요청을 보내지 못했어요. 다시 시도해 주세요.', true);
    } finally {
      requesting.delete(mission.id);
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
      if (card) handleMissionTap(card.dataset.id);
    });

    document.getElementById('sheetClose').addEventListener('click', closeSheet);
    document.getElementById('sheetBackdrop').addEventListener('click', closeSheet);

    document.getElementById('chatForm').addEventListener('submit', sendChat);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && sheetMission) closeSheet();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      pollChat();
      pollDayExtras();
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
    pollDayExtras();
    connectSSE();
    setInterval(tickClock, 500);
    setInterval(pollChat, 3000);
    setInterval(pollDayExtras, 3000);
    setInterval(watchdog, 3000);
    setInterval(updateConn, 1000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
