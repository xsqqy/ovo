/* 传讯 · 字卡变形（v128）
   不新建词句库、不接字典、不接大模型。
   直接拿现有字卡当积木：加字/删字/换字/两张卡组句。
   全库借字，分组只做目录和禁用筛选，不做同组限制。
   统一分配器：原卡 / 变形卡 / 拼字卡，只在开着的模式里按权重归一化。 */
(function () {
  'use strict';

  var DEFAULTS = {
    cardVariationEnabled: false,
    cardVariationOriginalWeight: 70,
    cardVariationWeight: 30,
    cardVariationAddWeight: 40,
    cardVariationDeleteWeight: 20,
    cardVariationReplaceWeight: 20,
    cardVariationComposeWeight: 20,
    cardVariationGranularity: 'block',
    cardVariationChat: true,
    cardVariationMoments: false,
    cardVariationEnvelope: false
  };

  var _indexCache = { key: '', cards: [], blocks: [], grams: [], gramsBuilt: 0 };

  var LETTER_RE = /[A-Za-z0-9\u00C0-\u024F\u0400-\u04FF\u0E00-\u0E7F\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF\u3040-\u30FF\u3400-\u9FFF]/;
  var LETTERS_ONLY = /[^A-Za-z0-9\u00C0-\u024F\u0400-\u04FF\u0E00-\u0E7F\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF\u3040-\u30FF\u3400-\u9FFF]/g;

  function S() {
    if (typeof window.settings === 'object' && window.settings) return window.settings;
    if (typeof settings === 'object' && settings) return settings;
    return {};
  }

  function num(v, d) {
    var n = Number(v);
    return Number.isFinite(n) ? n : d;
  }

  function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
  }

  function isText(v) {
    return typeof v === 'string' && v.trim() && LETTER_RE.test(v);
  }

  function pick(arr) {
    if (!arr || !arr.length) return '';
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function weightedPick(list) {
    var total = 0;
    var i;
    for (i = 0; i < list.length; i++) total += Math.max(0, Number(list[i].w) || 0);
    if (total <= 0) return list[0] || null;
    var r = Math.random() * total;
    for (i = 0; i < list.length; i++) {
      r -= Math.max(0, Number(list[i].w) || 0);
      if (r < 0) return list[i];
    }
    return list[list.length - 1];
  }

  /* ---------- 取字卡：排除 emoji、颜文字、斜杠指令；保留所有分组 ---------- */
  function textPool(input) {
    var raw = Array.isArray(input) ? input : (window._customReplies || []);
    var emojis = {};
    var kaomoji = {};
    (window._customEmojis || []).forEach(function (x) { if (typeof x === 'string') emojis[x.trim()] = 1; });
    (window._kaomojiLibrary || []).forEach(function (x) { if (typeof x === 'string') kaomoji[x.trim()] = 1; });
    var out = [];
    raw.forEach(function (x) {
      if (typeof x !== 'string') return;
      var t = x.trim();
      if (!t || emojis[t] || kaomoji[t] || t.charAt(0) === '/') return;
      if (!isText(t)) return;
      out.push(t);
    });
    /* 原样保留，不去重、不做质量筛选 */
    return out;
  }

  /* ---------- 切块：按标点切成可借的短块 ---------- */
  function splitBlocks(text) {
    var out = [];
    var re = /[^，。！？；、,.!?;~～…\n]+[，。！？；、,.!?;~～…]?/g;
    var m;
    while ((m = re.exec(text)) && out.length < 40) {
      var t = String(m[0] || '').trim();
      if (t) out.push(t);
    }
    if (!out.length && text) out.push(text);
    return out;
  }

  function cleanBlock(t) {
    return String(t || '').replace(/^[\s，。！？；、,.!?;~～…]+/, '').trim();
  }

  function joinBlocks(a, b) {
    a = String(a || '').trim();
    b = cleanBlock(b);
    if (!a) return b;
    if (!b) return a;
    if (/[，。！？；、,.!?;~～…]$/.test(a)) return a + b;
    return a + '，' + b;
  }

  function cardKey(cards) {
    var s = String(cards.length) + '|';
    for (var i = 0; i < cards.length; i++) s += cards[i] + '\u0001';
    return s.slice(0, 5000) + '#' + s.length;
  }

  function buildGrams(cards) {
    var grams = [];
    var seen = {};
    cards.forEach(function (c) {
      var clean = c.replace(LETTERS_ONLY, '');
      for (var n = 1; n <= 3; n++) {
        for (var i = 0; i + n <= clean.length; i++) {
          var g = clean.slice(i, i + n);
          if (g && !seen[g]) { seen[g] = 1; grams.push(g); }
        }
      }
    });
    return grams;
  }

  function ensureIndex(pool) {
    var key = cardKey(pool);
    if (_indexCache.key === key) return _indexCache;
    var cards = pool.slice();
    var blocks = [];
    cards.forEach(function (c) {
      splitBlocks(c).forEach(function (b) { if (b) blocks.push(b); });
    });
    _indexCache = {
      key: key,
      cards: cards,
      blocks: blocks,
      grams: buildGrams(cards),
      gramsBuilt: Date.now()
    };
    return _indexCache;
  }

  function donorCard(idx, base) {
    if (!idx.cards.length) return '';
    if (idx.cards.length === 1) return idx.cards[0];
    for (var t = 0; t < 12; t++) {
      var c = pick(idx.cards);
      if (c !== base) return c;
    }
    return idx.cards[0] === base ? idx.cards[1] : idx.cards[0];
  }

  function donorBlock(idx, base) {
    var c = donorCard(idx, base);
    var bs = splitBlocks(c);
    var b = cleanBlock(pick(bs));
    if (b) return b;
    var baseBlocks = splitBlocks(base);
    if (baseBlocks.length > 1) return cleanBlock(pick(baseBlocks));
    return cleanBlock(c);
  }

  function gram(idx, maxLen) {
    if (!idx.grams.length) return '';
    var len = maxLen || 1;
    var candidates = idx.grams.filter(function (g) { return g.length <= len; });
    if (!candidates.length) candidates = idx.grams;
    return pick(candidates);
  }

  function hasLetter(text) {
    return LETTER_RE.test(text);
  }

  function insertRandom(text, g) {
    if (!g) return text;
    var positions = [];
    for (var i = 0; i <= text.length; i++) {
      if (i === 0 || !(LETTER_RE.test(text.charAt(i - 1)))) positions.push(i);
    }
    if (!positions.length) positions = [text.length];
    var pos = pick(positions);
    return text.slice(0, pos) + g + text.slice(pos);
  }

  function deleteChars(text) {
    var candidates = [];
    for (var i = 0; i < text.length; i++) {
      if (LETTER_RE.test(text.charAt(i))) candidates.push(i);
    }
    if (candidates.length <= 2) return text;
    var pos = pick(candidates);
    var len = Math.random() < 0.65 ? 1 : Math.min(3, candidates.length - 1);
    return text.slice(0, pos) + text.slice(pos + len);
  }

  function replaceChars(text, g) {
    if (!g) return text;
    var candidates = [];
    for (var i = 0; i < text.length; i++) {
      if (LETTER_RE.test(text.charAt(i))) candidates.push(i);
    }
    if (!candidates.length) return text;
    var pos = pick(candidates);
    var len = Math.min(g.length, 1 + Math.floor(Math.random() * 3));
    return text.slice(0, pos) + g + text.slice(pos + len);
  }

  /* ---------- 四种变形 ---------- */
  function addBlock(base, idx) {
    var frag = donorBlock(idx, base);
    if (!frag) return base;
    if (Math.random() < 0.5) return joinBlocks(base, frag);
    return joinBlocks(frag, base);
  }

  function deleteBlock(base) {
    var blocks = splitBlocks(base);
    if (blocks.length <= 1) return deleteChars(base);
    var i = Math.floor(Math.random() * blocks.length);
    blocks.splice(i, 1);
    var out = blocks.join('');
    return hasLetter(out) ? out : deleteChars(base);
  }

  function replaceBlock(base, idx) {
    var frag = donorBlock(idx, base);
    var blocks = splitBlocks(base);
    if (!frag) return base;
    if (blocks.length <= 1) return replaceChars(base, frag);
    var i = Math.floor(Math.random() * blocks.length);
    blocks[i] = frag;
    var out = blocks.join('');
    return hasLetter(out) ? out : base;
  }

  function compose(base, idx) {
    var other = donorCard(idx, base);
    var a = cleanBlock(pick(splitBlocks(base)));
    var b = cleanBlock(pick(splitBlocks(other)));
    if (!a || !b) return base;
    return joinBlocks(a, b);
  }

  function buildOne(op, base, idx, granularity) {
    if (op === 'add') {
      return granularity === 'char' ? insertRandom(base, gram(idx, 2)) : addBlock(base, idx);
    }
    if (op === 'delete') {
      return granularity === 'char' ? deleteChars(base) : deleteBlock(base);
    }
    if (op === 'replace') {
      return granularity === 'char' ? replaceChars(base, gram(idx, 3)) : replaceBlock(base, idx);
    }
    if (op === 'compose') return compose(base, idx);
    return base;
  }

  function opList(s) {
    var list = [
      { k: 'add', w: num(s.cardVariationAddWeight, DEFAULTS.cardVariationAddWeight) },
      { k: 'delete', w: num(s.cardVariationDeleteWeight, DEFAULTS.cardVariationDeleteWeight) },
      { k: 'replace', w: num(s.cardVariationReplaceWeight, DEFAULTS.cardVariationReplaceWeight) },
      { k: 'compose', w: num(s.cardVariationComposeWeight, DEFAULTS.cardVariationComposeWeight) }
    ];
    return list.filter(function (x) { return x.w > 0; });
  }

  function chatOn(s) {
    return !!s.cardVariationEnabled && s.cardVariationChat !== false;
  }

  function scopeOn(kind) {
    var s = S();
    if (!s.cardVariationEnabled) return false;
    if (kind === 'moments') return !!s.cardVariationMoments;
    if (kind === 'envelope') return !!s.cardVariationEnvelope;
    return s.cardVariationChat !== false;
  }

  /* ---------- 统一分配器 ---------- */
  function pickMode() {
    var s = S();
    if (!chatOn(s)) return 'legacy';
    var list = [];
    if (num(s.cardVariationOriginalWeight, DEFAULTS.cardVariationOriginalWeight) > 0) {
      list.push({ k: 'original', w: num(s.cardVariationOriginalWeight, DEFAULTS.cardVariationOriginalWeight) });
    }
    if (num(s.cardVariationWeight, DEFAULTS.cardVariationWeight) > 0) {
      list.push({ k: 'variation', w: num(s.cardVariationWeight, DEFAULTS.cardVariationWeight) });
    }
    if (s.pinyinCardEnabled && num(s.pinyinCardChance, 30) > 0) {
      list.push({ k: 'pinyin', w: num(s.pinyinCardChance, 30) });
    }
    if (!list.length) return 'original';
    return (weightedPick(list) || { k: 'original' }).k;
  }

  /* ---------- 生成一句变形卡 ---------- */
  function generate(opts) {
    opts = opts || {};
    var kind = opts.kind || 'chat';
    if (kind !== 'chat' && !scopeOn(kind)) {
      return typeof opts.fallback === 'string' ? opts.fallback : '';
    }
    var pool = textPool(opts.pool);
    var fallback = typeof opts.fallback === 'string' && isText(opts.fallback) ? opts.fallback.trim() : '';
    if (!pool.length) return fallback;
    var idx = ensureIndex(pool);
    var s = S();
    var granularity = s.cardVariationGranularity === 'char' ? 'char' : 'block';
    var ops = opList(s);
    if (!ops.length) ops = [{ k: 'add', w: 1 }];

    for (var attempt = 0; attempt < 10; attempt++) {
      var base = (fallback && Math.random() < 0.55) ? fallback : pick(pool);
      if (!base) base = pick(pool);
      var op = (weightedPick(ops) || { k: 'add' }).k;
      var out = buildOne(op, base, idx, granularity);
      out = String(out || '').trim();
      if (out && isText(out)) return out;
    }
    return fallback || pick(pool);
  }

  function preview() {
    var pool = window._customReplies || [];
    var text = pool.length ? pick(textPool(pool)) : '';
    var out = generate({ pool: pool, fallback: text, kind: 'chat' });
    var el = document.getElementById('cv-preview-text');
    if (el) {
      el.textContent = out ? '「' + out + '」' : '还没有可用的字卡';
      el.style.display = 'block';
    }
    return out;
  }

  /* ---------- 设置界面 ---------- */
  function save() {
    try {
      if (typeof window.throttledSaveData === 'function') window.throttledSaveData();
      else if (typeof window.saveData === 'function') window.saveData();
    } catch (e) {}
  }

  function notice(msg, type) {
    try {
      if (typeof window.showNotification === 'function') window.showNotification(msg, type || 'info', 1800);
    } catch (e) {}
  }

  function setSwitch(el, on) {
    if (!el) return;
    var sw = el.querySelector('.setting-pill-switch');
    /* v131：站内开关的颜色/滑块是按「整行 .active」驱动的，
       原来只给内层开关加 active，功能开了但视觉一直不变。 */
    el.classList.toggle('active', !!on);
    el.setAttribute('aria-checked', on ? 'true' : 'false');
    if (sw) {
      sw.classList.toggle('active', !!on);
      sw.setAttribute('aria-checked', on ? 'true' : 'false');
    }
  }

  function bindSwitch(id, key, after) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('click', function () {
      var s = S();
      /* 聊天范围默认是开的：undefined 代表开，第一次点要关掉，不能 !undefined 又变成开 */
      s[key] = (key === 'cardVariationChat') ? (s[key] === false) : !s[key];
      save();
      paint();
      if (typeof after === 'function') after(!!s[key]);
    });
  }

  function bindRange(id, key, outId, suffix) {
    var el = document.getElementById(id);
    if (!el) return;
    function apply() {
      var s = S();
      var v = clamp(Math.round(num(el.value, DEFAULTS[key]) / 1), 0, 100);
      s[key] = v;
      var out = document.getElementById(outId);
      if (out) out.textContent = v + (suffix || '%');
      save();
      /* v129：任何概率改动都重算底部实际比例，避免滑杆变了备注还是旧的 */
      paint();
    }
    el.addEventListener('input', apply);
    el.addEventListener('change', apply);
  }

  function paint() {
    var s = S();
    var on = !!s.cardVariationEnabled;
    var panel = document.getElementById('card-variation-settings');
    if (panel) panel.style.display = on ? 'block' : 'none';
    var scope = document.getElementById('card-variation-scope');
    if (scope) scope.style.display = on ? 'block' : 'none';
    setSwitch(document.getElementById('card-variation-toggle'), on);

    var original = document.getElementById('cv-original-slider');
    if (original) original.value = num(s.cardVariationOriginalWeight, DEFAULTS.cardVariationOriginalWeight);
    var ov = document.getElementById('cv-original-val');
    if (ov) ov.textContent = num(s.cardVariationOriginalWeight, DEFAULTS.cardVariationOriginalWeight) + '%';
    var variation = document.getElementById('cv-variation-slider');
    if (variation) variation.value = num(s.cardVariationWeight, DEFAULTS.cardVariationWeight);
    var vv = document.getElementById('cv-variation-val');
    if (vv) vv.textContent = num(s.cardVariationWeight, DEFAULTS.cardVariationWeight) + '%';
    var add = document.getElementById('cv-add-slider');
    if (add) add.value = num(s.cardVariationAddWeight, DEFAULTS.cardVariationAddWeight);
    var av = document.getElementById('cv-add-val');
    if (av) av.textContent = num(s.cardVariationAddWeight, DEFAULTS.cardVariationAddWeight) + '%';
    var del = document.getElementById('cv-delete-slider');
    if (del) del.value = num(s.cardVariationDeleteWeight, DEFAULTS.cardVariationDeleteWeight);
    var dv = document.getElementById('cv-delete-val');
    if (dv) dv.textContent = num(s.cardVariationDeleteWeight, DEFAULTS.cardVariationDeleteWeight) + '%';
    var rep = document.getElementById('cv-replace-slider');
    if (rep) rep.value = num(s.cardVariationReplaceWeight, DEFAULTS.cardVariationReplaceWeight);
    var rv = document.getElementById('cv-replace-val');
    if (rv) rv.textContent = num(s.cardVariationReplaceWeight, DEFAULTS.cardVariationReplaceWeight) + '%';
    var com = document.getElementById('cv-compose-slider');
    if (com) com.value = num(s.cardVariationComposeWeight, DEFAULTS.cardVariationComposeWeight);
    var cv = document.getElementById('cv-compose-val');
    if (cv) cv.textContent = num(s.cardVariationComposeWeight, DEFAULTS.cardVariationComposeWeight) + '%';

    var gb = document.getElementById('cv-gran-block');
    var gc = document.getElementById('cv-gran-char');
    var isChar = s.cardVariationGranularity === 'char';
    if (gb) gb.classList.toggle('active', !isChar);
    if (gc) gc.classList.toggle('active', isChar);

    setSwitch(document.getElementById('cv-scope-chat'), s.cardVariationChat !== false);
    setSwitch(document.getElementById('cv-scope-moments'), !!s.cardVariationMoments);
    setSwitch(document.getElementById('cv-scope-envelope'), !!s.cardVariationEnvelope);

    var pinyinOn = !!s.pinyinCardEnabled;
    var note = document.getElementById('cv-pinyin-note');
    if (note) {
      if (!on) {
        note.textContent = '字卡变形关闭时，仍走原来的原卡 / 拼字卡逻辑；开启后按下面的比例分配。';
      } else {
        var modes = [];
        var ow = num(s.cardVariationOriginalWeight, DEFAULTS.cardVariationOriginalWeight);
        var vw = num(s.cardVariationWeight, DEFAULTS.cardVariationWeight);
        var pw = pinyinOn ? num(s.pinyinCardChance, 30) : 0;
        if (ow > 0) modes.push({ name: '原卡', w: ow });
        if (vw > 0) modes.push({ name: '变形卡', w: vw });
        if (pw > 0) modes.push({ name: '拼字卡', w: pw });
        var total = modes.reduce(function (a, m) { return a + m.w; }, 0);
        if (!total) {
          note.textContent = '当前实际比例：原卡 100%（其它模式权重为 0）';
        } else {
          note.textContent = '当前实际比例：' + modes.map(function (m) {
            return m.name + ' ' + (Math.round(m.w / total * 1000) / 10) + '%';
          }).join(' / ') + (pinyinOn ? '' : '；拼字卡当前关闭');
        }
      }
    }
  }

  function bindUI() {
    bindSwitch('card-variation-toggle', 'cardVariationEnabled', function (on) {
      notice(on ? '字卡变形已开启' : '字卡变形已关闭，回到原卡/拼字卡旧逻辑');
    });
    bindSwitch('cv-scope-chat', 'cardVariationChat');
    bindSwitch('cv-scope-moments', 'cardVariationMoments');
    bindSwitch('cv-scope-envelope', 'cardVariationEnvelope');

    bindRange('cv-original-slider', 'cardVariationOriginalWeight', 'cv-original-val');
    bindRange('cv-variation-slider', 'cardVariationWeight', 'cv-variation-val');
    bindRange('cv-add-slider', 'cardVariationAddWeight', 'cv-add-val');
    bindRange('cv-delete-slider', 'cardVariationDeleteWeight', 'cv-delete-val');
    bindRange('cv-replace-slider', 'cardVariationReplaceWeight', 'cv-replace-val');
    bindRange('cv-compose-slider', 'cardVariationComposeWeight', 'cv-compose-val');

    var gb = document.getElementById('cv-gran-block');
    if (gb) gb.addEventListener('click', function () {
      S().cardVariationGranularity = 'block';
      save(); paint();
    });
    var gc = document.getElementById('cv-gran-char');
    if (gc) gc.addEventListener('click', function () {
      S().cardVariationGranularity = 'char';
      save(); paint();
    });

    var pb = document.getElementById('cv-preview-btn');
    if (pb) pb.addEventListener('click', preview);

    /* 拼字卡开关/概率变了，顺手刷新「拼字卡份额」提示 */
    ['pinyin-card-toggle', 'pinyin-card-prob-slider'].forEach(function (id) {
      var e = document.getElementById(id);
      if (!e) return;
      e.addEventListener('click', function () { setTimeout(paint, 60); });
      e.addEventListener('input', function () { setTimeout(paint, 60); });
    });

    paint();
    setTimeout(paint, 1000);
  }

  window.CardVariation = {
    defaults: DEFAULTS,
    textPool: textPool,
    splitBlocks: splitBlocks,
    generate: generate,
    pickMode: pickMode,
    preview: preview,
    paint: paint,
    scopeOn: scopeOn
  };

  function init() {
    if (!document.getElementById('card-variation-toggle')) return;
    /* v129：实际比例备注统一放到面板最底部 */
    try {
      var panel = document.getElementById('card-variation-settings');
      var note = document.getElementById('cv-pinyin-note');
      if (panel && note) panel.appendChild(note);
    } catch (e) {}
    bindUI();
  }

  window.addEventListener('ovo-settings-ready', function () { try { paint(); } catch (e) {} });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

