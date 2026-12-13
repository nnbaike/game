/* 南宁景点游戏平台：路由、首页交互与五类小游戏 */
(function () {
  'use strict';

  const app = document.getElementById('app');
  const toastEl = document.getElementById('toast');
  const KEY = 'nn-spot-games-v1';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
      return {
        favorites: Array.isArray(raw.favorites) ? raw.favorites : [],
        records: raw.records && typeof raw.records === 'object' ? raw.records : {},
        sound: raw.sound !== false,
        filter: typeof raw.filter === 'string' ? raw.filter : '全部',
        sort: raw.sort || 'default',
        query: '',
        view: 'home',
        currentId: null
      };
    } catch (e) {
      return { favorites: [], records: {}, sound: true, filter: '全部', sort: 'default', query: '', view: 'home', currentId: null };
    }
  }

  let state = loadState();
  let cleanupGame = null;
  let toastTimer = null;
  let audioCtx = null;

  function saveState() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        favorites: state.favorites,
        records: state.records,
        sound: state.sound,
        filter: state.filter,
        sort: state.sort
      }));
    } catch (e) { /* 隐私模式下忽略存储失败 */ }
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1800);
  }

  function beep(freq, dur, type) {
    if (!state.sound) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = audioCtx || new AC();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.07, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (dur || 0.08));
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + (dur || 0.08));
    } catch (e) { /* 忽略音频限制 */ }
  }

  function victorySound() {
    beep(523, 0.12);
    setTimeout(() => beep(659, 0.12), 110);
    setTimeout(() => beep(784, 0.22), 220);
  }

  function confetti() {
    const wrap = document.createElement('div');
    wrap.className = 'confetti';
    const colors = ['#0f9d6c', '#f7b731', '#ff7a6b', '#6ec8ff', '#b28dff'];
    for (let i = 0; i < 36; i++) {
      const bit = document.createElement('i');
      bit.style.left = Math.random() * 100 + 'vw';
      bit.style.background = pick(colors);
      bit.style.animationDelay = (Math.random() * 0.5) + 's';
      bit.style.transform = 'rotate(' + Math.random() * 180 + 'deg)';
      wrap.appendChild(bit);
    }
    document.body.appendChild(wrap);
    setTimeout(() => wrap.remove(), 2400);
  }

  function go(hash) {
    if (location.hash === hash) route();
    else location.hash = hash;
  }

  function navHTML(active) {
    const items = [
      ['/', '🏠', '首页', ''],
      ['#random', '🎲', '随机玩', 'random'],
      ['/fav', '❤️', '收藏', 'fav'],
      ['/me', '👤', '我的', 'me']
    ];
    return '<nav class="bottom-nav">' + items.map(it => {
      const isActive = it[3] === active || (!it[3] && active === 'home');
      const action = it[3] === 'random' ? 'data-action="random"' : 'data-action="nav" data-target="' + it[0] + '"';
      return '<button class="nav-item' + (isActive ? ' active' : '') + '" ' + action + '><span class="nav-icon">' + it[1] + '</span><span>' + it[2] + '</span></button>';
    }).join('') + '</nav>';
  }

  function heroHTML() {
    const done = Object.keys(state.records).length;
    return '<header class="hero">' +
      '<div class="hero-top">' +
        '<div class="brand"><div class="brand-mark">🌿</div><div><h1>南宁游玩</h1><p>绿城景点 · 边玩边认识南宁</p></div></div>' +
        '<button class="icon-btn" data-action="sound" aria-label="切换音效">' + (state.sound ? '🔊' : '🔇') + '</button>' +
      '</div>' +
      '<div class="hero-copy"><h2>把南宁装进口袋</h2><p>' + SPOTS.length + ' 个景点，' + SPOTS.length + ' 款专属小游戏。点开一个景点，马上开玩！</p>' +
        '<div class="hero-stats"><div class="hero-stat"><b>' + SPOTS.length + '</b><span>景点游戏</span></div>' +
        '<div class="hero-stat"><b>' + done + '</b><span>已挑战</span></div>' +
        '<div class="hero-stat"><b>5</b><span>种玩法</span></div></div>' +
      '</div>' +
      '<div class="hero-art"><i class="sun"></i><i class="mountain m1"></i><i class="mountain m2"></i>' +
        '<i class="tree t1">🌳</i><i class="tree t2">🌲</i><i class="tree t3">🌴</i><i class="tree t4">🌳</i></div>' +
    '</header>';
  }

  const FILTERS = ['全部', '5A', '4A', '3A', '免费', '自然', '公园', '人文', '亲子', '古镇', '夜游', '美食', '乡村', '科普'];

  function renderHome() {
    state.view = 'home';
    app.innerHTML = '<div class="page">' + heroHTML() +
      '<div class="controls">' +
        '<div class="search-wrap"><span class="lens">🔍</span>' +
          '<input id="searchInput" class="search-input" type="search" placeholder="搜索景点、城区或关键词…" value="' + esc(state.query) + '" autocomplete="off">' +
          '<button class="search-clear' + (state.query ? ' show' : '') + '" data-action="clear-search" aria-label="清空搜索">✕</button>' +
        '</div>' +
        '<div class="chips">' + FILTERS.map(f => '<button class="chip' + (f === state.filter ? ' active' : '') + '" data-action="filter" data-filter="' + f + '">' + f + '</button>').join('') + '</div>' +
      '</div>' +
      '<div id="listArea"></div>' + navHTML('home') + '</div>';
    renderList();
  }

  function matchFilter(spot) {
    if (state.filter === '全部') return true;
    if (['5A', '4A', '3A', '免费'].indexOf(state.filter) >= 0) return spot.tier === state.filter;
    return spot.type === state.filter;
  }

  function renderList() {
    const area = $('#listArea');
    if (!area) return;
    const q = state.query.trim().toLowerCase();
    let list = SPOTS.filter(s => matchFilter(s) && (!q ||
      (s.name + s.district + s.type + s.keyword + s.tagline).toLowerCase().indexOf(q) >= 0));

    if (state.sort === 'name') list = list.slice().sort((a, b) => a.name.localeCompare(b.name, 'zh'));
    if (state.sort === 'tier') {
      const rank = { '5A': 0, '4A': 1, '3A': 2, '主题': 3, '免费': 4, '—': 5 };
      list = list.slice().sort((a, b) => (rank[a.tier] || 9) - (rank[b.tier] || 9));
    }
    if (state.sort === 'done') list = list.slice().sort((a, b) => (state.records[b.id] ? 1 : 0) - (state.records[a.id] ? 1 : 0));

    let html = '<div class="list-head"><h3>景点地图</h3><span>' + list.length + ' 个景点 · ' +
      '<select id="sortSel" style="border:0;background:transparent;color:var(--muted);font-size:12px">' +
      '<option value="default"' + (state.sort === 'default' ? ' selected' : '') + '>默认排序</option>' +
      '<option value="tier"' + (state.sort === 'tier' ? ' selected' : '') + '>按等级</option>' +
      '<option value="name"' + (state.sort === 'name' ? ' selected' : '') + '>按名称</option>' +
      '<option value="done"' + (state.sort === 'done' ? ' selected' : '') + '>挑战优先</option>' +
      '</select></span></div>';

    if (!list.length) {
      html += '<div class="empty"><span class="big">🔎</span>没有找到相关景点<br>换个关键词试试吧</div>';
    } else {
      html += '<div class="grid">' + list.map((s, i) => {
        const rec = state.records[s.id];
        const fav = state.favorites.indexOf(s.id) >= 0;
        return '<article class="spot-card" data-action="open" data-id="' + s.id + '" style="animation-delay:' + Math.min(i * 18, 400) + 'ms">' +
          '<div class="thumb" style="background:linear-gradient(135deg,' + s.colors[0] + ',' + s.colors[1] + ')">' +
            '<span class="tier-pill">' + esc(s.tierLabel) + '</span>' +
            (rec ? '<span class="done-pill">★ ' + rec.stars + '</span>' : '') +
            '<span class="thumb-emoji">' + s.emoji + '</span>' +
          '</div>' +
          '<div class="card-body"><h3 class="card-name">' + esc(s.name) + '</h3>' +
            '<div class="card-meta">' + esc(s.district) + ' · ' + esc(s.type) + '</div>' +
            '<div class="card-bottom"><span class="game-tag">' + GAME_INFO[s.game].icon + ' ' + GAME_INFO[s.game].name + '</span>' +
            '<button class="fav-btn' + (fav ? ' on' : '') + '" data-action="fav" data-id="' + s.id + '" aria-label="收藏景点">' + (fav ? '❤️' : '🤍') + '</button>' +
            '</div></div></article>';
      }).join('') + '</div>';
    }
    area.innerHTML = html;
  }

  function renderSub(kind) {
    state.view = kind;
    const fav = kind === 'fav';
    const list = fav ? SPOTS.filter(s => state.favorites.indexOf(s.id) >= 0) : [];
    let body = '';

    if (fav) {
      if (!list.length) {
        body = '<div class="empty"><span class="big">❤️</span>还没有收藏景点<br>在首页点一下卡片右下角的小心心吧</div>';
      } else {
        body = '<div class="grid">' + list.map(s => {
          const rec = state.records[s.id];
          return '<article class="spot-card" data-action="open" data-id="' + s.id + '">' +
            '<div class="thumb" style="background:linear-gradient(135deg,' + s.colors[0] + ',' + s.colors[1] + ')">' +
              '<span class="tier-pill">' + esc(s.tierLabel) + '</span>' +
              (rec ? '<span class="done-pill">★ ' + rec.stars + '</span>' : '') +
              '<span class="thumb-emoji">' + s.emoji + '</span></div>' +
            '<div class="card-body"><h3 class="card-name">' + esc(s.name) + '</h3>' +
              '<div class="card-meta">' + esc(s.district) + ' · ' + esc(s.type) + '</div>' +
              '<div class="card-bottom"><span class="game-tag">' + GAME_INFO[s.game].icon + ' ' + GAME_INFO[s.game].name + '</span>' +
              '<button class="fav-btn on" data-action="fav" data-id="' + s.id + '" aria-label="取消收藏">❤️</button></div></div></article>';
        }).join('') + '</div>';
      }
    } else {
      const records = Object.keys(state.records).map(id => SPOT_BY_ID[id]).filter(Boolean);
      const totalStars = Object.values(state.records).reduce((n, r) => n + (r.stars || 0), 0);
      body = '<div class="section">' +
        '<div class="section-card"><div class="stats-row">' +
          '<div class="stat-box"><b>' + SPOTS.length + '</b><span>景点总数</span></div>' +
          '<div class="stat-box"><b>' + records.length + '</b><span>已挑战</span></div>' +
          '<div class="stat-box"><b>' + totalStars + '</b><span>获得星星</span></div>' +
        '</div></div>' +
        '<div class="section-card"><h3>🏅 挑战记录</h3>' +
          (records.length ? records.map(s => {
            const r = state.records[s.id];
            return '<div class="record-row" data-action="open" data-id="' + s.id + '">' +
              '<span class="record-emoji">' + s.emoji + '</span>' +
              '<span class="record-info"><b>' + esc(s.name) + '</b><small>' + GAME_INFO[s.game].name + ' · ' + esc(r.detail || '') + '</small></span>' +
              '<span class="record-score">' + r.score + ' 分</span></div>';
          }).join('') : '<div class="empty" style="padding:22px 0"><span class="big">🎮</span>还没有挑战记录，去首页玩一局吧</div>') +
        '</div>' +
        '<div class="section-card"><h3>ℹ️ 关于本平台</h3>' +
          '<p style="font-size:12px;color:var(--muted);margin:0;line-height:1.8">' +
          '景点资料参考南宁市文化广电旅游局公布的 A 级旅游景区名录及公开旅游资料整理，另收录部分热门街区、夜市与城市地标。<br>' +
          '景区开放时间与门票可能调整，出行前请以官方公告为准。<br>游戏进度保存在本机浏览器中。</p>' +
          '<div class="btn-row" style="margin-top:12px"><button class="ghost-btn" data-action="sound">' + (state.sound ? '🔊 音效已开' : '🔇 音效已关') + '</button>' +
          '<button class="ghost-btn" data-action="reset">清除本地记录</button></div>' +
        '</div></div>';
    }

    app.innerHTML = '<div class="page">' +
      '<header class="sub-header"><button class="back-btn" data-action="nav" data-target="/" aria-label="返回">‹</button><h2>' + (fav ? '我的收藏' : '我的成就') + '</h2></header>' +
      '<div style="height:4px"></div>' + body + navHTML(fav ? 'fav' : 'me') + '</div>';
  }

  function renderGame(id) {
    const spot = SPOT_BY_ID[id];
    if (!spot) { toast('没有找到这个景点'); go('#/'); return; }
    state.currentId = id;
    state.view = 'game';
    const c1 = spot.colors[0], c2 = spot.colors[1];

    app.innerHTML = '<div class="page">' +
      '<header class="game-hero" style="background:linear-gradient(145deg,' + c1 + ',' + c2 + ')">' +
        '<div class="game-hero-top">' +
          '<button class="back-btn" data-action="nav" data-target="/" aria-label="返回首页">‹</button>' +
          '<div class="titles"><h2>' + esc(spot.name) + '</h2><p>' + esc(spot.district) + ' · ' + esc(spot.tierLabel) + '</p></div>' +
          '<span class="game-badge">' + GAME_INFO[spot.game].icon + ' ' + GAME_INFO[spot.game].name + '</span>' +
        '</div>' +
      '</header>' +
      '<section class="detail-card">' +
        '<div class="detail-top"><div class="detail-emoji" style="background:linear-gradient(135deg,' + c1 + ',' + c2 + ')">' + spot.emoji + '</div>' +
          '<div><h3>' + esc(spot.tagline) + '</h3><p>' + esc(spot.name) + ' · ' + esc(spot.type) + '玩法</p></div></div>' +
        '<div class="detail-tags"><span>📍 ' + esc(spot.district) + '</span><span>🏷️ ' + esc(spot.tierLabel) + '</span><span>🔑 ' + esc(spot.keyword) + '</span></div>' +
        '<button class="facts-toggle" data-action="facts">📖 景点小知识（点开看看）</button>' +
        '<ul class="facts-list" id="factsList" hidden>' + spot.facts.map(f => '<li>' + esc(f) + '</li>').join('') + '</ul>' +
      '</section>' +
      '<section class="game-panel" id="gamePanel"></section>' +
      navHTML('') + '</div>';

    const panel = $('#gamePanel');
    GAMES[spot.game](spot, panel);
  }

  function showGame(id) {
    if (cleanupGame) { cleanupGame(); cleanupGame = null; }
    renderGame(id);
    window.scrollTo(0, 0);
  }

  function route() {
    if (cleanupGame) { cleanupGame(); cleanupGame = null; }
    const hash = location.hash || '#/';
    if (hash.indexOf('#/game/') === 0) showGame(hash.slice(7));
    else if (hash === '#/fav') { renderSub('fav'); window.scrollTo(0, 0); }
    else if (hash === '#/me') { renderSub('me'); window.scrollTo(0, 0); }
    else { renderHome(); window.scrollTo(0, 0); }
  }

  function finish(spot, panel, result) {
    const prev = state.records[spot.id];
    if (!prev || result.score > prev.score) {
      state.records[spot.id] = {
        score: result.score,
        stars: result.stars,
        detail: result.detail || '',
        ts: Date.now()
      };
      saveState();
    }
    if (result.stars >= 3) confetti();
    victorySound();

    const overlay = document.createElement('div');
    overlay.className = 'result-overlay';
    overlay.innerHTML = '<div class="result-card">' +
      '<div class="result-icon">' + (result.stars >= 3 ? '🏆' : '🎉') + '</div>' +
      '<h3>' + esc(result.title || (result.stars >= 3 ? '太棒了！' : '挑战完成！')) + '</h3>' +
      '<p>' + esc(spot.name) + ' · ' + GAME_INFO[spot.game].name + '</p>' +
      '<div class="stars">[★][★][★]</div>'.replace(/\[★\]/g, () => '<span class="star">★</span>') +
      '<div class="result-score">' + esc(result.detail || '') + ' · ' + result.score + ' 分</div>' +
      '<button class="primary-btn" data-action="restart">再玩一次</button>' +
      '<div class="btn-row"><button class="ghost-btn" data-action="next">换个景点</button>' +
      '<button class="ghost-btn" data-action="nav" data-target="/">返回首页</button></div>' +
      '</div>';
    panel.appendChild(overlay);
    const stars = $$('.star', overlay);
    stars.forEach((s, i) => { if (i >= result.stars) s.className = 'star off'; });
  }

  /* ---------------- 游戏 1：翻翻乐 ---------------- */
  function gameMemory(spot, panel) {
    const faces = shuffle(spot.emojis).slice(0, 8);
    const deck = shuffle(faces.flatMap((e, i) => [{ e: e, pair: i }, { e: e, pair: i }]));
    let flipped = [], matched = new Set(), moves = 0, pairs = 0, seconds = 0;
    let lock = false, started = false, timer = null, alive = true;

    panel.innerHTML = '<div class="panel-title"><div><h3>🃏 翻翻乐</h3><p>翻开两张卡片，找出相同图案</p></div></div>' +
      '<div class="game-hud"><span class="hud-item">步数 <b id="mmMoves">0</b></span>' +
      '<span class="hud-item">用时 <b id="mmTime">0s</b></span><span class="hud-spacer"></span>' +
      '<button class="mini-btn" data-action="restart">重开</button></div>' +
      '<div class="memory-grid">' + deck.map((c, i) =>
        '<button class="mem-card" data-i="' + i + '" aria-label="翻开卡片"><span class="mem-inner">' +
        '<span class="mem-face mem-back">✦</span><span class="mem-face mem-front">' + c.e + '</span></span></button>'
      ).join('') + '</div>';

    const grid = $('.memory-grid', panel);
    function update() { $('#mmMoves', panel).textContent = moves; }
    function startTimer() {
      started = true;
      timer = setInterval(() => { seconds++; const el = $('#mmTime', panel); if (el) el.textContent = seconds + 's'; }, 1000);
    }
    function win() {
      clearInterval(timer);
      const score = Math.max(20, 100 - moves * 3 - seconds);
      const stars = moves <= 15 ? 3 : (moves <= 22 ? 2 : 1);
      finish(spot, panel, { score: score, stars: stars, detail: moves + ' 步 · ' + seconds + ' 秒' });
    }

    grid.addEventListener('click', e => {
      const card = e.target.closest('.mem-card');
      if (!card || lock || !alive) return;
      const i = Number(card.dataset.i);
      if (card.classList.contains('flipped') || matched.has(deck[i].pair)) return;
      if (!started) startTimer();
      card.classList.add('flipped');
      beep(520, 0.05);
      flipped.push({ i: i, card: card });
      if (flipped.length === 2) {
        moves++; update();
        lock = true;
        const a = flipped[0], b = flipped[1];
        if (deck[a.i].pair === deck[b.i].pair) {
          setTimeout(() => {
            if (!alive) return;
            a.card.classList.add('matched'); b.card.classList.add('matched');
            matched.add(deck[a.i].pair);
            flipped = []; pairs++; lock = false;
            if (pairs === 8) win();
          }, 380);
        } else {
          setTimeout(() => {
            if (!alive) return;
            a.card.classList.remove('flipped'); b.card.classList.remove('flipped');
            flipped = []; lock = false;
          }, 820);
        }
      }
    });

    cleanupGame = function () { alive = false; clearInterval(timer); };
  }

  /* ---------------- 游戏 2：知识问答 ---------------- */
  function buildQuestions(spot) {
    const others = SPOTS.filter(s => s.id !== spot.id);
    function opts(question, correct, wrongs, pool) {
      const unique = [];
      [correct].concat(wrongs).forEach(v => { if (v && unique.indexOf(v) < 0 && v !== correct) unique.push(v); });
      const chosen = shuffle(unique).slice(0, 3);
      chosen.push(correct);
      let guard = 0;
      while (chosen.length < 4 && guard++ < 40) {
        const extra = pool && pool.length ? pick(pool) : pick(others).keyword;
        if (chosen.indexOf(extra) < 0) chosen.push(extra);
      }
      return { q: question, options: shuffle(chosen), answer: correct };
    }
    function distinct(get, n) {
      const set = [];
      shuffle(others).forEach(s => {
        const v = get(s);
        if (v && set.indexOf(v) < 0 && set.length < n) set.push(v);
      });
      return set;
    }
    function short(s) { return s.length > 26 ? s.slice(0, 26) + '…' : s; }

    const same = others.filter(s => s.district === spot.district);
    const qs = [];
    qs.push(opts(spot.name + ' 位于南宁市的哪个城区？', spot.district,
      distinct(s => s.district, 3), DISTRICTS));
    qs.push(opts('说到「' + spot.name + '」，最有代表性的关键词是？', spot.keyword,
      distinct(s => s.keyword, 3), others.map(s => s.keyword)));
    if (same.length) {
      qs.push(opts('下面哪个景点和「' + spot.name + '」在同一个城区？', pick(same).name,
        distinct(s => s.district !== spot.district ? s.name : '', 3), others.map(s => s.name)));
    } else {
      qs.push(opts('「' + spot.name + '」的景区等级或类别是？', spot.tierLabel,
        distinct(s => s.tierLabel, 3), others.map(s => s.tierLabel)));
    }
    qs.push(opts('广西壮族自治区的首府是哪座城市？', '南宁',
      ['桂林', '柳州', '北海'], ['玉林', '钦州', '贵港']));
    qs.push(opts('关于「' + spot.name + '」，下面说法正确的是？', short(spot.fact),
      distinct(s => short(s.fact), 3), others.map(s => short(s.fact))));
    qs.push(opts('「' + spot.name + '」在平台中属于哪一类景点？', spot.type,
      distinct(s => s.type, 3), Object.keys(GAME_BY_TYPE)));
    return qs;
  }

  function gameQuiz(spot, panel) {
    const questions = shuffle(buildQuestions(spot)).slice(0, 5);
    let idx = 0, right = 0, alive = true;

    function renderQ() {
      if (!alive) return;
      const q = questions[idx];
      panel.innerHTML = '<div class="panel-title"><div><h3>🧠 知识问答</h3><p>答对问题，认识这座城市</p></div></div>' +
        '<div class="quiz-progress"><i style="width:' + (idx / questions.length * 100) + '%"></i></div>' +
        '<div style="font-size:11px;color:var(--muted);margin-bottom:8px">第 ' + (idx + 1) + ' / ' + questions.length + ' 题</div>' +
        '<p class="quiz-q">' + esc(q.q) + '</p>' +
        '<div class="quiz-options">' + q.options.map((o, i) =>
          '<button class="quiz-opt" data-opt="' + i + '"><span class="key">' + 'ABCD'[i] + '</span><span>' + esc(o) + '</span></button>'
        ).join('') + '</div>' +
        '<div class="quiz-feedback" id="qFeedback"></div>' +
        '<button class="primary-btn quiz-next" id="qNext">下一题 →</button>';

      $$('.quiz-opt', panel).forEach(btn => {
        btn.addEventListener('click', () => {
          if (btn.disabled) return;
          const text = q.options[Number(btn.dataset.opt)];
          const good = text === q.answer;
          if (good) right++;
          const answerIndex = q.options.indexOf(q.answer);
          $$('.quiz-opt', panel).forEach((b, i) => {
            b.disabled = true;
            if (i === answerIndex) b.classList.add('right');
            else b.classList.add('dim');
          });
          btn.classList.remove('dim');
          btn.classList.add(good ? 'right' : 'wrong');
          const fb = $('#qFeedback', panel);
          fb.className = 'quiz-feedback ' + (good ? 'good' : 'bad');
          fb.textContent = good ? '✅ 答对啦！' : '❌ 正确答案是：' + q.answer;
          beep(good ? 700 : 200, 0.12, 'triangle');
          $('#qNext', panel).classList.add('show');
        });
      });

      $('#qNext', panel).addEventListener('click', () => {
        idx++;
        if (idx < questions.length) renderQ();
        else {
          const score = right * 20;
          finish(spot, panel, {
            score: score,
            stars: right >= 4 ? 3 : (right >= 3 ? 2 : 1),
            detail: '答对 ' + right + '/' + questions.length + ' 题'
          });
        }
      });
    }

    renderQ();
    cleanupGame = function () { alive = false; };
  }

  /* ---------------- 游戏 3：接福气 ---------------- */
  function gameCatch(spot, panel) {
    const good = shuffle(spot.emojis).slice(0, 3);
    const bad = ['⚡', '🪨', '🌧️'];
    panel.innerHTML = '<div class="panel-title"><div><h3>🧺 接福气</h3><p>接住好东西，躲开⚡🪨🌧️</p></div></div>' +
      '<div class="game-hud"><span class="hud-item">得分 <b id="ctScore">0</b></span>' +
      '<span class="hud-item">剩余 <b id="ctTime">30s</b></span><span class="hud-spacer"></span>' +
      '<button class="mini-btn" data-action="restart">重开</button></div>' +
      '<div class="catch-wrap"><canvas id="ctCanvas"></canvas></div>' +
      '<div class="catch-controls"><button class="ctrl-btn" id="ctLeft" aria-label="向左">◀</button>' +
      '<button class="ctrl-btn" id="ctRight" aria-label="向右">▶</button></div>' +
      '<div class="catch-tip">手指在画面上滑动，或按住左右按钮移动篮子 · 接对 +10 分，接错 -8 分</div>';

    const canvas = $('#ctCanvas', panel);
    const ctx = canvas.getContext('2d');
    let W = 300, H = 380, dpr = 1;
    function resize() {
      const r = canvas.getBoundingClientRect();
      dpr = window.devicePixelRatio || 1;
      W = Math.max(200, r.width); H = Math.max(260, r.height);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();

    let basketX = W / 2, items = [], score = 0, time = 30, spawnAcc = 0;
    let last = performance.now(), raf = null, moveTimer = null, alive = true;

    function spawn() {
      const isGood = Math.random() < 0.78;
      items.push({
        x: 24 + Math.random() * (W - 48), y: -30,
        v: 105 + Math.random() * 95,
        e: isGood ? pick(good) : pick(bad),
        good: isGood, size: 25 + Math.random() * 9
      });
    }

    function endGame() {
      if (!alive) return;
      alive = false;
      cancelAnimationFrame(raf);
      finish(spot, panel, {
        score: score,
        stars: score >= 170 ? 3 : (score >= 90 ? 2 : 1),
        detail: '接到 ' + score + ' 分',
        title: score >= 170 ? '接福气高手！' : '挑战完成！'
      });
    }

    function loop(now) {
      if (!alive) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      time -= dt;
      spawnAcc += dt;
      if (spawnAcc > 0.55) { spawnAcc = 0; spawn(); }

      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#eef9f2'); g.addColorStop(1, '#cfeadd');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(15,157,108,.09)'; ctx.fillRect(0, H - 16, W, 16);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

      const basketY = H - 40;
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.y += it.v * dt;
        ctx.font = it.size + 'px serif';
        ctx.fillText(it.e, it.x, it.y);
        if (it.y > basketY - 18 && it.y < basketY + 18 && Math.abs(it.x - basketX) < 38) {
          score = Math.max(0, score + (it.good ? 10 : -8));
          beep(it.good ? 660 : 170, 0.07, 'triangle');
          items.splice(i, 1);
          continue;
        }
        if (it.y > H + 30) items.splice(i, 1);
      }
      ctx.font = '42px serif';
      ctx.fillText('🧺', basketX, basketY);
      $('#ctScore', panel).textContent = score;
      $('#ctTime', panel).textContent = Math.max(0, Math.ceil(time)) + 's';
      if (time <= 0) { endGame(); return; }
      raf = requestAnimationFrame(loop);
    }

    function movePointer(e) {
      const r = canvas.getBoundingClientRect();
      basketX = Math.max(26, Math.min(W - 26, e.clientX - r.left));
    }
    function hold(dir) {
      clearInterval(moveTimer);
      moveTimer = setInterval(() => { basketX = Math.max(26, Math.min(W - 26, basketX + dir * 9)); }, 16);
    }
    function release() { clearInterval(moveTimer); }

    canvas.addEventListener('pointerdown', movePointer);
    canvas.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') movePointer(e); });
    const left = $('#ctLeft', panel), right = $('#ctRight', panel);
    left.addEventListener('pointerdown', () => hold(-1));
    right.addEventListener('pointerdown', () => hold(1));
    [left, right].forEach(b => {
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => b.addEventListener(ev, release));
    });
    function keys(e) {
      if (e.key === 'ArrowLeft') basketX = Math.max(26, basketX - 20);
      if (e.key === 'ArrowRight') basketX = Math.min(W - 26, basketX + 20);
    }
    window.addEventListener('keydown', keys);
    window.addEventListener('resize', resize);
    raf = requestAnimationFrame(loop);

    cleanupGame = function () {
      alive = false;
      cancelAnimationFrame(raf);
      clearInterval(moveTimer);
      window.removeEventListener('keydown', keys);
      window.removeEventListener('resize', resize);
    };
  }

  /* ---------------- 游戏 4：智慧拼图 ---------------- */
  function neighbors(i) {
    const r = Math.floor(i / 3), c = i % 3, out = [];
    if (r > 0) out.push(i - 3);
    if (r < 2) out.push(i + 3);
    if (c > 0) out.push(i - 1);
    if (c < 2) out.push(i + 1);
    return out;
  }

  function gameSlide(spot, panel) {
    const faces = shuffle(spot.emojis).slice(0, 8);
    let board = faces.concat([null]);
    let blank = 8, moves = 0, seconds = 0, timer = null, alive = true;
    for (let k = 0; k < 90; k++) {
      const ns = neighbors(blank);
      const n = pick(ns);
      board[blank] = board[n]; board[n] = null; blank = n;
    }
    if (board.every((v, i) => i === 8 ? v === null : v === faces[i])) {
      const n = neighbors(blank)[0];
      board[blank] = board[n]; board[n] = null; blank = n;
    }

    panel.innerHTML = '<div class="panel-title"><div><h3>🧩 智慧拼图</h3><p>点击空格旁边的方块，还原正确顺序</p></div></div>' +
      '<div class="game-hud"><span class="hud-item">步数 <b id="slMoves">0</b></span>' +
      '<span class="hud-item">用时 <b id="slTime">0s</b></span><span class="hud-spacer"></span>' +
      '<button class="mini-btn" data-action="restart">重开</button></div>' +
      '<div class="slide-preview">' + faces.map(f => '<span>' + f + '</span>').join('') + '</div>' +
      '<div class="slide-grid">' + board.map((v, i) =>
        v === null ? '<div class="slide-tile slide-blank"></div>' :
        '<button class="slide-tile" data-i="' + i + '">' + v + '</button>'
      ).join('') + '</div>';

    const grid = $('.slide-grid', panel);
    function draw() {
      grid.innerHTML = board.map((v, i) => v === null
        ? '<div class="slide-tile slide-blank"></div>'
        : '<button class="slide-tile" data-i="' + i + '">' + v + '</button>'
      ).join('');
      $('#slMoves', panel).textContent = moves;
    }

    grid.addEventListener('click', e => {
      const btn = e.target.closest('button.slide-tile');
      if (!btn || !alive) return;
      const i = Number(btn.dataset.i);
      if (neighbors(blank).indexOf(i) < 0) { toast('只能移动空格旁边的方块'); return; }
      if (!timer) {
        timer = setInterval(() => { seconds++; const el = $('#slTime', panel); if (el) el.textContent = seconds + 's'; }, 1000);
      }
      board[blank] = board[i]; board[i] = null; blank = i; moves++;
      draw(); beep(480, 0.05);
      if (board.slice(0, 8).every((v, k) => v === faces[k])) {
        clearInterval(timer);
        const score = Math.max(20, 100 - moves * 2 - seconds);
        finish(spot, panel, {
          score: score,
          stars: moves <= 35 ? 3 : (moves <= 60 ? 2 : 1),
          detail: moves + ' 步 · ' + seconds + ' 秒'
        });
      }
    });

    cleanupGame = function () { alive = false; clearInterval(timer); };
  }

  /* ---------------- 游戏 5：眼力挑战 ---------------- */
  function gameFind(spot, panel) {
    const pool = spot.emojis;
    const TOTAL = 3;
    let round = 0, score = 0, hits = 0, need = 0, timeLeft = 12;
    let timer = null, alive = true, locked = false;

    panel.innerHTML = '<div class="panel-title"><div><h3>👀 眼力挑战</h3><p>限时找出所有隐藏的目标</p></div></div>' +
      '<div class="game-hud"><span class="hud-item">轮次 <b id="fdRound">1/3</b></span>' +
      '<span class="hud-item">得分 <b id="fdScore">0</b></span><span class="hud-spacer"></span>' +
      '<button class="mini-btn" data-action="restart">重开</button></div>' +
      '<div id="fdArena"></div>';

    function stopTimer() { clearInterval(timer); timer = null; }

    function endGame(timeout) {
      if (!alive) return;
      alive = false; stopTimer();
      finish(spot, panel, {
        score: score,
        stars: timeout ? 1 : (round >= 3 ? 3 : 2),
        detail: '完成 ' + (timeout ? round - 1 : round) + '/' + TOTAL + ' 轮',
        title: timeout ? '时间到！' : '眼力真好！'
      });
    }

    function startRound() {
      if (!alive) return;
      round++;
      locked = false;
      need = 3 + round;
      hits = 0; timeLeft = 12;
      const target = pick(pool);
      const fillers = shuffle(pool.filter(e => e !== target)).slice(0, 2);
      const positions = new Set(shuffle(Array.from({ length: 25 }, (_, i) => i)).slice(0, need));
      const cells = Array.from({ length: 25 }, (_, i) => positions.has(i) ? target : pick(fillers));

      const arena = $('#fdArena', panel);
      arena.innerHTML = '<div class="find-target"><span class="big">' + target + '</span>' +
        '<span>找出 <b>' + need + '</b> 个<br>同样的图案</span></div>' +
        '<div class="time-bar"><i id="fdBar"></i></div>' +
        '<div class="find-grid">' + cells.map((c, i) =>
          '<button class="find-cell" data-i="' + i + '">' + c + '</button>').join('') + '</div>';
      $('#fdRound', panel).textContent = round + '/' + TOTAL;

      stopTimer();
      timer = setInterval(() => {
        if (!alive) return;
        timeLeft -= 0.1;
        const bar = $('#fdBar', panel);
        if (bar) bar.style.width = Math.max(0, timeLeft / 12 * 100) + '%';
        if (timeLeft <= 0) endGame(true);
      }, 100);

      $('.find-grid', arena).addEventListener('click', e => {
        const cell = e.target.closest('.find-cell');
        if (!cell || locked || !alive) return;
        const i = Number(cell.dataset.i);
        if (positions.has(i) && !cell.classList.contains('hit')) {
          cell.classList.add('hit');
          hits++;
          score += 20 + Math.ceil(timeLeft) * 2;
          $('#fdScore', panel).textContent = score;
          beep(600 + hits * 40, 0.06, 'triangle');
          if (hits === need) {
            locked = true; stopTimer();
            if (round >= TOTAL) setTimeout(() => endGame(false), 400);
            else setTimeout(startRound, 450);
          }
        } else if (!cell.classList.contains('hit')) {
          cell.classList.add('miss');
          setTimeout(() => cell.classList.remove('miss'), 220);
        }
      });
    }

    startRound();
    cleanupGame = function () { alive = false; stopTimer(); };
  }

  const GAMES = { memory: gameMemory, quiz: gameQuiz, catch: gameCatch, slide: gameSlide, find: gameFind };

  /* ---------------- 全局交互 ---------------- */
  app.addEventListener('click', e => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const action = el.dataset.action;
    const id = el.dataset.id;

    if (action === 'open' && SPOT_BY_ID[id]) go('#/game/' + id);
    else if (action === 'nav') go('#' + (el.dataset.target || '/'));
    else if (action === 'random') {
      const pool = state.view === 'home'
        ? SPOTS.filter(s => matchFilter(s) && (!state.query.trim() ||
            (s.name + s.district + s.type + s.keyword).indexOf(state.query.trim()) >= 0))
        : SPOTS;
      const list = pool.length ? pool : SPOTS;
      const choice = pick(list);
      go('#/game/' + choice.id);
      toast('随机抽到：' + choice.name);
    } else if (action === 'fav' && id) {
      const at = state.favorites.indexOf(id);
      if (at >= 0) { state.favorites.splice(at, 1); toast('已取消收藏'); }
      else { state.favorites.push(id); toast('已收藏，去「收藏」页能找到'); }
      saveState();
      if (state.view === 'fav') renderSub('fav');
      else if (state.view === 'home'){
        el.classList.toggle('on', at < 0);
        el.textContent = at < 0 ? '❤️' : '🤍';
      }
    } else if (action === 'filter') {
      state.filter = el.dataset.filter;
      saveState();
      $$('.chip', app).forEach(c => c.classList.toggle('active', c === el));
      renderList();
    } else if (action === 'clear-search') {
      state.query = '';
      const input = $('#searchInput', app);
      if (input) { input.value = ''; input.focus(); }
      el.classList.remove('show');
      renderList();
    } else if (action === 'facts') {
      const list = $('#factsList', app);
      if (list) {
        list.hidden = !list.hidden;
        el.textContent = list.hidden ? '📖 景点小知识（点开看看）' : '📖 收起小知识';
      }
    } else if (action === 'sound') {
      state.sound = !state.sound;
      saveState();
      const icon = $('[data-action="sound"]', app);
      if (icon) icon.textContent = state.view === 'me'
        ? (state.sound ? '🔊 音效已开' : '🔇 音效已关')
        : (state.sound ? '🔊' : '🔇');
      toast(state.sound ? '音效已开启' : '音效已关闭');
    } else if (action === 'restart') {
      showGame(state.currentId);
    } else if (action === 'next') {
      const others = SPOTS.filter(s => s.id !== state.currentId);
      go('#/game/' + pick(others).id);
    } else if (action === 'reset') {
      if (window.confirm('确定清除所有挑战记录和收藏吗？')) {
        state.records = {}; state.favorites = [];
        saveState(); renderSub('me'); toast('本地记录已清除');
      }
    }
  });

  app.addEventListener('input', e => {
    if (e.target.id === 'searchInput') {
      state.query = e.target.value;
      const clear = $('[data-action="clear-search"]', app);
      if (clear) clear.classList.toggle('show', !!state.query);
      renderList();
    }
  });

  app.addEventListener('change', e => {
    if (e.target.id === 'sortSel') { state.sort = e.target.value; saveState(); renderList(); }
  });

  window.addEventListener('hashchange', route);
  route();
})();
