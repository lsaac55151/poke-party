// UI Controller, High-Legibility 16:9 Sheet Renderer, and Fast 16:9 PNG Exporter

let currentParty = [];
let editingSlotIdx = 0;
let editorSubTab = 'basic';
let lastErrorMsg = '';
let lastErrorKey = '';
let toastTimer = null;
let isSavingImage = false;
let datalistsInitialized = false;
let datalistsLang = '';
let datalistsChampOnly = true;
let activeMainView = 'sheet';
let battleMode = 'doubles';
let currentUiLang = (window.APP_I18N && window.APP_I18N.detectBrowserUiLang()) || 'ko';
window.UI_LANG = currentUiLang;

function updateBattleModeUiLabels() {
  document.title = t(battleMode === 'singles' ? 'docTitleSingles' : 'docTitleDoubles');
  const brandTitle = document.getElementById('appBrandTitle');
  if (brandTitle) {
    brandTitle.textContent = 'POKÉMON CHAMPIONS PARTY CARD';
  }
}

function closeTopMenus() {
  document.querySelectorAll('.tb-dropdown.open').forEach(el => {
    el.classList.remove('open');
    const trigger = el.querySelector('.tb-menu-trigger');
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
    const menu = el.querySelector('.tb-dropdown-menu');
    if (menu) {
      menu.style.left = '';
      menu.style.right = '';
      menu.style.transform = '';
    }
  });
}

function clampTopDropdownPosition(el) {
  const menu = el && el.querySelector('.tb-dropdown-menu');
  if (!menu || window.innerWidth <= 768) return;
  menu.style.left = '';
  menu.style.right = '';
  menu.style.transform = '';
  const rect = menu.getBoundingClientRect();
  const pad = 12;
  if (rect.left < pad) {
    const shiftX = Math.min(pad - rect.left, (window.innerWidth - pad) - rect.right);
    if (shiftX > 0) menu.style.transform = `translateX(${Math.round(shiftX)}px)`;
  } else if (rect.right > window.innerWidth - pad) {
    const shiftX = (window.innerWidth - pad) - rect.right;
    menu.style.transform = `translateX(${Math.round(shiftX)}px)`;
  }
}

function toggleTopDropdown(wrapperId, ev) {
  if (ev) ev.stopPropagation();
  const el = document.getElementById(wrapperId);
  if (!el) return;
  const willOpen = !el.classList.contains('open');
  closeTopMenus();
  if (willOpen) {
    el.classList.add('open');
    const trigger = el.querySelector('.tb-menu-trigger');
    if (trigger) trigger.setAttribute('aria-expanded', 'true');
    clampTopDropdownPosition(el);
  }
}

function setBattleMode(nextMode, opts = {}) {
  const next = nextMode === 'singles' ? 'singles' : 'doubles';
  battleMode = next;
  document.body.classList.toggle('mode-singles', next === 'singles');
  document.body.classList.toggle('mode-doubles', next !== 'singles');

  document.querySelectorAll('.battle-mode-btn').forEach(btn => {
    const isAct = btn.dataset.battleMode === next;
    btn.classList.toggle('active', isAct);
    btn.setAttribute('aria-pressed', isAct ? 'true' : 'false');
  });

  azState.pickedIndices = [];
  azState.sandbox = null;
  updateBattleModeUiLabels();
  if (typeof updateAzTopBadge === 'function') updateAzTopBadge();
  if (activeMainView === 'analyzer' && typeof renderAnalyzer === 'function') renderAnalyzer();
  if (!opts.skipSave) saveStateToStorage();
}

function loadModeDefaultSample() {
  loadSampleParty(battleMode === 'singles' ? 5 : 1);
}

let lastAzHiddenScrollState = null;

function setMainView(viewName, opts = {}) {
  const next = viewName === 'analyzer' ? 'analyzer' : 'sheet';
  const prev = activeMainView;
  const azView = document.getElementById('analyzerView');
  if (prev === 'analyzer' && next !== 'analyzer' && azView && !azView.hidden && typeof captureAnalyzerScrollState === 'function') {
    lastAzHiddenScrollState = captureAnalyzerScrollState(azView);
  }
  activeMainView = next;
  document.body.classList.toggle('view-sheet', next === 'sheet');
  document.body.classList.toggle('view-analyzer', next === 'analyzer');

  document.querySelectorAll('.view-tab-btn').forEach(btn => {
    const isAct = btn.dataset.mainView === next;
    btn.classList.toggle('active', isAct);
    btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
  });

  const shareBtn = document.getElementById('btnShareUrl');
  if (shareBtn) {
    shareBtn.classList.add('btn-primary-cta');
    shareBtn.classList.remove('btn-outline-neutral');
  }

  const stageVp = document.getElementById('stageViewport');
  if (stageVp) stageVp.hidden = next !== 'sheet';
  if (azView) azView.hidden = next !== 'analyzer';

  if (next === 'sheet') {
    if (typeof closeAzFolderModal === 'function') closeAzFolderModal({ immediate: true });
    if (sheetDomDirty && typeof renderSheet === 'function') {
      renderSheet(opts.skipSave ? { skipSave: true } : undefined);
    } else {
      fitStageToViewport();
      requestAnimationFrame(fitStageToViewport);
    }
  } else if (typeof renderAnalyzer === 'function') {
    renderAnalyzer();
    if (lastAzHiddenScrollState && typeof restoreAnalyzerScrollState === 'function') {
      restoreAnalyzerScrollState(azView, lastAzHiddenScrollState);
      lastAzHiddenScrollState = null;
    }
  }
  if (!opts.skipSave) saveStateToStorage();
}

function onCardLangChange() {
  renderSheet();
}

function onSampleSelectChange(val) {
  const sel = document.getElementById('sampleTeamSelect');
  if (val) loadSampleParty(Number(val));
  if (sel) sel.value = '';
}

function loadSampleParty(num) {
  const raw = typeof SAMPLE_PASTES !== 'undefined' && SAMPLE_PASTES[num];
  if (!raw) return;
  const megaAuto = document.getElementById('megaModeSelect').value === 'auto';
  const res = parseShowdownPaste(raw, megaAuto);
  if (!res.party.length) return;
  lastErrorKey = '';
  lastErrorMsg = '';
  currentParty = res.party;
  const meta = typeof SAMPLE_META !== 'undefined' && SAMPLE_META[num];
  if (meta) {
    document.getElementById('metaTitle').value = meta.title;
    document.getElementById('metaSubtitle').value = meta.subtitle;
    if (meta.battleMode) {
      setBattleMode(meta.battleMode, { skipSave: true });
    }
  }
  renderSheet();
  showToast(t('toastSampleLoaded'));
}

function clearCurrentParty() {
  currentParty = [];
  lastErrorKey = '';
  lastErrorMsg = '';
  ocrState = sanitizeSavedOcrState(null);
  if (typeof azState !== 'undefined') {
    azState.pickedIndices = [];
    azState.sandbox = null;
  }
  document.getElementById('metaTitle').value = '';
  document.getElementById('metaSubtitle').value = '';
  renderOcrStatusUi();
  renderSheet();
  showToast(t('toastPartyCleared'));
}

function updateMobileSubbarToggleLabel() {
  const btn = document.getElementById('mobileSubbarToggle');
  if (!btn) return;
  const isOpen = document.body.classList.contains('mobile-subbar-open');
  btn.textContent = t(isOpen ? 'settingsHide' : 'settingsShow');
}

function applyUiTranslations() {
  document.documentElement.lang = currentUiLang;
  document.title = t('docTitle');

  document.querySelectorAll('.ui-lang-btn').forEach(btn => {
    const active = btn.dataset.uiLang === currentUiLang;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });

  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll('[data-i18n-html]').forEach(el => {
    el.innerHTML = t(el.dataset.i18nHtml);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const txt = t(el.dataset.i18nPlaceholder);
    if ('placeholder' in el) el.placeholder = txt;
    el.dataset.placeholder = txt;
  });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => {
    el.setAttribute('aria-label', t(el.dataset.i18nAria));
  });
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    el.setAttribute('title', t(el.dataset.i18nTitle));
  });
  document.querySelectorAll('[data-i18n-label]').forEach(el => {
    el.label = t(el.dataset.i18nLabel);
  });

  updateBattleModeUiLabels();
  updateMobileSubbarToggleLabel();
  if (typeof syncAzSubbarControls === 'function') syncAzSubbarControls();
}

function setUiLanguage(nextLang, opts = {}) {
  const norm = window.APP_I18N ? window.APP_I18N.normalizeUiLang(nextLang) : nextLang;
  if (!norm) return;
  currentUiLang = norm;
  window.UI_LANG = currentUiLang;
  if (!opts.preserveCardLang) {
    ocrModelLang = null;
  }
  const langSel = document.getElementById('langSelect');
  if (langSel && !opts.preserveCardLang) {
    langSel.value = currentUiLang;
  }
  applyUiTranslations();
  if (datalistsInitialized) initEditorDatalists(true);

  if (currentParty.length > 0 && document.getElementById('editorModal')?.classList.contains('open')) {
    renderEditorTabs();
    loadSlotIntoEditor(editingSlotIdx);
  } else if (document.getElementById('spRange_hp')) {
    renderSpSliders();
  }

  if ((ocrState.abilityCards.length || ocrState.statusCards.length) && ocrDbRef && window.ChampionsOcr) {
    applyOcrMergeAndRefresh(ocrDbRef, '', { skipToast: true, skipPartyReset: true });
  } else {
    renderOcrStatusUi();
  }

  renderSheet();
  if (typeof renderAnalyzer === 'function' && activeMainView === 'analyzer') {
    renderAnalyzer();
  }
  if (!opts.silent) {
    showToast(t('toastUiLangChanged'));
  }
}

// Bounded LRU/FIFO cache helper (O(1) eviction prevents unbounded RAM growth)
function setBoundedMap(map, key, value, maxSize) {
  if (map.has(key)) map.delete(key);
  map.set(key, value);
  while (map.size > maxSize) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    map.delete(oldestKey);
  }
}

async function fetchWithTimeout(url, options, timeoutMs = 8000) {
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : 0;
  try {
    const opts = ctrl ? { ...(options || {}), signal: ctrl.signal } : options;
    return await fetch(url, opts);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// Pre-baked sprite shadow cache & sliced 24x24 item icon cache for instant (<0.2s) PNG export
const BAKED_SPRITE_CACHE_MAX = 48;
const ITEM_ICON_CACHE_MAX = 160;
const RESOLVED_SPRITE_URL_CACHE_MAX = 320;
const bakedSpriteCache = new Map();
const itemIconCache = new Map();
const itemSheetImg = new Image();

if (window.ITEM_ICONS_DATA_URL) {
  itemSheetImg.onload = () => {
    document.querySelectorAll('img.item-icon[data-sp]').forEach(img => {
      const sp = Number(img.dataset.sp || 0);
      const url = getItemIconDataUrl(sp);
      if (url) img.src = url;
    });
  };
  itemSheetImg.src = window.ITEM_ICONS_DATA_URL;
}

function getItemIconDataUrl(spNum) {
  if (itemIconCache.has(spNum)) return itemIconCache.get(spNum);
  if (!itemSheetImg.complete || !itemSheetImg.naturalWidth) return '';
  const sx = (spNum % 16) * 24;
  const sy = Math.floor(spNum / 16) * 24;
  const c = document.createElement('canvas');
  c.width = 24;
  c.height = 24;
  const ctx = c.getContext('2d');
  ctx.drawImage(itemSheetImg, sx, sy, 24, 24, 0, 0, 24, 24);
  const url = c.toDataURL('image/png');
  setBoundedMap(itemIconCache, spNum, url, ITEM_ICON_CACHE_MAX);
  return url;
}

function bakeBitmapWithShadow(sourceBitmap) {
  const size = 256;
  const pad = 18;
  const maxBox = size - pad * 2;
  const nw = sourceBitmap.naturalWidth;
  const nh = sourceBitmap.naturalHeight;
  const ratio = Math.min(maxBox / nw, maxBox / nh);
  const dw = nw * ratio;
  const dh = nh * ratio;
  const dx = (size - dw) / 2;
  const dy = (size - dh) / 2;

  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 9;
  ctx.drawImage(sourceBitmap, dx, dy, dw, dh);
  return c.toDataURL('image/png');
}

function onSpriteLoad(imgEl) {
  const src = imgEl && imgEl.getAttribute('src');
  if (!src || src.startsWith('data:') || bakedSpriteCache.has(src)) return;
  const schedule = window.requestIdleCallback || ((fn) => setTimeout(fn, 16));
  schedule(() => {
    try {
      if (imgEl.complete && imgEl.naturalWidth > 0 && !bakedSpriteCache.has(src)) {
        setBoundedMap(bakedSpriteCache, src, bakeBitmapWithShadow(imgEl), BAKED_SPRITE_CACHE_MAX);
      }
    } catch (_) {}
  });
}

const SPRITE_DEX_SET = new Set([
  'floette-eternal', 'clefable-mega', 'victreebel-mega', 'starmie-mega', 'dragonite-mega',
  'meganium-mega', 'feraligatr-mega', 'skarmory-mega', 'chimecho-mega', 'froslass-mega',
  'emboar-mega', 'excadrill-mega', 'chandelure-mega', 'golurk-mega', 'chesnaught-mega',
  'delphox-mega', 'greninja-mega', 'floette-mega', 'hawlucha-mega', 'crabominable-mega',
  'drampa-mega', 'scovillain-mega', 'glimmora-mega'
]);
const SPRITE_GEN5_SET = new Set([
  'absol-megaz', 'garchomp-megaz', 'lucario-megaz', 'golisopod-mega', 'baxcalibur-mega'
]);
const SPRITE_ANI_SET = new Set([
  'raichu-megax', 'raichu-megay', 'staraptor-mega', 'scolipede-mega', 'scrafty-mega',
  'eelektross-mega', 'pyroar-mega', 'malamar-mega', 'barbaracle-mega', 'dragalge-mega',
  'falinks-mega'
]);
const resolvedSpriteUrlCache = new Map();

function getSpriteUrl(spriteId) {
  if (resolvedSpriteUrlCache.has(spriteId)) {
    return resolvedSpriteUrlCache.get(spriteId);
  }
  if (SPRITE_DEX_SET.has(spriteId)) {
    return `https://wsrv.nl/?url=https://play.pokemonshowdown.com/sprites/dex/${spriteId}.png`;
  }
  if (SPRITE_GEN5_SET.has(spriteId)) {
    return `https://wsrv.nl/?url=https://play.pokemonshowdown.com/sprites/gen5/${spriteId}.png`;
  }
  if (SPRITE_ANI_SET.has(spriteId)) {
    return `https://wsrv.nl/?url=https://play.pokemonshowdown.com/sprites/ani/${spriteId}.gif&output=png`;
  }
  return `https://wsrv.nl/?url=https://play.pokemonshowdown.com/sprites/home-centered/${spriteId}.png`;
}

function onSpriteError(imgEl, spriteId, baseSpriteId, num) {
  const step = Number(imgEl.dataset.step || 0);
  const origSrc = imgEl.dataset.origSrc || imgEl.getAttribute('src') || '';
  if (!imgEl.dataset.origSrc) imgEl.dataset.origSrc = origSrc;
  const cleanBase = (baseSpriteId && baseSpriteId !== spriteId)
    ? baseSpriteId
    : (spriteId && /-mega[xyz]?$/i.test(spriteId) ? spriteId.replace(/-mega[xyz]?$/i, '') : '');
  const allCandidates = [
    { url: `https://wsrv.nl/?url=https://play.pokemonshowdown.com/sprites/dex/${spriteId}.png` },
    { url: `https://wsrv.nl/?url=https://play.pokemonshowdown.com/sprites/ani/${spriteId}.gif&output=png` },
    { url: `https://wsrv.nl/?url=https://play.pokemonshowdown.com/sprites/gen5/${spriteId}.png` }
  ];
  if (cleanBase) {
    allCandidates.push({ url: `https://wsrv.nl/?url=https://play.pokemonshowdown.com/sprites/home-centered/${cleanBase}.png` });
  }
  if (num) {
    allCandidates.push({ url: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${num}.png` });
    allCandidates.push({ url: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${num}.png` });
  }
  allCandidates.push({ url: `https://play.pokemonshowdown.com/sprites/dex/${spriteId}.png`, noCors: true });
  allCandidates.push({ url: `https://play.pokemonshowdown.com/sprites/gen5/${spriteId}.png`, noCors: true });
  allCandidates.push({ url: `https://play.pokemonshowdown.com/sprites/home-centered/${cleanBase || spriteId}.png`, noCors: true });
  const candidates = allCandidates.filter(c => c.url !== origSrc);
  if (step < candidates.length) {
    const next = candidates[step];
    imgEl.dataset.step = String(step + 1);
    if (next.noCors) imgEl.removeAttribute('crossorigin');
    if (spriteId) {
      imgEl.onload = () => {
        if (imgEl.naturalWidth > 0) setBoundedMap(resolvedSpriteUrlCache, spriteId, next.url, RESOLVED_SPRITE_URL_CACHE_MAX);
      };
    }
    imgEl.src = next.url;
  }
}

let sheetDomDirty = false;
let azSpDragTimer = 0;

function renderSheet(opts = {}) {
  const skipSave = Boolean(opts && opts.skipSave);
  const saveOpts = (opts && opts.debounce) ? { debounce: true } : undefined;
  const hasAnyParty = Array.isArray(currentParty) && currentParty.some(s => s && s.speciesId);
  document.body.classList.toggle('party-empty', !hasAnyParty);
  if (activeMainView === 'analyzer') {
    sheetDomDirty = true;
    if (typeof renderAnalyzer === 'function') renderAnalyzer();
    if (!skipSave) saveStateToStorage(saveOpts);
    return;
  }
  sheetDomDirty = false;
  const lang = document.getElementById('langSelect').value;
  const theme = document.getElementById('themeSelect').value;
  const gridMode = document.getElementById('gridSelect').value;
  const viewMode = document.getElementById('viewModeSelect').value;
  const showBanner = document.getElementById('showBannerCheck').checked;

  document.body.classList.remove('theme-ingame', 'theme-logo', 'theme-dark');
  document.body.classList.add(`theme-${theme}`);

  const sheetEl = document.getElementById('sheet16x9');
  sheetEl.classList.toggle('hide-stats', viewMode === 'ingame');
  sheetEl.classList.toggle('hide-banner', !showBanner);
  sheetEl.classList.toggle('is-card-ja', lang === 'ja');
  sheetEl.classList.toggle('is-card-en', lang === 'en');

  const viewTitleEl = document.getElementById('viewTitle');
  const viewSubEl = document.getElementById('viewSubtitle');
  if (viewTitleEl && document.activeElement !== viewTitleEl) {
    viewTitleEl.textContent = document.getElementById('metaTitle').value;
  }
  if (viewSubEl && document.activeElement !== viewSubEl) {
    viewSubEl.textContent = document.getElementById('metaSubtitle').value;
  }

  const gridEl = document.getElementById('partyGrid');
  const prevWinScrollX = (activeMainView === 'sheet') ? window.scrollX : 0;
  const prevWinScrollY = (activeMainView === 'sheet') ? window.scrollY : 0;
  gridEl.className = `party-grid ${gridMode === '2x3' ? 'grid-2x3' : ''}`;
  gridEl.innerHTML = '';

  if (lastErrorKey || lastErrorMsg) {
    const shownErr = lastErrorKey ? t(lastErrorKey) : lastErrorMsg;
    gridEl.innerHTML = `
      <div class="state-panel">
        <div class="state-title">${shownErr}</div>
        <div class="state-desc">${t('errDesc')}</div>
        <div class="state-actions">
          <button type="button" class="btn btn-primary-cta state-btn" onclick="openPasteModal()">${t('errRetryBtn')}</button>
        </div>
      </div>`;
    fitStageToViewport();
    requestAnimationFrame(fitStageToViewport);
    return;
  }

  if (!currentParty.length) {
    gridEl.innerHTML = `
      <div class="state-panel">
        <div class="state-title">${t('emptyTitle')}</div>
        <div class="state-desc">${t('emptyDesc')}</div>
        <div class="state-actions">
          <button type="button" class="btn btn-primary-cta state-btn" onclick="openOcrModal()">${t('emptyBtnOcr')}</button>
          <button type="button" class="btn state-btn" onclick="openPasteModal()">${t('emptyBtnPaste')}</button>
          <button type="button" class="btn state-btn" onclick="openSlotEditor(0)">${t('emptyBtnManual')}</button>
          <button type="button" class="btn state-btn" onclick="loadModeDefaultSample()">${t('emptyBtnSample')}</button>
        </div>
      </div>`;
    fitStageToViewport();
    requestAnimationFrame(fitStageToViewport);
    if (document.getElementById('editorModal') && document.getElementById('editorModal').classList.contains('open')) {
      renderEditorRankedItems(editingSlotIdx);
      renderEditorRankedRef(editingSlotIdx);
    }
    if (typeof updateAzTopBadge === 'function') updateAzTopBadge();
    if (activeMainView === 'analyzer' && typeof renderAnalyzer === 'function') renderAnalyzer();
    if (!skipSave) saveStateToStorage(saveOpts);
    return;
  }

  const isJa = lang === 'ja';
  const isEn = lang === 'en';
  const pickText = (obj) => {
    if (!obj) return '-';
    if (isEn) return obj.name || obj.en || obj.ko;
    if (isJa) return obj.ja || obj.name || obj.ko;
    return obj.ko || obj.name;
  };

  currentParty.forEach((slot, idx) => {
    const { baseSp, itemEntry, megaSp, activeSp, shownAbil } = resolveSlotDisplay(slot);

    const nat = NATURES[slot.nature] || NATURES.Serious;
    const realStats = calcChampionsStats(activeSp.bs, slot.sp, slot.nature, activeSp.id);

    const spNum = itemEntry ? (itemEntry.sp || 0) : 0;

    const rawPrimaryName = pickText(activeSp);
    const nameMain = slot.gender ? rawPrimaryName.replace(/\([♀♂]\)$/g, '') : rawPrimaryName;
    const nameSub = lang === 'both' ? activeSp.name : (lang === 'ko-ja' ? (activeSp.ja || '').replace(/\([♀♂]\)$/g, '') : '');
    const itemText = itemEntry ? pickText(itemEntry) : '-';
    const abilText = pickText(shownAbil);
    const natText = pickText(nat);
    const upLbl = isJa ? STAT_LABELS[nat.plus]?.short : (isEn ? STAT_LABELS[nat.plus]?.en : STAT_LABELS[nat.plus]?.ko);
    const downLbl = isJa ? STAT_LABELS[nat.minus]?.short : (isEn ? STAT_LABELS[nat.minus]?.en : STAT_LABELS[nat.minus]?.ko);
    const neutralTxt = isJa ? '補正なし' : (isEn ? 'Neutral' : '무보정');
    const natModHtml = nat.plus
      ? `<span class="nat-mod-inline"><span class="up">${upLbl}▲</span> <span class="down">${downLbl}▼</span></span>`
      : `<span class="nat-mod-inline">${neutralTxt}</span>`;

    const lblAbil = isJa ? 'とくせい' : (isEn ? 'Ability' : '특성');
    const lblItem = isJa ? 'もちもの' : (isEn ? 'Item' : '도구');
    const lblNat = isJa ? 'せいかく' : (isEn ? 'Nature' : '성격');

    const card = document.createElement('article');
    card.className = `poke-card ${(megaSp && slot.showMega) ? 'is-mega-active' : ''}`;
    card.onclick = (e) => {
      if (e.target.closest('.mega-btn')) return;
      openSlotEditor(idx);
    };

    card.innerHTML = `
      <span class="card-watermark">${idx + 1}</span>

      <div class="card-topbar">
        <div class="name-group">
          <span class="p-name">${nameMain}</span>
          ${slot.gender === 'M' ? '<span class="gender-circle gender-M">♂</span>' : ''}
          ${slot.gender === 'F' ? '<span class="gender-circle gender-F">♀</span>' : ''}
          ${nameSub ? `<span class="p-sub-en">${nameSub}</span>` : ''}
        </div>

        <div class="head-right-group">
          ${megaSp ? `<button type="button" class="mega-btn ${slot.showMega ? 'on' : ''}" onclick="toggleCardMega(${idx}, event)">${slot.showMega ? 'MEGA' : 'BASE'}</button>` : ''}
          ${(activeSp.types || ['Normal']).map(t => {
            const ti = TYPE_INFO[t] || TYPE_INFO.Normal;
            return `<span class="type-chip" style="${getTypeContrastStyleFromHex(ti.color)}">${pickText(ti)}</span>`;
          }).join('')}
        </div>
      </div>

      <div class="card-split">
        <div class="card-left-col">
          <div class="sprite-anchor">
            <img class="poke-img" crossorigin="anonymous" src="${getSpriteUrl(activeSp.sprite)}" onload="onSpriteLoad(this)" onerror="onSpriteError(this,'${activeSp.sprite}','${baseSp.sprite}',${activeSp.num})" alt="${activeSp.name}" />
          </div>

          <div class="left-info-stack">
            <div class="info-block">
              <span class="ib-tag">${lblAbil}</span>
              <span class="ib-val"><span class="ib-val-txt">${abilText}</span></span>
            </div>
            <div class="info-block">
              <span class="ib-tag">${lblItem}</span>
              <span class="ib-val">
                ${itemEntry ? `<img class="item-icon" data-sp="${spNum}" src="${getItemIconDataUrl(spNum)}" alt="" />` : ''}
                <span class="ib-val-txt">${itemText}</span>
              </span>
            </div>
            <div class="info-block">
              <span class="ib-tag">${lblNat}</span>
              <span class="ib-val"><span class="ib-val-txt">${natText}</span>${natModHtml}</span>
            </div>
          </div>
        </div>

        <div class="card-moves-col">
          ${[0, 1, 2, 3].map(mIdx => {
            const mvId = slot.moves[mIdx];
            if (!mvId) return `<div class="move-row"><span class="mv-name" style="opacity:0.4;">-</span></div>`;
            const mv = D.moves[mvId] || D.moves[LOOKUP.moves[toEnKey(mvId)]] || { name: mvId, ko: mvId, ja: mvId, type: 'Normal', cat: 'Status', bp: 0 };
            const ti = TYPE_INFO[mv.type] || TYPE_INFO.Normal;
            const catLabel = isJa
              ? (mv.cat === 'Physical' ? '物理' : (mv.cat === 'Special' ? '特殊' : '変化'))
              : (isEn ? mv.cat.slice(0, 3) : (mv.cat === 'Physical' ? '물리' : (mv.cat === 'Special' ? '특수' : '변화')));
            const typeBadgeTxt = isEn ? ti.en.slice(0, 3).toUpperCase() : (isJa ? ti.ja : ti.ko);
            const mvDisplay = lang === 'ko-ja' && mv.ja
              ? `${mv.ko} <span style="font-size:0.72em;font-weight:700;opacity:0.85;">${mv.ja}</span>`
              : (lang === 'both' && mv.name
                ? `${mv.ko} <span style="font-size:0.68em;font-weight:700;opacity:0.85;">${mv.name}</span>`
                : pickText(mv));
            return `
              <div class="move-row">
                <div class="mv-left">
                  <span class="mv-type-sq" style="${getTypeContrastStyleFromHex(ti.color)}">${typeBadgeTxt}</span>
                  <span class="mv-name">${mvDisplay}</span>
                </div>
                <div class="mv-right">
                  <span class="mv-cat">${catLabel}</span>
                </div>
              </div>`;
          }).join('')}
        </div>
      </div>

      <div class="card-stats-footer">
        <div class="stats-6cols">
          ${STAT_KEYS.map(k => {
            const rVal = realStats[k];
            const sVal = Number(slot.sp[k] || 0);
            const mod = nat.plus === k ? 'up' : (nat.minus === k ? 'down' : '');
            const arrow = nat.plus === k ? '▲' : (nat.minus === k ? '▼' : '');
            const lbl = isJa ? STAT_LABELS[k].ja : (isEn ? STAT_LABELS[k].en : STAT_LABELS[k].ko);
            return `
              <div class="stat-box ${sVal > 0 ? 'invested' : ''}">
                <span class="st-lbl ${mod}">${lbl}${arrow}</span>
                <span class="st-num ${mod}">${rVal}</span>
                <span class="st-sp-pill">${sVal > 0 ? `+${sVal}` : '0'}</span>
              </div>`;
          }).join('')}
        </div>
      </div>
    `;
    gridEl.appendChild(card);
  });

  fitStageToViewport();
  requestAnimationFrame(fitStageToViewport);
  if (prevWinScrollY > 0 || prevWinScrollX > 0) {
    window.scrollTo(prevWinScrollX, prevWinScrollY);
  }
  if (typeof updateAzTopBadge === 'function') updateAzTopBadge();
  if (activeMainView === 'analyzer' && typeof renderAnalyzer === 'function') renderAnalyzer();
  if (!skipSave) saveStateToStorage(saveOpts);
}

// Fast lightweight banner-only update when typing Title / Subtitle (avoids rebuilding all 6 cards on every keystroke)
let bannerFitRaf = 0;
function fitSheetBannerTextsOnly() {
  const viewTitle = document.getElementById('viewTitle');
  const viewSubtitle = document.getElementById('viewSubtitle');
  if (viewTitle) viewTitle.style.fontSize = '';
  if (viewSubtitle) viewSubtitle.style.fontSize = '';
  [viewTitle, viewSubtitle].forEach(el => {
    if (!el) return;
    const availW = el.clientWidth;
    if (availW <= 0) return;
    let curW = el.scrollWidth;
    if (curW <= availW) return;
    let size = parseFloat(window.getComputedStyle(el).fontSize) || 33;
    if (curW - availW > 10 && size > 15) {
      size = Math.max(14, Math.floor(size * (availW / curW) * 2) / 2);
      el.style.fontSize = `${size}px`;
      curW = el.scrollWidth;
    }
    while (el.scrollWidth > availW && size > 14) {
      size -= 0.5;
      el.style.fontSize = `${size}px`;
    }
  });
}

function scheduleBannerFit() {
  if (activeMainView === 'sheet' && !bannerFitRaf) {
    bannerFitRaf = requestAnimationFrame(() => {
      bannerFitRaf = 0;
      fitSheetBannerTextsOnly();
    });
  }
}

function onSheetBannerMetaInput() {
  const titleEl = document.getElementById('metaTitle');
  const subEl = document.getElementById('metaSubtitle');
  const viewTitle = document.getElementById('viewTitle');
  const viewSub = document.getElementById('viewSubtitle');
  if (viewTitle && titleEl && document.activeElement !== viewTitle) viewTitle.textContent = titleEl.value;
  if (viewSub && subEl && document.activeElement !== viewSub) viewSub.textContent = subEl.value;
  scheduleBannerFit();
  saveStateToStorage({ debounce: true });
}

function initInlineBannerEditors() {
  const pairs = [
    { viewId: 'viewTitle', inputId: 'metaTitle' },
    { viewId: 'viewSubtitle', inputId: 'metaSubtitle' }
  ];
  pairs.forEach(({ viewId, inputId }) => {
    const viewEl = document.getElementById(viewId);
    const inputEl = document.getElementById(inputId);
    if (!viewEl || !inputEl || viewEl.dataset.inlineBound === '1') return;
    viewEl.dataset.inlineBound = '1';
    let isComposing = false;

    const syncFromInline = (normalizeDom) => {
      const clean = (viewEl.textContent || '').replace(/[\r\n]+/g, ' ');
      if (!clean && !isComposing && viewEl.childNodes.length > 0) {
        viewEl.innerHTML = '';
      } else if (normalizeDom) {
        const trimmed = clean.trim();
        if (viewEl.textContent !== trimmed) viewEl.textContent = trimmed;
        if (inputEl.value !== trimmed) inputEl.value = trimmed;
        scheduleBannerFit();
        saveStateToStorage();
        return;
      }
      if (inputEl.value !== clean) inputEl.value = clean;
      scheduleBannerFit();
      saveStateToStorage({ debounce: true });
    };

    viewEl.addEventListener('compositionstart', () => {
      isComposing = true;
    });
    viewEl.addEventListener('compositionend', () => {
      isComposing = false;
      syncFromInline(false);
    });
    viewEl.addEventListener('input', () => {
      syncFromInline(false);
    });
    viewEl.addEventListener('keydown', (e) => {
      if (e.isComposing || isComposing) return;
      if (e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        viewEl.blur();
      }
    });
    viewEl.addEventListener('paste', (e) => {
      e.preventDefault();
      const pasted = ((e.clipboardData || window.clipboardData)?.getData('text/plain') || '').replace(/[\r\n]+/g, ' ');
      if (document.queryCommandSupported && document.queryCommandSupported('insertText')) {
        document.execCommand('insertText', false, pasted);
      } else {
        const sel = window.getSelection();
        if (sel && sel.rangeCount) {
          sel.deleteFromDocument();
          sel.getRangeAt(0).insertNode(document.createTextNode(pasted));
          sel.collapseToEnd();
        }
        syncFromInline(false);
      }
    });
    viewEl.addEventListener('blur', () => {
      isComposing = false;
      syncFromInline(true);
    });
  });
}

// Automatically shrinks font-size of long names/items/abilities/moves so nothing is ever truncated (...) or clipped
function autoFitSheetTexts() {
  const sheet = document.getElementById('sheet16x9');
  const stageVp = document.getElementById('stageViewport');
  if (!sheet || (stageVp && stageVp.hidden && !isSavingImage)) return;

  // Batch-clear inline overrides once before measuring to prevent interleaved write-read layout thrashing
  const viewTitle = document.getElementById('viewTitle');
  const viewSubtitle = document.getElementById('viewSubtitle');
  if (viewTitle) viewTitle.style.fontSize = '';
  if (viewSubtitle) viewSubtitle.style.fontSize = '';
  sheet.querySelectorAll('.p-name, .p-sub-en, .ib-val-txt, .nat-mod-inline, .mv-name, .st-lbl').forEach(el => {
    el.style.fontSize = '';
  });

  // 0. Fit Banner Title & Subtitle
  fitSheetBannerTextsOnly();

  // 1. Fit Pokemon Name (+ Gender + Sub-name) inside .name-group
  sheet.querySelectorAll('.name-group').forEach(group => {
    const pName = group.querySelector('.p-name');
    const pSub = group.querySelector('.p-sub-en');
    if (!pName) return;

    const availW = group.clientWidth - 6;
    if (availW <= 0) return;

    const children = Array.from(group.children);
    const gapSum = Math.max(0, children.length - 1) * 6;
    const calcTotalW = () => children.reduce((acc, ch) => acc + ch.offsetWidth, 0) + gapSum;

    const initialW = calcTotalW();
    if (initialW <= availW) return;

    let size = parseFloat(window.getComputedStyle(pName).fontSize) || 35;
    let subSize = pSub ? (parseFloat(window.getComputedStyle(pSub).fontSize) || 17) : 0;
    if (initialW - availW > 12 && size > 15) {
      const jumped = Math.max(13, Math.floor(size * (availW / initialW) * 2) / 2);
      const stepDelta = Math.max(0, (size - jumped) * 0.5);
      size = jumped;
      pName.style.fontSize = `${size}px`;
      if (pSub && subSize > 11) {
        subSize = Math.max(11, subSize - stepDelta);
        pSub.style.fontSize = `${subSize}px`;
      }
    }
    while (calcTotalW() > availW && size > 13) {
      size -= 0.5;
      pName.style.fontSize = `${size}px`;
      if (pSub && subSize > 11) {
        subSize = Math.max(11, subSize - 0.25);
        pSub.style.fontSize = `${subSize}px`;
      }
    }
  });

  // 2. Fit Ability, Item, and Nature inside .ib-val
  sheet.querySelectorAll('.ib-val').forEach(ibVal => {
    const txtEl = ibVal.querySelector('.ib-val-txt');
    const modEl = ibVal.querySelector('.nat-mod-inline');
    if (!txtEl) return;

    const availW = ibVal.clientWidth - 6;
    if (availW <= 0) return;

    const children = Array.from(ibVal.children);
    const gapSum = Math.max(0, children.length - 1) * 5;
    const calcTotalW = () => children.reduce((acc, ch) => {
      if (ch.classList.contains('item-icon')) return acc + (ch.offsetWidth || 36);
      return acc + ch.offsetWidth;
    }, 0) + gapSum;

    const initialW = calcTotalW();
    if (initialW <= availW) return;

    let size = parseFloat(window.getComputedStyle(txtEl).fontSize) || 24;
    let modSize = modEl ? (parseFloat(window.getComputedStyle(modEl).fontSize) || 15.5) : 0;
    if (initialW - availW > 10 && size > 14) {
      size = Math.max(12, Math.floor(size * (availW / initialW) * 2) / 2);
      txtEl.style.fontSize = `${size}px`;
    }
    while (calcTotalW() > availW && size > 12) {
      size -= 0.5;
      txtEl.style.fontSize = `${size}px`;
      if (modEl && size < 18 && modSize > 11) {
        modSize = Math.max(11, modSize - 0.25);
        modEl.style.fontSize = `${modSize}px`;
      }
    }
  });

  // 3. Fit Move Names inside .mv-left
  sheet.querySelectorAll('.mv-left').forEach(mvLeft => {
    const mvName = mvLeft.querySelector('.mv-name');
    const mvType = mvLeft.querySelector('.mv-type-sq');
    if (!mvName) return;

    const availW = mvLeft.clientWidth - 6;
    if (availW <= 0) return;

    const typeW = mvType ? mvType.offsetWidth + 7 : 0;
    const calcTotalW = () => typeW + mvName.offsetWidth;
    const initialW = calcTotalW();
    if (initialW <= availW) return;

    let size = parseFloat(window.getComputedStyle(mvName).fontSize) || 26;
    if (initialW - availW > 12 && size > 14) {
      const targetTextW = Math.max(24, availW - typeW);
      size = Math.max(12, Math.floor(size * (targetTextW / Math.max(1, mvName.offsetWidth)) * 2) / 2);
      mvName.style.fontSize = `${size}px`;
    }
    while (calcTotalW() > availW && size > 12) {
      size -= 0.5;
      mvName.style.fontSize = `${size}px`;
    }
  });

  // 4. Fit Stat Labels inside .stat-box
  sheet.querySelectorAll('.stat-box').forEach(box => {
    const lbl = box.querySelector('.st-lbl');
    if (!lbl) return;
    const availW = box.clientWidth - 6;
    if (availW <= 0) return;
    if (lbl.offsetWidth <= availW) return;
    let size = parseFloat(window.getComputedStyle(lbl).fontSize) || 17.5;
    while (lbl.offsetWidth > availW && size > 11) {
      size -= 0.5;
      lbl.style.fontSize = `${size}px`;
    }
  });
}

function toggleCardMega(idx, ev) {
  ev.stopPropagation();
  currentParty[idx].showMega = !currentParty[idx].showMega;
  if (typeof azState !== 'undefined') azState.megaOverride = 'auto';
  renderSheet();
}

function updateGlobalSettings() {
  const showMega = document.getElementById('megaModeSelect').value === 'auto';
  currentParty.forEach(s => { s.showMega = showMega; });
  if (typeof azState !== 'undefined') azState.megaOverride = 'auto';
  renderSheet();
}

function fitStageToViewport(force = false) {
  if (isSavingImage && !force) return;
  const vp = document.getElementById('stageViewport');
  const sc = document.getElementById('stageScaler');
  const sheet = document.getElementById('sheet16x9');
  if (!vp || !sc || !sheet) return;

  const isPresentation = document.body.classList.contains('presentation-mode');
  const isMobileEdit = window.innerWidth <= 768 && !isPresentation;

  document.body.classList.toggle('mobile-edit-flow', isMobileEdit);
  sheet.classList.toggle('mobile-card-flow', isMobileEdit);

  if (isMobileEdit) {
    sheet.classList.remove('is-wide-edit');
    sc.style.width = '';
    sc.style.height = '';
    sc.style.transform = '';
    sheet.style.width = '';
    sheet.style.height = '';
    autoFitSheetTexts();
    return;
  }

  const vpW = vp.clientWidth;
  const vpH = vp.clientHeight;
  if (vpW <= 0 || vpH <= 0) return;

  const sheetH = 1080;
  let sheetW = 1920;
  let scale;

  // In edit view, expand the sheet horizontally to fill the full browser workspace width
  // and scale internal elements up to the full workspace height.
  // When saving an image, download16x9Image() locks the sheet to strict 16:9 (1920x1080).
  if ((vpW / vpH) > (1920 / 1080)) {
    scale = vpH / sheetH;
    sheetW = Math.max(1920, Math.round(vpW / scale));
  } else {
    scale = Math.min(vpW / 1920, vpH / 1080);
  }

  sheet.classList.toggle('is-wide-edit', sheetW > 1960);
  sc.style.width = `${sheetW}px`;
  sc.style.height = `${sheetH}px`;
  sheet.style.width = `${sheetW}px`;
  sheet.style.height = `${sheetH}px`;
  sc.style.transform = `translate(-50%, -50%) scale(${scale})`;
  autoFitSheetTexts();
}

function togglePresentationMode() {
  const entering = !document.body.classList.contains('presentation-mode');
  if (entering && activeMainView !== 'sheet') {
    setMainView('sheet', { skipSave: true });
  }
  document.body.classList.toggle('presentation-mode');
  setTimeout(fitStageToViewport, 20);
}

function toggleMobileSubbar() {
  document.body.classList.toggle('mobile-subbar-open');
  updateMobileSubbarToggleLabel();
  setTimeout(fitStageToViewport, 30);
}

// Bakes Pokemon sprite drop-shadow and aspect-ratio containment onto an offscreen canvas
// so html2canvas renders crisp shadows and never clips tall sprites
async function inlineImagesForCapture(rootEl) {
  const imgs = Array.from(rootEl.querySelectorAll('img.poke-img'));
  const restoreCallbacks = [];

  await Promise.all(imgs.map(async (img) => {
    const origSrc = img.getAttribute('src') || '';
    const origFilter = img.style.filter;
    if (!origSrc) return;

    try {
      // Fast path 1: Already pre-baked in bakedSpriteCache when sprite loaded on screen (0ms)
      let bakedUrl = bakedSpriteCache.get(origSrc);

      // Fast path 2: Sprite is already loaded in DOM with crossorigin="anonymous" (~1ms, 0 network requests)
      if (!bakedUrl && img.complete && img.naturalWidth > 0) {
        try {
          bakedUrl = bakeBitmapWithShadow(img);
          setBoundedMap(bakedSpriteCache, origSrc, bakedUrl, BAKED_SPRITE_CACHE_MAX);
        } catch (_) {}
      }

      // Fallback path: Image still loading or requires CORS fetch
      if (!bakedUrl && !origSrc.startsWith('data:')) {
        const res = await fetchWithTimeout(origSrc, { mode: 'cors' }, 8000);
        if (res.ok) {
          const blob = await res.blob();
          const blobUrl = URL.createObjectURL(blob);
          const sourceBitmap = await new Promise((resolve) => {
            const tempImg = new Image();
            tempImg.onload = () => { URL.revokeObjectURL(blobUrl); resolve(tempImg); };
            tempImg.onerror = () => { URL.revokeObjectURL(blobUrl); resolve(null); };
            tempImg.src = blobUrl;
          });
          if (sourceBitmap && sourceBitmap.naturalWidth > 0) {
            bakedUrl = bakeBitmapWithShadow(sourceBitmap);
            setBoundedMap(bakedSpriteCache, origSrc, bakedUrl, BAKED_SPRITE_CACHE_MAX);
          }
        }
      }

      if (bakedUrl) {
        img.src = bakedUrl;
        img.style.filter = 'none';
        restoreCallbacks.push(() => {
          img.src = origSrc;
          img.style.filter = origFilter;
        });
      }
    } catch (_) {}
  }));

  return () => restoreCallbacks.forEach(fn => fn());
}

function traceRoundRect(ctx, x, y, w, h, r) {
  const cr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, cr);
    return;
  }
  ctx.moveTo(x + cr, y);
  ctx.lineTo(x + w - cr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + cr);
  ctx.lineTo(x + w, y + h - cr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - cr, y + h);
  ctx.lineTo(x + cr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - cr);
  ctx.lineTo(x, y + cr);
  ctx.quadraticCurveTo(x, y, x + cr, y);
  ctx.closePath();
}

function drawRoundedBox(ctx, x, y, w, h, r, fill, stroke, lineW) {
  if (w <= 0 || h <= 0) return;
  traceRoundRect(ctx, x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke && lineW > 0) {
    ctx.lineWidth = lineW;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

async function waitForVisibleSprites(sheet, timeoutMs = 1500) {
  const imgs = Array.from(sheet.querySelectorAll('img.poke-img'));
  const pending = imgs.filter(img => img.getAttribute('src') && !img.complete);
  if (!pending.length) return;
  await Promise.race([
    Promise.all(pending.map(img => new Promise(resolve => {
      const done = () => { img.removeEventListener('load', done); img.removeEventListener('error', done); resolve(); };
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    }))),
    new Promise(resolve => setTimeout(resolve, timeoutMs)),
  ]);
}

// Hardware-accelerated native Canvas 2D renderer using exact computed 1920x1080 DOM coordinates
function renderSheetToCanvasNative(sheet, scale = 1.5) {
  const W = 1920;
  const H = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);

  const bodyCs = getComputedStyle(document.body);
  const token = (name) => bodyCs.getPropertyValue(name).trim();
  const bg1 = token('--canvas-bg');
  const bg2 = token('--canvas-bg-2');
  const patCol = token('--canvas-pattern');

  // Diagonal 115deg two-tone canvas backdrop
  const angleRad = (115 - 90) * Math.PI / 180;
  const dx = Math.cos(angleRad);
  const dy = Math.sin(angleRad);
  const cx = W / 2;
  const cy = H / 2;
  const span = Math.abs(W * dx) + Math.abs(H * dy);
  const bgGrad = ctx.createLinearGradient(cx - dx * span / 2, cy - dy * span / 2, cx + dx * span / 2, cy + dy * span / 2);
  bgGrad.addColorStop(0, bg1);
  bgGrad.addColorStop(0.62, bg1);
  bgGrad.addColorStop(0.621, bg2);
  bgGrad.addColorStop(1, bg2);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Repeating 96x166 geometric lattice overlay
  if (patCol) {
    const tile = document.createElement('canvas');
    tile.width = 96;
    tile.height = 166;
    const tctx = tile.getContext('2d');
    tctx.fillStyle = patCol;
    tctx.beginPath();
    tctx.moveTo(0, 0); tctx.lineTo(96, 0); tctx.lineTo(48, 83); tctx.closePath();
    tctx.fill();
    tctx.beginPath();
    tctx.moveTo(0, 166); tctx.lineTo(96, 166); tctx.lineTo(48, 83); tctx.closePath();
    tctx.fill();
    const pattern = ctx.createPattern(tile, 'repeat');
    if (pattern) {
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
  }

  const sheetRect = sheet.getBoundingClientRect();
  const rel = (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left - sheetRect.left, y: r.top - sheetRect.top, w: r.width, h: r.height };
  };
  const rad = (cs) => parseFloat(cs.borderTopLeftRadius) || 0;

  function fillCssGradientOrColor(x, y, w, h, radius, cs) {
    const bgImg = cs.backgroundImage;
    if (bgImg && bgImg.startsWith('linear-gradient')) {
      const cols = bgImg.match(/rgba?\([^)]+\)|#[0-9a-fA-F]{3,8}/g);
      if (cols && cols.length >= 2) {
        const lg = ctx.createLinearGradient(x, y, x, y + h);
        lg.addColorStop(0, cols[0]);
        lg.addColorStop(1, cols[cols.length - 1]);
        drawRoundedBox(ctx, x, y, w, h, radius, lg, cs.borderTopColor, parseFloat(cs.borderTopWidth) || 0);
        return;
      }
    }
    drawRoundedBox(ctx, x, y, w, h, radius, cs.backgroundColor, cs.borderTopColor, parseFloat(cs.borderTopWidth) || 0);
  }

  const range = document.createRange();
  const hasLetterSpacing = 'letterSpacing' in ctx;
  function drawTextNodes(rootEl, shadowCol = null, shadowBlur = 0, shadowOffY = 0) {
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const raw = node.nodeValue;
      if (!raw || !raw.trim()) continue;
      const parent = node.parentElement;
      if (!parent) continue;
      const cs = getComputedStyle(parent);
      if (cs.visibility === 'hidden' || cs.display === 'none') continue;
      range.selectNodeContents(node);
      const rects = range.getClientRects();
      if (!rects.length) continue;
      const r = rects[0];
      const tx = r.left - sheetRect.left;
      const ty = r.top - sheetRect.top + r.height / 2;
      ctx.save();
      ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      if (hasLetterSpacing && cs.letterSpacing && cs.letterSpacing !== 'normal') {
        ctx.letterSpacing = cs.letterSpacing;
      }
      ctx.fillStyle = cs.color;
      ctx.globalAlpha = parseFloat(cs.opacity || 1);
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      if (shadowCol) {
        ctx.shadowColor = shadowCol;
        ctx.shadowBlur = shadowBlur;
        ctx.shadowOffsetY = shadowOffY;
      }
      ctx.fillText(raw.trim(), tx, ty);
      ctx.restore();
    }
  }

  // Banner
  const bannerBar = sheet.querySelector('.banner-bar');
  if (bannerBar && !sheet.classList.contains('hide-banner')) {
    const br = rel(bannerBar);
    const bcs = getComputedStyle(bannerBar);
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;
    drawRoundedBox(ctx, br.x, br.y, br.w, br.h, rad(bcs), bcs.backgroundColor, bcs.borderTopColor, parseFloat(bcs.borderTopWidth) || 0);
    ctx.restore();

    ctx.save();
    traceRoundRect(ctx, br.x, br.y, br.w, br.h, rad(bcs));
    ctx.clip();
    const div = bannerBar.querySelector('.banner-center-divider');
    if (div) {
      const dr = rel(div);
      const cxD = dr.x + dr.w / 2;
      const cyD = dr.y + dr.h / 2;
      ctx.save();
      ctx.translate(cxD, cyD);
      ctx.transform(1, 0, Math.tan(-18 * Math.PI / 180), 1, 0, 0);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.fillRect(-28, -30, 56, 60);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-28, -30); ctx.lineTo(-28, 30);
      ctx.moveTo(28, -30); ctx.lineTo(28, 30);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(cxD, cyD);
      ctx.beginPath(); ctx.arc(0, 0, 14, Math.PI, 0); ctx.closePath(); ctx.fillStyle = '#EF4444'; ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI); ctx.closePath(); ctx.fillStyle = '#F8FAFC'; ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-14, -1.2, 28, 2.4);
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fillStyle = '#FFFFFF'; ctx.fill();
      ctx.strokeStyle = '#1E293B'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.restore();
    }
    const bTitle = bannerBar.querySelector('.banner-title');
    const bSub = bannerBar.querySelector('.banner-sub');
    if (bTitle) drawTextNodes(bTitle, 'rgba(0, 0, 0, 0.35)', 4, 2);
    if (bSub) drawTextNodes(bSub, 'rgba(0, 0, 0, 0.35)', 4, 2);
    ctx.restore();
  }

  // Cards
  sheet.querySelectorAll('.poke-card').forEach(card => {
    const cr = rel(card);
    const ccs = getComputedStyle(card);
    const cardRadius = rad(ccs);
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 8;
    fillCssGradientOrColor(cr.x, cr.y, cr.w, cr.h, cardRadius, ccs);
    ctx.restore();

    ctx.save();
    traceRoundRect(ctx, cr.x, cr.y, cr.w, cr.h, cardRadius);
    ctx.clip();

    const wm = card.querySelector('.card-watermark');
    if (wm) drawTextNodes(wm);

    const tb = card.querySelector('.card-topbar');
    if (tb) {
      const tbr = rel(tb);
      const tbcs = getComputedStyle(tb);
      ctx.fillStyle = tbcs.backgroundColor;
      ctx.fillRect(tbr.x, tbr.y, tbr.w, tbr.h);
      ctx.fillStyle = tbcs.borderBottomColor;
      ctx.fillRect(tbr.x, tbr.y + tbr.h - 1.5, tbr.w, 1.5);
    }

    const leftCol = card.querySelector('.card-left-col');
    if (leftCol) {
      const lr = rel(leftCol);
      const lcs = getComputedStyle(leftCol);
      ctx.fillStyle = lcs.borderRightColor;
      ctx.fillRect(lr.x + lr.w - 1.5, lr.y, 1.5, lr.h);
    }

    const footer = card.querySelector('.card-stats-footer');
    const showFooter = footer && getComputedStyle(footer).display !== 'none';
    if (showFooter) {
      const fr = rel(footer);
      const fcs = getComputedStyle(footer);
      ctx.fillStyle = fcs.backgroundColor;
      ctx.fillRect(fr.x, fr.y, fr.w, fr.h);
      ctx.fillStyle = fcs.borderTopColor;
      ctx.fillRect(fr.x, fr.y, fr.w, 2);
    }

    card.querySelectorAll('.gender-circle, .mega-btn, .type-chip').forEach(el => {
      const er = rel(el);
      const ecs = getComputedStyle(el);
      drawRoundedBox(ctx, er.x, er.y, er.w, er.h, rad(ecs), ecs.backgroundColor, ecs.borderTopColor, parseFloat(ecs.borderTopWidth) || 0);
      drawTextNodes(el, 'rgba(0, 0, 0, 0.45)', 3, 1);
    });
    if (tb) {
      const pName = tb.querySelector('.p-name');
      const pSub = tb.querySelector('.p-sub-en');
      if (pName) drawTextNodes(pName, 'rgba(0, 0, 0, 0.45)', 4, 2);
      if (pSub) drawTextNodes(pSub);
    }

    card.querySelectorAll('.info-block').forEach(ib => {
      const ibr = rel(ib);
      const ibcs = getComputedStyle(ib);
      drawRoundedBox(ctx, ibr.x, ibr.y, ibr.w, ibr.h, rad(ibcs), ibcs.backgroundColor, ibcs.borderTopColor, parseFloat(ibcs.borderTopWidth) || 0);
    });
    card.querySelectorAll('.ib-tag, .nat-mod-inline').forEach(el => {
      const er = rel(el);
      const ecs = getComputedStyle(el);
      drawRoundedBox(ctx, er.x, er.y, er.w, er.h, rad(ecs), ecs.backgroundColor, null, 0);
      drawTextNodes(el);
    });
    card.querySelectorAll('.ib-val').forEach(el => {
      const txt = el.querySelector('.ib-val-txt');
      if (txt) drawTextNodes(txt, 'rgba(0, 0, 0, 0.38)', 4, 2);
      const icon = el.querySelector('img.item-icon');
      if (icon && icon.complete && icon.naturalWidth > 0) {
        const ir = rel(icon);
        ctx.drawImage(icon, ir.x, ir.y, ir.w, ir.h);
      }
    });

    card.querySelectorAll('.move-row').forEach(mr => {
      const mrr = rel(mr);
      const mrcs = getComputedStyle(mr);
      if (parseFloat(mrcs.borderBottomWidth) > 0) {
        ctx.fillStyle = mrcs.borderBottomColor;
        ctx.fillRect(mrr.x, mrr.y + mrr.h - 1.5, mrr.w, 1.5);
      }
      const sq = mr.querySelector('.mv-type-sq');
      if (sq) {
        const sr = rel(sq);
        const scs = getComputedStyle(sq);
        drawRoundedBox(ctx, sr.x, sr.y, sr.w, sr.h, rad(scs), scs.backgroundColor, scs.borderTopColor, parseFloat(scs.borderTopWidth) || 0);
        drawTextNodes(sq, 'rgba(0, 0, 0, 0.45)', 3, 1);
      }
      const mvName = mr.querySelector('.mv-name');
      if (mvName) drawTextNodes(mvName, 'rgba(0, 0, 0, 0.4)', 4, 2);
      const cat = mr.querySelector('.mv-cat');
      if (cat) {
        const catr = rel(cat);
        const catcs = getComputedStyle(cat);
        drawRoundedBox(ctx, catr.x, catr.y, catr.w, catr.h, rad(catcs), catcs.backgroundColor, catcs.borderTopColor, parseFloat(catcs.borderTopWidth) || 0);
        drawTextNodes(cat);
      }
    });

    if (showFooter) {
      footer.querySelectorAll('.stat-box').forEach(sb => {
        const sr = rel(sb);
        const scs = getComputedStyle(sb);
        drawRoundedBox(ctx, sr.x, sr.y, sr.w, sr.h, rad(scs), scs.backgroundColor, scs.borderTopColor, parseFloat(scs.borderTopWidth) || 0);
        const pill = sb.querySelector('.st-sp-pill');
        if (pill) {
          const pr = rel(pill);
          const pcs = getComputedStyle(pill);
          drawRoundedBox(ctx, pr.x, pr.y, pr.w, pr.h, rad(pcs), pcs.backgroundColor, null, 0);
          drawTextNodes(pill);
        }
        const lbl = sb.querySelector('.st-lbl');
        const num = sb.querySelector('.st-num');
        if (lbl) drawTextNodes(lbl);
        if (num) drawTextNodes(num, 'rgba(0, 0, 0, 0.45)', 4, 2);
      });
    }

    const img = card.querySelector('img.poke-img');
    if (img && img.complete && img.naturalWidth > 0) {
      const ir = rel(img);
      const ratio = Math.min(ir.w / img.naturalWidth, ir.h / img.naturalHeight);
      const dw = img.naturalWidth * ratio;
      const dh = img.naturalHeight * ratio;
      const dx = ir.x + (ir.w - dw) / 2;
      const dy = ir.y + (ir.h - dh) / 2;
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 6;
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();
    }

    drawRoundedBox(ctx, cr.x, cr.y, cr.w, cr.h, cardRadius, null, ccs.borderTopColor, parseFloat(ccs.borderTopWidth) || 0);
    ctx.restore();
  });

  return canvas;
}

let html2canvasLoadPromise = null;
function ensureHtml2Canvas(timeoutMs = 10000) {
  if (typeof window.html2canvas === 'function') return Promise.resolve(window.html2canvas);
  if (html2canvasLoadPromise) return html2canvasLoadPromise;
  html2canvasLoadPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    let done = false;
    const finish = (ok, val) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (ok) resolve(val);
      else {
        html2canvasLoadPromise = null;
        try { s.remove(); } catch (_) {}
        reject(val);
      }
    };
    const timer = setTimeout(() => finish(false, new Error('IMAGE_SAVER_TIMEOUT')), timeoutMs);
    s.src = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js';
    s.async = true;
    s.onload = () => {
      if (typeof window.html2canvas === 'function') finish(true, window.html2canvas);
      else finish(false, new Error('IMAGE_SAVER_UNAVAILABLE'));
    };
    s.onerror = () => finish(false, new Error('IMAGE_SAVER_UNAVAILABLE'));
    document.head.appendChild(s);
  });
  return html2canvasLoadPromise;
}

// Fast 16:9 PNG Image Saver (Native Canvas 2D with lazy-loaded html2canvas safety fallback)
async function download16x9Image() {
  if (isSavingImage) return;
  if (document.activeElement && document.activeElement.isContentEditable) {
    document.activeElement.blur();
  }
  isSavingImage = true;

  const saveBtn = document.querySelector('.topbar-right .btn-primary-cta');
  if (saveBtn) {
    if (saveBtn._doneTimer) clearTimeout(saveBtn._doneTimer);
    saveBtn.disabled = true;
    saveBtn.textContent = t('btnGeneratingPng');
  }
  showToast(t('toastPreparingPng'));

  const stageVp = document.getElementById('stageViewport');
  const prevStageHidden = stageVp ? stageVp.hidden : false;
  if (stageVp && prevStageHidden) stageVp.hidden = false;

  const scaler = document.getElementById('stageScaler');
  const sheet = document.getElementById('sheet16x9');
  const prevTransform = scaler.style.transform;
  const prevPos = scaler.style.position;
  const prevLeft = scaler.style.left;
  const prevTop = scaler.style.top;
  const prevZ = scaler.style.zIndex;
  let restoreImgs = null;
  let detachedDatalists = [];
  let layoutRestored = false;

  const restoreLayout = () => {
    if (layoutRestored) return;
    layoutRestored = true;
    if (restoreImgs) restoreImgs();
    detachedDatalists.forEach(({ dl, parent, next }) => parent.insertBefore(dl, next));
    detachedDatalists = [];
    scaler.style.position = prevPos;
    scaler.style.left = prevLeft;
    scaler.style.top = prevTop;
    scaler.style.zIndex = prevZ;
    scaler.style.transform = prevTransform;
    if (stageVp) stageVp.hidden = prevStageHidden;
    fitStageToViewport(true);
  };

  try {
    // Let browser paint immediate button & toast feedback before layout switch
    await new Promise(resolve => requestAnimationFrame(resolve));

    const exportScale = 1.5;

    document.body.classList.remove('mobile-edit-flow');
    sheet.classList.remove('mobile-card-flow');
    sheet.classList.remove('is-wide-edit');

    scaler.style.position = 'fixed';
    scaler.style.left = '0px';
    scaler.style.top = '0px';
    scaler.style.zIndex = '-9999';
    scaler.style.transform = 'none';
    scaler.style.width = '1920px';
    scaler.style.height = '1080px';
    sheet.style.width = '1920px';
    sheet.style.height = '1080px';

    autoFitSheetTexts();

    let blob = null;
    let fallbackCanvas = null;

    if (currentParty.length && !lastErrorMsg) {
      await waitForVisibleSprites(sheet, 1500);
      try {
        const nativeCanvas = renderSheetToCanvasNative(sheet, exportScale);
        restoreLayout();
        blob = await new Promise((resolve, reject) => {
          try {
            nativeCanvas.toBlob(b => (b ? resolve(b) : reject(new Error('empty_blob'))), 'image/png');
          } catch (e) {
            reject(e);
          }
        });
      } catch (_) {
        blob = null;
      }
    }

    if (!blob) {
      const h2c = typeof window.html2canvas === 'function'
        ? window.html2canvas
        : await ensureHtml2Canvas(10000);
      if (typeof h2c !== 'function') {
        throw new Error('IMAGE_SAVER_UNAVAILABLE');
      }
      // Restore 1920x1080 stage cleanly if native path already called restoreLayout()
      if (layoutRestored) {
        layoutRestored = false;
        document.body.classList.remove('mobile-edit-flow');
        sheet.classList.remove('mobile-card-flow');
        sheet.classList.remove('is-wide-edit');
        scaler.style.position = 'fixed';
        scaler.style.left = '0px';
        scaler.style.top = '0px';
        scaler.style.zIndex = '-9999';
        scaler.style.transform = 'none';
        scaler.style.width = '1920px';
        scaler.style.height = '1080px';
        sheet.style.width = '1920px';
        sheet.style.height = '1080px';
        autoFitSheetTexts();
      }
      // Temporarily detach large datalist option lists so html2canvas doesn't clone 3000+ unused nodes
      document.querySelectorAll('datalist').forEach(dl => {
        if (dl.parentNode && dl.childElementCount) {
          detachedDatalists.push({ dl, parent: dl.parentNode, next: dl.nextSibling });
          dl.remove();
        }
      });
      restoreImgs = await inlineImagesForCapture(sheet);
      fallbackCanvas = await h2c(sheet, {
        width: 1920,
        height: 1080,
        windowWidth: 1920,
        windowHeight: 1080,
        x: 0,
        y: 0,
        scrollX: 0,
        scrollY: 0,
        scale: exportScale,
        logging: false,
        imageTimeout: 4000,
        useCORS: true,
        allowTaint: false,
        backgroundColor: null,
        ignoreElements: (el) => {
          if (!el || !el.tagName) return false;
          if (el.tagName === 'DATALIST' || el.tagName === 'SCRIPT') return true;
          const cl = el.classList;
          return Boolean(cl && (cl.contains('topbar') || cl.contains('subbar') || cl.contains('modal-backdrop') || cl.contains('toast') || cl.contains('exit-fs-btn')));
        },
        onclone: (clonedDoc) => {
          const clonedSheet = clonedDoc.getElementById('sheet16x9');
          if (!clonedSheet) return;
          clonedSheet.querySelectorAll('.type-chip, .mv-type-sq, .mega-btn, .gender-circle, .ib-tag, .nat-mod-inline, .mv-cat, .st-sp-pill').forEach(el => {
            el.innerHTML = `<span class="h2c-badge-txt">${el.innerHTML}</span>`;
          });
          const fixStyle = clonedDoc.createElement('style');
          fixStyle.textContent = `
            .banner-title { position: relative !important; top: -6px !important; }
            .banner-sub { position: relative !important; top: -6px !important; }
            .p-name { position: relative !important; top: -6px !important; }
            .p-sub-en { position: relative !important; top: -3px !important; }
            .ib-val-txt { position: relative !important; top: -4.5px !important; }
            .mv-name { position: relative !important; top: -5px !important; }
            .st-lbl { position: relative !important; top: -3px !important; }
            .st-num { position: relative !important; top: -3.5px !important; }
            .h2c-badge-txt { position: relative !important; top: -3px !important; display: inline-flex !important; align-items: center !important; gap: 3px !important; }
          `;
          clonedDoc.head.appendChild(fixStyle);
        }
      });
      restoreLayout();
      blob = await new Promise(resolve => fallbackCanvas.toBlob(resolve, 'image/png'));
    }

    const titleSlug = (document.getElementById('metaTitle').value || t('pngDefaultSlug')).replace(/[\\/:*?"<>|]/g, '_');
    const link = document.createElement('a');
    link.download = `${titleSlug}_16x9.png`;
    link.style.display = 'none';
    let downloadStarted = false;
    if (blob) {
      const blobUrl = URL.createObjectURL(blob);
      link.href = blobUrl;
      document.body.appendChild(link);
      link.click();
      link.remove();
      downloadStarted = true;
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    } else if (fallbackCanvas) {
      link.href = fallbackCanvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      link.remove();
      downloadStarted = true;
    }
    showToast(t('toastPngStarted'), 4500);
    if (saveBtn && downloadStarted) {
      saveBtn.textContent = t('btnDownloadStarted');
      saveBtn._doneTimer = setTimeout(() => {
        saveBtn.textContent = t('btnSavePng');
      }, 1600);
    }
  } catch (err) {
    showToast(t('toastPngError'), 3500);
    if (saveBtn) saveBtn.textContent = t('btnSavePng');
  } finally {
    restoreLayout();
    isSavingImage = false;
    if (saveBtn) {
      saveBtn.disabled = false;
      if (saveBtn.textContent === t('btnGeneratingPng')) {
        saveBtn.textContent = t('btnSavePng');
      }
    }
  }
}

function openPasteModal() {
  document.getElementById('pasteInput').value = exportToShowdownPaste(currentParty);
  document.getElementById('pasteModal').classList.add('open');
}
function closePasteModal() { document.getElementById('pasteModal').classList.remove('open'); }

function handleTxtFileUpload(ev) {
  const file = ev.target.files && ev.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    document.getElementById('pasteInput').value = String(e.target.result || '');
    document.getElementById('metaTitle').value = file.name.replace(/\.txt$/i, '');
  };
  reader.readAsText(file, 'utf-8');
}

function applyPasteInput() {
  const raw = document.getElementById('pasteInput').value.trim();
  if (!raw) {
    currentParty = [];
    lastErrorMsg = '';
    lastErrorKey = '';
    closePasteModal();
    renderSheet();
    return;
  }
  const res = parseShowdownPaste(raw, document.getElementById('megaModeSelect').value === 'auto');
  if (!res.party.length) {
    lastErrorKey = 'errInvalidPaste';
    lastErrorMsg = t('errInvalidPaste');
    closePasteModal();
    renderSheet();
    return;
  }
  lastErrorKey = '';
  lastErrorMsg = '';
  currentParty = res.party;
  closePasteModal();
  renderSheet();
  showToast(res.convertedFrom252 ? t('toastConverted252') : t('toastPartyApplied', { count: res.party.length }));
}

function copyShowdownExport() {
  navigator.clipboard.writeText(exportToShowdownPaste(currentParty)).then(() => showToast(t('toastCopied')));
}

function utf8ToBase64Url(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUtf8(b64) {
  let s = b64.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  const bin = atob(s);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function encodePartyShareHash() {
  const payload = {
    v: 1,
    m: battleMode === 'singles' ? 's' : 'd',
    w: activeMainView === 'analyzer' ? 'az' : 'sh',
    t: (document.getElementById('metaTitle')?.value || '').trim(),
    s: (document.getElementById('metaSubtitle')?.value || '').trim(),
    p: exportToShowdownPaste(currentParty),
    mg: currentParty.map(sl => (sl && sl.showMega === false) ? 0 : 1)
  };
  return '#t=v1.' + utf8ToBase64Url(JSON.stringify(payload));
}

function tryLoadPartyFromHash() {
  try {
    const hash = window.location.hash || '';
    const match = hash.match(/#t=v1\.([A-Za-z0-9_-]+)/);
    if (!match) return false;
    const payload = JSON.parse(base64UrlToUtf8(match[1]));
    if (!payload || typeof payload.p !== 'string' || !payload.p.trim()) return false;

    const megaAuto = document.getElementById('megaModeSelect')?.value === 'auto';
    const res = parseShowdownPaste(payload.p, megaAuto, { skipEvConversion: true });
    if (!res.party.length) return false;

    if (Array.isArray(payload.mg)) {
      res.party.forEach((sl, idx) => {
        if (payload.mg[idx] === 0) sl.showMega = false;
      });
    }
    currentParty = res.party;
    if (typeof payload.t === 'string' && document.getElementById('metaTitle')) {
      document.getElementById('metaTitle').value = payload.t;
    }
    if (typeof payload.s === 'string' && document.getElementById('metaSubtitle')) {
      document.getElementById('metaSubtitle').value = payload.s;
    }
    battleMode = payload.m === 's' ? 'singles' : 'doubles';
    applyUiTranslations();
    renderSheet();
    setBattleMode(battleMode, { skipSave: true });
    setMainView(payload.w === 'az' ? 'analyzer' : 'sheet', { skipSave: true });
    return true;
  } catch (_) {
    return false;
  }
}

function copyShareUrl() {
  const hash = encodePartyShareHash();
  const base = `${window.location.origin}${window.location.pathname}`;
  const shareUrl = window.location.protocol === 'file:' ? `${window.location.href.split('#')[0]}${hash}` : `${base}${hash}`;
  if (history && history.replaceState) {
    try { history.replaceState(null, '', hash); } catch (_) {}
  }
  navigator.clipboard.writeText(shareUrl).then(() => showToast(t('toastShareUrlCopied')));
}

function formatDatalistOption(v) {
  const pick = window.APP_I18N.pickNameForUi;
  const primary = pick(v);
  if (currentUiLang === 'ja') return `<option value="${primary}">${v.name || ''} · ${v.ko || ''}</option>`;
  if (currentUiLang === 'en') return `<option value="${primary}">${v.ja || ''} · ${v.ko || ''}</option>`;
  return `<option value="${primary}">${v.ja || ''} · ${v.name || ''}</option>`;
}

// Interactive Slot Editor
function initEditorDatalists(force = false) {
  const champCheck = document.getElementById('edChampionsOnlyCheck');
  const champOnly = champCheck ? champCheck.checked : true;
  if (datalistsInitialized && !force && datalistsLang === currentUiLang && datalistsChampOnly === champOnly) return;
  datalistsInitialized = true;
  datalistsLang = currentUiLang;
  datalistsChampOnly = champOnly;

  const db = window.DoublesAnalyzer ? window.DoublesAnalyzer.getCachedDb() : null;
  const dexVals = Object.values(D.dex).filter(v => !champOnly || !db || window.DoublesAnalyzer.isChampionsSpecies(v, db));
  const itemVals = Object.values(D.items).filter(v => !champOnly || !db || !db.items || !db.items[v.id] || db.items[v.id].champions);
  const moveVals = Object.values(D.moves).filter(v => !champOnly || !db || !db.moves || !db.moves[v.id] || db.moves[v.id].champions);

  document.getElementById('speciesDatalist').innerHTML = dexVals.map(formatDatalistOption).join('');
  document.getElementById('itemsDatalist').innerHTML = itemVals.map(formatDatalistOption).join('');
  document.getElementById('abilitiesDatalist').innerHTML = Object.values(D.abilities).map(formatDatalistOption).join('');
  document.getElementById('movesDatalist').innerHTML = moveVals.map(formatDatalistOption).join('');
  const natEl = document.getElementById('edNature');
  const prevNat = natEl.value || 'Serious';
  const statLblKey = currentUiLang === 'ja' ? 'ja' : (currentUiLang === 'en' ? 'en' : 'ko');
  natEl.innerHTML = Object.entries(NATURES).map(([k, v]) => {
    const mod = v.plus ? `+${STAT_LABELS[v.plus][statLblKey]} / -${STAT_LABELS[v.minus][statLblKey]}` : t('natureNeutral');
    if (currentUiLang === 'ja') return `<option value="${k}">${v.ja} (${v.en}) [${mod}]</option>`;
    if (currentUiLang === 'en') return `<option value="${k}">${v.en} [${mod}]</option>`;
    return `<option value="${k}">${v.ko} (${v.ja} / ${v.en}) [${mod}]</option>`;
  }).join('');
  natEl.value = prevNat;
}

function createBlankSlot() {
  return {
    speciesId: 'pikachu',
    gender: '',
    itemId: '',
    abilityId: 'static',
    nature: 'Serious',
    sp: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    moves: ['', '', '', ''],
    showMega: true
  };
}

function setEditorSubTab(tabName) {
  const next = (tabName === 'sp' || tabName === 'ranked') ? tabName : 'basic';
  editorSubTab = next;
  document.querySelectorAll('#edSubTabs .ed-subtab-btn').forEach(btn => {
    const active = btn.dataset.edTab === next;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  document.querySelectorAll('#editorModal .ed-tab-pane').forEach(pane => {
    pane.hidden = pane.dataset.edPane !== next;
  });
}

function renderEditorLiveSummaryCard() {
  const sumEl = document.getElementById('edLiveSummaryCard');
  const slot = currentParty[editingSlotIdx];
  if (!sumEl) return;
  if (!slot) {
    sumEl.innerHTML = '';
    return;
  }
  const pick = window.APP_I18N.pickNameForUi;
  const { baseSp, itemEntry, activeSp, shownAbil } = resolveSlotDisplay(slot);
  const nat = NATURES[slot.nature] || NATURES.Serious;
  const realStats = calcChampionsStats(activeSp.bs, slot.sp, slot.nature, activeSp.id);
  const spSum = STAT_KEYS.reduce((a, k) => a + Number((slot.sp && slot.sp[k]) || 0), 0);
  const typesHtml = (activeSp.types || ['Normal']).map(tp => renderAzTypePill(tp)).join('');
  const statLabels = { hp: 'H', atk: 'A', def: 'B', spa: 'C', spd: 'D', spe: 'S' };
  const statsHtml = STAT_KEYS.map(k => {
    const spVal = Number((slot.sp && slot.sp[k]) || 0);
    const modCls = nat.plus === k ? ' is-up' : (nat.minus === k ? ' is-down' : '');
    return `
      <div class="ed-sum-stat${spVal > 0 ? ' is-invested' : ''}">
        <span class="ed-sum-st-lbl${modCls}">${statLabels[k]}</span>
        <strong class="ed-sum-st-val${modCls}">${realStats[k]}</strong>
        <span class="ed-sum-st-sp">${spVal}</span>
      </div>`;
  }).join('');

  sumEl.innerHTML = `
    <div class="ed-sum-head">
      <img class="ed-sum-sprite" src="${getSpriteUrl(activeSp.sprite)}" onerror="onSpriteError(this,'${activeSp.sprite}','${baseSp.sprite}',${activeSp.num})" alt="${escapeOcrHtml(pick(activeSp))}" />
      <div class="ed-sum-ident">
        <div class="ed-sum-name-row">
          <span class="ed-sum-name">#0${editingSlotIdx + 1} ${escapeOcrHtml(pick(activeSp))}</span>
          <span class="ed-sum-sp-pill">${spSum}/66 SP</span>
        </div>
        <div class="ed-sum-types">${typesHtml}</div>
        <div class="ed-sum-meta">
          <span>${escapeOcrHtml(shownAbil ? pick(shownAbil) : '-')}</span>
          <span>·</span>
          <span>${escapeOcrHtml(itemEntry ? pick(itemEntry) : '-')}</span>
          <span>·</span>
          <span>${escapeOcrHtml(pick(nat))}</span>
        </div>
      </div>
    </div>
    <div class="ed-sum-stats-grid">${statsHtml}</div>`;
}

function openSlotEditor(idx) {
  closeTopMenus();
  if (!currentParty.length) {
    currentParty = [createBlankSlot()];
    renderSheet();
  }
  const safeIdx = Math.max(0, Math.min(currentParty.length - 1, Number(idx) || 0));
  initEditorDatalists();
  editingSlotIdx = safeIdx;
  setEditorSubTab(editorSubTab);
  renderEditorTabs();
  loadSlotIntoEditor(safeIdx);
  document.getElementById('editorModal').classList.add('open');
}
function closeSlotEditor() {
  flushPendingStorageSave();
  document.getElementById('editorModal').classList.remove('open');
}

function addNewEditorSlot() {
  if (currentParty.length >= 6) return;
  currentParty.push(createBlankSlot());
  editingSlotIdx = currentParty.length - 1;
  renderSheet();
  renderEditorTabs();
  loadSlotIntoEditor(editingSlotIdx);
}

function removeCurrentEditorSlot() {
  if (!currentParty.length) return;
  currentParty.splice(editingSlotIdx, 1);
  if (!currentParty.length) {
    closeSlotEditor();
    renderSheet();
    return;
  }
  editingSlotIdx = Math.max(0, Math.min(editingSlotIdx, currentParty.length - 1));
  renderSheet();
  renderEditorTabs();
  loadSlotIntoEditor(editingSlotIdx);
}

function renderEditorTabs() {
  const pick = window.APP_I18N.pickNameForUi;
  document.getElementById('editorSlotTabs').innerHTML = currentParty.map((s, i) => {
    const sp = D.dex[s.speciesId] || D.dex.pikachu;
    return `<button type="button" class="btn ${i === editingSlotIdx ? 'active-chip' : ''}" onclick="openSlotEditor(${i})">#0${i + 1} ${pick(sp)}</button>`;
  }).join('');
  const addBtn = document.getElementById('edAddSlotBtn');
  if (addBtn) addBtn.disabled = currentParty.length >= 6;
}

function updateEditorSlotPreview() {
  if (typeof renderEditorLiveSummaryCard === 'function') renderEditorLiveSummaryCard();
  const slot = currentParty[editingSlotIdx];
  const prevEl = document.getElementById('edSlotDefensePreview');
  const badgeEl = document.getElementById('edChampLegalBadge');
  if (!slot || !window.DoublesAnalyzer) return;

  const db = window.DoublesAnalyzer.getCachedDb();
  const [resolved] = window.DoublesAnalyzer.resolvePartySlots([slot], { includeModifiers: true });
  if (!resolved || resolved.empty) {
    if (prevEl) prevEl.innerHTML = '';
    if (badgeEl) badgeEl.textContent = '';
    return;
  }

  if (badgeEl) {
    if (db) {
      const legal = window.DoublesAnalyzer.isChampionsSpecies(resolved.activeSp, db);
      badgeEl.className = `ed-champ-badge ${legal ? 'legal' : 'nonlegal'}`;
      badgeEl.textContent = t(legal ? 'edChampLegal' : 'edChampNonLegal');
    } else {
      badgeEl.className = 'ed-champ-badge';
      badgeEl.textContent = '';
    }
  }

  if (!prevEl) return;
  const pick = window.APP_I18N.pickNameForUi;
  const weakList = [];
  const resistList = [];
  for (const tp of window.DoublesAnalyzer.ALL_TYPES) {
    const m = resolved.defense[tp].mult;
    if (m >= 1.5) weakList.push({ tp, m });
    else if (m <= 0.5) resistList.push({ tp, m });
  }
  weakList.sort((a, b) => b.m - a.m);
  resistList.sort((a, b) => a.m - b.m);

  const fmtMult = (m) => m === 0 ? '0×' : (m === 0.25 ? '¼×' : (m === 0.5 ? '½×' : `${m}×`));
  const pillHtml = (tp, m) => {
    const ti = TYPE_INFO[tp] || TYPE_INFO.Normal;
    return renderAzTypePill(tp, `${pick(ti)} ${fmtMult(m)}`);
  };

  let megaHtml = '';
  if (resolved.megaDiff) {
    const diffs = resolved.megaDiff.diffs;
    const diffText = diffs.length
      ? diffs.map(d => {
        const ti = TYPE_INFO[d.type] || TYPE_INFO.Normal;
        return `<span class="az-chip info">${pick(ti)} ${fmtMult(d.baseMult)}→${fmtMult(d.megaMult)}</span>`;
      }).join('')
      : `<span class="modal-subhint">${t('megaDiffNone')}</span>`;
    megaHtml = `<div class="ed-prev-chips"><span class="modal-subhint">${t('megaDiffTitle')}:</span> ${diffText}</div>`;
  }

  let seedWarnHtml = '';
  const partyResolved = window.DoublesAnalyzer.resolvePartySlots(currentParty, { includeModifiers: true });
  const seedMiss = typeof window.DoublesAnalyzer.findMissingSeedTerrains === 'function'
    ? window.DoublesAnalyzer.findMissingSeedTerrains(partyResolved).find(m => m.slotIndex === editingSlotIdx)
    : null;
  if (seedMiss) {
    const warnMsg = t('edSeedNoTerrainWarn', {
      item: pick(seedMiss.itemEntry),
      terrain: pick(seedMiss.spec.terrainLabel)
    });
    seedWarnHtml = `
      <div class="az-audit-card sev-warn" id="edSeedTerrainWarn" style="margin-top:4px;">
        <div class="az-audit-card-top">
          <span class="az-audit-badge warn">${escapeOcrHtml(t('azAuditBadgeWarn'))}</span>
          <span class="az-audit-cat">${escapeOcrHtml(t('azAuditCatTerrain'))}</span>
        </div>
        <div class="az-audit-summary">${escapeOcrHtml(warnMsg)}</div>
      </div>`;
  }

  prevEl.innerHTML = `
    <div class="ed-prev-head">
      <span>${t('edSlotPreviewTitle')}</span>
      <span>${(resolved.activeSp.types || []).map(tp => renderAzTypePill(tp)).join(' ')}</span>
    </div>
    <div class="ed-prev-chips">
      <span class="az-chip warn">${t('azColWeak')}</span>
      ${weakList.length ? weakList.map(x => pillHtml(x.tp, x.m)).join('') : '<span class="modal-subhint">-</span>'}
    </div>
    <div class="ed-prev-chips">
      <span class="az-chip good">${t('azColSafe')}</span>
      ${resistList.length ? resistList.map(x => pillHtml(x.tp, x.m)).join('') : '<span class="modal-subhint">-</span>'}
    </div>
    ${megaHtml}
    ${seedWarnHtml}
  `;
}

function loadSlotIntoEditor(idx) {
  const slot = currentParty[idx];
  if (!slot) return;
  const pick = window.APP_I18N.pickNameForUi;
  const sp = D.dex[slot.speciesId] || D.dex.pikachu;
  const it = D.items[slot.itemId];
  const ab = D.abilities[slot.abilityId];

  document.getElementById('edSpecies').value = pick(sp);
  document.getElementById('edGender').value = slot.gender || '';
  document.getElementById('edItem').value = it ? pick(it) : '';
  document.getElementById('edAbility').value = ab ? pick(ab) : slot.abilityId;
  document.getElementById('edNature').value = slot.nature || 'Serious';
  document.getElementById('edForceMegaView').checked = Boolean(slot.showMega);

  for (let m = 0; m < 4; m++) {
    const mv = D.moves[slot.moves[m]];
    document.getElementById(`edMove${m}`).value = mv ? pick(mv) : (slot.moves[m] || '');
  }

  const stones = findDedicatedMegaStones(sp);
  document.getElementById('quickMegaStoneContainer').innerHTML = stones.map(st =>
    `<button type="button" class="btn" style="height:26px;font-size:11.5px;" onclick="equipMegaStone('${st.id}')">${t('equipMega', { name: pick(st) })}</button>`
  ).join('');

  renderEditorRankedItems(idx);
  renderEditorRankedRef(idx);
  renderSpSliders();
  updateEditorSlotPreview();
}

function renderEditorRankedItems(idx = editingSlotIdx) {
  const box = document.getElementById('quickRankedItemsContainer');
  if (!box) return;
  const slot = currentParty[idx];
  const A = window.DoublesAnalyzer;
  if (!slot || !slot.speciesId || !A || typeof A.getRankedHeldItemsForSpecies !== 'function') {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }
  const resolved = typeof resolveSlotDisplay === 'function' ? resolveSlotDisplay(slot) : null;
  const lookupId = (resolved && resolved.activeSp && resolved.activeSp.id) || slot.speciesId;
  const info = A.getRankedHeldItemsForSpecies(lookupId, battleMode, {
    party: currentParty,
    excludeSlotIndex: idx,
    currentItemId: slot.itemId,
    limit: 5
  });
  if (!info || !info.items || !info.items.length) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }
  const pick = window.APP_I18N.pickNameForUi;
  const curId = toEnKey(slot.itemId || '');
  box.hidden = false;
  box.innerHTML = `
    <span class="ed-ranked-items-lbl">${escapeOcrHtml(t('edRankedItemsLabel'))}</span>
    ${info.items.map(x => {
      const isActive = curId && x.itemId === curId;
      const dupSlotsTxt = x.conflictSlotIndices && x.conflictSlotIndices.length
        ? x.conflictSlotIndices.map(si => si + 1).join(', #')
        : '';
      const tip = x.conflictInParty && dupSlotsTxt
        ? t('edRankedItemDupTip', { slots: dupSlotsTxt })
        : `#${x.rank} ${pick(x.itemEntry)}${x.pct ? ` (${x.pct}%)` : ''}`;
      return `
        <button type="button" class="ed-ranked-item-btn${isActive ? ' is-active' : ''}${x.conflictInParty && !isActive ? ' is-dup' : ''}" onclick="equipRankedItem('${escapeOcrHtml(x.itemId)}')" title="${escapeOcrHtml(tip)}">
          <span class="ed-ranked-item-rank">#${x.rank}</span>
          <span>${escapeOcrHtml(pick(x.itemEntry))}</span>
          ${x.pct ? `<span class="ed-ranked-item-pct">${x.pct}%</span>` : ''}
          ${x.conflictInParty && !isActive ? `<span class="ed-ranked-item-dup">${escapeOcrHtml(t('edRankedItemDupBadge'))}</span>` : ''}
        </button>`;
    }).join('')}`;
}

function equipRankedItem(itemId) {
  const it = D.items[itemId];
  if (!it) return;
  document.getElementById('edItem').value = window.APP_I18N.pickNameForUi(it);
  if (it.mega) {
    document.getElementById('edForceMegaView').checked = true;
  }
  saveSlotFromEditor();
  loadSlotIntoEditor(editingSlotIdx);
}

function formatCompactRankedSp(spArr) {
  if (!Array.isArray(spArr) || spArr.length < 6) return '';
  const labels = ['H', 'A', 'B', 'C', 'D', 'S'];
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const v = Number(spArr[i]) || 0;
    if (v > 0) parts.push(`${labels[i]}${v}`);
  }
  return parts.join('/');
}

function buildEntryRankedRefInnerHtml(prof, opts = {}) {
  if (!prof) return '';
  const A = window.DoublesAnalyzer;
  const pick = window.APP_I18N.pickNameForUi;
  const isEditor = opts.mode === 'editor';
  const slotIndex = Number(opts.slotIndex || 0);
  const curAbId = toEnKey(opts.currentBaseAbilId || '');
  const shownAbId = toEnKey(opts.shownAbilId || curAbId);
  const curNature = String(opts.currentNature || '');
  const curMoves = new Set((opts.currentMoveIds || []).map(m => toEnKey(m)).filter(Boolean));
  const partyDexNums = new Set(
    (currentParty || [])
      .filter(s => s && s.speciesId && D.dex[s.speciesId])
      .map(s => Number(D.dex[s.speciesId].num) || 0)
      .filter(n => n > 0)
  );

  const abilsHtml = (prof.topAbilities && prof.topAbilities.length)
    ? `<div class="ed-ranked-ref-group">
         <span class="ed-ranked-items-lbl">${escapeOcrHtml(t('edRankedAbilsLabel'))}</span>
         <div class="ed-ranked-ref-pills">
           ${prof.topAbilities.map(a => {
             const isAct = curAbId && a.abilityId === curAbId;
             const onclickAttr = isEditor
               ? `equipRankedAbility('${escapeOcrHtml(a.abilityId)}')`
               : `applySpAdvRankedAbility(${slotIndex}, '${escapeOcrHtml(a.abilityId)}')`;
             return `<button type="button" class="ed-ranked-item-btn${isAct ? ' is-active' : ''}" onclick="${onclickAttr}" title="${escapeOcrHtml(t('edRankedApplyTip'))}"><span class="ed-ranked-item-rank">#${a.rank}</span><span>${escapeOcrHtml(pick(a.abilityEntry))}</span>${a.pct ? `<span class="ed-ranked-item-pct">${a.pct}%</span>` : ''}</button>`;
           }).join('')}
         </div>
       </div>`
    : '';

  const natsHtml = (prof.topNatures && prof.topNatures.length)
    ? `<div class="ed-ranked-ref-group">
         <span class="ed-ranked-items-lbl">${escapeOcrHtml(t('edRankedNaturesLabel'))}</span>
         <div class="ed-ranked-ref-pills">
           ${prof.topNatures.slice(0, 4).map(n => {
             const natEntry = NATURES[n.nature] || { name: n.nature, ko: n.nature, ja: n.nature };
             const isAct = curNature && n.nature === curNature;
             const onclickAttr = isEditor
               ? `equipRankedNature('${escapeOcrHtml(n.nature)}')`
               : `applySpAdvNature(${slotIndex}, '${escapeOcrHtml(n.nature)}')`;
             return `<button type="button" class="ed-ranked-item-btn${isAct ? ' is-active' : ''}" onclick="${onclickAttr}" title="${escapeOcrHtml(t('edRankedApplyTip'))}"><span class="ed-ranked-item-rank">#${n.rank}</span><span>${escapeOcrHtml(pick(natEntry))}</span>${n.pct ? `<span class="ed-ranked-item-pct">${n.pct}%</span>` : ''}</button>`;
           }).join('')}
         </div>
       </div>`
    : '';

  const spText = formatCompactRankedSp(prof.topSp);
  const spCsv = Array.isArray(prof.topSp) && prof.topSp.length >= 6
    ? prof.topSp.slice(0, 6).map(v => Number(v) || 0).join(',')
    : '';
  const spHtml = spText
    ? `<div class="ed-ranked-ref-group">
         <span class="ed-ranked-items-lbl">${escapeOcrHtml(t('edRankedSpLabel'))}</span>
         <div class="ed-ranked-ref-pills">
           <button type="button" class="ed-ranked-item-btn" onclick="${isEditor ? `equipRankedSp('${spCsv}')` : `applySpAdvSpread(${slotIndex}, '${spCsv}')`}" title="${escapeOcrHtml(t('edRankedApplyTip'))}">
             <span class="az-stat-mono">${escapeOcrHtml(spText)}</span>
             ${prof.spPct ? `<span class="ed-ranked-item-pct">${prof.spPct}%</span>` : ''}
           </button>
         </div>
       </div>`
    : '';

  const movesHtml = (prof.topMoves && prof.topMoves.length)
    ? `<div class="ed-ranked-ref-sec">
         <div class="ed-ranked-ref-sec-lbl">${escapeOcrHtml(t('edRankedMovesLabel'))}</div>
         <div class="ed-ranked-ref-pills">
           ${prof.topMoves.slice(0, 10).map(m => {
             const mv = m.moveEntry;
             const effTp = (A && typeof A.resolveMoveEffectiveType === 'function')
               ? A.resolveMoveEffectiveType(mv, shownAbId, null, azState.includeModifiers)
               : (mv.type || 'Normal');
             const ti = TYPE_INFO[effTp] || TYPE_INFO.Normal;
             const isEq = curMoves.has(m.moveId);
             const onclickAttr = isEditor
               ? `toggleEditorRankedMove('${escapeOcrHtml(m.moveId)}')`
               : `applySpAdvRankedMove(${slotIndex}, '${escapeOcrHtml(m.moveId)}')`;
             const tipTxt = isEq ? t('edRankedMoveEquippedTip') : t('edRankedMoveAddTip');
             return `<button type="button" class="ed-ranked-item-btn ed-ranked-move-btn${isEq ? ' is-active' : ''}" onclick="${onclickAttr}" title="${escapeOcrHtml(tipTxt)}"><span class="ed-ranked-item-rank">#${m.rank}</span><span class="az-list-type-pill" style="${getTypeContrastStyleFromHex(ti.color)}">${escapeOcrHtml(pick(ti))}</span><span>${escapeOcrHtml(pick(mv))}</span>${m.pct ? `<span class="ed-ranked-item-pct">${m.pct}%</span>` : ''}</button>`;
           }).join('')}
         </div>
       </div>`
    : '';

  const partnersHtml = (prof.topPartners && prof.topPartners.length)
    ? `<div class="ed-ranked-ref-sec">
         <div class="ed-ranked-ref-sec-lbl">${escapeOcrHtml(t('edRankedPartnersLabel'))}</div>
         <div class="az-meta-partners-grid">
           ${prof.topPartners.slice(0, 10).map((p, idx) => {
             const inParty = Boolean(p.speciesEntry && p.speciesEntry.num && partyDexNums.has(Number(p.speciesEntry.num)));
             return `
               <div class="az-meta-partner-pill${inParty ? ' is-in-party' : ''}" title="#${p.rank || (idx + 1)} ${escapeOcrHtml(pick(p.speciesEntry))}${inParty ? ` (${escapeOcrHtml(t('edRankedInPartyTag'))})` : ''}">
                 <span class="az-meta-partner-rk">#${p.rank || (idx + 1)}</span>
                 <img src="${getSpriteUrl(p.speciesEntry.sprite)}" onerror="onSpriteError(this,'${p.speciesEntry.sprite}','${p.speciesEntry.sprite}',${p.speciesEntry.num})" alt="" />
                 <span class="az-meta-partner-name">${escapeOcrHtml(pick(p.speciesEntry))}</span>
                 ${inParty ? `<span class="az-meta-partner-inparty">${escapeOcrHtml(t('edRankedInPartyTag'))}</span>` : ''}
               </div>`;
           }).join('')}
         </div>
       </div>`
    : '';

  return `
    ${(abilsHtml || natsHtml || spHtml) ? `<div class="ed-ranked-ref-meta-row">${abilsHtml}${natsHtml}${spHtml}</div>` : ''}
    ${movesHtml}
    ${partnersHtml}`;
}

function renderEditorRankedRef(idx = editingSlotIdx) {
  const panel = document.getElementById('edRankedRefPanel');
  const emptyHint = document.getElementById('edRankedEmptyHint');
  if (!panel) return;
  const slot = currentParty[idx];
  const A = window.DoublesAnalyzer;
  if (!slot || !slot.speciesId || !A || typeof A.getRankedProfileForSpecies !== 'function') {
    panel.hidden = true;
    panel.innerHTML = '';
    if (emptyHint) emptyHint.hidden = false;
    return;
  }
  const resolved = typeof resolveSlotDisplay === 'function' ? resolveSlotDisplay(slot) : null;
  const activeSp = (resolved && resolved.activeSp) || D.dex[slot.speciesId];
  const lookupId = (activeSp && activeSp.id) || slot.speciesId;
  const prof = A.getRankedProfileForSpecies(lookupId, battleMode);
  if (!prof || (!prof.topMoves.length && !prof.topPartners.length && !prof.topAbilities.length)) {
    panel.hidden = true;
    panel.innerHTML = '';
    if (emptyHint) emptyHint.hidden = false;
    return;
  }
  if (emptyHint) emptyHint.hidden = true;
  const pick = window.APP_I18N.pickNameForUi;
  const shownAbId = resolved && resolved.shownAbil ? toEnKey(resolved.shownAbil.id || resolved.shownAbil.name) : toEnKey(slot.abilityId);
  panel.hidden = false;
  panel.innerHTML = `
    <div class="ed-ranked-ref-head">
      <div class="ed-ranked-ref-title">
        <span>${escapeOcrHtml(t('edRankedRefTitle'))}</span>
        ${prof.rank ? `<span class="az-sim-stat-chip is-info">${escapeOcrHtml(t('azMetaRankedRankChip', { rank: prof.rank }))}</span>` : ''}
        ${activeSp ? `<span class="modal-subhint">${escapeOcrHtml(pick(activeSp))}</span>` : ''}
      </div>
      ${prof.url ? `<a class="btn btn-outline-neutral" style="height:24px;font-size:11px;padding:0 8px;display:inline-flex;align-items:center;text-decoration:none;" href="${escapeOcrHtml(prof.url)}" target="_blank" rel="noopener noreferrer">${escapeOcrHtml(t('azMetaRankedSourceLink'))}</a>` : ''}
    </div>
    ${buildEntryRankedRefInnerHtml(prof, {
      mode: 'editor',
      slotIndex: idx,
      currentBaseAbilId: slot.abilityId,
      shownAbilId: shownAbId,
      currentNature: slot.nature,
      currentMoveIds: slot.moves || []
    })}`;
}

function equipRankedAbility(abilityId) {
  const ab = D.abilities && D.abilities[abilityId];
  document.getElementById('edAbility').value = ab ? window.APP_I18N.pickNameForUi(ab) : abilityId;
  saveSlotFromEditor();
}

function equipRankedNature(nature) {
  if (!NATURES[nature]) return;
  document.getElementById('edNature').value = nature;
  saveSlotFromEditor();
}

function withEditorModalScrollPreserved(fn) {
  const modalBody = document.querySelector('#editorModal .modal-body');
  const prevTop = modalBody ? modalBody.scrollTop : 0;
  fn();
  if (modalBody) modalBody.scrollTop = prevTop;
}

function equipRankedSp(spCsv) {
  const slot = currentParty[editingSlotIdx];
  if (!slot || !spCsv) return;
  const vals = String(spCsv).split(',').map(v => Math.max(0, Math.min(32, Number(v) || 0)));
  if (vals.length < 6) return;
  withEditorModalScrollPreserved(() => {
    STAT_KEYS.forEach((k, i) => { slot.sp[k] = vals[i]; });
    renderSpSliders();
    updateEditorSlotPreview();
    renderEditorRankedRef(editingSlotIdx);
    renderSheet();
  });
}

function toggleEditorRankedMove(moveId) {
  const slot = currentParty[editingSlotIdx];
  if (!slot || !moveId) return;
  const mv = D.moves && D.moves[moveId];
  if (!mv) return;
  const pick = window.APP_I18N.pickNameForUi;
  const curIds = [0, 1, 2, 3].map(i => {
    const raw = (document.getElementById(`edMove${i}`).value || '').trim();
    return LOOKUP.moves[toEnKey(raw)] || LOOKUP.moves[toKey(raw)] || toEnKey(raw);
  });
  const existingIdx = curIds.findIndex(id => id === moveId);
  if (existingIdx >= 0) {
    document.getElementById(`edMove${existingIdx}`).value = '';
  } else {
    const emptyIdx = curIds.findIndex(id => !id);
    const targetIdx = emptyIdx >= 0 ? emptyIdx : 3;
    document.getElementById(`edMove${targetIdx}`).value = pick(mv);
  }
  saveSlotFromEditor();
}

function applySpAdvRankedAbility(slotIndex, abilityId) {
  const slot = currentParty[slotIndex];
  if (!slot || !abilityId) return;
  slot.abilityId = abilityId;
  saveStateToStorage();
  renderSheet();
  const abObj = D.abilities && D.abilities[abilityId];
  const spObj = D.dex && D.dex[slot.speciesId];
  showToast(t('azSpAdvAbilAppliedToast', {
    slot: slotIndex + 1,
    name: spObj ? azPick(spObj) : slot.speciesId,
    abil: abObj ? azPick(abObj) : abilityId
  }));
}

function applySpAdvRankedMove(slotIndex, moveId) {
  const slot = currentParty[slotIndex];
  if (!slot || !moveId || !D.moves || !D.moves[moveId]) return;
  if (!Array.isArray(slot.moves)) slot.moves = ['', '', '', ''];
  while (slot.moves.length < 4) slot.moves.push('');
  const existingIdx = slot.moves.findIndex(m => toEnKey(m) === moveId);
  if (existingIdx >= 0) {
    slot.moves[existingIdx] = '';
  } else {
    const emptyIdx = slot.moves.findIndex(m => !m);
    slot.moves[emptyIdx >= 0 ? emptyIdx : 3] = moveId;
  }
  saveStateToStorage();
  renderSheet();
  const spObj = D.dex && D.dex[slot.speciesId];
  showToast(t('azSpAdvMoveAppliedToast', {
    slot: slotIndex + 1,
    name: spObj ? azPick(spObj) : slot.speciesId,
    move: azPick(D.moves[moveId])
  }));
}

function applySpAdvNature(slotIndex, nature) {
  const slot = currentParty[slotIndex];
  if (!slot || !nature || !NATURES[nature]) return;
  slot.nature = nature;
  saveStateToStorage();
  renderSheet();
  const spObj = D.dex && D.dex[slot.speciesId];
  showToast(t('azSpAdvNatureAppliedToast', {
    slot: slotIndex + 1,
    name: spObj ? azPick(spObj) : slot.speciesId,
    nature: azPick(NATURES[nature])
  }));
}

function applySpAdvSpread(slotIndex, spCsv) {
  const slot = currentParty[slotIndex];
  if (!slot || !spCsv) return;
  const parts = String(spCsv).split(',').map(x => Math.max(0, Math.min(32, Math.round(Number(x) || 0))));
  if (parts.length < 6) return;
  const sum = parts.slice(0, 6).reduce((a, b) => a + b, 0);
  if (sum > 66) return;
  slot.sp = slot.sp || { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
  STAT_KEYS.forEach((k, i) => { slot.sp[k] = parts[i]; });
  saveStateToStorage();
  renderSheet();
  const spObj = D.dex && D.dex[slot.speciesId];
  showToast(t('azSpAdvAppliedToast', { name: spObj ? azPick(spObj) : slot.speciesId }));
}

function equipMegaStone(stoneId) {
  const st = D.items[stoneId];
  document.getElementById('edItem').value = st ? window.APP_I18N.pickNameForUi(st) : stoneId;
  document.getElementById('edForceMegaView').checked = true;
  saveSlotFromEditor();
  loadSlotIntoEditor(editingSlotIdx);
}

function onEditorSpeciesChange() {
  const raw = document.getElementById('edSpecies').value.trim();
  const id = LOOKUP.dex[toEnKey(raw)] || LOOKUP.dex[toKey(raw)];
  if (id && D.dex[id]) {
    const sp = D.dex[id];
    if (sp.gender === 'M' || sp.gender === 'F') {
      document.getElementById('edGender').value = sp.gender;
    }
    const rProf = (window.DoublesAnalyzer && typeof window.DoublesAnalyzer.getRankedProfileForSpecies === 'function')
      ? window.DoublesAnalyzer.getRankedProfileForSpecies(id, battleMode)
      : null;
    if (sp.ab && sp.ab[0]) {
      const spAbIds = sp.ab.map(a => toEnKey(a));
      let pickedAbId = spAbIds[0];
      const topHit = rProf && Array.isArray(rProf.topAbilities)
        ? rProf.topAbilities.find(x => spAbIds.includes(x.abilityId))
        : null;
      if (topHit) pickedAbId = topHit.abilityId;
      const ab = D.abilities[pickedAbId];
      document.getElementById('edAbility').value = ab ? window.APP_I18N.pickNameForUi(ab) : sp.ab[0];
    }
    if (rProf && Array.isArray(rProf.topNatures) && rProf.topNatures[0] && NATURES[rProf.topNatures[0].nature]) {
      document.getElementById('edNature').value = rProf.topNatures[0].nature;
    }
  }
  saveSlotFromEditor();
  loadSlotIntoEditor(editingSlotIdx);
  renderEditorTabs();
}

let spRenderRaf = 0;

function attachSpScrubBehavior(el, statKey, isInput) {
  if (!el || el.dataset.scrubBound) return;
  el.dataset.scrubBound = '1';
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const slot = currentParty[editingSlotIdx];
    if (!slot) return;
    if (e.altKey) {
      e.preventDefault();
      updateSlotSp(statKey, 0);
      return;
    }
    const startX = e.clientX;
    const startVal = Number((slot.sp && slot.sp[statKey]) || 0);
    let dragging = !isInput;
    if (!isInput) {
      e.preventDefault();
      el.classList.add('is-scrubbing');
    }
    const onMove = (mv) => {
      const dx = mv.clientX - startX;
      if (!dragging && Math.abs(dx) >= 4) {
        dragging = true;
        if (isInput && typeof el.blur === 'function') el.blur();
        const lbl = document.getElementById(`spLbl_${statKey}`);
        if (lbl) lbl.classList.add('is-scrubbing');
      }
      if (!dragging) return;
      const stepPx = mv.shiftKey ? 18 : 6;
      const delta = Math.round(dx / stepPx);
      updateSlotSp(statKey, startVal + delta);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      el.classList.remove('is-scrubbing');
      const lbl = document.getElementById(`spLbl_${statKey}`);
      if (lbl) lbl.classList.remove('is-scrubbing');
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });
}

function formatEditorStatLabel(k, nat) {
  const info = STAT_LABELS[k];
  const base = currentUiLang === 'en' ? info.en : (currentUiLang === 'ja' ? info.ja : `${info.ko} (${info.short})`);
  if (nat && nat.plus === k) return `${base} ▲`;
  if (nat && nat.minus === k) return `${base} ▼`;
  return base;
}

function renderSpSliders() {
  const slot = currentParty[editingSlotIdx];
  if (!slot) return;
  const { activeSp } = resolveSlotDisplay(slot);
  const nat = NATURES[slot.nature] || NATURES.Serious;
  const realStats = calcChampionsStats(activeSp.bs, slot.sp, slot.nature, activeSp.id);
  const total = STAT_KEYS.reduce((a, k) => a + Number(slot.sp[k] || 0), 0);

  document.getElementById('edSpTotalBadge').textContent = t('spBadge', { total, left: Math.max(0, 66 - total) });

  const container = document.getElementById('spSlidersContainer');
  if (!document.getElementById('spRange_hp')) {
    const hintTitle = escapeOcrHtml(t('azSpScrubHint'));
    container.innerHTML = STAT_KEYS.map(k => `
      <div class="sp-row">
        <span id="spLbl_${k}" class="sp-scrub-lbl" title="${hintTitle}">${formatEditorStatLabel(k, nat)}</span>
        <input type="range" id="spRange_${k}" min="0" max="32" step="1" value="0" oninput="updateSlotSp('${k}', this.value)" />
        <input type="number" id="spNum_${k}" min="0" max="32" value="0" class="ctrl-input sp-num-scrub" style="height:28px;text-align:center;" title="${hintTitle}" oninput="updateSlotSp('${k}', this.value)" />
        <button type="button" id="spBtn_${k}" class="btn" style="height:26px;padding:0 6px;font-size:11px;" onclick="toggleMaxSp('${k}')">32</button>
        <span id="spReal_${k}" style="font-family:'JetBrains Mono',monospace;font-variant-numeric:tabular-nums;font-weight:700;text-align:right;">0</span>
      </div>`).join('');
    STAT_KEYS.forEach(k => {
      attachSpScrubBehavior(document.getElementById(`spLbl_${k}`), k, false);
      attachSpScrubBehavior(document.getElementById(`spNum_${k}`), k, true);
    });
  }

  STAT_KEYS.forEach(k => {
    const v = Number(slot.sp[k] || 0);
    const lblEl = document.getElementById(`spLbl_${k}`);
    const rangeEl = document.getElementById(`spRange_${k}`);
    const numEl = document.getElementById(`spNum_${k}`);
    const btnEl = document.getElementById(`spBtn_${k}`);
    const realEl = document.getElementById(`spReal_${k}`);
    if (lblEl) {
      lblEl.textContent = formatEditorStatLabel(k, nat);
      lblEl.classList.toggle('nat-up', nat.plus === k);
      lblEl.classList.toggle('nat-down', nat.minus === k);
      lblEl.title = t('azSpScrubHint');
    }
    if (rangeEl && Number(rangeEl.value) !== v) rangeEl.value = String(v);
    if (numEl && Number(numEl.value) !== v) numEl.value = String(v);
    if (numEl) numEl.title = t('azSpScrubHint');
    if (btnEl) btnEl.textContent = v === 32 ? '0' : '32';
    if (realEl) realEl.textContent = String(realStats[k]);
  });
  if (typeof renderEditorLiveSummaryCard === 'function') renderEditorLiveSummaryCard();
}

function toggleMaxSp(k) {
  const slot = currentParty[editingSlotIdx];
  if (!slot) return;
  const cur = Number(slot.sp[k] || 0);
  updateSlotSp(k, cur === 32 ? 0 : 32);
}

function updateSlotSp(k, val) {
  const slot = currentParty[editingSlotIdx];
  if (!slot) return;
  const parsed = parseInt(val, 10);
  let v = Number.isNaN(parsed) ? 0 : Math.max(0, Math.min(32, parsed));
  const others = STAT_KEYS.filter(x => x !== k).reduce((a, x) => a + Number(slot.sp[x] || 0), 0);
  if (others + v > 66) v = Math.max(0, 66 - others);
  slot.sp[k] = v;
  renderSpSliders();
  saveStateToStorage({ debounce: true });
  if (activeMainView === 'analyzer') {
    sheetDomDirty = true;
    clearTimeout(azSpDragTimer);
    azSpDragTimer = setTimeout(() => {
      azSpDragTimer = 0;
      if (typeof renderAnalyzer === 'function') renderAnalyzer();
      saveStateToStorage({ debounce: true });
    }, 90);
    return;
  }
  if (!spRenderRaf) {
    spRenderRaf = requestAnimationFrame(() => {
      spRenderRaf = 0;
      renderSheet({ debounce: true });
    });
  }
}

function resetCurrentSlotSP() {
  const slot = currentParty[editingSlotIdx];
  withEditorModalScrollPreserved(() => {
    STAT_KEYS.forEach(k => { slot.sp[k] = 0; });
    renderEditorRankedItems(editingSlotIdx);
    renderEditorRankedRef(editingSlotIdx);
    renderSpSliders();
    updateEditorSlotPreview();
    renderSheet();
  });
}

function saveSlotFromEditor() {
  const slot = currentParty[editingSlotIdx];
  if (!slot) return;
  const spRaw = document.getElementById('edSpecies').value.trim();
  let spId = LOOKUP.dex[toEnKey(spRaw)] || LOOKUP.dex[toKey(spRaw)];
  let gVal = document.getElementById('edGender').value;
  if (spId && D.dex[spId]) {
    if (gVal === 'F' && D.dex[spId].gender === 'M' && D.dex[`${spId}f`]) {
      spId = `${spId}f`;
      document.getElementById('edSpecies').value = window.APP_I18N.pickNameForUi(D.dex[spId]);
    } else if (gVal === 'M' && D.dex[spId].forme === 'F' && D.dex[spId].base && D.dex[D.dex[spId].base]) {
      spId = D.dex[spId].base;
      document.getElementById('edSpecies').value = window.APP_I18N.pickNameForUi(D.dex[spId]);
    } else if ((D.dex[spId].gender === 'M' || D.dex[spId].gender === 'F') && !gVal) {
      gVal = D.dex[spId].gender;
      document.getElementById('edGender').value = gVal;
    }
    slot.speciesId = spId;
  }
  slot.gender = gVal;
  const itRaw = document.getElementById('edItem').value.trim();
  slot.itemId = LOOKUP.items[toEnKey(itRaw)] || LOOKUP.items[toKey(itRaw)] || '';
  const abRaw = document.getElementById('edAbility').value.trim();
  slot.abilityId = LOOKUP.abilities[toEnKey(abRaw)] || LOOKUP.abilities[toKey(abRaw)] || abRaw;
  slot.nature = document.getElementById('edNature').value || 'Serious';
  slot.showMega = document.getElementById('edForceMegaView').checked;
  for (let m = 0; m < 4; m++) {
    const mvRaw = document.getElementById(`edMove${m}`).value.trim();
    slot.moves[m] = LOOKUP.moves[toEnKey(mvRaw)] || LOOKUP.moves[toKey(mvRaw)] || mvRaw;
  }
  withEditorModalScrollPreserved(() => {
    renderEditorRankedItems(editingSlotIdx);
    renderEditorRankedRef(editingSlotIdx);
    renderSpSliders();
    updateEditorSlotPreview();
    renderSheet();
  });
}

const STORAGE_KEY = 'poke_champions_party_v2';

let ocrState = {
  abilityCards: [],
  statusCards: [],
  resolvedSets: [],
  showdownText: '',
  updatedAt: null
};
let ocrSessionScreens = [];
let ocrProcessing = false;
let ocrProgressInfo = null;
let ocrDbRef = null;
let ocrModelLang = null; // null => follow currentUiLang ('ja' -> 'ja', else 'ko')

function getActiveOcrLang() {
  if (ocrModelLang === 'ja' || ocrModelLang === 'ko') return ocrModelLang;
  return currentUiLang === 'ja' ? 'ja' : 'ko';
}

function sanitizeSavedOcrState(raw) {
  if (!raw || typeof raw !== 'object') {
    return { abilityCards: [], statusCards: [], resolvedSets: [], showdownText: '', updatedAt: null };
  }
  return {
    abilityCards: Array.isArray(raw.abilityCards) ? raw.abilityCards : [],
    statusCards: Array.isArray(raw.statusCards) ? raw.statusCards : [],
    resolvedSets: Array.isArray(raw.resolvedSets) ? raw.resolvedSets : [],
    showdownText: typeof raw.showdownText === 'string' ? raw.showdownText : '',
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : null
  };
}

function buildExportableState() {
  return {
    party: currentParty,
    activeMainView,
    battleMode,
    title: document.getElementById('metaTitle').value,
    subtitle: document.getElementById('metaSubtitle').value,
    theme: document.getElementById('themeSelect').value,
    grid: document.getElementById('gridSelect').value,
    viewMode: document.getElementById('viewModeSelect').value,
    lang: document.getElementById('langSelect').value,
    uiLang: currentUiLang,
    ocrLang: ocrModelLang,
    megaMode: document.getElementById('megaModeSelect').value,
    showBanner: document.getElementById('showBannerCheck').checked,
    ocrState: {
      abilityCards: ocrState.abilityCards,
      statusCards: ocrState.statusCards,
      resolvedSets: ocrState.resolvedSets,
      showdownText: ocrState.showdownText,
      updatedAt: ocrState.updatedAt
    }
  };
}

function applyImportedState(st) {
  if (!st || !Array.isArray(st.party)) return false;
  currentParty = st.party;
  if (typeof st.title === 'string') document.getElementById('metaTitle').value = st.title;
  if (typeof st.subtitle === 'string') document.getElementById('metaSubtitle').value = st.subtitle;
  if (st.theme) document.getElementById('themeSelect').value = st.theme;
  if (st.grid) document.getElementById('gridSelect').value = st.grid;
  if (st.viewMode) document.getElementById('viewModeSelect').value = st.viewMode;
  if (st.lang) document.getElementById('langSelect').value = st.lang;
  if (st.megaMode) document.getElementById('megaModeSelect').value = st.megaMode;
  if (typeof st.showBanner === 'boolean') document.getElementById('showBannerCheck').checked = st.showBanner;

  const normSavedUi = window.APP_I18N.normalizeUiLang(st.uiLang);
  const legacyUi = (st.lang === 'ja' || st.lang === 'en') ? st.lang : window.APP_I18N.detectBrowserUiLang();
  currentUiLang = normSavedUi || legacyUi;
  window.UI_LANG = currentUiLang;
  ocrModelLang = (st.ocrLang === 'ja' || st.ocrLang === 'ko') ? st.ocrLang : null;

  ocrState = sanitizeSavedOcrState(st.ocrState);
  battleMode = st.battleMode === 'singles' ? 'singles' : 'doubles';
  activeMainView = st.activeMainView === 'analyzer' ? 'analyzer' : 'sheet';
  document.body.classList.toggle('party-empty', !(Array.isArray(currentParty) && currentParty.some(s => s && s.speciesId)));
  applyUiTranslations();
  setBattleMode(battleMode, { skipSave: true });
  setMainView(activeMainView, { skipSave: true });
  if (activeMainView === 'sheet') {
    renderSheet({ skipSave: true });
  } else {
    sheetDomDirty = true;
    if (typeof updateAzTopBadge === 'function') updateAzTopBadge();
  }
  renderOcrStatusUi();

  const hasSavedScreens = ocrState.abilityCards.length > 0 || ocrState.statusCards.length > 0;
  const hasUnresolvedSet = (ocrState.resolvedSets || []).some((s) => !s.speciesId);
  if (hasSavedScreens && hasUnresolvedSet && window.ChampionsOcr) {
    window.ChampionsOcr.loadDb().then((db) => {
      ocrDbRef = db;
      applyOcrMergeAndRefresh(db, '', { skipToast: true, skipPartyReset: true });
    }).catch(() => {});
  }
  return true;
}

let storageSaveTimer = 0;
let storageSavePending = false;

function writeStateToLocalStorageNow() {
  const stateObj = buildExportableState();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stateObj));
  } catch (_) {
    // Fallback if large OCR screen data hits storage quota: preserve party & UI settings without raw OCR cards
    try {
      const compact = {
        ...stateObj,
        ocrState: {
          abilityCards: [],
          statusCards: [],
          resolvedSets: [],
          showdownText: (stateObj.ocrState && stateObj.ocrState.showdownText) || '',
          updatedAt: (stateObj.ocrState && stateObj.ocrState.updatedAt) || null
        }
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
    } catch (_2) {}
  }
}

function flushPendingStorageSave() {
  if (!storageSavePending && !storageSaveTimer) return;
  if (storageSaveTimer) {
    clearTimeout(storageSaveTimer);
    storageSaveTimer = 0;
  }
  storageSavePending = false;
  writeStateToLocalStorageNow();
}

function saveStateToStorage(opts) {
  if (opts && opts.debounce) {
    storageSavePending = true;
    if (storageSaveTimer) clearTimeout(storageSaveTimer);
    storageSaveTimer = setTimeout(flushPendingStorageSave, 140);
    return;
  }
  if (storageSaveTimer) {
    clearTimeout(storageSaveTimer);
    storageSaveTimer = 0;
  }
  storageSavePending = false;
  writeStateToLocalStorageNow();
}

function loadInitialState() {
  if (tryLoadPartyFromHash()) {
    saveStateToStorage({ immediate: true });
    try {
      if (window.history && typeof window.history.replaceState === 'function') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch (_) {}
    renderOcrStatusUi();
    setTimeout(() => showToast(t('toastShareUrlLoaded')), 220);
    return;
  }
  try {
    localStorage.removeItem('poke_champions_party_v1');
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (applyImportedState(parsed)) return;
    }
  } catch (_) {}

  const autoLang = window.APP_I18N.detectBrowserUiLang();
  currentUiLang = autoLang;
  window.UI_LANG = currentUiLang;
  const langSel = document.getElementById('langSelect');
  if (langSel) langSel.value = autoLang;

  currentParty = [];
  battleMode = 'doubles';
  activeMainView = 'sheet';
  ocrState = sanitizeSavedOcrState(null);
  applyUiTranslations();
  setBattleMode('doubles', { skipSave: true });
  setMainView('sheet', { skipSave: true });
  renderSheet({ skipSave: true });
  renderOcrStatusUi();
}

function showToast(msg, durationMs = 2800) {
  const el = document.getElementById('toastBox');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), durationMs);
}

let fitStageResizeRaf = 0;
function scheduleFitStageToViewport() {
  if (fitStageResizeRaf) return;
  fitStageResizeRaf = requestAnimationFrame(() => {
    fitStageResizeRaf = 0;
    fitStageToViewport();
  });
}

window.addEventListener('resize', scheduleFitStageToViewport, { passive: true });
window.addEventListener('beforeunload', flushPendingStorageSave);
window.addEventListener('pagehide', flushPendingStorageSave);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushPendingStorageSave();
});
window.addEventListener('hashchange', () => {
  if (tryLoadPartyFromHash()) {
    showToast(t('toastShareUrlLoaded'));
  }
});
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (document.activeElement && document.activeElement.isContentEditable) {
      document.activeElement.blur();
      return;
    }
    if (document.querySelector('.tb-dropdown.open')) {
      closeTopMenus();
      return;
    }
    const ocrM = document.getElementById('ocrModal');
    if (ocrM && ocrM.classList.contains('open')) {
      closeOcrModal();
      return;
    }
    const edM = document.getElementById('editorModal');
    if (edM && edM.classList.contains('open')) {
      closeSlotEditor();
      return;
    }
    const pasteM = document.getElementById('pasteModal');
    if (pasteM && pasteM.classList.contains('open')) {
      closePasteModal();
      return;
    }
    if (typeof azState !== 'undefined' && azState.openFolderId && typeof closeAzFolderModal === 'function') {
      closeAzFolderModal();
      return;
    }
    if (document.body.classList.contains('presentation-mode')) {
      togglePresentationMode();
      return;
    }
  }
  const hasOpenModal = document.querySelector('.modal-backdrop.open') || (typeof azState !== 'undefined' && Boolean(azState.openFolderId));
  if (hasOpenModal) return;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.target.isContentEditable) return;
  if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    togglePresentationMode();
    return;
  }
  if ((e.key === 'v' || e.key === 'V') && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    setMainView(activeMainView === 'analyzer' ? 'sheet' : 'analyzer');
    return;
  }
  if (activeMainView === 'analyzer') {
    if (e.key === '\\' && !e.altKey) {
      e.preventDefault();
      if (typeof toggleAzDock === 'function') toggleAzDock();
      return;
    }
    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      const folderMap = { '1': 'archetype', '2': 'defense', '3': 'offense', '4': 'picksRoles', '5': 'meta', '6': 'finder' };
      if (folderMap[e.key] && typeof openAzFolderModal === 'function') {
        e.preventDefault();
        openAzFolderModal(folderMap[e.key]);
      }
    }
  }
});

window.addEventListener('DOMContentLoaded', () => {
  initInlineBannerEditors();
  loadInitialState();
  fitStageToViewport();
  setTimeout(fitStageToViewport, 60);
  if (window.DoublesAnalyzer && typeof window.DoublesAnalyzer.ensureChampionsDb === 'function') {
    window.DoublesAnalyzer.ensureChampionsDb().then(() => {
      if (datalistsInitialized) initEditorDatalists(true);
      if (document.getElementById('editorModal')?.classList.contains('open')) {
        updateEditorSlotPreview();
      }
      if (typeof updateAzTopBadge === 'function') updateAzTopBadge();
      if (activeMainView === 'analyzer' && typeof renderAnalyzer === 'function') renderAnalyzer();
    }).catch(() => {});
  }
  if (window.DoublesAnalyzer && typeof window.DoublesAnalyzer.ensureLiveRankedMeta === 'function') {
    window.DoublesAnalyzer.ensureLiveRankedMeta().then(() => {
      if (document.getElementById('editorModal') && document.getElementById('editorModal').classList.contains('open')) {
        renderEditorRankedItems(editingSlotIdx);
      }
      if (typeof updateAzTopBadge === 'function') updateAzTopBadge();
      if (activeMainView === 'analyzer' && typeof renderAnalyzer === 'function') renderAnalyzer();
    }).catch(() => {});
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      autoFitSheetTexts();
      fitStageToViewport();
    });
  }

  window.addEventListener('paste', (e) => {
    const imgFiles = extractImageFilesFromTransfer(e.clipboardData);
    if (imgFiles.length > 0) {
      e.preventDefault();
      handleScreenshotFiles(imgFiles);
    }
  });

  const banner = document.getElementById('ocrDropBanner');
  window.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (banner) banner.classList.add('drag-over');
  });
  window.addEventListener('dragleave', (e) => {
    if (!e.relatedTarget && banner) banner.classList.remove('drag-over');
  });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    if (banner) banner.classList.remove('drag-over');
    const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
    if (!files.length) return;

    const imgFiles = files.filter(isImageFile);
    if (imgFiles.length > 0) {
      handleScreenshotFiles(imgFiles);
      return;
    }

    const txtFile = files.find((f) => /\.txt$/i.test(f.name));
    if (txtFile) {
      const r = new FileReader();
      r.onload = (ev) => {
        const res = parseShowdownPaste(String(ev.target.result || ''), document.getElementById('megaModeSelect').value === 'auto');
        if (res.party.length) {
          lastErrorMsg = '';
          lastErrorKey = '';
          currentParty = res.party;
          document.getElementById('metaTitle').value = txtFile.name.replace(/\.txt$/i, '');
          renderSheet();
          showToast(t('toastFileApplied', { name: txtFile.name }));
        }
      };
      r.readAsText(txtFile, 'utf-8');
    }
  });

  const ocrModal = document.getElementById('ocrModal');
  if (ocrModal) {
    ocrModal.addEventListener('click', (e) => {
      if (e.target === ocrModal) closeOcrModal();
    });
  }
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.tb-dropdown')) closeTopMenus();
  });
});

// ==================== SCREENSHOT OCR PIPELINE ====================
function isImageFile(file) {
  if (!file) return false;
  return (file.type && file.type.startsWith('image/')) || /\.(png|jpe?g|webp|bmp)$/i.test(file.name || '');
}

function extractImageFilesFromTransfer(dt) {
  if (!dt) return [];
  const out = [];
  if (dt.items && dt.items.length) {
    for (let i = 0; i < dt.items.length; i++) {
      const item = dt.items[i];
      if (item.kind === 'file' && (!item.type || item.type.startsWith('image/'))) {
        const f = item.getAsFile();
        if (f && isImageFile(f)) out.push(f);
      }
    }
  }
  if (!out.length && dt.files && dt.files.length) {
    for (let i = 0; i < dt.files.length; i++) {
      if (isImageFile(dt.files[i])) out.push(dt.files[i]);
    }
  }
  return out;
}

function escapeOcrHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function openOcrModal() {
  renderOcrStatusUi();
  document.getElementById('ocrModal').classList.add('open');
}

function closeOcrModal() {
  document.getElementById('ocrModal').classList.remove('open');
}

function handleScreenshotInputChange(event) {
  const input = event.target;
  const files = input && input.files ? Array.from(input.files).filter(isImageFile) : [];
  if (input) input.value = '';
  if (files.length) handleScreenshotFiles(files);
}

function formatOcrProgress(info) {
  ocrProgressInfo = info;
  renderOcrProgressUi();
}

function getOcrStageDisplay(info) {
  if (!info) return t('ocrWorking');
  if (info.stageKey) {
    const key = `ocr_stage_${info.stageKey}`;
    const translated = t(key);
    if (translated !== key) return translated;
  }
  return info.stage || t('ocrWorking');
}

function renderOcrProgressUi() {
  const wrap = document.getElementById('ocrProgressWrap');
  const txt = document.getElementById('ocrProgressText');
  const pct = document.getElementById('ocrProgressPct');
  const bar = document.getElementById('ocrProgressBar');
  if (!wrap) return;

  if (!ocrProcessing || !ocrProgressInfo) {
    wrap.hidden = true;
    return;
  }
  wrap.hidden = false;
  const ratio = Math.max(0, Math.min(1, Number(ocrProgressInfo.ratio) || 0));
  const percent = Math.round(ratio * 100);
  txt.textContent = getOcrStageDisplay(ocrProgressInfo);
  pct.textContent = `${percent}%`;
  bar.style.width = `${percent}%`;
}

function renderOcrStatusUi() {
  renderOcrProgressUi();

  const activeOcrLang = getActiveOcrLang();
  document.querySelectorAll('.ocr-lang-btn').forEach((btn) => {
    const isActive = btn.dataset.ocrLang === activeOcrLang;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
  });

  const abCount = ocrState.abilityCards.length;
  const stCount = ocrState.statusCards.length;
  const pill = document.getElementById('ocrStatusPill');
  if (pill) {
    if (ocrProcessing) {
      pill.hidden = false;
      pill.className = 'ocr-pill busy';
      pill.textContent = ocrProgressInfo ? getOcrStageDisplay(ocrProgressInfo) : t('ocrPillWorking');
    } else if (abCount > 0 || stCount > 0) {
      pill.hidden = false;
      const warnCount = (ocrState.resolvedSets || []).reduce((acc, s) => acc + (s.warnings && s.warnings.length ? 1 : 0), 0);
      if (abCount > 0 && stCount > 0) {
        pill.className = warnCount > 0 ? 'ocr-pill partial' : 'ocr-pill complete';
        pill.textContent = warnCount > 0
          ? t('ocrPillSavedWarn', { count: warnCount })
          : t('ocrPillComplete');
      } else {
        pill.className = 'ocr-pill partial';
        pill.textContent = abCount > 0 ? t('ocrPillWaitStatus') : t('ocrPillWaitAbility');
      }
    } else {
      pill.hidden = true;
    }
  }

  const abBox = document.getElementById('ocrAbilityBox');
  const abTxt = document.getElementById('ocrAbilityState');
  if (abBox && abTxt) {
    abBox.classList.toggle('saved', abCount > 0);
    abTxt.textContent = abCount > 0 ? t('ocrSavedSlots', { count: abCount }) : t('ocrUnregistered');
  }

  const stBox = document.getElementById('ocrStatusBox');
  const stTxt = document.getElementById('ocrStatusState');
  if (stBox && stTxt) {
    stBox.classList.toggle('saved', stCount > 0);
    stTxt.textContent = stCount > 0 ? t('ocrSavedSlots', { count: stCount }) : t('ocrUnregistered');
  }

  const clearBtn = document.getElementById('ocrClearBtn');
  if (clearBtn) {
    clearBtn.style.display = (abCount > 0 || stCount > 0 || ocrSessionScreens.length > 0) ? '' : 'none';
  }

  const strip = document.getElementById('ocrThumbsStrip');
  if (strip) {
    if (!ocrSessionScreens.length) {
      strip.hidden = true;
      strip.innerHTML = '';
    } else {
      strip.hidden = false;
      strip.innerHTML = ocrSessionScreens.map((sc) => `
        <div class="ocr-thumb-card">
          <img src="${sc.previewUrl}" alt="${escapeOcrHtml(sc.name)}" />
          <div class="ocr-thumb-meta">
            <div class="ocr-tab-switch">
              <button type="button" class="${sc.tabType === 'ability' ? 'active' : ''}" onclick="toggleOcrSessionScreenTab('${escapeOcrHtml(sc.id)}', 'ability')">${escapeOcrHtml(t('ocrTabBtnAbility'))}</button>
              <button type="button" class="${sc.tabType === 'status' ? 'active' : ''}" onclick="toggleOcrSessionScreenTab('${escapeOcrHtml(sc.id)}', 'status')">${escapeOcrHtml(t('ocrTabBtnStatus'))}</button>
            </div>
            <button type="button" class="btn" style="padding:3px 7px;font-size:11px;" onclick="removeOcrSessionScreen('${escapeOcrHtml(sc.id)}')">${escapeOcrHtml(t('ocrRemoveBtn'))}</button>
          </div>
        </div>
      `).join('');
    }
  }

  const summaryBox = document.getElementById('ocrSummaryBox');
  if (summaryBox) {
    const sets = ocrState.resolvedSets || [];
    if (!sets.length) {
      summaryBox.hidden = true;
      summaryBox.innerHTML = '';
    } else {
      summaryBox.hidden = false;
      summaryBox.innerHTML = sets.map((s) => {
        const hasWarn = Array.isArray(s.warnings) && s.warnings.length > 0;
        const dexSp = s.speciesId ? D.dex[s.speciesId] : null;
        const speciesTitle = dexSp
          ? window.APP_I18N.pickNameForUi(dexSp)
          : (currentUiLang === 'en' ? (s.speciesName || s.speciesKo) : (s.speciesKo || s.speciesName)) || t('ocrUnknownSpecies');
        const spTotal = Object.values(s.sp || {}).reduce((a, b) => a + (b || 0), 0);
        const natureObj = NATURES[s.nature];
        const natureDisp = natureObj ? window.APP_I18N.pickNameForUi(natureObj, s.nature) : (s.nature || 'Serious');
        const natLabel = currentUiLang === 'ko' ? (s.nature || natureDisp) : natureDisp;
        const statusText = hasWarn
          ? s.warnings.join(' · ')
          : t('ocrVerifiedRow', { nature: natLabel, sp: spTotal });
        return `
          <div class="ocr-summary-row ${hasWarn ? 'warn' : 'ok'}">
            <strong><span class="ocr-slot-badge">${hasWarn ? '!' : '✓'}</span> #${s.slot + 1} ${escapeOcrHtml(speciesTitle)}</strong>
            <span>${escapeOcrHtml(statusText)}</span>
          </div>`;
      }).join('');
    }
  }

  const prevWrap = document.getElementById('ocrPreviewWrap');
  const prevText = document.getElementById('ocrShowdownPreview');
  if (prevWrap && prevText) {
    if (ocrState.showdownText) {
      prevWrap.hidden = false;
      prevText.value = ocrState.showdownText;
    } else {
      prevWrap.hidden = true;
      prevText.value = '';
    }
  }
}

function hydrateExistingMovesOntoStatusSets(sets, db) {
  if (!currentParty.length || !db || typeof POKEMON_DATA === 'undefined') return;
  const dexItems = POKEMON_DATA.items || {};
  const dexAbils = POKEMON_DATA.abilities || {};
  const dexMoves = POKEMON_DATA.moves || {};

  for (let i = 0; i < sets.length; i++) {
    const s = sets[i];
    const prev = currentParty[i];
    if (!s || !prev || !s.speciesId || s.speciesId !== prev.speciesId) continue;

    if (!s.itemName && prev.itemId && dexItems[prev.itemId]) {
      s.itemId = prev.itemId;
      s.itemName = dexItems[prev.itemId].name;
      s.itemKo = dexItems[prev.itemId].ko || s.itemName;
    }
    if (!s.abilityName && prev.abilityId && dexAbils[prev.abilityId]) {
      s.abilityId = prev.abilityId;
      s.abilityName = dexAbils[prev.abilityId].name;
      s.abilityKo = dexAbils[prev.abilityId].ko || s.abilityName;
    }
    if ((!s.moves || s.moves.every((m) => !m.name)) && Array.isArray(prev.moves)) {
      s.moves = prev.moves.map((mvId) => {
        const mv = mvId ? dexMoves[mvId] : null;
        return mv
          ? { id: mvId, name: mv.name, ko: mv.ko || mv.name, ocr: '', score: 1 }
          : { id: '', name: '', ko: '', ocr: '', score: 0 };
      });
    }
  }
}

function applyOcrMergeAndRefresh(db, customToast, opts = {}) {
  const abilityScreens = ocrState.abilityCards.length ? [ocrState.abilityCards] : [];
  const statusScreens = ocrState.statusCards.length ? [ocrState.statusCards] : [];

  if (!abilityScreens.length && !statusScreens.length) {
    ocrState.resolvedSets = [];
    ocrState.showdownText = '';
    ocrState.updatedAt = null;
    saveStateToStorage();
    renderOcrStatusUi();
    return;
  }

  const sets = window.ChampionsOcr.mergeAndResolveTeam(abilityScreens, statusScreens, db, { uiLang: currentUiLang });
  if (!abilityScreens.length && statusScreens.length && currentParty.length) {
    hydrateExistingMovesOntoStatusSets(sets, db);
  }

  const showdown = window.ChampionsOcr.formatTeamShowdown(sets, db, {
    includeLevel50: true,
    includeGender: true,
    statMode: 'champions'
  });

  ocrState.resolvedSets = sets;
  ocrState.showdownText = showdown;
  ocrState.updatedAt = Date.now();

  if (!opts.skipPartyReset) {
    const pasteEl = document.getElementById('pasteInput');
    if (pasteEl) pasteEl.value = showdown;

    const megaAuto = document.getElementById('megaModeSelect').value === 'auto';
    const parsed = parseShowdownPaste(showdown, megaAuto, { skipEvConversion: true });

    if (parsed.party.length > 0) {
      lastErrorKey = '';
      lastErrorMsg = '';
      currentParty = parsed.party;
    }
    renderSheet();
  } else {
    saveStateToStorage();
  }
  renderOcrStatusUi();

  if (opts.skipToast) return;
  if (customToast) {
    showToast(customToast);
    return;
  }

  const hasAb = ocrState.abilityCards.length > 0;
  const hasSt = ocrState.statusCards.length > 0;
  const partyLen = currentParty.length || sets.length;
  if (hasAb && hasSt) {
    const warnSlots = sets.filter((s) => s.warnings && s.warnings.length > 0).length;
    showToast(
      warnSlots > 0
        ? t('toastOcrMergedWarn', { count: partyLen, warn: warnSlots })
        : t('toastOcrMergedOk', { count: partyLen }),
    );
  } else if (hasAb) {
    showToast(t('toastOcrOnlyAb', { count: partyLen }));
  } else {
    showToast(t('toastOcrOnlySt', { count: partyLen }));
  }
}

async function handleScreenshotFiles(fileList) {
  if (!window.ChampionsOcr) {
    showToast(t('toastOcrNotLoaded'));
    return;
  }
  if (ocrProcessing) {
    showToast(t('toastOcrBusy'));
    return;
  }

  const files = Array.from(fileList || []).filter(isImageFile);
  if (!files.length) return;

  ocrProcessing = true;
  formatOcrProgress({ stage: t('ocrStagePrepare'), ratio: 0.05 });
  renderOcrStatusUi();

  const seenTabsInBatch = new Set();
  let teamResetByNewParty = false;

  try {
    for (let idx = 0; idx < files.length; idx++) {
      const file = files[idx];
      formatOcrProgress({
        stage: t('ocrStageBatch', { idx: idx + 1, total: files.length }),
        ratio: Math.min(0.95, 0.1 + (idx / files.length) * 0.8),
      });
      renderOcrStatusUi();

      const loaded = await window.ChampionsOcr.loadImageFileToCanvas(file);
      const res = await window.ChampionsOcr.analyzeAndRecognizeCanvas(loaded.canvas, {
        ocrLang: getActiveOcrLang(),
        onProgress: formatOcrProgress,
      });
      ocrDbRef = res.db;

      const tabType = res.tabType;
      const newCards = tabType === 'ability' ? res.abilityCards : res.statusCards;
      const otherTab = tabType === 'ability' ? 'status' : 'ability';
      const otherCards = otherTab === 'ability' ? ocrState.abilityCards : ocrState.statusCards;

      if (!seenTabsInBatch.has(otherTab) && otherCards.length > 0) {
        if (!window.ChampionsOcr.areScreensCompatibleTeam(newCards, otherCards, res.db)) {
          if (otherTab === 'ability') ocrState.abilityCards = [];
          else ocrState.statusCards = [];
          ocrSessionScreens = ocrSessionScreens.filter((s) => s.tabType !== otherTab);
          teamResetByNewParty = true;
        }
      }

      seenTabsInBatch.add(tabType);
      if (tabType === 'ability') ocrState.abilityCards = newCards;
      else ocrState.statusCards = newCards;

      ocrSessionScreens = ocrSessionScreens.filter((s) => s.tabType !== tabType);
      ocrSessionScreens.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name || `${tabType}.png`,
        tabType,
        canvas: loaded.canvas,
        previewUrl: loaded.previewUrl,
        abilityCards: res.abilityCards,
        statusCards: res.statusCards,
      });
    }

    if (ocrDbRef) {
      const note = teamResetByNewParty ? t('toastOcrNewPartyReset') : '';
      applyOcrMergeAndRefresh(ocrDbRef, note || undefined);
    }
  } catch (err) {
    console.error('[ChampionsOCR]', err);
    showToast(err && err.message ? err.message : t('toastOcrGenericError'));
  } finally {
    ocrProcessing = false;
    ocrProgressInfo = null;
    renderOcrStatusUi();
  }
}

async function toggleOcrSessionScreenTab(screenId, nextTab) {
  if (ocrProcessing) return;
  const idx = ocrSessionScreens.findIndex((s) => s.id === screenId);
  if (idx === -1) return;
  const sc = ocrSessionScreens[idx];
  if (sc.tabType === nextTab) return;

  ocrProcessing = true;
  const tabWord = t(nextTab === 'ability' ? 'ocrTabWordAbility' : 'ocrTabWordStatus');
  formatOcrProgress({ stage: t('ocrStageRetab', { tab: tabWord }), ratio: 0.4 });
  renderOcrStatusUi();

  try {
    const res = await window.ChampionsOcr.analyzeAndRecognizeCanvas(sc.canvas, {
      overrideTab: nextTab,
      ocrLang: getActiveOcrLang(),
      onProgress: formatOcrProgress,
    });
    ocrDbRef = res.db;

    const oldTab = sc.tabType;
    sc.tabType = nextTab;
    sc.abilityCards = res.abilityCards;
    sc.statusCards = res.statusCards;

    if (oldTab === 'ability') ocrState.abilityCards = [];
    else ocrState.statusCards = [];

    ocrSessionScreens = ocrSessionScreens.filter((item) => item.id === sc.id || item.tabType !== nextTab);

    if (nextTab === 'ability') ocrState.abilityCards = res.abilityCards;
    else ocrState.statusCards = res.statusCards;

    applyOcrMergeAndRefresh(res.db);
  } catch (err) {
    console.error('[ChampionsOCR]', err);
    showToast(err && err.message ? err.message : t('toastOcrRetabError'));
  } finally {
    ocrProcessing = false;
    ocrProgressInfo = null;
    renderOcrStatusUi();
  }
}

async function removeOcrSessionScreen(screenId) {
  const sc = ocrSessionScreens.find((s) => s.id === screenId);
  if (!sc) return;
  ocrSessionScreens = ocrSessionScreens.filter((s) => s.id !== screenId);
  if (sc.tabType === 'ability') ocrState.abilityCards = [];
  else ocrState.statusCards = [];

  if (ocrState.abilityCards.length || ocrState.statusCards.length) {
    const db = ocrDbRef || await window.ChampionsOcr.loadDb();
    ocrDbRef = db;
    applyOcrMergeAndRefresh(db, t('toastOcrScreenRemoved'));
  } else {
    ocrState.resolvedSets = [];
    ocrState.showdownText = '';
    ocrState.updatedAt = null;
    saveStateToStorage();
    renderOcrStatusUi();
  }
}

function clearOcrState() {
  ocrSessionScreens = [];
  ocrModelLang = null;
  ocrState = sanitizeSavedOcrState(null);
  saveStateToStorage();
  renderOcrStatusUi();
  showToast(t('toastOcrCleared'));
}

async function setOcrModelLanguage(nextLang) {
  if (ocrProcessing) {
    showToast(t('toastOcrBusy'));
    return;
  }
  const norm = nextLang === 'ja' ? 'ja' : 'ko';
  const prev = getActiveOcrLang();
  ocrModelLang = norm;
  renderOcrStatusUi();
  saveStateToStorage();

  if (prev === norm || !ocrSessionScreens.length || !window.ChampionsOcr) return;

  ocrProcessing = true;
  formatOcrProgress({ stage: t('ocrStageRelang'), ratio: 0.15 });
  renderOcrStatusUi();

  try {
    ocrState.abilityCards = [];
    ocrState.statusCards = [];
    for (const sc of ocrSessionScreens) {
      const res = await window.ChampionsOcr.analyzeAndRecognizeCanvas(sc.canvas, {
        overrideTab: sc.tabType,
        ocrLang: norm,
        onProgress: formatOcrProgress,
      });
      ocrDbRef = res.db;
      sc.abilityCards = res.abilityCards;
      sc.statusCards = res.statusCards;
      if (sc.tabType === 'ability') ocrState.abilityCards = res.abilityCards;
      else ocrState.statusCards = res.statusCards;
    }
    if (ocrDbRef) {
      applyOcrMergeAndRefresh(
        ocrDbRef,
        t('toastOcrRelangDone', { lang: norm === 'ja' ? 'JP' : 'KO / EN' }),
      );
    }
  } catch (err) {
    console.error('[ChampionsOCR]', err);
    showToast(err && err.message ? err.message : t('toastOcrGenericError'));
  } finally {
    ocrProcessing = false;
    ocrProgressInfo = null;
    renderOcrStatusUi();
  }
}

function copyOcrShowdownText() {
  const text = ocrState.showdownText || exportToShowdownPaste(currentParty);
  if (!text) return;
  navigator.clipboard.writeText(text).then(() => showToast(t('toastCopied')));
}

function openPasteWithOcrText() {
  const text = ocrState.showdownText || exportToShowdownPaste(currentParty);
  closeOcrModal();
  openPasteModal();
  if (text) {
    document.getElementById('pasteInput').value = text;
  }
}


// ==================== SYSTEMATIC SINGLES & DOUBLES ANALYZER UI ====================
const META_THREAT_STORAGE_KEY = 'poke_champions_meta_threats_v2';
const META_THREAT_DELTA_KEY = 'poke_champions_meta_threats_delta_v3';
const META_SOURCE_STORAGE_KEY = 'champions_meta_source_v1';

function loadSavedMetaSource() {
  return 'ranked';
}

const azState = {
  includeModifiers: true,
  megaOverride: 'auto', // 'auto' | 'mega' | 'base'
  spTargetBulk: 'meta', // 'meta' | 'h2' | 'h32' | 'hbhd' | 'full'
  metaSource: 'ranked', // official live Ranked only
  activeSubTab: 'overview', // legacy deep-link fallback
  openFolderId: null, // 'archetype' | 'defense' | 'offense' | 'picksRoles' | 'meta' | 'finder'
  folderModalTab: {},
  folderSearch: {},
  folderSelectedKey: {},
  cockpitArchTab: 'audits',  // 'audits' | 'catalog'
  cockpitTypeMode: 'def',    // 'def' | 'off'
  cockpitSelDefType: null,
  cockpitSelOffType: null,
  cockpitShowAllTypes: false,
  cockpitShowAllAudits: false,
  dockCollapsed: true,
  collapsedSecs: { combo: false, solid: false, emptyRec: false },
  showAllEmptyRec: false,
  metaShowAll: false,
  uncoveredPoolShowAll: false,
  uncoveredPoolShowCov: true,
  uncoveredPoolSort: 'partyRisk', // 'partyRisk' | 'rankedTier' | 'offense'
  rankedSyncing: false,
  showArchetypeGuide: true,
  archGuideMode: null,
  pairFilter: 'best',   // 'best' | 'risky' | 'all'
  showFullDefTable: false,
  showFullOffGrid: false,
  pickedIndices: [],
  sandbox: null, // { slotIndex, speciesId, customSlot }
  showFinder: false,
  finderFiltersOpen: false,
  finderTargetSlot: 0,
  finder: {
    resist1: '',
    resist2: '',
    roleKey: '',
    offType: '',
    threatTargetId: '',
    threatAtkTypes: [],
    champOnly: true,
    includeMega: true,
    sortBy: 'simThreat'
  }
};

const ROLE_DEFS_BY_MODE = {
  doubles: [
    { key: 'protect', labelKey: 'azRoleProtect' },
    { key: 'fakeout', labelKey: 'azRoleFakeout' },
    { key: 'redirection', labelKey: 'azRoleRedir' },
    { key: 'wideguard', labelKey: 'azRoleWideguard' },
    { key: 'quickguard', labelKey: 'azRoleQuickguard' },
    { key: 'tailwind', labelKey: 'azRoleTailwind' },
    { key: 'trickroom', labelKey: 'azRoleTrickroom' },
    { key: 'speedDrop', labelKey: 'azRoleSpeedDrop' },
    { key: 'priority', labelKey: 'azRolePriority' },
    { key: 'intimidate', labelKey: 'azRoleIntimidate' },
    { key: 'mitigation', labelKey: 'azRoleMitigation' },
    { key: 'weatherTerrain', labelKey: 'azRoleWeatherTerrain' }
  ],
  singles: [
    { key: 'setup', labelKey: 'azRoleSetup' },
    { key: 'priority', labelKey: 'azRolePriority' },
    { key: 'pivot', labelKey: 'azRolePivot' },
    { key: 'recovery', labelKey: 'azRoleRecovery' },
    { key: 'hazards', labelKey: 'azRoleHazards' },
    { key: 'hazardRemoval', labelKey: 'azRoleHazardRemoval' },
    { key: 'statusMoves', labelKey: 'azRoleStatusMoves' },
    { key: 'antiSetup', labelKey: 'azRoleAntiSetup' },
    { key: 'itemControl', labelKey: 'azRoleItemControl' },
    { key: 'screens', labelKey: 'azRoleScreens' },
    { key: 'sashScarf', labelKey: 'azRoleSashScarf' },
    { key: 'weatherTerrain', labelKey: 'azRoleWeatherTerrain' }
  ]
};

function getMetaThreatDeltaKey(mode, source) {
  const m = mode === 'singles' ? 'singles' : 'doubles';
  const src = (source || azState.metaSource) === 'sim' ? 'sim' : 'ranked';
  return `${m}_${src}`;
}

function loadMetaThreatDelta(mode, source) {
  const m = mode === 'singles' ? 'singles' : 'doubles';
  const src = (source || azState.metaSource) === 'sim' ? 'sim' : 'ranked';
  const key = getMetaThreatDeltaKey(m, src);
  const empty = { added: [], removed: [], tierOverrides: {} };
  try {
    const raw = localStorage.getItem(META_THREAT_DELTA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const entry = parsed && (parsed[key] || (src === 'sim' ? parsed[m] : null));
      if (entry) {
        return {
          added: Array.isArray(entry.added) ? entry.added : [],
          removed: Array.isArray(entry.removed) ? entry.removed : [],
          tierOverrides: (entry.tierOverrides && typeof entry.tierOverrides === 'object') ? entry.tierOverrides : {}
        };
      }
    }
  } catch (_) {}
  return empty;
}

function saveMetaThreatDelta(mode, delta, source) {
  const m = mode === 'singles' ? 'singles' : 'doubles';
  const key = getMetaThreatDeltaKey(m, source);
  try {
    const raw = localStorage.getItem(META_THREAT_DELTA_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    parsed[key] = delta;
    localStorage.setItem(META_THREAT_DELTA_KEY, JSON.stringify(parsed));
  } catch (_) {}
}

function getCustomMetaThreats(mode) {
  const m = mode === 'singles' ? 'singles' : 'doubles';
  const A = window.DoublesAnalyzer;
  const metaSource = azState.metaSource === 'sim' ? 'sim' : 'ranked';
  const basePresets = (A && typeof A.getMetaThreatsPreset === 'function')
    ? A.getMetaThreatsPreset(m, { metaSource })
    : ((A && typeof A.getSimMetaThreatsPreset === 'function')
      ? A.getSimMetaThreatsPreset(m)
      : ((A && A.META_THREAT_PRESETS && A.META_THREAT_PRESETS[m]) || []).map(x => ({ ...x, atkTypes: [...(x.atkTypes || [])] })));
  const delta = loadMetaThreatDelta(m, metaSource);
  const removedSet = new Set(delta.removed || []);
  const tierOverrides = delta.tierOverrides || {};
  const merged = [];
  const seen = new Set();

  for (const item of (delta.added || [])) {
    if (!item || !item.speciesId || seen.has(item.speciesId) || removedSet.has(item.speciesId)) continue;
    seen.add(item.speciesId);
    merged.push({
      ...item,
      atkTypes: [...(item.atkTypes || [])],
      speTier: tierOverrides[item.speciesId] || item.speTier || 'max+',
      isCustomAdded: true
    });
  }
  for (const base of basePresets) {
    if (!base || !base.speciesId || seen.has(base.speciesId) || removedSet.has(base.speciesId)) continue;
    seen.add(base.speciesId);
    merged.push({
      ...base,
      atkTypes: [...(base.atkTypes || [])],
      speTier: tierOverrides[base.speciesId] || base.speTier || 'max+'
    });
  }
  return merged;
}

function saveCustomMetaThreats(mode, list) {
  const m = mode === 'singles' ? 'singles' : 'doubles';
  const A = window.DoublesAnalyzer;
  const metaSource = azState.metaSource === 'sim' ? 'sim' : 'ranked';
  const basePresets = (A && typeof A.getMetaThreatsPreset === 'function')
    ? A.getMetaThreatsPreset(m, { metaSource })
    : ((A && typeof A.getSimMetaThreatsPreset === 'function') ? A.getSimMetaThreatsPreset(m) : []);
  const baseIds = new Set(basePresets.map(x => x.speciesId));
  const baseTierMap = new Map(basePresets.map(x => [x.speciesId, x.speTier]));
  const keptIds = new Set((list || []).map(x => x.speciesId));
  const added = [];
  const tierOverrides = {};
  for (const item of (list || [])) {
    if (!item || !item.speciesId) continue;
    if (!baseIds.has(item.speciesId)) {
      added.push({ speciesId: item.speciesId, atkTypes: [...(item.atkTypes || [])], speTier: item.speTier || 'max+' });
    } else if (item.speTier && item.speTier !== baseTierMap.get(item.speciesId)) {
      tierOverrides[item.speciesId] = item.speTier;
    }
  }
  const removed = [...baseIds].filter(id => !keptIds.has(id));
  saveMetaThreatDelta(m, { added, removed, tierOverrides }, metaSource);
}

function setAzMetaSource() {
  azState.metaSource = 'ranked';
  if (typeof updateAzTopBadge === 'function') updateAzTopBadge();
  if (typeof renderAnalyzer === 'function') renderAnalyzer();
}

function getAzRiskTierLabel(tier) {
  const key = `azRiskTierLabel_${tier || 'C'}`;
  const lbl = t(key);
  return lbl && lbl !== key ? lbl : String(tier || 'C');
}

function formatAzRiskMetaTip(metaRisk) {
  if (!metaRisk) return '';
  const tier = metaRisk.tier || 'C';
  const label = getAzRiskTierLabel(tier);
  const score = (Number(metaRisk.score) || 0).toFixed(1);
  if (metaRisk.rank) {
    const div = (Number(metaRisk.diversityMult) || 1).toFixed(2);
    return t('azRiskMetaTip', { label, score, rank: metaRisk.rank, div });
  }
  return t('azRiskMetaTipUnranked', { label, score });
}

function formatAzRiskPartyTip(metaRisk, partyRisk) {
  if (!partyRisk) return formatAzRiskMetaTip(metaRisk);
  const rankPart = partyRisk.rank ? ` #${partyRisk.rank}` : '';
  return t('azRiskPartyTip', {
    label: getAzRiskTierLabel(partyRisk.tier),
    score: (Number(partyRisk.score) || 0).toFixed(1),
    baseLabel: getAzRiskTierLabel(partyRisk.baseTier || (metaRisk && metaRisk.tier) || 'C'),
    rankPart,
    weak: Number(partyRisk.weakCount) || 0,
    total: Number(partyRisk.activeCount) || 1,
    safe: Number(partyRisk.safeCount) || 0
  });
}

function renderAzRiskTierBadge(metaRisk, opts = {}) {
  const mode = opts.mode || 'meta'; // 'meta' | 'party' | 'compact'
  const partyRisk = opts.partyRisk || null;
  if (mode === 'party' && partyRisk) {
    const tier = partyRisk.tier || 'C';
    const tierLabel = getAzRiskTierLabel(tier);
    const elevated = Boolean(partyRisk.elevated);
    const tip = formatAzRiskPartyTip(metaRisk, partyRisk);
    const badgeTxt = elevated
      ? t('azRiskBadgePartyUp', { label: tierLabel })
      : t('azRiskBadgeParty', { label: tierLabel });
    const rankBit = (opts.showRank && partyRisk.rank)
      ? `<span class="az-risk-tier-rank">· #${partyRisk.rank}</span>`
      : '';
    return `<span class="az-risk-tier-pill tier-${escapeOcrHtml(tier)}${elevated ? ' is-party-elevated' : ''}${opts.compact ? ' is-compact' : ''}" title="${escapeOcrHtml(tip)}"><span class="az-risk-tier-grade">${escapeOcrHtml(badgeTxt)}</span>${rankBit}</span>`;
  }
  if (!metaRisk) return '';
  const tier = metaRisk.tier || 'C';
  const tierLabel = getAzRiskTierLabel(tier);
  const tip = formatAzRiskMetaTip(metaRisk);
  if (mode === 'compact') {
    const txt = (opts.hideRank || !metaRisk.rank)
      ? t('azRiskCompactUnranked', { label: tierLabel })
      : t('azRiskCompactRank', { label: tierLabel, rank: metaRisk.rank });
    return `<span class="az-risk-tier-pill tier-${escapeOcrHtml(tier)} is-compact" title="${escapeOcrHtml(tip)}"><span class="az-risk-tier-grade">${escapeOcrHtml(txt)}</span></span>`;
  }
  const txt = (!opts.hideRank && metaRisk.rank)
    ? t('azRiskBadgeMeta', { label: tierLabel, rank: metaRisk.rank })
    : t('azRiskBadgeMetaOnly', { label: tierLabel });
  return `<span class="az-risk-tier-pill tier-${escapeOcrHtml(tier)}" title="${escapeOcrHtml(tip)}"><span class="az-risk-tier-grade">${escapeOcrHtml(txt)}</span></span>`;
}

async function refreshLiveRankedMeta(isManual = false) {
  const A = window.DoublesAnalyzer;
  if (!A || typeof A.ensureLiveRankedMeta !== 'function') return;
  if (azState.rankedSyncing) return;
  azState.rankedSyncing = true;
  const btn = document.getElementById('azRankedSyncBtn');
  if (btn) btn.classList.add('is-syncing');
  try {
    const res = await A.ensureLiveRankedMeta({ forceReload: isManual });
    const st = typeof A.getLiveRankedMetaStatus === 'function' ? A.getLiveRankedMetaStatus() : {};
    if (res && res.error && !res.data) {
      if (isManual) showToast(t('toastRankedLoadFail'));
      return;
    }
    if (document.getElementById('editorModal') && document.getElementById('editorModal').classList.contains('open')) {
      renderEditorRankedItems(editingSlotIdx);
      renderEditorRankedRef(editingSlotIdx);
    }
    if (typeof updateAzTopBadge === 'function') updateAzTopBadge();
    if (activeMainView === 'analyzer' && typeof renderAnalyzer === 'function') renderAnalyzer();
    if (isManual) {
      if (res && res.error) {
        showToast(t('toastRankedLoadFail'));
      } else {
        const shortDate = (st.generatedAt || '').slice(0, 10) || '-';
        showToast(t(res && (res.updated || res.firstLoad) ? 'toastRankedUpdated' : 'toastRankedUpToDate', { date: shortDate }));
      }
    }
  } catch (_) {
    if (isManual) showToast(t('toastRankedLoadFail'));
  } finally {
    azState.rankedSyncing = false;
    const btn2 = document.getElementById('azRankedSyncBtn');
    if (btn2) btn2.classList.remove('is-syncing');
  }
}

async function refreshSimMetaStats(isManual = false) {
  const A = window.DoublesAnalyzer;
  if (!A || typeof A.ensureSimMetaStats !== 'function') return;
  if (azState.simSyncing) return;
  if (isManual) {
    azState.simSyncing = true;
    const btn = document.getElementById('azSimSyncBtn');
    if (btn) btn.classList.add('is-syncing');
  }
  try {
    const res = await A.ensureSimMetaStats({ forceReload: true });
    const st = A.getSimMetaStatus();
    if (res && res.error) {
      if (isManual) showToast(t('toastSimLoadFail'));
      return;
    }
    if (res && (res.updated || res.firstLoad)) {
      if (typeof updateAzTopBadge === 'function') updateAzTopBadge();
      if (activeMainView === 'analyzer' && typeof renderAnalyzer === 'function') renderAnalyzer();
      const shortDate = (st.generatedAt || '').slice(0, 16).replace('T', ' ');
      showToast(t('toastSimUpdated', { battles: (st.totalBattles || 0).toLocaleString(), date: shortDate || '-' }));
    } else if (isManual) {
      if (activeMainView === 'analyzer' && typeof renderAnalyzer === 'function') renderAnalyzer();
      showToast(t('toastSimUpToDate', { battles: (st.totalBattles || 0).toLocaleString() }));
    }
  } catch (_) {
    if (isManual) showToast(t('toastSimLoadFail'));
  } finally {
    azState.simSyncing = false;
    const btn = document.getElementById('azSimSyncBtn');
    if (btn) btn.classList.remove('is-syncing');
  }
}

function getSimArchLabel(key) {
  const k = `azSimArch_${key}`;
  const txt = t(k);
  return txt && txt !== k ? txt : key;
}

function getSimWeatherLabel(weatherType) {
  const clean = String(weatherType || '').replace(/^weather_/, '');
  const k = `azSimWeather_${clean}`;
  const txt = t(k);
  return txt && txt !== k ? txt : clean;
}

function resolveSpeciesInputId(rawName) {
  const s = String(rawName || '').trim();
  if (!s) return '';
  if (D.dex[s]) return s;
  if (typeof LOOKUP !== 'undefined' && LOOKUP.dex) {
    const k1 = typeof toKey === 'function' ? LOOKUP.dex[toKey(s)] : '';
    if (k1 && D.dex[k1]) return k1;
    const k2 = typeof toEnKey === 'function' ? LOOKUP.dex[toEnKey(s)] : '';
    if (k2 && D.dex[k2]) return k2;
  }
  return '';
}

function azPick(obj, fallback = '-') {
  return window.APP_I18N ? window.APP_I18N.pickNameForUi(obj, fallback) : (obj ? (obj.ko || obj.name || fallback) : fallback);
}

function fmtMultLabel(mult) {
  if (mult === 0) return '0×';
  if (mult === 0.25) return '¼×';
  if (mult === 0.5) return '½×';
  if (mult === 1) return '·';
  return `${mult}×`;
}

function multCssClass(mult) {
  if (mult === 0) return 'az-mult-0';
  if (mult <= 0.25) return 'az-mult-025';
  if (mult <= 0.5) return 'az-mult-05';
  if (mult >= 3) return 'az-mult-4';
  if (mult >= 2) return 'az-mult-2';
  if (mult > 1) return 'az-mult-15';
  return 'az-mult-1';
}

function formatAzAuditMessage(au) {
  if (!au) return '';
  const p = {};
  for (const [k, v] of Object.entries(au.params || {})) {
    if ((k === 'name' || k === 'setter' || k === 'move' || k === 'item' || k === 'terrain' || k === 'altMon' || k === 'altItem') && v && typeof v === 'object') {
      p[k] = azPick(v);
    } else if (k === 'items' && Array.isArray(v)) {
      p.items = v.map(it => azPick(it)).join(' · ');
    } else if (k === 'move' && !v) {
      p[k] = '-';
    } else if (k === 'slots' && Array.isArray(v)) {
      p.names = v.map(x => {
        const base = `#${x.slot} ${azPick(x.sp)}`;
        if (x.move) {
          const mvNm = azPick(x.move);
          return x.acc ? `${base}(${mvNm} ${x.acc}%)` : `${base}(${mvNm})`;
        }
        return base;
      }).join(', ');
    } else if (k === 'threats' && Array.isArray(v)) {
      p.threats = v.map(sp => azPick(sp)).join(' · ');
    } else if ((k === 'myArch' || k === 'oppArch') && typeof v === 'string') {
      p[k] = getSimArchLabel(v);
    } else if ((k === 'nature' || k === 'suggestedNature') && v) {
      p[k] = azPick(NATURES[v] || { name: v, ko: v });
    } else if (k === 'type' && typeof v === 'string') {
      p[k] = TYPE_INFO[v] ? azPick(TYPE_INFO[v]) : v;
    } else if (k === 'types' && Array.isArray(v)) {
      p.types = v.map(tp => (TYPE_INFO[tp] ? azPick(TYPE_INFO[tp]) : tp)).join(' · ');
    } else {
      p[k] = v;
    }
  }
  return t(au.key, p);
}

function updateAzTopBadge(precomputedAnalysis = null) {
  const badge = document.getElementById('azTopBadge');
  if (!badge || !window.DoublesAnalyzer) return;
  const activeCount = (currentParty || []).filter(s => s && s.speciesId).length;
  if (!activeCount) {
    badge.className = 'az-tab-badge';
    badge.textContent = t('azBadgeEmpty');
    return;
  }
  const analysis = precomputedAnalysis || window.DoublesAnalyzer.analyzeParty(currentParty, {
    includeModifiers: azState.includeModifiers,
    megaOverride: azState.megaOverride,
    battleMode,
    skipMetaThreats: true,
    skipSpNature: true,
    skipUncoveredPool: true
  });
  const critCount = analysis.defense.criticalTypes.length;
  const seedWarnCount = (analysis.audits || []).filter(a => String(a.id || '').startsWith('seed_no_terrain_')).length;
  const multiMegaWarn = analysis.rules && analysis.rules.megaStoneCount >= 2;
  const setSplitTabBadge = (cls, text, count) => {
    const numStr = String(count);
    const label = String(text || '').replace(numStr, '').trim();
    if (label) {
      badge.className = `az-tab-badge ${cls} is-split`;
      badge.innerHTML = `<span class="az-split-lbl">${escapeOcrHtml(label)}</span><span class="az-split-val">${escapeOcrHtml(numStr)}</span>`;
    } else {
      badge.className = `az-tab-badge ${cls}`;
      badge.textContent = text;
    }
  };
  if (critCount > 0) {
    setSplitTabBadge('crit', t('azBadgeCrit', { count: critCount }), critCount);
  } else if (seedWarnCount > 0) {
    setSplitTabBadge('warn', t('azBadgeSeedWarn', { count: seedWarnCount }), seedWarnCount);
  } else if (multiMegaWarn) {
    badge.className = 'az-tab-badge warn';
    badge.textContent = t('azBadgeMegaWarn');
  } else {
    badge.className = 'az-tab-badge ok';
    badge.textContent = t('azBadgeOk');
  }
}

function getTypeContrastStyleFromHex(hex) {
  const raw = String(hex || '#626B75').trim();
  return `background:${raw};color:#FFFFFF;text-shadow:0 1px 1.5px rgba(0,0,0,0.42);`;
}

function getAzTypePillStyle(tp) {
  const key = TYPE_INFO[tp] ? tp : 'Normal';
  const hex = (TYPE_INFO[key] && TYPE_INFO[key].color) || '#9099A1';
  return getTypeContrastStyleFromHex(hex);
}

function renderAzTypePill(tp, labelOverride = '', extraStyle = '') {
  const ti = TYPE_INFO[tp] || TYPE_INFO.Normal;
  const label = labelOverride || azPick(ti);
  return `<span class="az-type-pill" style="${getAzTypePillStyle(tp)}${extraStyle}">${escapeOcrHtml(label)}</span>`;
}

function getAzAbilityShiftDisplay(h) {
  if (!h || !h.typeChangedByAbility || !h.changedByAbilityId) return { note: '', titleAttr: '' };
  const abObj = D.abilities && D.abilities[h.changedByAbilityId];
  const abName = abObj ? azPick(abObj) : h.changedByAbilityId;
  const fromTp = TYPE_INFO[(h.move && h.move.type) || 'Normal'] || TYPE_INFO.Normal;
  const toTp = TYPE_INFO[h.effectiveType || 'Normal'] || TYPE_INFO.Normal;
  const tip = `${azPick(fromTp)} → ${azPick(toTp)} (${abName})`;
  return {
    note: ` (${abName})`,
    titleAttr: ` title="${escapeOcrHtml(tip)}"`
  };
}

function formatTypePillsInline(typeList) {
  return (typeList || []).map(tp => renderAzTypePill(tp)).join('');
}

function renderAzRankedItemPills(info, opts = {}) {
  if (!info || !Array.isArray(info.items) || !info.items.length) return '';
  const maxItems = Math.max(1, Number(opts.limit) || 5);
  const pickedId = toEnKey(opts.pickedItemId || '');
  return info.items.slice(0, maxItems).map(x => {
    const isPicked = Boolean(pickedId && x.itemId === pickedId);
    const cls = isPicked
      ? 'is-picked'
      : (x.conflictInParty ? 'is-dup' : (x.rank === 1 ? 'is-top' : ''));
    const dupSlotsTxt = x.conflictSlotIndices && x.conflictSlotIndices.length
      ? x.conflictSlotIndices.map(si => si + 1).join(', #')
      : '';
    const tip = x.conflictInParty && dupSlotsTxt
      ? t('edRankedItemDupTip', { slots: dupSlotsTxt })
      : `#${x.rank} ${azPick(x.itemEntry)}${x.pct ? ` (${x.pct}%)` : ''}`;
    const dupBadge = (x.conflictInParty && !isPicked)
      ? `<span class="ed-ranked-item-dup">${escapeOcrHtml(t('edRankedItemDupBadge'))}</span>`
      : '';
    if (opts.slotIndex != null) {
      return `
        <button type="button" class="ed-ranked-item-btn${isPicked ? ' is-active' : ''}${x.conflictInParty && !isPicked ? ' is-dup' : ''}" onclick="applyRankedItemToSlot(${Number(opts.slotIndex)}, '${escapeOcrHtml(x.itemId)}')" title="${escapeOcrHtml(tip)}">
          <span class="ed-ranked-item-rank">#${x.rank}</span>
          <span>${escapeOcrHtml(azPick(x.itemEntry))}</span>
          ${x.pct ? `<span class="ed-ranked-item-pct">${x.pct}%</span>` : ''}
          ${dupBadge}
        </button>`;
    }
    return `
      <span class="az-ranked-item-pill ${cls}" title="${escapeOcrHtml(tip)}">
        <span class="az-ri-rk">#${x.rank}</span>
        <span>${escapeOcrHtml(azPick(x.itemEntry))}</span>
        ${x.pct ? `<span class="ed-ranked-item-pct">${x.pct}%</span>` : ''}
        ${dupBadge}
      </span>`;
  }).join('');
}

function buildAzTargetSlotOptionsHtml(selectedIdx, resolvedSlots = null) {
  const sel = Math.max(0, Math.min(5, Number(selectedIdx) || 0));
  return [0, 1, 2, 3, 4, 5].map(idx => {
    const rs = resolvedSlots && resolvedSlots[idx];
    const sl = currentParty[idx];
    const sp = (rs && !rs.empty && rs.activeSp)
      ? rs.activeSp
      : (sl && sl.speciesId && D && D.dex ? D.dex[sl.speciesId] : null);
    const lbl = sp ? `#${idx + 1} ${azPick(sp)}` : `#${idx + 1} (${t('azEmptySlotCta')})`;
    return `<option value="${idx}" ${sel === idx ? 'selected' : ''}>${escapeOcrHtml(lbl)}</option>`;
  }).join('');
}

function setSandboxTargetSlot(slotIdx) {
  const nextIdx = Math.max(0, Math.min(5, Number(slotIdx) || 0));
  azState.finderTargetSlot = nextIdx;
  if (azState.sandbox) {
    azState.sandbox.slotIndex = nextIdx;
    if (azState.sandbox.speciesId && window.DoublesAnalyzer) {
      const tpl = window.DoublesAnalyzer.buildCandidateSlotTemplate(azState.sandbox.speciesId, {
        battleMode,
        metaSource: azState.metaSource,
        party: currentParty,
        replaceSlotIndex: nextIdx
      });
      if (tpl) azState.sandbox.customSlot = tpl;
    }
  }
  renderAnalyzer();
}

function renderAzSandboxPanel(A, baseOpts) {
  if (!azState.sandbox || azState.sandbox.slotIndex == null) return '';
  initEditorDatalists();
  const slotIdx = Math.max(0, Math.min(5, Number(azState.sandbox.slotIndex) || 0));
  const resolvedNow = A && typeof A.resolvePartySlots === 'function'
    ? A.resolvePartySlots(currentParty, { megaOverride: azState.megaOverride })
    : [];
  const origRs = resolvedNow[slotIdx];
  const origSlot = currentParty[slotIdx];
  const origSp = (origRs && !origRs.empty && origRs.activeSp)
    ? origRs.activeSp
    : (origSlot && origSlot.speciesId ? D.dex[origSlot.speciesId] : null);
  const fromLabel = origSp ? `#${slotIdx + 1} ${azPick(origSp)}` : `#${slotIdx + 1} (${t('azEmptySlotCta')})`;
  const candSp = azState.sandbox.speciesId ? D.dex[azState.sandbox.speciesId] : null;
  const candName = candSp ? azPick(candSp) : '';

  const slotStripHtml = [0, 1, 2, 3, 4, 5].map(idx => {
    const rs = resolvedNow[idx];
    const sl = currentParty[idx];
    const sp = (rs && !rs.empty && rs.activeSp)
      ? rs.activeSp
      : (sl && sl.speciesId && D.dex[sl.speciesId] ? D.dex[sl.speciesId] : null);
    const baseSprite = (rs && rs.baseSp && rs.baseSp.sprite) || (sp && sp.sprite) || '';
    const isAct = idx === slotIdx;
    if (!sp) {
      return `
        <button type="button" class="az-sandbox-slot-btn is-empty${isAct ? ' is-active' : ''}" onclick="setSandboxTargetSlot(${idx})" aria-pressed="${isAct ? 'true' : 'false'}">
          <span class="az-sandbox-slot-num">#${idx + 1}</span>
          <span class="az-sandbox-slot-name">${escapeOcrHtml(t('azEmptySlotCta'))}</span>
        </button>`;
    }
    return `
      <button type="button" class="az-sandbox-slot-btn${isAct ? ' is-active' : ''}" onclick="setSandboxTargetSlot(${idx})" aria-pressed="${isAct ? 'true' : 'false'}">
        <img src="${getSpriteUrl(sp.sprite)}" onerror="onSpriteError(this,'${sp.sprite}','${baseSprite}',${sp.num})" alt="" />
        <span class="az-sandbox-slot-num">#${idx + 1}</span>
        <span class="az-sandbox-slot-name">${escapeOcrHtml(azPick(sp))}</span>
      </button>`;
  }).join('');

  let diffBodyHtml = '';
  if (azState.sandbox.customSlot) {
    const diff = A.compareSwapDiff(currentParty, slotIdx, azState.sandbox.customSlot, { ...baseOpts, pickedSlotSet: null, skipMetaThreats: false });
    const fmtDelta = (val, invertGood) => {
      if (val === 0) return `<span class="az-diff-delta flat">(=0)</span>`;
      const isGood = invertGood ? val < 0 : val > 0;
      const sign = val > 0 ? `+${val}` : String(val);
      return `<span class="az-diff-delta ${isGood ? 'good' : 'bad'}">(${sign})</span>`;
    };
    const beforeRisk = diff.before.pickBottlenecks ? diff.before.pickBottlenecks.riskDefTypes.filter(r => r.overlapExposedCombos > 0).length : 0;
    const afterRisk = diff.after.pickBottlenecks ? diff.after.pickBottlenecks.riskDefTypes.filter(r => r.overlapExposedCombos > 0).length : 0;
    const resolvedAll = [...new Set([...diff.resolvedCritTypes, ...diff.resolvedOverlapTypes])];
    const addedAll = [...new Set([...diff.newCritTypes, ...diff.newOverlapTypes])];
    const metaDiffCardHtml = (diff.metaVulnDelta != null)
      ? `<div class="az-diff-card">
           <span class="az-diff-lbl">${escapeOcrHtml(t('azSandboxMetaVuln'))}</span>
           <div class="az-diff-val">${diff.metaVulnBefore} → ${diff.metaVulnAfter} ${fmtDelta(diff.metaVulnDelta, true)}</div>
         </div>`
      : '';
    const metaStrongDiffCardHtml = (diff.metaStrongDelta != null)
      ? `<div class="az-diff-card">
           <span class="az-diff-lbl">${escapeOcrHtml(t('azSandboxMetaStrong'))}</span>
           <div class="az-diff-val">${diff.metaStrongBefore} → ${diff.metaStrongAfter} ${fmtDelta(diff.metaStrongDelta, false)}</div>
         </div>`
      : '';

    diffBodyHtml = `
      <div class="az-sandbox-diffs">
        <div class="az-diff-card">
          <span class="az-diff-lbl">${escapeOcrHtml(t('azSandboxCrit'))}</span>
          <div class="az-diff-val">${diff.before.defense.criticalTypes.length} → ${diff.after.defense.criticalTypes.length} ${fmtDelta(diff.critDelta, true)}</div>
        </div>
        <div class="az-diff-card">
          <span class="az-diff-lbl">${escapeOcrHtml(t('azSandboxOverlap'))}</span>
          <div class="az-diff-val">${diff.before.defense.overlapTypes.length} → ${diff.after.defense.overlapTypes.length} ${fmtDelta(diff.overlapDelta, true)}</div>
        </div>
        <div class="az-diff-card">
          <span class="az-diff-lbl">${escapeOcrHtml(t('azSandboxOff'))}</span>
          <div class="az-diff-val">${diff.before.offense.coveredCount}/18 → ${diff.after.offense.coveredCount}/18 ${fmtDelta(diff.offenseDelta, false)}</div>
        </div>
        <div class="az-diff-card">
          <span class="az-diff-lbl">${escapeOcrHtml(t('azSandboxPickRisk'))}</span>
          <div class="az-diff-val">${beforeRisk} → ${afterRisk} ${fmtDelta(diff.pickRiskDelta, true)}</div>
        </div>
        ${metaDiffCardHtml}
        ${metaStrongDiffCardHtml}
      </div>
      <div class="az-pair-tags">
        ${resolvedAll.length ? `<span class="az-chip good">${escapeOcrHtml(t('azSandboxResolved'))}:</span> ${formatTypePillsInline(resolvedAll)}` : ''}
        ${addedAll.length ? `<span class="az-chip warn">${escapeOcrHtml(t('azSandboxAdded'))}:</span> ${formatTypePillsInline(addedAll)}` : ''}
        ${diff.gainedOffenseTypes.length ? `<span class="az-chip info">+2×:</span> ${formatTypePillsInline(diff.gainedOffenseTypes)}` : ''}
        ${(!resolvedAll.length && !addedAll.length && !diff.gainedOffenseTypes.length) ? `<span class="az-chip">${escapeOcrHtml(t('azSandboxNoChange'))}</span>` : ''}
      </div>`;
  }

  const inspectBtnHtml = (azState.sandbox.customSlot && azState.activeSubTab !== 'overview')
    ? `<button type="button" class="btn" style="height:28px;" onclick="setAzSubTab('overview')">${escapeOcrHtml(t('azSandboxInspectDiff'))}</button>`
    : '';

  return `
    <div class="az-sandbox-panel" id="azSandboxPanel">
      <div class="az-panel-head">
        <div class="az-panel-title">${escapeOcrHtml(t('azSandboxTitle', { slot: slotIdx + 1, from: origSp ? azPick(origSp) : t('azEmptySlotCta') }))}</div>
        <div class="az-sandbox-controls">
          <select id="azSandboxSlotSelect" class="ctrl-select az-sandbox-slot-sel" aria-label="${escapeOcrHtml(t('azFinderTargetSlot'))}" onchange="setSandboxTargetSlot(Number(this.value))">${buildAzTargetSlotOptionsHtml(slotIdx, resolvedNow)}</select>
          <span class="az-sandbox-swap-arrow" aria-hidden="true">↔</span>
          <input type="text" id="azSandboxSpeciesInput" class="ctrl-input" list="speciesDatalist" style="width:210px;height:28px;" value="${escapeOcrHtml(candName)}" placeholder="${escapeOcrHtml(t('azSandboxPickPh'))}" onchange="setSandboxSpeciesFromInput(this.value)" onkeydown="if(event.key==='Enter'){event.preventDefault();setSandboxSpeciesFromInput(this.value);}" />
          ${inspectBtnHtml}
          ${azState.sandbox.customSlot ? `<button type="button" class="btn btn-primary-cta" style="height:28px;" onclick="commitSwapSandbox()">${escapeOcrHtml(t('azSandboxCommit'))}</button>` : ''}
          <button type="button" class="btn" style="height:28px;" onclick="closeSwapSandbox()">${escapeOcrHtml(t('azSandboxCancel'))}</button>
        </div>
      </div>
      <div class="az-sandbox-slot-bar" role="group" aria-label="${escapeOcrHtml(t('azFinderTargetSlot'))}">
        <span class="az-sandbox-slot-lbl">${escapeOcrHtml(t('azFinderTargetSlot'))}</span>
        <div class="az-sandbox-slot-strip">${slotStripHtml}</div>
      </div>
      <div class="az-panel-body">
        ${diffBodyHtml || `<div class="modal-subhint">${escapeOcrHtml(fromLabel)} ↔ ${escapeOcrHtml(t('azSandboxPickPh'))}</div>`}
      </div>
    </div>`;
}

function getLiveEmptyRecState() {
  const A = window.DoublesAnalyzer;
  if (!A || typeof A.recommendForEmptySlots !== 'function' || typeof D === 'undefined') return null;
  const threatConfigs = getCustomMetaThreats(battleMode);
  const pickedSlotSet = azState.pickedIndices && azState.pickedIndices.length
    ? new Set(azState.pickedIndices)
    : null;
  return A.recommendForEmptySlots(currentParty, {
    includeModifiers: azState.includeModifiers,
    megaOverride: azState.megaOverride,
    battleMode,
    metaSource: azState.metaSource,
    threatConfigs,
    pickedSlotSet
  });
}

function getAzMetaPressureUi(mp) {
  if (!mp || !mp.coreThreatCount) return null;
  const level = mp.level || 'none';
  const toneMap = {
    none: { chip: 'warn', sim: 'is-danger', dot: 'dot-crit', cls: 'is-mp-none' },
    few: { chip: 'caution', sim: 'is-warn', dot: 'dot-warn', cls: 'is-mp-few' },
    moderate: { chip: 'info', sim: 'is-info', dot: 'dot-info', cls: 'is-mp-moderate' },
    many: { chip: 'good', sim: 'is-good', dot: 'dot-good', cls: 'is-mp-many' }
  };
  const tone = toneMap[level] || toneMap.none;
  const levelLabel = t(`azMetaMpLevel_${level}`);
  const countLabel = t('azMetaMpCountVal', { count: mp.strongSlotCount || 0 });
  const tipBase = t('azMetaMpCriteriaTip', { core: mp.coreThreatCount, threshold: mp.slotThreshold });
  const tipText = mp.overlapNarrowed ? `${tipBase} ${t('azMetaMpOverlapNote')}` : tipBase;
  return { level, tone, levelLabel, countLabel, tipText };
}

function openEmptyRecCandidateInModal(speciesId) {
  if (!azState.folderSelectedKey) azState.folderSelectedKey = {};
  if (speciesId) azState.folderSelectedKey.finder = `rec_${speciesId}`;
  openAzFolderModal('finder', { tab: 'empty' });
}

function renderAzEmptySlotCompactBanner(A, baseOpts) {
  if (!A || typeof A.recommendForEmptySlots !== 'function' || typeof D === 'undefined') return '';
  const rec = A.recommendForEmptySlots(currentParty, baseOpts);
  if (!rec || !rec.applicable || !rec.candidates || !rec.candidates.length) return '';
  const nextSlotNum = (rec.targetSlot ?? 0) + 1;
  const topCands = rec.candidates.slice(0, 4);
  const pillsHtml = topCands.map(c => {
    const sp = c.speciesEntry;
    const isPartner = Array.isArray(c.entryPartnerMatches) && c.entryPartnerMatches.length > 0;
    const tagTxt = c.isAllEntryPartner
      ? `★ ${c.entryPartnerCount}/${c.entryPartnerTotalTracked}`
      : (isPartner ? `★ #${c.entryPartnerBestRank}` : (c.strongMetaCount > 0 ? `${c.strongMetaCount}종 강세` : ''));
    return `
      <button type="button" class="az-rec-compact-pill${c.isAllEntryPartner ? ' is-all-partner' : ''}" onclick="openEmptyRecCandidateInModal('${escapeOcrHtml(sp.id)}')">
        <img src="${getSpriteUrl(sp.sprite)}" onerror="onSpriteError(this,'${sp.sprite}','${sp.sprite}',${sp.num})" alt="" />
        <span class="az-rec-compact-name">${escapeOcrHtml(azPick(sp))}</span>
        ${tagTxt ? `<span class="az-rec-compact-tag">${escapeOcrHtml(tagTxt)}</span>` : ''}
      </button>`;
  }).join('');

  return `
    <div class="az-rec-compact-banner" id="azEmptyRecPanel">
      <div class="az-rec-compact-left">
        <div class="az-rec-compact-head">
          <span class="az-rec-compact-title">${escapeOcrHtml(t('azRecCompactBannerTitle', { slot: nextSlotNum }))}</span>
          <span class="az-chip info">${escapeOcrHtml(t('azRecSubCount', { empty: rec.emptySlotIndices.length, slot: nextSlotNum }))}</span>
        </div>
        <div class="az-rec-compact-pills">${pillsHtml}</div>
      </div>
      <button type="button" class="btn btn-primary-cta az-rec-compact-cta" onclick="openAzFolderModal('finder', { tab: 'empty', sourceEl: this })">${escapeOcrHtml(t('azRecCompactBannerBtn'))}</button>
    </div>`;
}

function renderAzEmptySlotAdvisor(A, baseOpts) {
  if (!A || typeof A.recommendForEmptySlots !== 'function' || typeof D === 'undefined') return '';
  const rec = A.recommendForEmptySlots(currentParty, baseOpts);
  if (!rec || !rec.applicable) return '';

  const collapsed = !!(azState.collapsedSecs && azState.collapsedSecs.emptyRec);
  const nextSlotNum = rec.targetSlot + 1;
  const emptyCount = rec.emptySlotIndices.length;

  const urgencyLabelMap = {
    critical: t('azRecCritTag'),
    warn: t('azRecWarnTag'),
    overlap: t('azRecOverlapTag')
  };

  const resistHtml = rec.needResistTypes.length
    ? rec.needResistTypes.map(r => `
        <span class="az-rec-tag-item${r.urgency === 'critical' ? ' is-crit' : ''}">
          ${formatTypePillsInline([r.type])}
          <span class="az-rec-tag-sub">${escapeOcrHtml(urgencyLabelMap[r.urgency] || t('azRecWarnTag'))}${r.isSpread ? ` · ${escapeOcrHtml(t('azRecSpreadTag'))}` : ''}</span>
        </span>`).join('')
    : `<span class="az-chip">${escapeOcrHtml(t('azRecNoDefGap'))}</span>`;

  const avoidHtml = rec.avoidWeakTypes.length
    ? `<div class="az-rec-avoid-row"><span>${escapeOcrHtml(t('azRecSecAvoidWeak'))}:</span> ${formatTypePillsInline(rec.avoidWeakTypes)}</div>`
    : '';

  const catBadgeText = rec.wantedOffCategory === 'Physical'
    ? t('azRecCatPhys')
    : (rec.wantedOffCategory === 'Special' ? t('azRecCatSpec') : t('azRecCatBalanced'));

  const offenseHtml = rec.needOffenseTypes.length || rec.needHighPower
    ? `${rec.needHighPower ? `<span class="az-chip warn">${escapeOcrHtml(t('azRecNeedPowerChip'))}</span>` : ''}${rec.needOffenseTypes.length ? formatTypePillsInline(rec.needOffenseTypes) : ''}`
    : `<span class="az-chip good">${escapeOcrHtml(t('azRecNoOffGap'))}</span>`;

  const rolesHtml = rec.neededRoles.length
    ? rec.neededRoles.slice(0, 4).map(role => {
        const movePreview = (role.moveIds || [])
          .slice(0, 2)
          .map(id => {
            const mv = D.moves && D.moves[id];
            return mv ? azPick(mv) : '';
          })
          .filter(Boolean)
          .join(' · ');
        const subHint = role.allyImmuneType
          ? t('azRecAllySafeHint', { type: azPick(TYPE_INFO[role.allyImmuneType] || TYPE_INFO.Normal) })
          : movePreview;
        return `
          <span class="az-rec-role-pill">
            <strong>${escapeOcrHtml(t(role.labelKey))}</strong>
            ${subHint ? `<span>${escapeOcrHtml(subHint)}</span>` : ''}
          </span>`;
      }).join('')
    : `<span class="az-chip good">${escapeOcrHtml(t('azRecNoRoleGap'))}</span>`;

  const typingsHtml = rec.recommendedTypings.length
    ? `
      <div class="az-rec-typings-bar">
        <span class="az-rec-typings-lbl">${escapeOcrHtml(t('azRecSecTypings'))}</span>
        ${rec.recommendedTypings.map(tp => {
          const resSummary = (tp.resistsCovered || []).slice(0, 3).map(r => {
            const label = azPick(TYPE_INFO[r.type] || TYPE_INFO.Normal);
            const multStr = r.mult === 0 ? '0×' : (r.mult <= 0.25 ? '¼×' : '½×');
            return `${label} ${multStr}`;
          }).join(' · ');
          const offSummary = (tp.offHits || []).slice(0, 2).map(ot => azPick(TYPE_INFO[ot] || TYPE_INFO.Normal)).join('·');
          const metaParts = [];
          if (resSummary) metaParts.push(resSummary);
          if (offSummary) metaParts.push(`2× ${offSummary}`);
          const resArg1 = (tp.resistsCovered && tp.resistsCovered[0]) ? tp.resistsCovered[0].type : '';
          const resArg2 = (tp.resistsCovered && tp.resistsCovered[1]) ? tp.resistsCovered[1].type : '';
          const offArg = (tp.offHits && tp.offHits[0]) ? tp.offHits[0] : '';
          return `
            <button type="button" class="az-rec-typing-chip" onclick="openFinderForRecCombo('${resArg1}','${resArg2}','${offArg}',${rec.targetSlot})">
              ${formatTypePillsInline(tp.types)}
              ${metaParts.length ? `<span class="az-rec-typing-meta">${escapeOcrHtml(metaParts.join(' · '))}</span>` : ''}
            </button>`;
        }).join('')}
      </div>`
    : '';

  const defaultRecShow = Math.max(
    3,
    Math.min(
      rec.candidates.length,
      rec.allEntryPartnerCount > 0
        ? Math.max(6, rec.allEntryPartnerCount)
        : (rec.anyEntryPartnerCount > 0 ? Math.min(6, rec.anyEntryPartnerCount) : 3)
    )
  );
  const shownCands = azState.showAllEmptyRec ? rec.candidates : rec.candidates.slice(0, defaultRecShow);
  const candsHtml = shownCands.map(c => {
    const sp = c.speciesEntry;
    const abName = c.bestAbility ? azPick(c.bestAbility) : '-';
    const epMatches = Array.isArray(c.entryPartnerMatches) ? c.entryPartnerMatches : [];
    const epBadgeText = c.isAllEntryPartner
      ? t('azRecEntryPartnerAll', { matched: c.entryPartnerCount, total: c.entryPartnerTotalTracked })
      : (c.entryPartnerTotalTracked >= 2
        ? t('azRecEntryPartnerSome', { matched: c.entryPartnerCount, total: c.entryPartnerTotalTracked })
        : t('azRecEntryPartnerSingle'));
    const entryPartnerLine = epMatches.length
      ? `<div class="az-rec-fact-line" style="flex-wrap:wrap;gap:4px;">
           <span class="az-sim-stat-chip ${c.isAllEntryPartner ? 'is-good' : 'is-info'}">${escapeOcrHtml(epBadgeText)}</span>
           ${epMatches.map(m => `<span class="az-rec-partner-chip"><img src="${getSpriteUrl(m.speciesEntry.sprite)}" onerror="onSpriteError(this,'${m.speciesEntry.sprite}','${m.speciesEntry.sprite}',${m.speciesEntry.num})" alt="" /><span>${escapeOcrHtml(azPick(m.speciesEntry))}</span><strong>#${m.rank}</strong></span>`).join('')}
         </div>`
      : '';
    const catChip = c.catFit
      ? `<span class="az-chip info">${escapeOcrHtml(c.catFit === 'Physical' ? t('azRecCatPhys') : t('azRecCatSpec'))}</span>`
      : '';
    const resLine = c.defResists.length
      ? `<div class="az-rec-fact-line">
           <span class="az-rec-fact-lbl">${escapeOcrHtml(t('azRecCandResistLbl'))}</span>
           ${c.defResists.slice(0, 3).map(r => `${formatTypePillsInline([r.type])}<span class="az-chip">${r.mult === 0 ? '0×' : (r.mult <= 0.25 ? '¼×' : '½×')}</span>`).join('')}
         </div>`
      : '';
    const offLine = c.offHits.length
      ? `<div class="az-rec-fact-line">
           <span class="az-rec-fact-lbl">${escapeOcrHtml(t('azRecCandOffLbl'))}</span>
           ${formatTypePillsInline(c.offHits.slice(0, 3))}
         </div>`
      : '';
    const roleLine = (c.matchedRoles.length || c.catFit || c.isHighPowerCand || c.isBulkyCand || (c.isMetaStrongCand && rec.needMetaPressure))
      ? `<div class="az-rec-fact-line">
           <span class="az-rec-fact-lbl">${escapeOcrHtml(t('azFinderColDefRole'))}</span>
           ${c.matchedRoles.slice(0, 2).map(mr => `<span class="az-chip info">${escapeOcrHtml(t(mr.labelKey))}</span>`).join('')}
           ${catChip}
           ${c.isMetaStrongCand && rec.needMetaPressure ? `<span class="az-chip good">${escapeOcrHtml(t('azRecCandMetaStrong'))}</span>` : ''}
           ${c.isHighPowerCand ? `<span class="az-chip">${escapeOcrHtml(t('azRecCandHighPower'))}</span>` : ''}
           ${c.isBulkyCand ? `<span class="az-chip">${escapeOcrHtml(t('azRecCandBulky'))}</span>` : ''}
         </div>`
      : '';
    const cautionLine = c.cautionWeak.length
      ? `<div class="az-rec-fact-line"><span class="az-rec-fact-caution">${escapeOcrHtml(t('azRecCandCautionLbl'))}: ${c.cautionWeak.map(tp => escapeOcrHtml(azPick(TYPE_INFO[tp] || TYPE_INFO.Normal))).join(' · ')}</span></div>`
      : '';
    const metaStrongTargets = Array.isArray(c.strongMetaTargets) ? c.strongMetaTargets : [];
    const metaOffLine = (c.strongMetaCount > 0)
      ? `<div class="az-rec-fact-line" style="flex-wrap:wrap;gap:4px;">
           <span class="az-sim-stat-chip ${c.isMetaStrongCand ? 'is-good' : 'is-info'}">${escapeOcrHtml(t('azRecMpCandChip', { count: c.strongMetaCount }))}</span>
           ${c.strongMetaGapCount > 0 ? `<span class="az-sim-stat-chip is-warn">${escapeOcrHtml(t('azRecMpGapChip', { count: c.strongMetaGapCount }))}</span>` : ''}
           ${metaStrongTargets.length ? `<span class="az-rec-mp-targets">${escapeOcrHtml(metaStrongTargets.slice(0, 3).map(mt => `${mt.fillsGap ? '★' : ''}${azPick(mt.speciesEntry)}`).join(' · '))}</span>` : ''}
         </div>`
      : '';
    const simLine = (c.metaRisk || (sm && sm.counteredThreats && sm.counteredThreats.length))
      ? `<div class="az-rec-fact-line" style="flex-wrap:wrap;gap:4px;">
           ${c.metaRisk ? renderAzRiskTierBadge(c.metaRisk, { mode: 'meta', hideRank: Boolean(c.rankedRank) }) : ''}
           ${(sm && sm.counteredThreats && sm.counteredThreats.length) ? `<span class="az-sim-stat-chip is-warn">${escapeOcrHtml(t('azRecSimCounterTag', { names: sm.counteredThreats.slice(0, 2).map(x => azPick(x.speciesEntry)).join('·') }))}</span>` : ''}
         </div>`
      : '';

    const movesHtml = (c.suggestedMoves || []).slice(0, 4).map(mv => {
      const effType = (A && typeof A.resolveMoveEffectiveType === 'function')
        ? A.resolveMoveEffectiveType(mv, c.bestAbilityId, null, azState.includeModifiers)
        : (mv.type || 'Normal');
      const ti = TYPE_INFO[effType] || TYPE_INFO.Normal;
      const abObj = (effType !== (mv.type || 'Normal') && c.bestAbilityId && D.abilities) ? D.abilities[c.bestAbilityId] : null;
      const tip = abObj ? `${azPick(TYPE_INFO[mv.type] || TYPE_INFO.Normal)} → ${azPick(ti)} (${azPick(abObj)})` : azPick(ti);
      return `
        <div class="az-rec-move-pill" title="${escapeOcrHtml(tip)}">
          <i class="az-rec-move-dot" style="background:${ti.color};"></i>
          <span>${escapeOcrHtml(azPick(mv))}</span>
        </div>`;
    }).join('');

    const tplItemBadge = (c.slotTemplate && c.slotTemplate.fromRankedItem && c.slotTemplate.rankedItemRank)
      ? `<span class="az-sim-stat-chip is-good">${escapeOcrHtml(t(c.slotTemplate.rankedItemFallbackReason === 'dupItem' ? 'azRecRankedItemFallbackTag' : 'azRecRankedItemTag', { rank: c.slotTemplate.rankedItemRank }))}${c.slotTemplate.rankedItemPct > 0 ? ` · ${c.slotTemplate.rankedItemPct}%` : ''}</span>`
      : '';
    const rankedItemsLine = (c.rankedHeldItems && c.rankedHeldItems.items && c.rankedHeldItems.items.length)
      ? `<div class="az-rec-fact-line" style="flex-wrap:wrap;gap:4px;">
           <span class="az-rec-fact-lbl">${escapeOcrHtml(t('azRecRankedItemsTitle'))}</span>
           ${renderAzRankedItemPills(c.rankedHeldItems, { limit: 4, pickedItemId: c.slotTemplate ? c.slotTemplate.itemId : '' })}
         </div>`
      : '';

    const tplNatObj = (c.slotTemplate && c.slotTemplate.nature && NATURES[c.slotTemplate.nature]) ? NATURES[c.slotTemplate.nature] : null;
    const tplNatBit = tplNatObj ? ` · ${escapeOcrHtml(azPick(tplNatObj))}` : '';
    const tplItemBit = (c.slotTemplate && c.slotTemplate.itemId && D.items[c.slotTemplate.itemId]) ? ` · ${escapeOcrHtml(azPick(D.items[c.slotTemplate.itemId]))}` : '';

    return `
      <div class="az-rec-cand${c.isAllEntryPartner ? ' is-all-partner' : (epMatches.length ? ' is-entry-partner' : '')}">
        <div class="az-rec-cand-top">
          <img src="${getSpriteUrl(sp.sprite)}" onerror="onSpriteError(this,'${sp.sprite}','${sp.sprite}',${sp.num})" alt="" />
          <div class="az-rec-cand-title">
            <div class="az-rec-cand-name-row">
              <span class="az-rec-cand-name">${escapeOcrHtml(azPick(sp))}</span>
              ${c.isMega ? `<span class="az-chip">${escapeOcrHtml(t('azRecMegaTag'))}</span>` : ''}
              ${c.megaConflict ? `<span class="az-chip warn">${escapeOcrHtml(t('azRecMegaConflict'))}</span>` : ''}
              ${tplItemBadge}
              ${!tplItemBadge && c.slotTemplate && c.slotTemplate.fromSimTemplate ? `<span class="az-sim-stat-chip is-info">${escapeOcrHtml(t('azRecSimTplTag'))}</span>` : ''}
              ${formatTypePillsInline(sp.types)}
            </div>
            <div class="az-rec-cand-abil">${escapeOcrHtml(abName)}${tplNatBit}${tplItemBit}</div>
          </div>
        </div>
        <div class="az-rec-cand-facts">
          ${entryPartnerLine}
          ${metaOffLine}
          ${simLine}
          ${rankedItemsLine}
          ${resLine}
          ${offLine}
          ${roleLine}
          ${cautionLine}
        </div>
        ${movesHtml ? `<div class="az-rec-cand-moves">${movesHtml}</div>` : ''}
        <div class="az-rec-cand-actions">
          <button type="button" class="btn" onclick="compareEmptyRecCandidate('${sp.id}')">${escapeOcrHtml(t('azRecBtnCompare'))}</button>
          <button type="button" class="btn btn-primary-cta" onclick="applyEmptyRecCandidate('${sp.id}')">${escapeOcrHtml(t('azRecBtnAdd', { slot: nextSlotNum }))}</button>
        </div>
      </div>`;
  }).join('');

  const moreBtnHtml = rec.candidates.length > defaultRecShow
    ? `<div class="az-rec-footer-row">
         <button type="button" class="btn" style="height:26px;font-size:11px;" onclick="toggleShowAllEmptyRec()">${escapeOcrHtml(azState.showAllEmptyRec ? t('azRecShowLess') : t('azRecShowMore', { count: rec.candidates.length - defaultRecShow }))}</button>
       </div>`
    : '';
  const entryPartnerSummaryChip = rec.anyEntryPartnerCount > 0
    ? `<span class="az-sim-stat-chip ${rec.allEntryPartnerCount > 0 ? 'is-good' : 'is-info'}">${escapeOcrHtml(rec.allEntryPartnerCount > 0 ? t('azRecEntryPartnerSummaryAll', { all: rec.allEntryPartnerCount, any: rec.anyEntryPartnerCount }) : t('azRecEntryPartnerSummary', { any: rec.anyEntryPartnerCount }))}</span>`
    : '';

  return `
    <div class="az-panel az-rec-panel" id="azEmptyRecPanel">
      <div class="az-panel-head">
        <div class="az-rec-head-left">
          <div class="az-panel-title">${escapeOcrHtml(t('azRecTitle'))}</div>
          <span class="az-panel-count">${escapeOcrHtml(t('azRecSubCount', { empty: emptyCount, slot: nextSlotNum }))}</span>
        </div>
        <div class="az-rec-head-actions">
          <button type="button" class="btn" style="height:24px;font-size:11px;padding:0 9px;" onclick="openFinderWithRecommendedBlueprint(${rec.targetSlot})">${escapeOcrHtml(t('azRecBtnFinder'))}</button>
          <button type="button" class="btn" style="height:24px;font-size:11px;padding:0 9px;" onclick="toggleAzSection('emptyRec')">${escapeOcrHtml(collapsed ? t('azSecToggleExpand') : t('azSecToggleCollapse'))}</button>
        </div>
      </div>
      ${collapsed ? '' : `
        <div class="az-panel-body">
          <div class="az-rec-blueprint">
            <div class="az-rec-needs-grid">
              <div class="az-rec-need-box">
                <div class="az-rec-need-title"><span>${escapeOcrHtml(t('azRecSecResists'))}</span></div>
                <div class="az-rec-need-pills">${resistHtml}</div>
                ${avoidHtml}
              </div>
              <div class="az-rec-need-box">
                <div class="az-rec-need-title">
                  <span>${escapeOcrHtml(t('azRecSecOffense'))}</span>
                  <span class="az-chip ${rec.wantedOffCategory ? 'info' : ''}">${escapeOcrHtml(catBadgeText)}</span>
                </div>
                <div class="az-rec-need-pills">${offenseHtml}</div>
              </div>
              <div class="az-rec-need-box">
                <div class="az-rec-need-title"><span>${escapeOcrHtml(t('azRecSecRoles'))}</span></div>
                <div class="az-rec-need-pills">${rolesHtml}</div>
              </div>
            </div>
            ${(() => {
              const mp = rec.metaPressure;
              const mpUi = getAzMetaPressureUi(mp);
              if (!mpUi) return '';
              const unp = (mp.unpressuredThreats || []).slice(0, 5);
              return `
                <div class="az-rec-mp-strip ${mpUi.tone.cls}">
                  <div class="az-rec-mp-left">
                    <span class="az-rec-mp-lbl">${escapeOcrHtml(t('azRecMpTitle'))}</span>
                    <span class="az-sim-stat-chip ${mpUi.tone.sim}" style="cursor:help;" title="${escapeOcrHtml(mpUi.tipText)}">${escapeOcrHtml(mpUi.levelLabel)} · ${escapeOcrHtml(mpUi.countLabel)} ⓘ</span>
                    <span class="az-rec-mp-cov">${escapeOcrHtml(t('azMetaMpCoveragePct', { core: mp.coreThreatCount, pressured: mp.pressuredCount, pct: mp.pressuredPct }))}</span>
                  </div>
                  <div class="az-rec-mp-right">
                    ${unp.length
                      ? `<span class="az-rec-mp-lbl">${escapeOcrHtml(t('azRecMpTargetLbl'))}:</span>${unp.map(u => `<span class="az-chip warn">${escapeOcrHtml((u.simRank ? `#${u.simRank} ` : '') + azPick(u.speciesEntry))}</span>`).join('')}`
                      : `<span class="az-chip good">${escapeOcrHtml(t('azMetaMpAllPressured'))}</span>`}
                  </div>
                </div>`;
            })()}
            ${typingsHtml}
          </div>
          ${rec.candidates.length ? `
            <div class="az-subsec-head" style="justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azRecSecCands'))}</span>
              ${entryPartnerSummaryChip}
            </div>
            <div class="az-rec-cands">${candsHtml}</div>
            ${moreBtnHtml}
          ` : ''}
        </div>`}
    </div>`;
}

function renderAzPickRiskPanel(analysis) {
  const pb = analysis.pickBottlenecks;
  if (!pb) return '';
  if (!pb.applicable) {
    return `
      <div class="az-panel">
        <div class="az-panel-head">
          <div class="az-panel-title">${escapeOcrHtml(t('azPickTitle'))}</div>
        </div>
        <div class="az-panel-body">
          <div class="modal-subhint">${escapeOcrHtml(t('azPickNeedMore', { pick: pb.pickSize, next: pb.pickSize + 1 }))}</div>
        </div>
      </div>`;
  }

  const defItems = pb.riskDefTypes.slice(0, 6).map(r => {
    const resNames = (r.resisters || []).map(s => azPick(s.activeSp));
    let headline = '';
    if (r.soleAnchor || resNames.length === 1) {
      headline = t('azPickDefDropSolo', { names: resNames[0] || azPick(r.soleAnchor.activeSp) });
    } else if (resNames.length === 2) {
      headline = t('azPickDefDropPair', { names: resNames.join(' · ') });
    } else {
      headline = t('azPickDefDropGeneric');
    }
    const fractionStr = t('azPickComboFraction', { count: r.exposedCombos, total: r.totalCombos, rate: r.rate });
    const metaText = `${fractionStr}${r.overlapExposedCombos ? ` · ${t('azPickOverlapCount', { count: r.overlapExposedCombos })}` : ''}`;
    const comboJson = escapeOcrHtml(JSON.stringify(r.worstComboSlots || []));
    return `
      <div class="az-pick-item">
        <div class="az-pick-item-left">
          ${renderAzTypePill(r.type, '', 'min-width:48px;')}
          ${r.isSpread ? `<span class="az-spread-tag">${escapeOcrHtml(t('azSpreadBadge'))}</span>` : ''}
          <span class="az-pick-main-text">${escapeOcrHtml(headline)}</span>
          <span class="az-pick-meta">${escapeOcrHtml(metaText)}</span>
        </div>
        <div style="display:flex;gap:4px;flex-shrink:0;">
          ${r.worstComboSlots ? `<button type="button" class="az-mini-btn" onclick="previewPickCombo(${comboJson})">${escapeOcrHtml(t('azPickPreviewWorst'))}</button>` : ''}
          <button type="button" class="az-mini-btn" onclick="openFinderForWeakType('${r.type}')">${escapeOcrHtml(t('azFinderBtnFind'))}</button>
        </div>
      </div>`;
  }).join('') || `<div class="az-chip good">${escapeOcrHtml(t('azPickNoRiskDef'))}</div>`;

  const offItems = pb.riskOffTypes.slice(0, 6).map(r => {
    const carNames = (r.carriers || []).map(s => azPick(s.activeSp));
    let headline = '';
    if (r.soleCarrier || carNames.length === 1) {
      headline = t('azPickOffDropSolo', { names: carNames[0] || azPick(r.soleCarrier.activeSp) });
    } else if (carNames.length === 2) {
      headline = t('azPickOffDropPair', { names: carNames.join(' · ') });
    } else {
      headline = t('azPickOffDropGeneric');
    }
    const fractionStr = t('azPickComboFraction', { count: r.droppedCombos, total: r.totalCombos, rate: r.rate });
    const comboJson = escapeOcrHtml(JSON.stringify(r.worstComboSlots || []));
    return `
      <div class="az-pick-item">
        <div class="az-pick-item-left">
          ${renderAzTypePill(r.type, '', 'min-width:48px;')}
          <span class="az-pick-main-text">${escapeOcrHtml(headline)}</span>
          <span class="az-pick-meta">${escapeOcrHtml(fractionStr)}</span>
        </div>
        ${r.worstComboSlots ? `<button type="button" class="az-mini-btn" onclick="previewPickCombo(${comboJson})">${escapeOcrHtml(t('azPickPreviewWorst'))}</button>` : ''}
      </div>`;
  }).join('') || `<div class="az-chip good">${escapeOcrHtml(t('azPickNoRiskOff'))}</div>`;

  return `
    <div class="az-panel">
      <div class="az-panel-head">
        <div class="az-panel-title">${escapeOcrHtml(t('azPickTitle'))}</div>
        <span class="modal-subhint">${escapeOcrHtml(t('azPickSub', { count: pb.activeCount, pick: pb.pickSize, total: pb.totalCombos }))}</span>
      </div>
      <div class="az-panel-body">
        <div class="az-pick-cols">
          <div class="az-pick-list">
            <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azPickDefHead'))}</span></div>
            ${defItems}
          </div>
          <div class="az-pick-list">
            <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azPickOffHead'))}</span></div>
            ${offItems}
          </div>
        </div>
      </div>
    </div>`;
}

function formatAzAuditCard(au) {
  const key = String(au && au.key || '');
  const fullText = formatAzAuditMessage(au);

  let badgeCls = 'info';
  let badgeLabel = t('azAuditBadgeInfo');
  if (au.severity === 'crit') {
    badgeCls = 'crit';
    badgeLabel = t('azAuditBadgeCrit');
  } else if (au.severity === 'warn') {
    badgeCls = 'warn';
    badgeLabel = t('azAuditBadgeWarn');
  } else if (key === 'auditTrCounterMinusSpeed' || key === 'auditMetaPressureMany') {
    badgeCls = 'good';
    badgeLabel = t('azAuditBadgeGood');
  }

  let catLabel = t('azAuditCatDefense');
  if (['auditSunWaterConflict', 'auditRainFireConflict', 'auditSolarConditional', 'auditSolarNoSun', 'auditSunDoubleDependence'].includes(key)) {
    catLabel = t('azAuditCatWeather');
  } else if (['auditSeedNoTerrain', 'auditPsyTerrainPriorityConflict', 'auditGrassyEqConflict'].includes(key)) {
    catLabel = t('azAuditCatTerrain');
  } else if (['auditTrDenialGap', 'auditTrCounterMinusSpeed', 'auditNoSpeedCtrl', 'auditSingleSpeedDropCtrl', 'auditWastedMinusSpeed', 'auditSpeedFieldExposed'].includes(key)) {
    catLabel = t('azAuditCatTrickRoom');
  } else if (['auditSolePhysical', 'auditSoleSpecial', 'auditLowFirepower', 'auditLowBulk', 'auditBuildMismatchPhys', 'auditBuildMismatchSpec', 'auditOffenseSingleHitTypes', 'auditAssaultVestStatus', 'auditOrbNoSynergy', 'auditCommanderNoDondozo', 'auditSlowStartNoSupport'].includes(key)) {
    catLabel = t('azAuditCatFirepower');
  } else if (['auditChoiceSpreadTrap', 'auditChoiceSpreadTrapWeak'].includes(key)) {
    catLabel = t('azAuditCatGround');
  } else if (['auditMultiMegaRoster', 'auditMultiMegaPicked'].includes(key)) {
    catLabel = t('azAuditCatMega');
  } else if (['auditRankedTopThreatsExposed', 'auditMetaPressureNone', 'auditMetaPressureFew', 'auditMetaPressureMany', 'auditMissingItemRanked', 'auditDupItemRanked'].includes(key)) {
    catLabel = t('azAuditCatRankedMeta');
  }

  let summary = fullText;
  let reason = '';
  const colonIdx = fullText.indexOf(': ');
  if (colonIdx > 0) {
    summary = fullText.slice(0, colonIdx).trim();
    reason = fullText.slice(colonIdx + 2).trim();
  } else {
    const parenIdx = fullText.indexOf(' (');
    if (parenIdx > 0 && fullText.endsWith(')')) {
      summary = fullText.slice(0, parenIdx).trim();
      reason = fullText.slice(parenIdx + 2, -1).trim();
    } else if (parenIdx > 0) {
      summary = fullText.slice(0, parenIdx).trim();
      reason = fullText.slice(parenIdx).trim();
    }
  }

  return { badgeCls, badgeLabel, catLabel, summary, reason };
}

function formatAzAuditMonMeta(m) {
  if (!m) return '';
  const bits = [];
  if (m.move) bits.push(azPick(m.move));
  if (Array.isArray(m.types) && m.types.length) {
    bits.push(m.types.map(tp => (TYPE_INFO[tp] ? azPick(TYPE_INFO[tp]) : tp)).join('·'));
  } else if (m.type && !m.move) {
    bits.push(TYPE_INFO[m.type] ? azPick(TYPE_INFO[m.type]) : m.type);
  }
  if (m.note) bits.push(m.note);
  return bits.join(' ');
}

function getAzAuditInvolvedSummaryText(au) {
  const mons = Array.isArray(au && au.involvedMons) ? au.involvedMons.filter(m => m && m.speciesEntry) : [];
  if (mons.length) {
    const seen = new Set();
    const parts = [];
    for (const m of mons) {
      if (seen.has(m.slotIndex)) continue;
      seen.add(m.slotIndex);
      parts.push(`#${m.slotIndex + 1} ${azPick(m.speciesEntry)}`);
    }
    return parts.join(' · ');
  }
  if (au && au.params && Array.isArray(au.params.threats) && au.params.threats.length) {
    return au.params.threats.map(sp => azPick(sp)).join(' · ');
  }
  return '';
}

function renderAzAuditInvolvedMonsHtml(au, compact = false) {
  const mons = Array.isArray(au && au.involvedMons) ? au.involvedMons.filter(m => m && m.speciesEntry) : [];
  if (!mons.length) return '';
  return `
    <div class="az-audit-mon-strip${compact ? ' is-compact' : ''}">
      ${mons.map(m => {
        const sp = m.speciesEntry;
        const baseSp = m.baseSp || sp;
        const metaTxt = formatAzAuditMonMeta(m);
        return `
          <button type="button" class="az-audit-mon-chip" onclick="openSlotEditor(${m.slotIndex})" title="#${m.slotIndex + 1} ${escapeOcrHtml(azPick(sp))} ${escapeOcrHtml(t('azEditShort'))}">
            <img src="${getSpriteUrl(sp.sprite)}" onerror="onSpriteError(this,'${sp.sprite}','${baseSp.sprite}',${sp.num})" alt="" />
            <span class="az-audit-mon-name">#${m.slotIndex + 1} ${escapeOcrHtml(azPick(sp))}</span>
            ${metaTxt ? `<span class="az-audit-mon-meta">${escapeOcrHtml(metaTxt)}</span>` : ''}
          </button>`;
      }).join('')}
    </div>`;
}

function renderAzAuditsStrip(analysis) {
  const audits = analysis.audits || [];

  const badgeHtml = audits.length
    ? `<span class="az-chip caution">${audits.length}</span>`
    : `<span class="az-chip good">0</span>`;

  const bodyHtml = audits.length
    ? `<div class="az-audits-list">
        ${audits.map(au => {
          const card = formatAzAuditCard(au);
          const monsHtml = renderAzAuditInvolvedMonsHtml(au, true);
          return `
            <div class="az-audit-card sev-${card.badgeCls}">
              <div class="az-audit-card-top">
                <span class="az-audit-badge ${card.badgeCls}">${escapeOcrHtml(card.badgeLabel)}</span>
                <span class="az-audit-cat">${escapeOcrHtml(card.catLabel)}</span>
              </div>
              <div class="az-audit-summary">${escapeOcrHtml(card.summary)}</div>
              ${card.reason ? `<div class="az-audit-reason">${escapeOcrHtml(card.reason)}</div>` : ''}
              ${monsHtml}
            </div>`;
        }).join('')}
      </div>`
    : `<div class="az-chip good" style="align-self:flex-start;">${escapeOcrHtml(t('azAuditsClean'))}</div>`;

  return `
    <div class="az-panel">
      <div class="az-panel-head">
        <div class="az-panel-title">${escapeOcrHtml(t('azAuditsTitle'))} ${badgeHtml}</div>
      </div>
      <div class="az-panel-body">${bodyHtml}</div>
    </div>`;
}

function renderAzUncoveredPoolPanel(analysis) {
  const pool = analysis.uncoveredPoolThreats;
  if (!pool || !pool.dbLoaded) {
    return `
      <div class="az-panel" style="margin-top:12px;">
        <div class="az-panel-head">
          <div>
            <div class="az-panel-title">${escapeOcrHtml(t('azUncoveredPoolTitle'))}</div>
            <div class="modal-subhint">${escapeOcrHtml(t('azUncoveredPoolLoading'))}</div>
          </div>
        </div>
      </div>`;
  }

  const allItems = pool.items || [];
  const stabItems = allItems.filter(it => it.stabUncovered);
  const covMode = azState.uncoveredPoolShowCov !== false;
  const items = covMode ? allItems : stabItems;
  const totalCount = items.length;
  const DEFAULT_SHOWN = 20;
  const showAll = Boolean(azState.uncoveredPoolShowAll);
  const visibleItems = showAll ? items : items.slice(0, DEFAULT_SHOWN);

  const toggleBtnHtml = totalCount > DEFAULT_SHOWN
    ? `<button type="button" class="btn" style="height:26px;font-size:11px;" onclick="setAzState('uncoveredPoolShowAll', ${!showAll})">${escapeOcrHtml(t(showAll ? 'azUncoveredPoolShowTop' : 'azUncoveredPoolShowAll', { count: showAll ? DEFAULT_SHOWN : totalCount }))}</button>`
    : '';

  const modeSwitchHtml = `
    <div class="view-switch" role="group" style="height:26px;">
      <button type="button" class="battle-mode-btn ${covMode ? 'active' : ''}" id="azUncovModeCovBtn" style="height:20px;font-size:10.5px;padding:0 8px;" onclick="setAzState('uncoveredPoolShowCov', true)">${escapeOcrHtml(t('azUncoveredPoolModeCov', { count: allItems.length }))}</button>
      <button type="button" class="battle-mode-btn ${!covMode ? 'active' : ''}" id="azUncovModeStabBtn" style="height:20px;font-size:10.5px;padding:0 8px;" onclick="setAzState('uncoveredPoolShowCov', false)">${escapeOcrHtml(t('azUncoveredPoolModeStab', { count: stabItems.length }))}</button>
    </div>`;

  const countBadgeCls = totalCount > 0 ? 'warn' : 'good';

  const rowsHtml = visibleItems.map((it) => {
    const sp = it.speciesEntry;
    const primaryKey = it.offenseStat === 'atk'
      ? 'azUncoveredPoolStatAtk'
      : (it.offenseStat === 'spa' ? 'azUncoveredPoolStatSpa' : 'azUncoveredPoolStatBoth');
    const megaChip = it.isMega ? ` <span class="az-chip info">${escapeOcrHtml(t('azMegaBadgeShort'))}</span>` : '';
    const tierKey = it.speTier === 'min0'
      ? 'azMetaTierMin0'
      : (it.speTier === 'scarf' ? 'azMetaTierScarf' : (it.speTier === 'max0' ? 'azMetaTierMax0' : 'azMetaTierMaxPlus'));
    const tierShort = it.speTier === 'scarf' ? t(tierKey) : t(tierKey).split(' ')[0];
    const speedBadge = it.outspeedSlots.length
      ? `<span class="az-chip good">${escapeOcrHtml(t('azMetaFastBadge', { count: it.outspeedSlots.length }))}</span>`
      : `<span class="az-chip warn">${escapeOcrHtml(t('azMetaSlowBadge'))}</span>`;
    const hitHtml = it.seHits.length
      ? it.seHits.slice(0, 2).map(h => `<span class="az-chip ${h.isMutualWeak ? 'caution' : 'info'}">${escapeOcrHtml(azPick(h.slot.activeSp))} (${h.mult}×${h.isMutualWeak ? '·' + escapeOcrHtml(t('azMutualSelfTag')) : ''})</span>`).join(' ')
      : `<span class="az-chip">${escapeOcrHtml(t('azMetaNoHit'))}</span>`;
    const covTypesCsv = (it.covTypes && it.covTypes.length ? it.covTypes : sp.types || []).join(',');
    const actionHtml = it.tracked
      ? `<span class="az-chip good">${escapeOcrHtml(t('azUncoveredPoolAdded'))}</span>`
      : `<button type="button" class="btn btn-outline-neutral" style="height:24px;font-size:11px;padding:0 8px;" onclick="addMetaThreatFromPool('${escapeOcrHtml(it.speciesId)}', '${escapeOcrHtml(covTypesCsv)}', '${escapeOcrHtml(it.speTier || '')}')">${escapeOcrHtml(t('azUncoveredPoolAddBtn'))}</button>`;
    const reasonText = it.stabUncovered
      ? t('azUncoveredPoolReasonStab')
      : (it.uncoveredReason === 'simKit'
        ? t(it.kitFromRanked ? 'azUncoveredPoolReasonRankedKit' : 'azUncoveredPoolReasonSimKit')
        : t('azUncoveredPoolReasonCov', {
          moves: (it.killerCovMoves || []).slice(0, 2).map(k => `${azPick(k.move)}(${k.bp})`).join('·')
        }));
    const reasonHtml = `<div class="az-uncov-reason ${it.stabUncovered ? 'is-stab' : 'is-cov'}">${escapeOcrHtml(reasonText)}</div>`;

    return `
      <tr>
        <td>
          <div class="az-db-mon">
            <img src="${getSpriteUrl(sp.sprite)}" onerror="onSpriteError(this,'${sp.sprite}','${sp.sprite}',${sp.num})" alt="" />
            <div style="min-width:0;">
              <div style="font-weight:700;">${escapeOcrHtml(azPick(sp))}${megaChip}</div>
              <div class="az-pair-tags" style="margin-top:2px;">${formatTypePillsInline(sp.types)}</div>
              ${reasonHtml}
            </div>
          </div>
        </td>
        <td>
          <div class="az-uncov-stat-cell">
            <strong class="az-uncov-stat-primary">${escapeOcrHtml(t(primaryKey, { val: it.maxOffense }))}</strong>
            <span class="az-uncov-stat-sub">A ${it.atk} · C ${it.spa} · S ${it.spe}</span>
          </div>
        </td>
        <td>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="az-stat-mono">${escapeOcrHtml(tierShort)} S ${it.threatSpe}</span>
            ${speedBadge}
          </div>
        </td>
        <td><div class="az-pair-tags">${hitHtml}</div></td>
        <td>${actionHtml}</td>
      </tr>`;
  }).join('');

  const bodyHtml = totalCount > 0
    ? `
      <div class="az-db-wrap">
        <table class="az-db-table">
          <thead>
            <tr>
              <th>${escapeOcrHtml(t('azUncoveredPoolColMon'))}</th>
              <th>${escapeOcrHtml(t('azUncoveredPoolColStat'))}</th>
              <th>${escapeOcrHtml(t('azUncoveredPoolColSpe'))}</th>
              <th>${escapeOcrHtml(t('azUncoveredPoolColHit'))}</th>
              <th>${escapeOcrHtml(t('azUncoveredPoolColAction'))}</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>`
    : `
      <div class="az-rec-banner">
        <div class="az-rec-banner-main">
          <span class="az-chip good">${escapeOcrHtml(t('azMetaFav'))}</span>
          <span>${escapeOcrHtml(t('azUncoveredPoolNone', { checked: pool.totalChecked }))}</span>
        </div>
      </div>`;

  return `
    <div class="az-panel" id="azUncoveredPoolPanel" style="margin-top:12px;">
      <div class="az-panel-head">
        <div>
          <div class="az-panel-title">${escapeOcrHtml(t('azUncoveredPoolTitle'))}</div>
          <div class="modal-subhint">${escapeOcrHtml(t(covMode ? 'azUncoveredPoolSubCov' : 'azUncoveredPoolSub', { checked: pool.totalChecked }))}</div>
        </div>
        <div class="az-panel-controls">
          ${modeSwitchHtml}
          <span class="az-chip ${countBadgeCls}">${escapeOcrHtml(t('azUncoveredPoolCount', { count: totalCount, checked: pool.totalChecked }))}</span>
          ${toggleBtnHtml}
        </div>
      </div>
      <div class="az-panel-body">
        ${bodyHtml}
      </div>
    </div>`;
}

function renderAzMetaThreatsPanel(analysis) {
  const mt = analysis.metaThreats;
  if (!mt) return '';
  const verdictCls = {
    favorable: 'good',
    even: 'caution',
    vulnerable: 'warn'
  };
  const getVerdictText = (r) => {
    if (r.verdict === 'favorable') return t('azMetaFav');
    if (r.verdictDetail === 'commanderRisk') return t('azMetaCommanderRisk');
    if (r.verdictDetail === 'ohkoBreaksCheck') return t('azMetaOhkoBreaksCheck');
    if (r.verdictDetail === 'twoHitCheckBreak') return t('azMetaTwoHitCheckBreak');
    if (r.verdictDetail === 'multiHitGrind') return t('azMetaMultiHitGrind');
    if (r.verdict === 'vulnerable') return t('azMetaVuln');
    if (r.verdictDetail === 'mutualSpeed') return t('azMetaMutualSpeed');
    if (r.verdictDetail === 'noSwitchOutspeed') return t('azMetaNoSwitchOutspeed');
    return t('azMetaEven');
  };

  const indexedRows = mt.rows.map((r, origIdx) => ({ ...r, origIdx }));
  const verdictRank = { vulnerable: 0, even: 1, favorable: 2 };
  const difficultRows = indexedRows
    .filter(r => r.verdict !== 'favorable')
    .sort((a, b) => (verdictRank[a.verdict] ?? 2) - (verdictRank[b.verdict] ?? 2));
  const showAll = Boolean(azState.metaShowAll);
  const shownRows = showAll
    ? [...difficultRows, ...indexedRows.filter(r => r.verdict === 'favorable')]
    : difficultRows;

  const rowsHtml = shownRows.map((r) => {
    const idx = r.origIdx;
    const sp = r.speciesEntry;
    const speedBadge = r.outspeedSlots.length
      ? `<span class="az-chip good">${escapeOcrHtml(t('azMetaFastBadge', { count: r.outspeedSlots.length }))}</span>`
      : `<span class="az-chip warn">${escapeOcrHtml(t('azMetaSlowBadge'))}</span>`;
    const hitHtml = r.seHits.length
      ? r.seHits.slice(0, 2).map(h => `<span class="az-chip ${h.isMutualWeak ? 'caution' : 'info'}">${escapeOcrHtml(azPick(h.slot.activeSp))} (${h.mult}×${h.isMutualWeak ? '·' + escapeOcrHtml(t('azMutualSelfTag')) : ''})</span>`).join(' ')
      : `<span class="az-chip">${escapeOcrHtml(t('azMetaNoHit'))}</span>`;
    const checkHtml = r.safeCheckIns.length
      ? r.safeCheckIns.slice(0, 2).map(c => `<span class="az-chip good">${escapeOcrHtml(azPick(c.slot.activeSp))}</span>`).join(' ')
      : `<span class="az-chip warn">${escapeOcrHtml(t('azMetaNoCheck'))}</span>`;

    return `
      <tr>
        <td>
          <div class="az-db-mon">
            <img src="${getSpriteUrl(sp.sprite)}" onerror="onSpriteError(this,'${sp.sprite}','${sp.sprite}',${sp.num})" alt="" />
            <div style="min-width:0;">
              <div style="font-weight:700;">${escapeOcrHtml(azPick(sp))}</div>
              <div class="az-pair-tags" style="margin-top:2px;">${formatTypePillsInline(sp.types)}</div>
            </div>
          </div>
        </td>
        <td>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <select class="az-meta-tier-sel" onchange="updateMetaThreatTier(${idx}, this.value)">
              <option value="max+" ${r.speTier === 'max+' ? 'selected' : ''}>${escapeOcrHtml(t('azMetaTierMaxPlus'))}</option>
              <option value="max0" ${r.speTier === 'max0' ? 'selected' : ''}>${escapeOcrHtml(t('azMetaTierMax0'))}</option>
              <option value="scarf" ${r.speTier === 'scarf' ? 'selected' : ''}>${escapeOcrHtml(t('azMetaTierScarf'))}</option>
              <option value="min0" ${r.speTier === 'min0' ? 'selected' : ''}>${escapeOcrHtml(t('azMetaTierMin0'))}</option>
            </select>
            <strong class="az-stat-mono">S ${r.threatSpe}</strong>
            ${speedBadge}
          </div>
        </td>
        <td><div class="az-pair-tags">${hitHtml}</div></td>
        <td><div class="az-pair-tags">${checkHtml}</div></td>
        <td>
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="az-chip ${verdictCls[r.verdict]}">${escapeOcrHtml(getVerdictText(r))}</span>
            <button type="button" class="az-mini-btn btn-danger-soft" onclick="removeCustomMetaThreat(${idx})" title="Remove">×</button>
          </div>
        </td>
      </tr>`;
  }).join('');

  const bodyContentHtml = shownRows.length
    ? `
      <div class="az-db-wrap">
        <table class="az-db-table">
          <thead>
            <tr>
              <th>${escapeOcrHtml(t('azMetaColThreat'))}</th>
              <th>${escapeOcrHtml(t('azMetaColSpeed'))}</th>
              <th>${escapeOcrHtml(t('azMetaColOffense'))}</th>
              <th>${escapeOcrHtml(t('azMetaColDefense'))}</th>
              <th>${escapeOcrHtml(t('azMetaColVerdict'))}</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>`
    : `
      <div class="az-rec-banner">
        <div class="az-rec-banner-main">
          <span class="az-chip good">${escapeOcrHtml(t('azMetaFav'))}</span>
          <span>${escapeOcrHtml(t('azMetaAllFavMsg', { count: indexedRows.length }))}</span>
        </div>
        <button type="button" class="btn btn-outline-neutral" style="height:26px;font-size:11px;" onclick="setAzState('metaShowAll', true)">${escapeOcrHtml(t('azMetaFilterAll', { count: indexedRows.length }))}</button>
      </div>`;

  return `
    <div class="az-panel">
      <div class="az-panel-head">
        <div>
          <div class="az-panel-title">${escapeOcrHtml(t('azMetaTitle'))}</div>
          <div class="modal-subhint">${escapeOcrHtml(t('azMetaSub'))}</div>
        </div>
        <div class="az-panel-controls">
          <div class="view-switch" role="group" style="height:26px;">
            <button type="button" class="battle-mode-btn ${!showAll ? 'active' : ''}" id="azMetaFilterHardBtn" style="height:20px;font-size:10.5px;padding:0 8px;" onclick="setAzState('metaShowAll', false)">${escapeOcrHtml(t('azMetaFilterHard', { count: difficultRows.length }))}</button>
            <button type="button" class="battle-mode-btn ${showAll ? 'active' : ''}" id="azMetaFilterAllBtn" style="height:20px;font-size:10.5px;padding:0 8px;" onclick="setAzState('metaShowAll', true)">${escapeOcrHtml(t('azMetaFilterAll', { count: indexedRows.length }))}</button>
          </div>
          <input type="text" id="azMetaAddInput" class="ctrl-input" list="speciesDatalist" style="width:170px;height:26px;font-size:11px;" placeholder="${escapeOcrHtml(t('azMetaAddPh'))}" onkeydown="if(event.key==='Enter'){event.preventDefault();addCustomMetaThreat();}" />
          <button type="button" class="btn" style="height:26px;font-size:11px;" onclick="addCustomMetaThreat()">${escapeOcrHtml(t('azMetaAddBtn'))}</button>
          <button type="button" class="btn" style="height:26px;font-size:11px;" onclick="resetMetaThreatsPreset()">${escapeOcrHtml(t('azMetaResetBtn'))}</button>
        </div>
      </div>
      <div class="az-panel-body">
        ${bodyContentHtml}
      </div>
    </div>
    ${renderAzUncoveredPoolPanel(analysis)}`;
}

function renderAzCandidateFinderPanel(analysis, A, isSingles) {
  const f = azState.finder;
  const typeOpts = (selectedVal) => `<option value="">${escapeOcrHtml(t('azFinderAnyType'))}</option>` +
    A.ALL_TYPES.map(tp => `<option value="${tp}" ${selectedVal === tp ? 'selected' : ''}>${escapeOcrHtml(azPick(TYPE_INFO[tp]))}</option>`).join('');

  const rolesList = ROLE_DEFS_BY_MODE[analysis.battleMode] || ROLE_DEFS_BY_MODE.doubles;
  const roleOpts = `<option value="">${escapeOcrHtml(t('azFinderAnyRole'))}</option>` +
    rolesList.map(r => `<option value="${r.key}" ${f.roleKey === r.key ? 'selected' : ''}>${escapeOcrHtml(t(r.labelKey))}</option>`).join('');

  const slotOpts = Array.from({ length: 6 }, (_, idx) => {
    const rs = analysis.resolvedSlots[idx];
    const lbl = rs && !rs.empty ? `#${idx + 1} ${azPick(rs.activeSp)}` : `#${idx + 1} (${t('azEmptySlotCta')})`;
    return `<option value="${idx}" ${azState.finderTargetSlot === idx ? 'selected' : ''}>${escapeOcrHtml(lbl)}</option>`;
  }).join('');

  const hasQuery = Boolean(f.resist1 || f.resist2 || f.roleKey || f.offType);
  const partySpeciesIds = ((analysis.resolvedSlots || []).filter(s => s && !s.empty && s.activeSp).map(s => s.activeSp.id));
  const commonFinderOpts = {
    battleMode: analysis.battleMode,
    metaSource: azState.metaSource,
    includeModifiers: azState.includeModifiers,
    activeSpeciesIds: partySpeciesIds,
    excludeParty: currentParty,
    champOnly: f.champOnly,
    includeMega: f.includeMega
  };
  let autoPlan = null;
  let res = { totalMatches: 0, items: [] };
  if (hasQuery) {
    res = A.searchSwapCandidates({
      ...commonFinderOpts,
      resistTypes: [f.resist1, f.resist2].filter(Boolean),
      roleKey: f.roleKey,
      offenseType: f.offType,
      sortBy: f.sortBy,
      limit: 25
    });
  } else {
    const defRows = (analysis.defense && analysis.defense.rows) || [];
    const topWeakRow = defRows.find(r => r.severity === 'critical')
      || defRows.find(r => r.severity === 'warn')
      || defRows.find(r => r.isOverlap)
      || defRows.find(r => r.weakCount > 0 && r.safeCount === 0);
    const topResistType = topWeakRow ? topWeakRow.type : '';
    const roleHolders = (analysis.roles && analysis.roles.roleHolders) || {};
    const missingRoleDef = rolesList.find(rd => !(roleHolders[rd.key] && roleHolders[rd.key].length));
    const missingRoleKey = missingRoleDef ? missingRoleDef.key : '';

    if (topResistType && missingRoleKey) {
      res = A.searchSwapCandidates({
        ...commonFinderOpts,
        resistTypes: [topResistType],
        roleKey: missingRoleKey,
        sortBy: 'bst',
        limit: 10
      });
    }
    if (!res.items.length && topResistType) {
      res = A.searchSwapCandidates({
        ...commonFinderOpts,
        resistTypes: [topResistType],
        sortBy: 'bst',
        limit: 10
      });
    }
    if (!res.items.length && missingRoleKey) {
      res = A.searchSwapCandidates({
        ...commonFinderOpts,
        roleKey: missingRoleKey,
        sortBy: 'bst',
        limit: 10
      });
    }
    if (!res.items.length) {
      res = A.searchSwapCandidates({
        ...commonFinderOpts,
        sortBy: 'bst',
        limit: 10
      });
    }
    autoPlan = { resistType: topResistType, roleDef: missingRoleDef };
  }

  let autoBannerHtml = '';
  if (!hasQuery && res.items.length && autoPlan) {
    const basisParts = [];
    if (autoPlan.resistType) basisParts.push(renderAzTypePill(autoPlan.resistType));
    if (autoPlan.roleDef) basisParts.push(`<span>${escapeOcrHtml(t(autoPlan.roleDef.labelKey))}</span>`);
    const basisHtml = basisParts.length
      ? `${escapeOcrHtml(t('azFinderAutoBasis'))} ${basisParts.join(' · ')}`
      : escapeOcrHtml(t('azFinderAutoBasisNone'));
    autoBannerHtml = `
      <div class="az-rec-banner">
        <div class="az-rec-banner-main">
          <span>${escapeOcrHtml(t('azFinderAutoTitle'))}</span>
          <span class="az-rec-banner-sub">${basisHtml}</span>
        </div>
        <span class="modal-subhint">${escapeOcrHtml(t('azFinderAutoShowing', { shown: res.items.length }))}</span>
      </div>`;
  }

  const showDefRoleCol = hasQuery
    ? Boolean(f.resist1 || f.resist2 || f.roleKey || !f.offType)
    : Boolean(autoPlan && (autoPlan.resistType || autoPlan.roleDef));
  const showOffCol = Boolean(f.offType);
  const offColTitle = showOffCol
    ? t('azFinderColOff', { type: azPick(TYPE_INFO[f.offType] || TYPE_INFO.Normal) })
    : '';
  const roleLabelByKey = new Map(rolesList.map(rd => [rd.key, t(rd.labelKey)]));

  const tableHtml = res.items.length ? `
      <div class="az-db-wrap">
        <table class="az-db-table">
          <thead>
            <tr>
              <th>${escapeOcrHtml(t('azFinderColMon'))}</th>
              <th>${escapeOcrHtml(t('azFinderColType'))}</th>
              <th>${escapeOcrHtml(t('azFinderColAbility'))}</th>
              ${showDefRoleCol ? `<th>${escapeOcrHtml(t('azFinderColDefRole'))}</th>` : ''}
              ${showOffCol ? `<th>${escapeOcrHtml(offColTitle)}</th>` : ''}
              <th>${escapeOcrHtml(t('azFinderColBase'))}</th>
              <th>${escapeOcrHtml(t('azFinderColAction'))}</th>
            </tr>
          </thead>
          <tbody>
            ${res.items.map(it => {
              const sp = it.speciesEntry;
              const multPills = Object.entries(it.defMults || {}).map(([tp, info]) => {
                const modMark = info.modifier ? '★' : '';
                return `<span class="az-chip ${info.mult === 0 ? 'info' : 'good'}">${escapeOcrHtml(azPick(TYPE_INFO[tp]))} ${fmtMultLabel(info.mult)}${modMark}</span>`;
              }).join(' ');
              const roleMovesList = Array.isArray(it.matchedRoleMoves) ? it.matchedRoleMoves : (showOffCol ? [] : (it.matchedMoves || []));
              const roleMvPills = roleMovesList.slice(0, 3).map(mv => `<span class="az-chip">${escapeOcrHtml(azPick(mv))}</span>`).join(' ');
              const roleAbPill = (!roleMovesList.length && it.matchedRoleByAbility && it.matchedRoleKey && roleLabelByKey.has(it.matchedRoleKey))
                ? `<span class="az-chip info">${escapeOcrHtml(roleLabelByKey.get(it.matchedRoleKey))}</span>`
                : '';
              const offMovesList = Array.isArray(it.matchedOffenseMoves) ? it.matchedOffenseMoves : [];
              const offMvPills = offMovesList.slice(0, 2).map(mv => `<span class="az-chip info">${escapeOcrHtml(azPick(mv))}</span>`).join(' ');
              const bs = sp.bs;
              return `
                <tr>
                  <td>
                    <div class="az-db-mon">
                      <img src="${getSpriteUrl(sp.sprite)}" onerror="onSpriteError(this,'${sp.sprite}','${sp.sprite}',${sp.num})" alt="" />
                      <strong style="white-space:nowrap;">${escapeOcrHtml(azPick(sp))}</strong>
                    </div>
                  </td>
                  <td><div class="az-pair-tags">${formatTypePillsInline(sp.types)}</div></td>
                  <td><span class="az-chip">${escapeOcrHtml(azPick(it.bestAbility))}</span></td>
                  ${showDefRoleCol ? `<td><div class="az-pair-tags">${multPills} ${roleAbPill} ${roleMvPills}</div></td>` : ''}
                  ${showOffCol ? `<td><div class="az-pair-tags">${offMvPills}</div></td>` : ''}
                  <td><span class="az-stat-mono">${bs.hp}/${bs.atk}/${bs.def}/${bs.spa}/${bs.spd}/${bs.spe} (${it.bst})</span></td>
                  <td>
                    <div style="display:flex;gap:4px;">
                      <button type="button" class="az-mini-btn mega-on" onclick="compareFinderCandidate('${sp.id}')">${escapeOcrHtml(t('azFinderBtnCompare'))}</button>
                      <button type="button" class="az-mini-btn" onclick="applyFinderCandidate('${sp.id}')">${escapeOcrHtml(t('azFinderBtnApply'))}</button>
                    </div>
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>` : `<div class="modal-subhint">${escapeOcrHtml(t('azFinderEmpty'))}</div>`;

  return `
    <div class="az-panel" id="azFinderSection">
      <div class="az-panel-head">
        <div>
          <div class="az-panel-title">${escapeOcrHtml(t('azFinderTitle'))} ${hasQuery ? `<span class="az-chip info">${escapeOcrHtml(t('azFinderMatches', { count: res.totalMatches }))}</span>` : ''}</div>
          <div class="modal-subhint">${escapeOcrHtml(t('azFinderSub'))}</div>
        </div>
        <div class="az-panel-controls">
          <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;">
            <input type="checkbox" ${f.champOnly ? 'checked' : ''} onchange="updateFinderFilter('champOnly', this.checked)" />
            <span>${escapeOcrHtml(t('azFinderChampOnly'))}</span>
          </label>
          <label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;">
            <input type="checkbox" ${f.includeMega ? 'checked' : ''} onchange="updateFinderFilter('includeMega', this.checked)" />
            <span>${escapeOcrHtml(t('azFinderIncludeMega'))}</span>
          </label>
          <label style="display:inline-flex;align-items:center;gap:4px;">
            <span>${escapeOcrHtml(t('azFinderTargetSlot'))}</span>
            <select class="ctrl-select" style="height:26px;font-size:11px;" onchange="setAzState('finderTargetSlot', Number(this.value))">${slotOpts}</select>
          </label>
          ${hasQuery ? `<button type="button" class="btn btn-outline-neutral" id="azFinderResetBtn" style="height:26px;font-size:11px;padding:0 9px;" onclick="resetFinderFilters()">${escapeOcrHtml(t('azFinderReset'))}</button>` : ''}
        </div>
      </div>
      <div class="az-panel-body">
        <div class="az-filter-bar">
          <div class="az-finder-filters">
            <div class="az-filter-field">
              <span>${escapeOcrHtml(t('azFinderResist1'))}</span>
              <select class="ctrl-select" onchange="updateFinderFilter('resist1', this.value)">${typeOpts(f.resist1)}</select>
            </div>
            <div class="az-filter-field">
              <span>${escapeOcrHtml(t('azFinderResist2'))}</span>
              <select class="ctrl-select" onchange="updateFinderFilter('resist2', this.value)">${typeOpts(f.resist2)}</select>
            </div>
            <div class="az-filter-field">
              <span>${escapeOcrHtml(t('azFinderRole'))}</span>
              <select class="ctrl-select" onchange="updateFinderFilter('roleKey', this.value)">${roleOpts}</select>
            </div>
            <div class="az-filter-field">
              <span>${escapeOcrHtml(t('azFinderOffType'))}</span>
              <select class="ctrl-select" onchange="updateFinderFilter('offType', this.value)">${typeOpts(f.offType)}</select>
            </div>
            <div class="az-filter-field">
              <span>${escapeOcrHtml(t('azFinderSort'))}</span>
              <select class="ctrl-select" onchange="updateFinderFilter('sortBy', this.value)">
                <option value="spe" ${f.sortBy === 'spe' ? 'selected' : ''}>${escapeOcrHtml(t('azFinderSortSpe'))}</option>
                <option value="speAsc" ${f.sortBy === 'speAsc' ? 'selected' : ''}>${escapeOcrHtml(t('azFinderSortSpeAsc'))}</option>
                <option value="bst" ${f.sortBy === 'bst' ? 'selected' : ''}>${escapeOcrHtml(t('azFinderSortBst'))}</option>
                <option value="hp" ${f.sortBy === 'hp' ? 'selected' : ''}>${escapeOcrHtml(t('azFinderSortHp'))}</option>
                <option value="def" ${f.sortBy === 'def' ? 'selected' : ''}>${escapeOcrHtml(t('azFinderSortDef'))}</option>
                <option value="spd" ${f.sortBy === 'spd' ? 'selected' : ''}>${escapeOcrHtml(t('azFinderSortSpd'))}</option>
              </select>
            </div>
          </div>
        </div>
        ${autoBannerHtml}
        ${tableHtml}
      </div>
    </div>`;
}

function captureAnalyzerScrollState(container) {
  if (!container || !container.querySelector('.az-studio-shell')) return null;
  const mainScroll = document.getElementById('azMainScroll');
  const dockList = container.querySelector('.az-dock-list');
  const railList = container.querySelector('.az-rail-list');
  const archBody = container.querySelector('#azCpColArch .az-cp-body');
  return {
    containerTop: container.scrollTop,
    containerLeft: container.scrollLeft,
    mainTop: mainScroll ? mainScroll.scrollTop : 0,
    mainLeft: mainScroll ? mainScroll.scrollLeft : 0,
    dockTop: dockList ? dockList.scrollTop : 0,
    railTop: railList ? railList.scrollTop : 0,
    archBodyTop: archBody ? archBody.scrollTop : 0,
    winX: window.scrollX,
    winY: window.scrollY
  };
}

function restoreAnalyzerScrollState(container, state) {
  if (!container || !state) return;
  const mainScroll = document.getElementById('azMainScroll');
  const dockList = container.querySelector('.az-dock-list');
  const railList = container.querySelector('.az-rail-list');
  const archBody = container.querySelector('#azCpColArch .az-cp-body');
  if (mainScroll) {
    mainScroll.scrollTop = state.mainTop;
    mainScroll.scrollLeft = state.mainLeft;
  }
  if (dockList) dockList.scrollTop = state.dockTop;
  if (railList) railList.scrollTop = state.railTop;
  if (archBody) archBody.scrollTop = state.archBodyTop;
  container.scrollTop = state.containerTop;
  container.scrollLeft = state.containerLeft;
  if (state.winY > 0 || state.winX > 0) {
    window.scrollTo(state.winX, state.winY);
  }
}

function scrollAnalyzerPanelIntoViewIfNeeded(el) {
  if (!el) return;
  const sc = document.getElementById('azMainScroll');
  const vp = document.getElementById('analyzerView');
  const scrollParent = (sc && sc.scrollHeight > sc.clientHeight + 2)
    ? sc
    : ((vp && vp.scrollHeight > vp.clientHeight + 2) ? vp : null);
  if (scrollParent) {
    const pRect = scrollParent.getBoundingClientRect();
    const eRect = el.getBoundingClientRect();
    if (eRect.top >= pRect.top + 8 && eRect.bottom <= pRect.bottom - 8) return;
    const deltaTop = eRect.top - pRect.top - 14;
    scrollParent.scrollTo({
      top: Math.max(0, scrollParent.scrollTop + deltaTop),
      behavior: 'smooth'
    });
    return;
  }
  el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function renderAnalyzer() {
  const container = document.getElementById('analyzerView');
  if (!container || !window.DoublesAnalyzer) return;

  const A = window.DoublesAnalyzer;
  const activeSlots = (currentParty || []).filter(s => s && s.speciesId);
  document.body.classList.toggle('party-empty', activeSlots.length === 0);

  const isSingles = battleMode === 'singles';
  if (!activeSlots.length) {
    azLatestCtx = null;
    if (typeof updateAzTopBadge === 'function') updateAzTopBadge();
    container.innerHTML = `
      <div class="az-container az-hero-wrap">
        <div class="az-empty-panel az-hero-card">
          <span class="az-hero-eyebrow">${escapeOcrHtml(t('azHeroEyebrow'))}</span>
          <h1 class="az-hero-title">${escapeOcrHtml(t('azEmptyTitle'))}</h1>
          <p class="az-hero-desc">${escapeOcrHtml(t(isSingles ? 'azEmptyDescSingles' : 'azEmptyDesc'))}</p>
          <div class="az-empty-actions az-hero-actions">
            <button type="button" class="btn btn-primary-cta az-hero-cta" onclick="openOcrModal()">${escapeOcrHtml(t('emptyBtnOcr'))}</button>
            <button type="button" class="btn btn-outline-neutral az-hero-btn" onclick="loadModeDefaultSample()">${escapeOcrHtml(t('emptyBtnSample'))}</button>
          </div>
          <div class="az-hero-secondary">
            <button type="button" class="btn btn-ghost" onclick="openPasteModal()">${escapeOcrHtml(t('emptyBtnPaste'))}</button>
            <span class="az-hero-sep" aria-hidden="true">·</span>
            <button type="button" class="btn btn-ghost" onclick="openSlotEditor(0)">${escapeOcrHtml(t('emptyBtnManual'))}</button>
            <span class="az-hero-sep" aria-hidden="true">·</span>
            <button type="button" class="btn btn-ghost" id="azEmptyDefCoresBtn" onclick="openDefensiveCoreGuide(this)">${escapeOcrHtml(t('azDefCoresBtn'))}</button>
          </div>
        </div>
      </div>`;
    return;
  }

  const pickLimit = isSingles ? 3 : 4;
  azState.pickedIndices = (azState.pickedIndices || []).filter(idx => currentParty[idx] && currentParty[idx].speciesId).slice(0, pickLimit);
  const pickedSlotSet = azState.pickedIndices.length ? new Set(azState.pickedIndices) : null;
  const threatConfigs = getCustomMetaThreats(battleMode);
  const baseOpts = {
    includeModifiers: azState.includeModifiers,
    megaOverride: azState.megaOverride,
    spTargetBulk: azState.spTargetBulk || 'meta',
    battleMode,
    metaSource: azState.metaSource,
    threatConfigs,
    pickedSlotSet,
    skipUncoveredPool: true
  };

  const analysis = A.analyzeParty(currentParty, baseOpts);
  const fullAnalysis = pickedSlotSet
    ? A.analyzeParty(currentParty, { ...baseOpts, pickedSlotSet: null })
    : analysis;
  updateAzTopBadge(fullAnalysis);

  const spProf = analysis.statProfile || { highPowerCount: 0, bulkyCount: 0, lowFirepower: false, lowBulk: false };

  const critLen = analysis.defense.criticalTypes.length;
  const warnLen = analysis.defense.warnTypes.length;
  const solidLen = analysis.defense.solidTypes.length;
  const overlapLen = analysis.defense.overlapTypes.length;
  const defStatusClass = critLen > 0 ? 'status-crit' : ((warnLen > 1 || overlapLen >= 3 || spProf.lowBulk) ? 'status-warn' : 'status-ok');

  const offCovered = analysis.offense.coveredCount;
  const offStatusClass = offCovered < 12 ? 'status-crit' : ((offCovered < 16 || spProf.lowFirepower) ? 'status-warn' : 'status-ok');

  const utilCount = (analysis.roles.roleHolders.fakeout.length ? 1 : 0) + (analysis.roles.roleHolders.redirection.length ? 1 : 0);
  const dblReady = analysis.roles.protectCount >= 2 && analysis.roles.speedControlCount >= 1;
  const sglReady = analysis.roles.setupCount >= 1 && (analysis.roles.pivotCount >= 1 || analysis.roles.priorityCount >= 1);
  const modeKpiStatusClass = (isSingles ? sglReady : dblReady) ? 'status-ok' : 'status-warn';
  const activeCountShown = analysis.defense.activeCount || activeSlots.length;

  const modeKpiTitle = t(isSingles ? 'azKpiSingles' : 'azKpiDoubles');
  const modeKpiVal = isSingles
    ? t('azKpiSinglesVal', { setup: analysis.roles.setupCount, pivot: analysis.roles.pivotCount })
    : `${t('azRoleProtect').split('/')[0].trim()} ${analysis.roles.protectCount}/${activeCountShown}`;
  const modeKpiSub = isSingles
    ? t('azKpiSinglesSub', { prio: analysis.roles.priorityCount, util: analysis.roles.singlesCoreUtilCount })
    : t('azKpiDoublesSub', { prot: analysis.roles.protectCount, spd: analysis.roles.speedControlCount, util: utilCount });

  const rules = analysis.rules;
  const ruleIssues = [];
  if (rules.dupSpeciesNums.length) ruleIssues.push(t('azRuleDupSpecies', { count: rules.dupSpeciesNums.length }));
  if (rules.spWarnings.length) ruleIssues.push(t('azRuleSpWarn', { count: rules.spWarnings.length }));
  if (rules.nonChampions.length) ruleIssues.push(t('azRuleNonChamp', { count: rules.nonChampions.length }));
  const ruleStatusClass = (rules.dupSpeciesNums.length || rules.nonChampions.length) ? 'status-crit' : (rules.spWarnings.length ? 'status-warn' : 'status-ok');

  const pickBannerHtml = pickedSlotSet ? `
    <div class="az-pick-banner">
      <span>${escapeOcrHtml(t('azPickFilterBanner', { count: azState.pickedIndices.length, pick: pickLimit }))}</span>
      <button type="button" class="btn" style="height:26px;font-size:11px;" onclick="clearPickPreview()">${escapeOcrHtml(t('azPickClearFilter'))}</button>
    </div>` : '';

  syncAzSubbarControls();

  // 1. Sticky Left Party Outliner / Track Dock (3 Visual Anchors + Hover Actions)
  const seedAudits = (analysis.audits || []).filter(a => String(a.id || '').startsWith('seed_no_terrain_'));
  const seedAuditBySlot = new Map(seedAudits.map(a => [a.slotIndex, a]));
  const fullRoleTagMap = getAzSlotRoleTags(fullAnalysis);
  const trackRowsHtml = Array.from({ length: 6 }, (_, i) => {
    const rs = fullAnalysis.resolvedSlots[i];
    if (!rs || rs.empty) {
      return `
        <div class="az-track-empty" onclick="addNewEditorSlotAndOpen()">
          <div class="az-track-empty-main">
            <span>#${i + 1} ${escapeOcrHtml(t('azEmptySlotLabel', { num: i + 1 }))}</span>
            <strong>+ ${escapeOcrHtml(t('azEmptySlotCta'))}</strong>
          </div>
          ${activeSlots.length > 0 ? `<button type="button" class="az-track-rec-btn" onclick="event.stopPropagation(); focusEmptyRecPanel()">${escapeOcrHtml(t('azTrackRecBtn'))}</button>` : ''}
        </div>`;
    }
    const sp = rs.activeSp;
    const spSum = STAT_KEYS.reduce((a, k) => a + Number((rs.slot.sp && rs.slot.sp[k]) || 0), 0);
    const hasMega = Boolean(rs.megaSp);
    const isMegaOn = Boolean(hasMega && (rs.megaDiff ? rs.megaDiff.isMegaActive : rs.slot.showMega !== false));
    const isPicked = pickedSlotSet ? pickedSlotSet.has(i) : false;
    const pickClass = pickedSlotSet ? (isPicked ? ' pick-selected' : ' pick-dimmed') : '';
    const sandboxClass = azState.sandbox && azState.sandbox.slotIndex === i ? ' sandbox-target' : '';
    const typesHtml = (sp.types || ['Normal']).map(tp => renderAzTypePill(tp, '', 'padding:0 5px;font-size:9.5px;line-height:1.45;')).join('');
    const moveListNames = [0, 1, 2, 3].map(mi => {
      const mvId = rs.slot.moves[mi];
      const mv = mvId ? (D.moves[mvId] || D.moves[LOOKUP.moves[toEnKey(mvId)]]) : null;
      return mv ? azPick(mv) : '-';
    });
    const movesHtml = moveListNames.map(mvTxt => `<div class="az-track-move" title="${escapeOcrHtml(mvTxt)}">${escapeOcrHtml(mvTxt)}</div>`).join('');
    const itemName = rs.itemEntry ? azPick(rs.itemEntry) : '-';
    const abilName = azPick(rs.shownAbil);
    const megaTag = hasMega ? `<span class="az-track-sep-dot">·</span><span>${escapeOcrHtml(isMegaOn ? t('azMegaBadgeShort') : 'Base')}</span>` : '';
    const slotRoleTags = fullRoleTagMap.get(i) || [];
    const roleTagsHtml = slotRoleTags.length
      ? `<div class="az-track-role-tags">${slotRoleTags.map(rt => `<span class="az-track-role-pill ${rt.cls}" title="${escapeOcrHtml(t(rt.titleKey))}">${escapeOcrHtml(t(rt.labelKey))}</span>`).join('')}</div>`
      : '';
    const seedPill = seedAuditBySlot.has(i)
      ? `<span class="az-track-warn-pill" title="${escapeOcrHtml(formatAzAuditMessage(seedAuditBySlot.get(i)))}">${escapeOcrHtml(t('azTrackSeedWarnTag'))}</span>`
      : '';

    return `
      <div class="az-track-row${pickClass}${sandboxClass}">
        <div class="az-track-hover-actions">
          <button type="button" class="az-mini-btn" onclick="openSwapSandbox(${i})" title="${escapeOcrHtml(t('azSwapBtn'))}">${escapeOcrHtml(t('azSwapShort'))}</button>
          <button type="button" class="az-mini-btn" onclick="openSlotEditor(${i})">${escapeOcrHtml(t('azEditShort'))}</button>
          <button type="button" class="az-mini-btn btn-danger-soft" onclick="removeSlotFromAnalyzer(${i})" title="${escapeOcrHtml(t('btnClearSlot'))}">×</button>
        </div>
        <div class="az-track-head">
          <img class="az-track-sprite" src="${getSpriteUrl(sp.sprite)}" onerror="onSpriteError(this,'${sp.sprite}','${rs.baseSp.sprite}',${sp.num})" alt="${escapeOcrHtml(sp.name)}" />
          <div class="az-track-ident">
            <div class="az-track-name-line">
              <div class="az-track-title-cluster">
                <span class="az-track-name" title="${escapeOcrHtml(azPick(sp))} · ${escapeOcrHtml(moveListNames.join(' / '))}">#${i + 1} ${escapeOcrHtml(azPick(sp))}</span>
                <div class="az-track-types">${typesHtml}</div>
              </div>
            </div>
            <div class="az-track-stats-line" title="${escapeOcrHtml(abilName)} · ${escapeOcrHtml(itemName)}">
              <span class="az-track-spe">S ${rs.realStats.spe}</span>
              <span class="az-track-sep-dot">·</span>
              <span>${spSum}/66</span>
              <span class="az-track-sep-dot">·</span>
              <span style="overflow:hidden;text-overflow:ellipsis;">${escapeOcrHtml(itemName)}</span>
              ${megaTag}
              ${seedPill}
            </div>
          </div>
        </div>
        ${roleTagsHtml}
        <div class="az-track-moves">${movesHtml}</div>
        <div class="az-track-pick-row">
          <button type="button" class="az-track-pick-btn ${isPicked ? 'pick-on' : ''}" onclick="togglePickSlot(${i})">${escapeOcrHtml(t(isPicked ? 'azTrackPickOn' : 'azTrackPickOff'))}</button>
        </div>
      </div>`;
  }).join('');

  const megaModeTitle = escapeOcrHtml(t('azToggleMegaMode'));
  const megaCur = azState.megaOverride || 'auto';
  const railRowsHtml = Array.from({ length: 6 }, (_, i) => {
    const rs = fullAnalysis.resolvedSlots[i];
    if (!rs || rs.empty) {
      return `
        <button type="button" class="az-rail-empty" onclick="addNewEditorSlotAndOpen()" title="#${i + 1} ${escapeOcrHtml(t('azEmptySlotCta'))}" aria-label="#${i + 1} ${escapeOcrHtml(t('azEmptySlotCta'))}">+</button>`;
    }
    const sp = rs.activeSp;
    const hasMega = Boolean(rs.megaSp);
    const isMegaOn = Boolean(hasMega && (rs.megaDiff ? rs.megaDiff.isMegaActive : rs.slot.showMega !== false));
    const isPicked = pickedSlotSet ? pickedSlotSet.has(i) : false;
    const pickClass = pickedSlotSet ? (isPicked ? ' pick-selected' : ' pick-dimmed') : '';
    const hasSeedWarn = seedAuditBySlot.has(i);
    const roleTagTxt = (fullRoleTagMap.get(i) || []).map(rt => t(rt.labelKey)).join('·');
    const typesTxt = (sp.types || ['Normal']).map(tp => azPick(TYPE_INFO[tp])).join('/');
    const tipTxt = `#${i + 1} ${azPick(sp)} (${typesTxt}) · S ${rs.realStats.spe}${roleTagTxt ? ` · ${roleTagTxt}` : ''}`;
    return `
      <button type="button" class="az-rail-slot${isMegaOn ? ' is-mega' : ''}${hasSeedWarn ? ' has-seed-warn' : ''}${pickClass}" onclick="openSlotEditor(${i})" title="${escapeOcrHtml(tipTxt)}" aria-label="${escapeOcrHtml(tipTxt)}">
        <span class="az-rail-idx">${i + 1}</span>
        <img src="${getSpriteUrl(sp.sprite)}" onerror="onSpriteError(this,'${sp.sprite}','${rs.baseSp.sprite}',${sp.num})" alt="${escapeOcrHtml(azPick(sp))}" />
      </button>`;
  }).join('');

  const leftDockHtml = azState.dockCollapsed
    ? `
      <aside class="az-left-dock is-rail" id="azLeftRail" aria-label="${escapeOcrHtml(t('azDockTitle'))}">
        <div class="az-rail-head">
          <button type="button" class="az-rail-expand-btn" onclick="toggleAzDock()" title="${escapeOcrHtml(t('azDockToggleShow'))}" aria-label="${escapeOcrHtml(t('azDockToggleShow'))}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="3"></rect>
              <line x1="9" y1="3" x2="9" y2="21"></line>
              <polyline points="13 9 16 12 13 15"></polyline>
            </svg>
            <span class="az-rail-lbl">${escapeOcrHtml(t('azDockBtnShort'))}</span>
          </button>
          <span class="az-rail-count">${activeSlots.length}/6</span>
        </div>
        <div class="az-rail-list">${railRowsHtml}</div>
      </aside>`
    : `
      <aside class="az-left-dock" aria-label="${escapeOcrHtml(t('azDockTitle'))}">
        <div class="az-dock-head">
          <div class="az-dock-head-left">
            <button type="button" class="az-dock-close-btn" onclick="toggleAzDock()" title="${escapeOcrHtml(t('azDockToggleHide'))}" aria-label="${escapeOcrHtml(t('azDockToggleHide'))}">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="3"></rect>
                <line x1="9" y1="3" x2="9" y2="21"></line>
                <polyline points="16 9 13 12 16 15"></polyline>
              </svg>
            </button>
            <span class="az-dock-title">${escapeOcrHtml(t('azDockTitle'))} <span style="font-variant-numeric:tabular-nums;color:var(--text-secondary);font-weight:700;">${activeSlots.length}/6</span></span>
          </div>
          <div style="display:flex;align-items:center;gap:4px;">
            <select id="azMegaOverrideSel" class="az-dock-mega-sel" onchange="setAzState('megaOverride', this.value)" title="${megaModeTitle}" aria-label="${megaModeTitle}">
              <option value="auto" ${megaCur === 'auto' ? 'selected' : ''}>${escapeOcrHtml(t('azMegaStateAuto'))}</option>
              <option value="mega" ${megaCur === 'mega' ? 'selected' : ''}>${escapeOcrHtml(t('azMegaStateMega'))}</option>
              <option value="base" ${megaCur === 'base' ? 'selected' : ''}>${escapeOcrHtml(t('azMegaStateBase'))}</option>
            </select>
            ${pickedSlotSet ? `<button type="button" class="az-mini-btn pick-on" style="height:22px;" onclick="clearPickPreview()">${escapeOcrHtml(t('azPickClearFilter'))}</button>` : ''}
          </div>
        </div>
        <div class="az-dock-list">${trackRowsHtml}</div>
      </aside>`;

  const sandboxPanelHtml = renderAzSandboxPanel(A, baseOpts);
  const seedWarnStripHtml = seedAudits.length
    ? `
      <div class="az-seed-warn-strip" id="azSeedWarnStrip">
        <div class="az-seed-warn-head">
          <span>⚠ ${escapeOcrHtml(t('azSeedBannerTitle'))} (${seedAudits.length})</span>
        </div>
        ${seedAudits.map(au => `
          <div class="az-seed-warn-row">
            <span>${escapeOcrHtml(formatAzAuditMessage(au))}</span>
            <button type="button" class="az-mini-btn" onclick="openSlotEditor(${au.slotIndex})">${escapeOcrHtml(t('azEditShort'))}</button>
          </div>`).join('')}
      </div>`
    : '';

  const multiMegaAudit = (analysis.audits || []).find(a => a.id === 'multi_mega_picked' || a.id === 'multi_mega_roster');
  const isBaseView = azState.megaOverride === 'base';
  const multiMegaBannerHtml = multiMegaAudit
    ? `
      <div class="az-mega-warn-strip ${multiMegaAudit.severity === 'crit' ? 'is-crit' : ''}" id="azMegaWarnStrip">
        <div class="az-mega-warn-head">
          <span>⚠ ${escapeOcrHtml(t(multiMegaAudit.severity === 'crit' ? 'azMegaPickedBannerTitle' : 'azMegaWarnBannerTitle'))}</span>
          <button type="button" class="az-mini-btn" id="azMegaBaseToggleBtn" onclick="setAzState('megaOverride', '${isBaseView ? 'auto' : 'base'}')">${escapeOcrHtml(t(isBaseView ? 'azMegaBtnRestoreAuto' : 'azMegaBtnCheckBase'))}</button>
        </div>
        <div class="az-mega-warn-desc">${escapeOcrHtml(formatAzAuditMessage(multiMegaAudit))}</div>
      </div>`
    : '';





  const showEmptyRecInline = activeSlots.length < 6 && !(azState.collapsedSecs && azState.collapsedSecs.emptyRec);
  const emptyRecPanelHtml = showEmptyRecInline ? renderAzEmptySlotCompactBanner(A, baseOpts) : '';

  azLatestCtx = {
    A,
    analysis,
    fullAnalysis,
    isSingles,
    baseOpts,
    activeSlots,
    seedAudits,
    multiMegaAudit,
    pickedSlotSet,
    pickLimit
  };

  const overviewStripHtml = renderAzOverviewHeaderHtml(azLatestCtx);
  const cockpitGridHtml = renderAzCockpitGridHtml(azLatestCtx);
  const prevScrollState = captureAnalyzerScrollState(container);

  container.innerHTML = `
    <div class="az-studio-shell ${azState.dockCollapsed ? 'dock-collapsed' : ''}">
      ${leftDockHtml}
      <div class="az-main-pane">
        ${pickBannerHtml ? `<div class="az-main-sticky">${pickBannerHtml}</div>` : ''}
        <div class="az-main-scroll" id="azMainScroll">
          <div class="az-viewport-inner">
            ${overviewStripHtml}
            ${sandboxPanelHtml}
            ${seedWarnStripHtml}
            ${multiMegaBannerHtml}
            ${emptyRecPanelHtml}
            ${cockpitGridHtml}
          </div>
        </div>
      </div>
    </div>`;

  restoreAnalyzerScrollState(container, prevScrollState);

  if (azState.openFolderId) {
    renderAzFlipModalContents(azState.openFolderId, azLatestCtx, { preserveScroll: true });
  }
}

function renderAzSpeedFieldDefensePanel(analysis) {
  const sf = analysis && analysis.speedFieldDefense;
  if (!sf || analysis.battleMode !== 'doubles') return '';

  const c = sf.common;
  const tw = sf.tailwind;
  const tr = sf.trickRoom;

  const verdictChip = (v) => {
    const cls = v === 'favorable' ? 'good' : (v === 'vulnerable' ? 'warn' : 'caution');
    const lblKey = v === 'favorable' ? 'azOppVerdictFav' : (v === 'vulnerable' ? 'azOppVerdictVuln' : 'azOppVerdictCaution');
    return `<span class="az-chip ${cls}">${escapeOcrHtml(t(lblKey))}</span>`;
  };

  const gapNames = c.majorNoResistTypes.slice(0, 3).map(tp => TYPE_INFO[tp] ? azPick(TYPE_INFO[tp]) : tp).join('·');
  const commonStallChips = `
    <span class="az-chip ${c.protectCount >= 4 ? 'good' : (c.protectCount >= 2 ? 'caution' : 'warn')}">${escapeOcrHtml(t('azOppChipProtect', { count: c.protectCount }))}</span>
    <span class="az-chip ${c.redirCount >= 1 ? 'good' : ''}">${escapeOcrHtml(t('azOppChipRedir', { count: c.redirCount }))}</span>
    <span class="az-chip ${c.wideGuardCount >= 1 ? 'good' : 'warn'}">${escapeOcrHtml(t('azOppChipWideguard', { count: c.wideGuardCount }))}</span>`;

  const commonCycleChips = `
    <span class="az-chip ${c.bulkyCount >= 2 ? 'good' : (c.bulkyCount >= 1 ? 'caution' : 'warn')}" title="${escapeOcrHtml(t('azBulkChipTitle'))}">${escapeOcrHtml(t('azOppChipBulky', { count: formatAzBulkySummaryValue(analysis, c.bulkyCount) }))}</span>
    ${(c.intimidateCount + c.screenSupportCount) > 0
      ? `<span class="az-chip good">${escapeOcrHtml(t('azOppChipMitig', { count: c.intimidateCount + c.screenSupportCount }))}</span>`
      : `<span class="az-chip warn">${escapeOcrHtml(t('azOppChipNoMitig'))}</span>`}
    ${gapNames ? `<span class="az-chip warn">${escapeOcrHtml(t('azOppChipGapType', { types: gapNames }))}</span>` : ''}
    ${c.psyPriorityBlocked ? `<span class="az-chip warn">${escapeOcrHtml(t('azOppChipPsyBlock'))}</span>` : ''}`;

  const twCounterSum = tw.tailwindCount + tw.trickRoomCount + tw.speedDropCount;
  const twCounterChips = `
    ${twCounterSum > 0
      ? `<span class="az-chip good">${escapeOcrHtml(t('azOppChipCounterCtrl', { count: twCounterSum }))}</span>`
      : `<span class="az-chip warn">${escapeOcrHtml(t('azOppChipNoCounter'))}</span>`}
    <span class="az-chip ${(tw.fakeoutCount + tw.tauntEncoreCount) > 0 ? 'good' : 'warn'}">${escapeOcrHtml(t('azOppChipDisrupt', { count: tw.fakeoutCount + tw.tauntEncoreCount }))}</span>`;

  const trCounterChips = `
    ${tr.trickRoomCount > 0
      ? `<span class="az-chip good">${escapeOcrHtml(t('azOppChipCounterCtrl', { count: tr.trickRoomCount }))}</span>`
      : `<span class="az-chip warn">${escapeOcrHtml(t('azOppChipNoCounter'))}</span>`}
    <span class="az-chip ${(tr.fakeoutCount + tr.trDenialMoveCount) > 0 ? 'good' : 'warn'}">${escapeOcrHtml(t('azOppChipDisrupt', { count: tr.fakeoutCount + tr.trDenialMoveCount }))}</span>
    <span class="az-chip ${tr.trSlowSlots.length >= 2 ? 'good' : (tr.trSlowSlots.length === 1 ? 'info' : 'warn')}">${escapeOcrHtml(t('azOppChipTrSlow', { count: tr.trSlowSlots.length }))}</span>`;

  return `
    <div class="az-panel" id="azOppSpeedFieldPanel">
      <div class="az-panel-head">
        <div>
          <div class="az-panel-title">${escapeOcrHtml(t('azOppSfTitle'))}</div>
          <div class="modal-subhint">${escapeOcrHtml(t('azOppSfSub'))}</div>
        </div>
      </div>
      <div class="az-panel-body">
        <div class="az-speedfield-grid">
          <div class="az-sf-card">
            <div class="az-sf-head">
              <span class="az-sf-title">${escapeOcrHtml(t('azOppTwTitle'))}</span>
              ${verdictChip(tw.verdict)}
            </div>
            <div class="az-sf-rows">
              <div class="az-sf-row">
                <span class="az-sf-lbl">${escapeOcrHtml(t('azOppMetricStall'))}</span>
                <div class="az-sf-chips">${commonStallChips}</div>
              </div>
              <div class="az-sf-row">
                <span class="az-sf-lbl">${escapeOcrHtml(t('azOppMetricCounter'))}</span>
                <div class="az-sf-chips">${twCounterChips}</div>
              </div>
              <div class="az-sf-row">
                <span class="az-sf-lbl">${escapeOcrHtml(t('azOppMetricCycle'))}</span>
                <div class="az-sf-chips">${commonCycleChips}</div>
              </div>
            </div>
          </div>
          <div class="az-sf-card">
            <div class="az-sf-head">
              <span class="az-sf-title">${escapeOcrHtml(t('azOppTrTitle'))}</span>
              ${verdictChip(tr.verdict)}
            </div>
            <div class="az-sf-rows">
              <div class="az-sf-row">
                <span class="az-sf-lbl">${escapeOcrHtml(t('azOppMetricStall'))}</span>
                <div class="az-sf-chips">${commonStallChips}</div>
              </div>
              <div class="az-sf-row">
                <span class="az-sf-lbl">${escapeOcrHtml(t('azOppMetricCounter'))}</span>
                <div class="az-sf-chips">${trCounterChips}</div>
              </div>
              <div class="az-sf-row">
                <span class="az-sf-lbl">${escapeOcrHtml(t('azOppMetricCycle'))}</span>
                <div class="az-sf-chips">${commonCycleChips}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>`;
}

function renderAzPartyArchetypePanel(analysis) {
  const arch = analysis && analysis.archetype;
  if (!arch) return '';

  const primaryName = t(`azArchName_${arch.primaryId}`);
  const primaryDesc = t(`azArchDesc_${arch.primaryId}`);
  const isSkewPrimary = arch.primaryId.endsWith('_pure_offense') || arch.primaryId.endsWith('_pure_stall');
  const primaryCls = (arch.skewType || isSkewPrimary) ? 'warn' : 'good';

  const themeChipsHtml = (arch.themeTags || [])
    .map(tag => `<span class="az-chip info">${escapeOcrHtml(t(`azArchTheme_${tag}`))}</span>`)
    .join('');

  const skewDescKey = arch.skewType === 'pureStall'
    ? (arch.battleMode === 'singles' ? 'azArchSkewStallDescSingles' : 'azArchSkewStallDescDoubles')
    : (arch.battleMode === 'singles' ? 'azArchSkewOffenseDescSingles' : 'azArchSkewOffenseDescDoubles');
  const skewTitleKey = arch.skewType === 'pureStall' ? 'azArchSkewStallTitle' : 'azArchSkewOffenseTitle';

  const skewBannerHtml = arch.skewType
    ? `
      <div class="az-arch-skew-banner" id="azArchSkewBanner">
        <div class="az-arch-skew-title">⚠ ${escapeOcrHtml(t(skewTitleKey))}</div>
        <div class="az-arch-skew-desc">${escapeOcrHtml(t(skewDescKey))}</div>
      </div>`
    : '';

  const showGuide = azState.showArchetypeGuide !== false;
  const guideMode = azState.archGuideMode === 'singles' || azState.archGuideMode === 'doubles'
    ? azState.archGuideMode
    : analysis.battleMode;
  const catalogList = (arch.catalog && arch.catalog[guideMode]) || [];
  const matchedSet = guideMode === analysis.battleMode ? new Set(arch.matchedIds || []) : new Set();

  const guideCardsHtml = showGuide
    ? `
      <div class="az-arch-guide-wrap" id="azArchGuideWrap">
        <div class="az-arch-guide-head">
          <span>${escapeOcrHtml(t('azArchGuideHeading', { mode: t(guideMode === 'singles' ? 'azArchModeSingles' : 'azArchModeDoubles') }))}</span>
          <div class="view-switch" role="group" style="height:24px;">
            <button type="button" class="battle-mode-btn ${guideMode === 'doubles' ? 'active' : ''}" id="azArchGuideDoublesBtn" style="height:18px;font-size:10.5px;padding:0 8px;" onclick="setAzState('archGuideMode', 'doubles')">${escapeOcrHtml(t('azArchModeDoubles'))}</button>
            <button type="button" class="battle-mode-btn ${guideMode === 'singles' ? 'active' : ''}" id="azArchGuideSinglesBtn" style="height:18px;font-size:10.5px;padding:0 8px;" onclick="setAzState('archGuideMode', 'singles')">${escapeOcrHtml(t('azArchModeSingles'))}</button>
          </div>
        </div>
        <div class="az-arch-grid">
          ${catalogList.map(item => {
            const isMatch = matchedSet.has(item.id);
            const isPrimary = guideMode === analysis.battleMode && arch.primaryId === item.id;
            const isSkewCard = item.kind === 'skew';
            const cardCls = [
              'az-arch-card',
              isPrimary ? 'is-primary' : (isMatch ? 'is-match' : ''),
              isSkewCard ? 'is-skew' : ''
            ].filter(Boolean).join(' ');
            const badgeHtml = isMatch
              ? `<span class="az-chip ${isSkewCard ? 'warn' : 'info'}" style="font-size:10px;padding:1px 6px;">${escapeOcrHtml(t('azArchMatchedTag'))}</span>`
              : (isSkewCard ? `<span class="az-chip caution" style="font-size:10px;padding:1px 6px;">${escapeOcrHtml(t('azArchSkewTag'))}</span>` : '');
            return `
              <div class="${cardCls}">
                <div class="az-arch-card-head">
                  <span class="az-arch-card-name">${escapeOcrHtml(t(`azArchName_${item.id}`))}</span>
                  ${badgeHtml}
                </div>
                <div class="az-arch-card-desc">${escapeOcrHtml(t(`azArchDesc_${item.id}`))}</div>
              </div>`;
          }).join('')}
        </div>
      </div>`
    : '';

  const st = arch.stats || {};
  return `
    <div class="az-panel" id="azArchetypePanel">
      <div class="az-panel-head">
        <div>
          <div class="az-panel-title" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span>${escapeOcrHtml(t('azArchTitle'))}</span>
            <span class="az-chip ${primaryCls}" id="azArchPrimaryBadge">${escapeOcrHtml(primaryName)}</span>
            ${themeChipsHtml}
          </div>
          <div class="modal-subhint" style="margin-top:3px;">
            ${escapeOcrHtml(primaryDesc)} · <span class="az-stat-mono">${escapeOcrHtml(t('azArchStatsLine', { power: st.highPowerCount || 0, bulky: st.bulkyCount || 0, atkSlots: st.pureAttackerCount || 0, spd: st.speedControlCount || 0 }))}</span>
          </div>
        </div>
        <div class="az-panel-controls">
          <button type="button" class="btn" id="azArchToggleGuideBtn" style="height:26px;font-size:11px;" onclick="setAzState('showArchetypeGuide', ${!showGuide})">${escapeOcrHtml(t(showGuide ? 'azArchGuideToggleHide' : 'azArchGuideToggleShow'))}</button>
        </div>
      </div>
      <div class="az-panel-body" style="display:flex;flex-direction:column;gap:8px;">
        ${skewBannerHtml}
        ${renderAzArchRoleBreakdownHtml(analysis)}
        ${guideCardsHtml}
      </div>
    </div>`;
}

// ==================== PROGRESSIVE DISCLOSURE FOLDER GRID & FLIP ZOOM MODAL ====================
let azLatestCtx = null;
let azFlipCloseToken = 0;

const AZ_FOLDER_META = [
  {
    id: 'archetype',
    shortcut: '1',
    tabs: ['summary', 'catalog', 'audits'],
    iconSvg: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>'
  },
  {
    id: 'defense',
    shortcut: '2',
    tabs: ['weak', 'matrix', 'combo', 'cores'],
    iconSvg: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>'
  },
  {
    id: 'offense',
    shortcut: '3',
    tabs: ['types', 'dual', 'pool'],
    iconSvg: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>'
  },
  {
    id: 'picksRoles',
    shortcut: '4',
    tabs: ['roles', 'picks', 'speed', 'spNature'],
    iconSvg: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>'
  },
  {
    id: 'meta',
    shortcut: '5',
    tabs: ['hard', 'all', 'pool'],
    iconSvg: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg>'
  },
  {
    id: 'finder',
    shortcut: '6',
    tabs: ['db', 'empty'],
    iconSvg: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>'
  }
];

function getAzFolderConfig(folderId) {
  return AZ_FOLDER_META.find(m => m.id === folderId) || AZ_FOLDER_META[0];
}

function getAzActiveModalTab(folderId) {
  const cfg = getAzFolderConfig(folderId);
  const raw = azState.folderModalTab && azState.folderModalTab[folderId];
  return cfg.tabs.includes(raw) ? raw : cfg.tabs[0];
}

function azMatchesQuery(query, ...parts) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const hay = parts
    .flat(Infinity)
    .filter(Boolean)
    .map(v => String(v).toLowerCase())
    .join(' ');
  return hay.includes(q);
}

function azTypeSearchTerms(tp) {
  const ti = TYPE_INFO[tp];
  return ti ? [tp, ti.ko, ti.ja, ti.en] : [tp];
}

function azSpeciesSearchTerms(sp) {
  if (!sp) return [];
  return [sp.id, sp.name, sp.ko, sp.ja, ...(sp.types || []).flatMap(azTypeSearchTerms)];
}

function getAzRoleGroups(analysis) {
  const spProf = (analysis && analysis.statProfile) || {};
  const st = (analysis && analysis.archetype && analysis.archetype.stats) || {};
  const offMap = spProf.offenseMetricsBySlot || {};
  const bulkMap = spProf.bulkyMetricsBySlot || {};

  const highPowerSlots = spProf.highPowerSlots || st.highPowerSlotList || [];
  const bulkySlots = spProf.bulkySlots || st.bulkySlotList || [];
  const pureAtkSlots = st.pureAttackerSlotList || [];
  const spdCtrlSlots = st.speedControlSlotList || [];

  return [
    {
      key: 'power',
      tagKey: 'azRoleTagHighPower',
      titleKey: 'azPowerChipTitle',
      panelLabelKey: 'azArchRolePowerLabel',
      cls: 'is-power',
      slots: highPowerSlots,
      formatChip: (s) => {
        const om = offMap[s.slotIndex];
        if (!om) return `#${s.slotIndex + 1} ${azPick(s.activeSp)}`;
        const isPhys = om.effAtk >= om.effSpa;
        const statTxt = `${t(isPhys ? 'azStatAtkShort' : 'azStatSpaShort')} ${om.maxOff}${om.fieldBoosted ? '★' : ''}`;
        return `#${s.slotIndex + 1} ${azPick(s.activeSp)} · ${statTxt}`;
      }
    },
    {
      key: 'bulky',
      tagKey: 'azRoleTagBulky',
      titleKey: 'azBulkChipTitle',
      panelLabelKey: 'azArchBulkyListLabel',
      cls: 'is-bulky',
      slots: bulkySlots,
      formatChip: (s) => {
        const bm = bulkMap[s.slotIndex];
        if (!bm) return `#${s.slotIndex + 1} ${azPick(s.activeSp)}`;
        const baseTxt = `${Math.round(bm.pb / 100) / 10}k/${Math.round(bm.sb / 100) / 10}k`;
        const seedTxt = (bm.seedBoost && bm.pbSeed != null && bm.sbSeed != null)
          ? ` (${t('azSeedShortTag')}: ${Math.round(bm.pbSeed / 100) / 10}k/${Math.round(bm.sbSeed / 100) / 10}k)`
          : '';
        return `#${s.slotIndex + 1} ${azPick(s.activeSp)} · ${baseTxt}${seedTxt}`;
      }
    },
    {
      key: 'pureAtk',
      tagKey: 'azRoleTagPureAtk',
      titleKey: 'azRoleTagPureAtkTitle',
      panelLabelKey: 'azArchRolePureAtkLabel',
      cls: 'is-pure-atk',
      slots: pureAtkSlots,
      formatChip: (s) => `#${s.slotIndex + 1} ${azPick(s.activeSp)}`
    },
    {
      key: 'speedCtrl',
      tagKey: 'azRoleTagSpeedCtrl',
      titleKey: 'azRoleTagSpeedCtrlTitle',
      panelLabelKey: 'azArchRoleSpeedCtrlLabel',
      cls: 'is-speed',
      slots: spdCtrlSlots,
      formatChip: (s) => {
        const mvs = (s.moves || []).map(m => azPick(m)).join('/');
        return `#${s.slotIndex + 1} ${azPick(s.activeSp)}${mvs ? ` · ${mvs}` : ''}`;
      }
    }
  ];
}

function getAzSlotRoleTags(analysis) {
  const bySlot = new Map();
  for (const grp of getAzRoleGroups(analysis)) {
    for (const s of grp.slots) {
      if (!bySlot.has(s.slotIndex)) bySlot.set(s.slotIndex, []);
      bySlot.get(s.slotIndex).push({
        key: grp.key,
        labelKey: grp.tagKey,
        titleKey: grp.titleKey,
        cls: grp.cls
      });
    }
  }
  return bySlot;
}

function formatAzBulkySummaryValue(analysis, fallbackCount = 0) {
  const bulkySlots = (analysis && analysis.statProfile && analysis.statProfile.bulkySlots) || [];
  if (!bulkySlots.length) return fallbackCount;
  const names = bulkySlots.map(s => azPick(s.activeSp)).join('·');
  return `${bulkySlots.length} (${names})`;
}

function renderAzRoleSummaryHtml(analysis) {
  const groups = getAzRoleGroups(analysis);
  const bulkMap = (analysis && analysis.statProfile && analysis.statProfile.bulkyMetricsBySlot) || {};
  const pillsHtml = groups.map(grp => {
    const names = grp.slots.length
      ? grp.slots.map(s => {
          const nm = azPick(s.activeSp);
          if (grp.key === 'bulky' && bulkMap[s.slotIndex] && bulkMap[s.slotIndex].seedOnlyBulky) {
            return `${nm}(${t('azSeedShortTag')})`;
          }
          return nm;
        }).join(' · ')
      : t('azArchBulkyNone');
    return `
      <button type="button" class="az-cp-role-item ${grp.cls}${grp.slots.length === 0 ? ' is-empty' : ''}" data-cockpit-tool="archetype" onclick="openAzFolderModal('archetype', { tab: 'summary', sourceEl: this })" title="${escapeOcrHtml(t(grp.titleKey))}">
        <span class="az-track-role-pill is-split ${grp.cls}"><span class="az-split-lbl">${escapeOcrHtml(t(grp.tagKey))}</span><span class="az-split-val">${grp.slots.length}</span></span>
        <span class="az-cp-role-names">${escapeOcrHtml(names)}</span>
      </button>`;
  }).join('');

  const mp = analysis && analysis.metaThreats && analysis.metaThreats.metaPressure;
  const mpUi = getAzMetaPressureUi(mp);
  let mpRowHtml = '';
  if (mpUi) {
    const strongNames = (mp.strongMetaSlots || []).map(x => azPick(x.speciesEntry)).join(' · ');
    const covTxt = t('azMetaMpCoverageShort', { core: mp.coreThreatCount, pressured: mp.pressuredCount });
    const rightTxt = strongNames ? `${strongNames} · ${covTxt}` : `${t('azMetaMpNoneNames')} · ${covTxt}`;
    const mtObj = analysis && analysis.metaThreats;
    const srcTag = (mtObj && mtObj.rankedActive)
      ? t('azMetaSrcTagRanked')
      : (mtObj && mtObj.simActive ? t('azMetaSrcTagSim') : '');
    const fullTip = srcTag ? `[${srcTag}] ${mpUi.tipText}` : mpUi.tipText;
    mpRowHtml = `
      <button type="button" class="az-cp-role-item is-meta-pressure ${mpUi.tone.cls}" id="azCpMetaPressurePill" data-cockpit-tool="meta" onclick="openAzFolderModal('meta', { sourceEl: this })" title="${escapeOcrHtml(fullTip)}">
        <span class="az-track-role-pill is-mp is-split ${mpUi.tone.cls}"><span class="az-split-lbl">${escapeOcrHtml(t('azMetaMpLabel'))} · ${escapeOcrHtml(mpUi.levelLabel)}${srcTag ? ` (${escapeOcrHtml(srcTag)})` : ''}</span><span class="az-split-val">${mp.strongSlotCount}</span></span>
        <span class="az-cp-role-names">${escapeOcrHtml(rightTxt)}</span>
      </button>`;
  }

  return `<div class="az-cp-role-summary" id="azCpRoleSummary">${pillsHtml}${mpRowHtml}</div>`;
}

function renderAzArchRoleBreakdownHtml(analysis) {
  const groups = getAzRoleGroups(analysis);
  const rowsHtml = groups.map(grp => {
    const chipsHtml = grp.slots.length
      ? grp.slots.map(s => `<button type="button" class="az-chip az-role-member-btn ${grp.cls}" onclick="openSlotEditor(${s.slotIndex})" title="${escapeOcrHtml(t(grp.titleKey))}">${escapeOcrHtml(grp.formatChip(s))}</button>`).join('')
      : `<span class="az-chip muted">${escapeOcrHtml(t('azArchBulkyNone'))}</span>`;
    return `
      <div class="az-arch-bulky-strip">
        <span class="az-arch-bulky-lbl">${escapeOcrHtml(t(grp.panelLabelKey, { count: grp.slots.length }))}:</span>
        ${chipsHtml}
      </div>`;
  }).join('');
  return `<div class="az-arch-role-breakdown">${rowsHtml}</div>`;
}

function renderAzOverviewHeaderHtml(ctx) {
  const { analysis, activeSlots, isSingles } = ctx;
  const arch = analysis.archetype || { primaryId: isSingles ? 'sgl_balance' : 'dbl_balance', themeTags: [], stats: {} };
  const st = arch.stats || { highPowerCount: 0, bulkyCount: 0, pureAttackerCount: 0, speedControlCount: 0 };
  const archName = t(`azArchName_${arch.primaryId}`);
  const archDesc = t(`azArchDesc_${arch.primaryId}`);

  const roleDefs = ROLE_DEFS_BY_MODE[analysis.battleMode] || ROLE_DEFS_BY_MODE.doubles;
  const presentRoles = roleDefs.filter(rd => (analysis.roles.roleHolders[rd.key] || []).length > 0).length;
  const sf = analysis.speedFieldDefense || {};
  const sfTwBad = sf.tailwind && sf.tailwind.verdict === 'vulnerable';
  const sfTrBad = sf.trickRoom && sf.trickRoom.verdict === 'vulnerable';
  const picksDot = (!isSingles && (sfTwBad || sfTrBad)) ? 'dot-warn' : 'dot-good';
  const picksBadge = `${presentRoles}/${roleDefs.length}`;

  const uncovLen = (analysis.offense.uncoveredTypes || []).length;
  const singleHitLen = (analysis.offense.singleHitTypes || []).length;
  const offDot = uncovLen >= 5 ? 'dot-crit' : ((uncovLen > 0 || singleHitLen > 0) ? 'dot-warn' : 'dot-good');

  const metaRows = (analysis.metaThreats && analysis.metaThreats.rows) || [];
  const metaMp = analysis.metaThreats && analysis.metaThreats.metaPressure;
  const metaHard = metaRows.filter(r => r.verdict !== 'favorable').length;
  const metaVuln = metaRows.filter(r => r.verdict === 'vulnerable').length;
  const metaDot = (metaVuln > 0 || (metaMp && metaMp.level === 'none')) ? 'dot-crit' : ((metaHard > 0 || (metaMp && metaMp.level === 'few')) ? 'dot-warn' : 'dot-good');

  const themeTagsHtml = (arch.themeTags || []).slice(0, 3)
    .map(tag => `<span class="az-cp-theme-pill">${escapeOcrHtml(t(`azArchTheme_${tag}`))}</span>`).join('');
  const skewPillHtml = arch.skewType
    ? `<span class="az-cp-theme-pill is-primary">${escapeOcrHtml(t(arch.skewType === 'pureStall' ? 'azArchSkewStallTitle' : 'azArchSkewOffenseTitle'))}</span>`
    : '';
  const rankedSt = (window.DoublesAnalyzer && typeof window.DoublesAnalyzer.getLiveRankedMetaStatus === 'function')
    ? window.DoublesAnalyzer.getLiveRankedMetaStatus()
    : null;
  const rankedPillHtml = (rankedSt && (rankedSt.loaded || rankedSt.loading))
    ? `<button type="button" class="az-sim-live-pill is-ranked${rankedSt.loaded && rankedSt.generatedAt ? ' is-split' : ''}" id="azRankedLivePill" onclick="openAzFolderModal('meta', { sourceEl: this })" title="${escapeOcrHtml(t('azRankedBadgeTitle', { date: (rankedSt.generatedAt || '-').slice(0, 10) }))}">
         ${rankedSt.loaded && rankedSt.generatedAt
           ? `<span class="az-split-lbl"><span>${escapeOcrHtml(t('azRankedBadge'))}</span></span><span class="az-split-val">${escapeOcrHtml(rankedSt.generatedAt.slice(5, 10))}</span>`
           : `<span>${escapeOcrHtml(rankedSt.loaded ? t('azRankedBadge') : t('azRankedLoading'))}</span>`}
       </button>`
    : '';
  const simStatusHtml = rankedPillHtml
    ? `<div class="az-sim-status-row">${rankedPillHtml}</div>`
    : '';

  return `
    <div class="az-cp-header" id="azCpHeader">
      <div class="az-cp-header-main">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
          <span class="az-cp-arch-kicker">${escapeOcrHtml(t('azFldTitle_archetype'))}</span>
          ${simStatusHtml}
        </div>
        <div class="az-cp-arch-title-row">
          <h2 class="az-cp-arch-title">${escapeOcrHtml(archName)}</h2>
          ${skewPillHtml}
          ${themeTagsHtml}
        </div>
        <p class="az-cp-header-desc">${escapeOcrHtml(archDesc)}</p>
        ${renderAzRoleSummaryHtml(analysis)}
      </div>
      <div class="az-cp-tools">
        <button type="button" class="az-cp-tool-btn tone-${picksDot.replace('dot-', '')}" data-cockpit-tool="picksRoles" onclick="openAzFolderModal('picksRoles', { sourceEl: this })">
          <span class="az-cp-tool-lbl"><span>${escapeOcrHtml(t('azCockpitToolPicks'))}</span></span>
          <span class="az-cp-tool-badge">${escapeOcrHtml(picksBadge)}</span>
        </button>
        ${(() => {
          const spAdv = analysis.spNatureAdvice;
          const cnt = spAdv ? spAdv.actionableCount : 0;
          const spTone = cnt > 0 ? 'info' : 'good';
          const spBadge = cnt > 0 ? t('azSpAdvBadgeAction', { count: cnt }) : t('azSpAdvBadgeOptimal');
          return `
        <button type="button" class="az-cp-tool-btn tone-${spTone}" data-cockpit-tool="spNature" onclick="openAzFolderModal('picksRoles', { tab: 'spNature', sourceEl: this })">
          <span class="az-cp-tool-lbl"><span>${escapeOcrHtml(t('azCockpitToolSpNature'))}</span></span>
          <span class="az-cp-tool-badge">${escapeOcrHtml(spBadge)}</span>
        </button>`;
        })()}
        <button type="button" class="az-cp-tool-btn tone-${offDot.replace('dot-', '')}" data-cockpit-tool="offense" onclick="openAzFolderModal('offense', { sourceEl: this })">
          <span class="az-cp-tool-lbl"><span>${escapeOcrHtml(t('azCockpitToolOffense'))}</span></span>
          <span class="az-cp-tool-badge">${analysis.offense.coveredCount}/18</span>
        </button>
        <button type="button" class="az-cp-tool-btn tone-${metaDot.replace('dot-', '')}" data-cockpit-tool="meta" onclick="openAzFolderModal('meta', { sourceEl: this })">
          <span class="az-cp-tool-lbl"><span>${escapeOcrHtml(t('azCockpitToolMeta'))}</span></span>
          <span class="az-cp-tool-badge">${escapeOcrHtml(t('azCockpitToolMetaBadge', { hard: metaHard, total: metaRows.length }))}</span>
        </button>
        <button type="button" class="az-cp-tool-btn tone-info" data-cockpit-tool="finder" onclick="openAzFolderModal('finder', { sourceEl: this })">
          <span class="az-cp-tool-lbl"><span>${escapeOcrHtml(t('azCockpitToolFinder'))}</span></span>
          <span class="az-cp-tool-badge" aria-hidden="true">→</span>
        </button>
        ${activeSlots.length < 6 ? `
          <button type="button" class="az-cp-tool-btn is-rec" data-cockpit-tool="finder" onclick="openAzFolderModal('finder', { tab: 'empty', sourceEl: this })">
            <span>+ ${escapeOcrHtml(t('azRecTitle'))}</span>
          </button>` : ''}
      </div>
    </div>`;
}

function buildAzFolderCards(ctx) {
  const { analysis, fullAnalysis, isSingles, activeSlots } = ctx;
  const spProf = analysis.statProfile || { highPowerCount: 0, bulkyCount: 0, lowFirepower: false, lowBulk: false };

  const arch = analysis.archetype || { primaryId: isSingles ? 'sgl_balance' : 'dbl_balance', themeTags: [], catalog: { doubles: [], singles: [] } };
  const audits = analysis.audits || [];
  const critAudits = audits.filter(a => a.severity === 'crit').length;
  const warnAudits = audits.filter(a => a.severity === 'warn').length;
  const archCatalog = (arch.catalog && arch.catalog[analysis.battleMode]) || [];
  const archStCls = (arch.skewType || critAudits > 0) ? (critAudits > 0 ? 'crit' : 'warn') : (warnAudits > 0 ? 'warn' : 'good');
  const archChips = [
    `<span class="az-chip ${arch.skewType ? 'warn' : ''}">${escapeOcrHtml(t(`azArchName_${arch.primaryId}`))}</span>`,
    ...(arch.themeTags || []).slice(0, 2).map(tag => `<span class="az-chip">${escapeOcrHtml(t(`azArchTheme_${tag}`))}</span>`),
    ...(analysis.rules && analysis.rules.megaStoneCount >= 2 ? [`<span class="az-chip caution">${escapeOcrHtml(t('azBadgeMegaWarn'))}</span>`] : [])
  ].slice(0, 3).join('');

  const critRows = analysis.defense.criticalTypes || [];
  const warnRows = analysis.defense.warnTypes || [];
  const overlapRows = analysis.defense.overlapTypes || [];
  const defExposed = [...critRows, ...warnRows, ...overlapRows.filter(r => r.severity !== 'critical' && r.severity !== 'warn')];
  const defStCls = critRows.length > 0 ? 'crit' : ((warnRows.length > 0 || overlapRows.length >= 2 || spProf.lowBulk) ? 'warn' : 'good');
  const defStatusTxt = critRows.length > 0
    ? t('azTabSumDefCrit', { count: critRows.length })
    : (warnRows.length > 0 ? t('azTabSumDefWarn', { count: warnRows.length }) : t('azTabSumDefOk'));
  const defChips = defExposed.length
    ? defExposed.slice(0, 3).map(r => `${renderAzTypePill(r.type)}<span class="az-stat-mono" style="margin-right:4px;">${r.weakCount}↔${r.safeCount}</span>`).join('')
    : `<span class="az-chip good">${escapeOcrHtml(t('azDefNoWeaknesses'))}</span>`;

  const uncov = analysis.offense.uncoveredTypes || [];
  const poolItems = (analysis.uncoveredPoolThreats && analysis.uncoveredPoolThreats.items) || [];
  const offStCls = uncov.length >= 5 ? 'crit' : ((uncov.length > 0 || spProf.lowFirepower) ? 'warn' : 'good');
  const offChips = uncov.length
    ? `${uncov.slice(0, 3).map(tp => renderAzTypePill(tp)).join('')}${poolItems.length ? `<span class="az-chip warn">${poolItems.length}</span>` : ''}`
    : `<span class="az-chip good">${escapeOcrHtml(t('azAllCovered'))}</span>${poolItems.length ? `<span class="az-chip warn">${poolItems.length}</span>` : ''}`;

  const roleDefs = ROLE_DEFS_BY_MODE[analysis.battleMode] || ROLE_DEFS_BY_MODE.doubles;
  const presentRoles = roleDefs.filter(rd => (analysis.roles.roleHolders[rd.key] || []).length > 0).length;
  const pb = fullAnalysis.pickBottlenecks || {};
  const riskCount = ((pb.riskDefTypes || []).length) + ((pb.riskOffTypes || []).length);
  const sf = analysis.speedFieldDefense || {};
  const twVerdict = (sf.tailwind && sf.tailwind.verdict) || 'caution';
  const trVerdict = (sf.trickRoom && sf.trickRoom.verdict) || 'caution';
  const verdictTag = (v, lbl) => {
    const cls = v === 'favorable' ? 'good' : (v === 'vulnerable' ? 'warn' : 'caution');
    const txt = v === 'favorable' ? t('azOppVerdictFav') : (v === 'vulnerable' ? t('azOppVerdictVuln') : t('azOppVerdictCaution'));
    return `<span class="az-chip ${cls}">${escapeOcrHtml(lbl)} · ${escapeOcrHtml(txt)}</span>`;
  };
  const topSpe = analysis.roles.speedLine && analysis.roles.speedLine[0];
  const pickStCls = (!isSingles && (twVerdict === 'vulnerable' || trVerdict === 'vulnerable')) || riskCount >= 5 ? 'warn' : 'good';
  const pickChips = [
    ...(!isSingles && sf.common ? [verdictTag(twVerdict, 'TW'), verdictTag(trVerdict, 'TR')] : []),
    topSpe ? `<span class="az-stat-mono" style="margin-left:2px;">S ${topSpe.effSpe}</span>` : ''
  ].filter(Boolean).join('');

  const metaRows = (analysis.metaThreats && analysis.metaThreats.rows) || [];
  const metaVuln = metaRows.filter(r => r.verdict === 'vulnerable');
  const metaHard = metaRows.filter(r => r.verdict !== 'favorable');
  const metaStCls = metaVuln.length > 0 ? 'crit' : (metaHard.length > 0 ? 'warn' : 'good');
  const metaChips = metaHard.length
    ? metaHard.slice(0, 3).map(r => `<span class="az-chip ${r.verdict === 'vulnerable' ? 'warn' : 'caution'}">${escapeOcrHtml(azPick(r.speciesEntry))}</span>`).join('')
    : `<span class="az-chip good">${escapeOcrHtml(t('azMetaAllFavMsg', { count: metaRows.length }))}</span>`;

  const f = azState.finder;
  const fHasQuery = Boolean(f.resist1 || f.resist2 || f.roleKey || f.offType);
  const fullPartySpeciesIds = ((fullAnalysis.resolvedSlots || []).filter(s => s && !s.empty && s.activeSp).map(s => s.activeSp.id));
  const finderProbe = fHasQuery
    ? ctx.A.searchSwapCandidates({
      battleMode: fullAnalysis.battleMode,
      metaSource: azState.metaSource,
      activeSpeciesIds: fullPartySpeciesIds,
      excludeParty: currentParty,
      resistTypes: [f.resist1, f.resist2].filter(Boolean),
      roleKey: f.roleKey,
      offenseType: f.offType,
      champOnly: f.champOnly,
      includeMega: f.includeMega,
      sortBy: f.sortBy,
      limit: 3
    })
    : ctx.A.searchSwapCandidates({
      battleMode: fullAnalysis.battleMode,
      metaSource: azState.metaSource,
      activeSpeciesIds: fullPartySpeciesIds,
      excludeParty: currentParty,
      resistTypes: critRows[0] ? [critRows[0].type] : (warnRows[0] ? [warnRows[0].type] : []),
      champOnly: f.champOnly,
      includeMega: f.includeMega,
      sortBy: 'bst',
      limit: 3
    });
  const finderStCls = activeSlots.length < 6 ? 'caution' : 'info';
  const finderChips = finderProbe.items.length
    ? finderProbe.items.slice(0, 3).map(it => `<span class="az-chip">${escapeOcrHtml(azPick(it.speciesEntry))}</span>`).join('')
    : `<span class="az-chip">${escapeOcrHtml(t('azFinderEmpty'))}</span>`;

  return [
    {
      id: 'archetype',
      statusCls: archStCls,
      statusLabel: arch.skewType ? t(arch.skewType === 'pureStall' ? 'azArchSkewStallTitle' : 'azArchSkewOffenseTitle') : t(`azArchName_${arch.primaryId}`),
      previewHtml: archChips,
      countText: t('azFldCount_archetype', { audits: audits.length, archs: archCatalog.length })
    },
    {
      id: 'defense',
      statusCls: defStCls,
      statusLabel: defStatusTxt,
      previewHtml: defChips,
      countText: t('azFldCount_defense', { crit: critRows.length, overlap: overlapRows.length })
    },
    {
      id: 'offense',
      statusCls: offStCls,
      statusLabel: `${analysis.offense.coveredCount}/18 · STAB ${analysis.offense.stabCount}`,
      previewHtml: offChips,
      countText: t('azFldCount_offense', { cov: analysis.offense.coveredCount, stab: analysis.offense.stabCount })
    },
    {
      id: 'picksRoles',
      statusCls: pickStCls,
      statusLabel: isSingles
        ? t('azTabSumPicksSingles', { prio: analysis.roles.priorityCount, pivot: analysis.roles.pivotCount })
        : t('azTabSumPicksDoubles', { prot: analysis.roles.protectCount, total: analysis.defense.activeCount || activeSlots.length }),
      previewHtml: pickChips,
      countText: t('azFldCount_picksRoles', { risks: riskCount, roles: presentRoles, total: roleDefs.length })
    },
    {
      id: 'meta',
      statusCls: metaStCls,
      statusLabel: metaHard.length > 0 ? t('azTabSumMetaHard', { count: metaHard.length, total: metaRows.length }) : t('azTabSumMetaAllOk', { total: metaRows.length }),
      previewHtml: metaChips,
      countText: t('azFldCount_meta', { total: metaRows.length, hard: metaHard.length })
    },
    {
      id: 'finder',
      statusCls: finderStCls,
      statusLabel: fHasQuery ? t('azFinderMatches', { count: finderProbe.totalMatches }) : (activeSlots.length < 6 ? t('azRecTitle') : t('azTabSumFinder')),
      previewHtml: finderChips,
      countText: t('azFldCount_finder', { total: finderProbe.totalMatches })
    }
  ];
}

function getOrderedCockpitDefRows(analysis) {
  const sevRank = { critical: 0, warn: 1, caution: 2, info: 3, solid: 4 };
  return [...((analysis.defense && analysis.defense.rows) || [])].sort((a, b) => {
    const ra = sevRank[a.severity] ?? 3;
    const rb = sevRank[b.severity] ?? 3;
    if (ra !== rb) return ra - rb;
    if (Boolean(a.isOverlap) !== Boolean(b.isOverlap)) return a.isOverlap ? -1 : 1;
    const scoreA = (a.weakCount * 2) - a.safeCount;
    const scoreB = (b.weakCount * 2) - b.safeCount;
    if (scoreB !== scoreA) return scoreB - scoreA;
    return b.weakCount - a.weakCount;
  });
}

function getOrderedCockpitOffRows(analysis) {
  return [...((analysis.offense && analysis.offense.rows) || [])]
    .sort((a, b) =>
      (Number(a.covered) - Number(b.covered)) ||
      (Number(!a.isSingleHit) - Number(!b.isSingleHit)) ||
      (Number(a.hasStab) - Number(b.hasStab)) ||
      ((a.hits ? a.hits.length : 0) - (b.hits ? b.hits.length : 0))
    );
}

function getCockpitSelectedType(analysis, mode) {
  if (mode === 'off') {
    const offRows = getOrderedCockpitOffRows(analysis);
    const chosen = azState.cockpitSelOffType && offRows.some(r => r.type === azState.cockpitSelOffType)
      ? azState.cockpitSelOffType
      : (offRows[0] && offRows[0].type) || 'Normal';
    return chosen;
  }
  const defRows = getOrderedCockpitDefRows(analysis);
  const chosen = azState.cockpitSelDefType && defRows.some(r => r.type === azState.cockpitSelDefType)
    ? azState.cockpitSelDefType
    : (defRows[0] && defRows[0].type) || 'Fairy';
  return chosen;
}

function selectAzCockpitType(mode, tp) {
  if (mode === 'off') azState.cockpitSelOffType = tp;
  else azState.cockpitSelDefType = tp;
  const listEl = document.getElementById('azCpTypeList');
  if (listEl) {
    listEl.querySelectorAll('.az-cp-type-tile, .az-cp-type-row').forEach(el => {
      el.classList.toggle('is-selected', el.dataset.cockpitType === tp);
    });
  }
  const detailEl = document.getElementById('azCpColDetail');
  if (detailEl && azLatestCtx) {
    detailEl.innerHTML = renderAzCockpitDetailColHtml(azLatestCtx);
    return;
  }
  renderAnalyzer();
}

function renderAzCockpitCounterRows(items, opts = {}) {
  if (!items || !items.length) {
    return `<p class="az-cp-empty-note">${escapeOcrHtml(t('azCockpitNoCounters'))}</p>`;
  }
  return `
    <div class="az-cp-counter-list">
      ${items.slice(0, 3).map(it => {
        const sp = it.speciesEntry;
        const rkBit = (it.metaRisk && it.metaRisk.rank)
          ? t('azRiskCompactRank', { label: getAzRiskTierLabel(it.metaRisk.tier), rank: it.metaRisk.rank })
          : (it.rankedRank ? t('azMetaRankedRankChip', { rank: it.rankedRank }) : `BST ${it.bst}`);
        const partnerBit = (it.rankedPartnerMatches && it.rankedPartnerMatches[0])
          ? ` · ★${azPick(it.rankedPartnerMatches[0].speciesEntry)} #${it.rankedPartnerMatches[0].rank}`
          : '';
        const mpBit = (it.strongMetaGapCount > 0 && opts.needMetaPressure)
          ? ` · ${t('azRecMpGapChip', { count: it.strongMetaGapCount })}`
          : (it.strongMetaCount > 0 && (opts.needMetaPressure || it.isMetaStrongCand)
            ? ` · ${t('azRecMpCandChip', { count: it.strongMetaCount })}`
            : '');
        let subMeta = `${rkBit}${mpBit}${partnerBit}`;
        if (opts.weakType) {
          const info = it.defMults && it.defMults[opts.weakType];
          const resistTxt = info ? `${fmtMultLabel(info.mult)}${info.modifier ? '★' : ''}` : '';
          subMeta = `${resistTxt ? `${resistTxt} · ` : ''}${rkBit}${mpBit}${partnerBit}`;
        } else if (opts.offType) {
          const movesTxt = Array.isArray(it.matchedOffenseMoves) && it.matchedOffenseMoves.length
            ? it.matchedOffenseMoves.slice(0, 2).map(m => azPick(m)).join(', ')
            : azPick(it.bestAbility);
          subMeta = `${movesTxt} · ${rkBit}${mpBit}`;
        }
        const badgeType = opts.weakType || opts.offType || (sp.types && sp.types[0]) || 'Normal';
        return `
          <div class="az-cp-counter-row">
            <div class="az-cp-counter-pair">
              ${renderAzTypePill(badgeType, '', 'min-width:46px;')}
              <span class="az-cp-arrow">→</span>
              <div class="az-cp-cand-info">
                <img src="${getSpriteUrl(sp.sprite)}" onerror="onSpriteError(this,'${sp.sprite}','${sp.sprite}',${sp.num})" alt="" />
                <div class="az-cp-cand-text">
                  <span class="az-cp-cand-name">${escapeOcrHtml(azPick(sp))}</span>
                  <span class="az-cp-cand-sub">${escapeOcrHtml(subMeta)}</span>
                </div>
              </div>
            </div>
            <div class="az-cp-counter-actions">
              <button type="button" class="az-mini-btn mega-on" onclick="compareFinderCandidate('${sp.id}')">${escapeOcrHtml(t('azFinderBtnCompare'))}</button>
              <button type="button" class="az-mini-btn" onclick="applyFinderCandidate('${sp.id}')">${escapeOcrHtml(t('azFinderBtnApply'))}</button>
            </div>
          </div>`;
      }).join('')}
    </div>`;
}

function renderAzCockpitDetailColHtml(ctx) {
  const { analysis, A } = ctx;
  const mode = azState.cockpitTypeMode === 'off' ? 'off' : 'def';

  if (mode === 'off') {
    const offRows = getOrderedCockpitOffRows(analysis);
    const selTp = getCockpitSelectedType(analysis, 'off');
    const row = offRows.find(r => r.type === selTp) || offRows[0];
    if (!row) return '';

    const isSingle = Boolean(row.isSingleHit);
    const statusCls = !row.covered ? 'is-danger' : ((isSingle || !row.hasStab) ? 'is-warn' : 'is-good');
    const statusTxt = !row.covered
      ? '0×'
      : (isSingle
        ? t(row.hasStab ? 'azOffSingleStabTag' : 'azOffSingleTag')
        : (row.hasStab ? '2× ★' : '2×'));
    const offSlotMap = new Map((((analysis && analysis.resolvedSlots) || [])).filter(s => s && !s.empty).map(s => [s.slotIndex, s]));
    const fullSlots = (ctx.fullAnalysis && ctx.fullAnalysis.resolvedSlots) || [];
    const hitsHtml = row.hits && row.hits.length
      ? row.hits.map(h => {
          const hitSlot = offSlotMap.get(h.slotIndex) || fullSlots[h.slotIndex];
          const hitSp = (hitSlot && hitSlot.activeSp) || (h.speciesId && D.dex[h.speciesId]) || null;
          const baseSprite = (hitSlot && hitSlot.baseSp && hitSlot.baseSp.sprite) || (hitSp && hitSp.sprite) || '';
          const slotIdxNum = hitSlot ? hitSlot.slotIndex : h.slotIndex;
          const hasValidSlot = typeof slotIdxNum === 'number' && slotIdxNum >= 0;
          const shiftUi = getAzAbilityShiftDisplay(h);
          return `
          <div class="az-cp-move-hit-row" ${hasValidSlot ? `style="cursor:pointer;" onclick="openSlotEditor(${slotIdxNum})"` : ''}>
            <div class="az-cp-move-hit-mon">
              ${hitSp ? `<img src="${getSpriteUrl(hitSp.sprite)}" onerror="onSpriteError(this,'${hitSp.sprite}','${baseSprite}',${hitSp.num})" alt="" />` : ''}
              <span style="font-size:12px;font-weight:700;color:var(--text-primary);">${hitSp ? `${hasValidSlot ? `#${slotIdxNum + 1} ` : ''}${escapeOcrHtml(azPick(hitSp))}` : '-'}</span>
            </div>
            <span class="az-chip ${h.isStab ? 'good' : 'info'}"${shiftUi.titleAttr}>${escapeOcrHtml(azPick(h.move))}${escapeOcrHtml(shiftUi.note)}${h.isStab ? ' ★' : ''}</span>
          </div>`;
        }).join('')
      : `<p class="az-cp-empty-note">${escapeOcrHtml(t('azFmOffHitEmpty'))}</p>`;

    const uncovTypes = analysis.offense.uncoveredTypes || [];
    const noStabTypes = analysis.offense.noStabTypes || [];
    const singleHitTypes = analysis.offense.singleHitTypes || [];
    const singleWarnBannerHtml = isSingle
      ? `<div class="az-off-single-warn" id="azCpOffSingleWarn">▲ ${escapeOcrHtml(t('azOffSingleWarnMsg', { type: azPick(TYPE_INFO[row.type] || TYPE_INFO.Normal) }))}</div>`
      : '';
    const offActiveSpeciesIds = ((analysis.resolvedSlots || []).filter(s => s && !s.empty && s.activeSp).map(s => s.activeSp.id));
    const offMetaRows = (analysis.metaThreats && analysis.metaThreats.rows) || [];
    const offMpLevel = (analysis.metaThreats && analysis.metaThreats.metaPressure && analysis.metaThreats.metaPressure.level) || '';
    const offNeedMp = offMpLevel === 'none' || offMpLevel === 'few';
    if (!ctx._cockpitCandCache) ctx._cockpitCandCache = new Map();
    const offRankedReady = Boolean(azState.metaSource !== 'sim' && A.getCachedLiveRankedMeta && A.getCachedLiveRankedMeta());
    const offCandKey = `off_${row.type}_${azState.metaSource}_${azState.finder.champOnly ? 1 : 0}_${azState.finder.includeMega ? 1 : 0}_${azState.includeModifiers ? 1 : 0}`;
    let candRes = ctx._cockpitCandCache.get(offCandKey);
    if (!candRes) {
      candRes = A.searchSwapCandidates({
        offenseType: row.type,
        battleMode: analysis.battleMode,
        metaSource: azState.metaSource,
        includeModifiers: azState.includeModifiers,
        activeSpeciesIds: offActiveSpeciesIds,
        excludeParty: currentParty,
        metaThreatRows: offMetaRows,
        metaPressureLevel: offMpLevel,
        champOnly: azState.finder.champOnly,
        includeMega: azState.finder.includeMega,
        sortBy: (offRankedReady || analysis.simLoaded) ? 'simThreat' : 'bst',
        limit: 4
      });
      ctx._cockpitCandCache.set(offCandKey, candRes);
    }

    return `
      <div class="az-cp-detail-pair">
        <div class="az-cp-card ${!row.covered ? 'az-cp-card-exposed' : (isSingle ? 'az-cp-card-caution' : 'az-cp-card-safe')}">
          <div class="az-cp-card-head">
            <div class="az-cp-card-title-wrap">
              ${renderAzTypePill(row.type, '', 'min-width:52px;')}
              <h4 class="az-cp-card-title">${escapeOcrHtml(t('azFmOffHitTitle'))}</h4>
            </div>
            <span class="az-cp-status-chip ${statusCls}">${escapeOcrHtml(statusTxt)}</span>
          </div>
          ${singleWarnBannerHtml}
          <div class="az-cp-counter-list">${hitsHtml}</div>
        </div>

        <div class="az-cp-card">
          <div class="az-cp-card-head">
            <h4 class="az-cp-card-title">${escapeOcrHtml(t('azOffMatrixTitle'))} (${analysis.offense.coveredCount}/18)</h4>
            <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
              ${singleHitTypes.length ? `<span class="az-cp-status-chip is-warn">▲ ${escapeOcrHtml(t('azOffSingleSummaryLbl'))} ${singleHitTypes.length}</span>` : ''}
              <span class="az-cp-status-chip is-muted">${escapeOcrHtml(t('azNoStabTitle'))} ${noStabTypes.length}</span>
            </div>
          </div>
          <div class="az-cp-roster-strip">
            ${uncovTypes.length
              ? uncovTypes.map(tp => `<button type="button" class="az-cp-roster-chip" style="padding:3px 6px;" onclick="selectAzCockpitType('off', '${tp}')">${renderAzTypePill(tp)}</button>`).join('')
              : `<span class="az-cp-status-chip is-good">${escapeOcrHtml(t('azAllCovered'))}</span>`}
          </div>
          ${singleHitTypes.length ? `
            <div class="az-cp-single-strip">
              <span class="az-cp-single-lbl">▲ ${escapeOcrHtml(t('azOffSingleSummaryLbl'))}</span>
              ${singleHitTypes.map(tp => `<button type="button" class="az-cp-roster-chip is-single-warn" style="padding:3px 6px;" onclick="selectAzCockpitType('off', '${tp}')" title="${escapeOcrHtml(t('azOffSingleTileTip'))}">${renderAzTypePill(tp)}</button>`).join('')}
            </div>` : ''}
        </div>
      </div>

      <div class="az-cp-card az-cp-card-counters">
        <div class="az-cp-card-head">
          <h4 class="az-cp-card-title">${escapeOcrHtml(t('azCockpitCounterTitle'))}</h4>
          <div class="az-cp-counter-head-ctrl">
            <label class="az-cp-slot-picker">
              <span>${escapeOcrHtml(t('azFinderTargetSlot'))}</span>
              <select class="ctrl-select az-cp-slot-sel" onchange="setSandboxTargetSlot(Number(this.value))">${buildAzTargetSlotOptionsHtml(azState.finderTargetSlot, (ctx.fullAnalysis && ctx.fullAnalysis.resolvedSlots) || analysis.resolvedSlots)}</select>
            </label>
            <button type="button" class="btn btn-accent-soft" data-cockpit-tool="finder" style="height:26px;font-size:11px;padding:0 10px;" onclick="openFinderWithFilters({ offType: '${row.type}', targetSlot: azState.finderTargetSlot })">${escapeOcrHtml(t('azFinderBtnFind'))}</button>
          </div>
        </div>
        ${renderAzCockpitCounterRows(candRes.items, { offType: row.type, needMetaPressure: offNeedMp })}
      </div>`;
  }

  const defRows = getOrderedCockpitDefRows(analysis);
  const selTp = getCockpitSelectedType(analysis, 'def');
  const row = defRows.find(r => r.type === selTp) || defRows[0];
  if (!row) return '';

  const weakGridHtml = row.weakPokemon && row.weakPokemon.length
    ? `<div class="az-cp-mon-grid">
        ${row.weakPokemon.map(({ slot, mult }) => `
          <button type="button" class="az-cp-mon-tile is-weak" onclick="openSlotEditor(${slot.slotIndex})">
            <img src="${getSpriteUrl(slot.activeSp.sprite)}" onerror="onSpriteError(this,'${slot.activeSp.sprite}','${slot.baseSp.sprite}',${slot.activeSp.num})" alt="" />
            <span class="az-cp-mon-name">${escapeOcrHtml(azPick(slot.activeSp))}</span>
            <span class="az-cp-mon-mult">${escapeOcrHtml(fmtMultLabel(mult))}</span>
          </button>`).join('')}
      </div>`
    : `<p class="az-cp-empty-note">${escapeOcrHtml(t('azFmTypeWeakEmpty'))}</p>`;

  const safeGridHtml = row.safePokemon && row.safePokemon.length
    ? `<div class="az-cp-mon-grid">
        ${row.safePokemon.map(({ slot, mult, modifier }) => {
          const modTag = modifier ? (modifier.kind === 'ability' ? '★' : '◆') : '';
          return `
            <button type="button" class="az-cp-mon-tile is-safe" onclick="openSlotEditor(${slot.slotIndex})">
              <img src="${getSpriteUrl(slot.activeSp.sprite)}" onerror="onSpriteError(this,'${slot.activeSp.sprite}','${slot.baseSp.sprite}',${slot.activeSp.num})" alt="" />
              <span class="az-cp-mon-name">${escapeOcrHtml(azPick(slot.activeSp))}</span>
              <span class="az-cp-mon-mult">${escapeOcrHtml(fmtMultLabel(mult))}${modTag}</span>
            </button>`;
        }).join('')}
      </div>`
    : `<p class="az-cp-empty-note">${escapeOcrHtml(t('azDefNoSwitchIn'))}</p>`;

  const activeSpeciesIds = ((analysis.resolvedSlots || []).filter(s => s && !s.empty && s.activeSp).map(s => s.activeSp.id));
  const defMetaRows = (analysis.metaThreats && analysis.metaThreats.rows) || [];
  const defMpLevel = (analysis.metaThreats && analysis.metaThreats.metaPressure && analysis.metaThreats.metaPressure.level) || '';
  const defNeedMp = defMpLevel === 'none' || defMpLevel === 'few';
  const vulnMetaThreats = defMetaRows.filter(r => r.verdict !== 'favorable');
  if (!ctx._cockpitCandCache) ctx._cockpitCandCache = new Map();
  const defRankedReady = Boolean(azState.metaSource !== 'sim' && A.getCachedLiveRankedMeta && A.getCachedLiveRankedMeta());
  const defCandKey = `def_${row.type}_${azState.metaSource}_${azState.finder.champOnly ? 1 : 0}_${azState.finder.includeMega ? 1 : 0}_${azState.includeModifiers ? 1 : 0}`;
  let candRes = ctx._cockpitCandCache.get(defCandKey);
  if (!candRes) {
    candRes = A.searchSwapCandidates({
      resistTypes: [row.type],
      battleMode: analysis.battleMode,
      metaSource: azState.metaSource,
      includeModifiers: azState.includeModifiers,
      activeSpeciesIds,
      excludeParty: currentParty,
      vulnerableThreats: vulnMetaThreats,
      metaThreatRows: defMetaRows,
      metaPressureLevel: defMpLevel,
      champOnly: azState.finder.champOnly,
      includeMega: azState.finder.includeMega,
      sortBy: (defRankedReady || analysis.simLoaded) ? 'simThreat' : 'bst',
      limit: 4
    });
    ctx._cockpitCandCache.set(defCandKey, candRes);
  }

  const maxWeakMult = row.weakPokemon && row.weakPokemon.length
    ? Math.max(...row.weakPokemon.map(w => Number(w.mult) || 2))
    : 2;

  const simKoCardHtml = row.simKo
    ? `<div class="az-cp-card">
         <div class="az-cp-card-head">
           <div class="az-cp-card-title-wrap">
             <h4 class="az-cp-card-title">${escapeOcrHtml(t('azSimKoTypeCardTitle'))}</h4>
           </div>
           <span class="az-sim-stat-chip ${row.simKo.tier === 'high' ? 'is-warn' : 'is-info'}">${escapeOcrHtml(t('azSimKoRankShare', { rank: row.simKo.rank, share: row.simKo.sharePct.toFixed(1), kos: row.simKo.kos.toLocaleString() }))}</span>
         </div>
         <div class="az-sim-ko-box">
           ${row.simKo.topMoves && row.simKo.topMoves.length ? `
             <div class="az-sim-ko-row">
               <span class="az-sim-ko-lbl">${escapeOcrHtml(t('azSimKoTopMovesLbl'))}</span>
               ${row.simKo.topMoves.slice(0, 3).map(m => `<span class="az-chip">${escapeOcrHtml(azPick(m.moveEntry))} <span class="az-sim-atk-score">${m.kos.toLocaleString()}</span></span>`).join('')}
             </div>` : ''}
           ${row.simKo.topAttackers && row.simKo.topAttackers.length ? `
             <div class="az-sim-ko-row">
               <span class="az-sim-ko-lbl">${escapeOcrHtml(t('azSimKoTopAtkLbl'))}</span>
               ${row.simKo.topAttackers.slice(0, 4).map(a => `
                 <button type="button" class="az-sim-atk-chip" onclick="openFinderForThreat('${escapeOcrHtml(a.speciesId)}')">
                   <img src="${getSpriteUrl(a.speciesEntry.sprite)}" onerror="onSpriteError(this,'${a.speciesEntry.sprite}','${a.speciesEntry.sprite}',${a.speciesEntry.num})" alt="" />
                   <span>${escapeOcrHtml(azPick(a.speciesEntry))}</span>
                   <span class="az-sim-atk-score">${a.threatScore.toFixed(0)}</span>
                 </button>`).join('')}
             </div>` : ''}
         </div>
       </div>`
    : '';

  return `
    <div class="az-cp-detail-pair">
      <div class="az-cp-card az-cp-card-exposed ${row.weakCount === 0 ? 'is-clear' : ''}">
        <div class="az-cp-card-head">
          <div class="az-cp-card-title-wrap">
            ${renderAzTypePill(row.type, '', 'min-width:52px;')}
            <h4 class="az-cp-card-title">${escapeOcrHtml(t('azCockpitExposedTitle'))} (${row.weakCount})</h4>
          </div>
          <span class="az-cp-status-chip ${row.weakCount > 0 ? 'is-danger' : 'is-muted'}">${escapeOcrHtml(row.weakCount > 0 ? t('azCockpitWeakBadge', { max: maxWeakMult }) : t('azDefNoWeaknesses'))}</span>
        </div>
        ${weakGridHtml}
      </div>

      <div class="az-cp-card az-cp-card-safe ${row.safeCount === 0 ? 'is-empty' : ''}">
        <div class="az-cp-card-head">
          <div class="az-cp-card-title-wrap">
            <h4 class="az-cp-card-title">${escapeOcrHtml(t('azCockpitSafeTitle'))} (${row.safeCount})</h4>
          </div>
          <span class="az-cp-status-chip ${row.safeCount > 0 ? 'is-good' : 'is-warn'}">${escapeOcrHtml(row.safeCount > 0 ? t('azCockpitSafeBadge') : t('azCockpitNoSafeBadge'))}</span>
        </div>
        ${safeGridHtml}
      </div>
    </div>

    <div class="az-cp-card az-cp-card-counters">
      <div class="az-cp-card-head">
        <h4 class="az-cp-card-title">${escapeOcrHtml(t('azCockpitCounterTitle'))}</h4>
        <div class="az-cp-counter-head-ctrl">
          <label class="az-cp-slot-picker">
            <span>${escapeOcrHtml(t('azFinderTargetSlot'))}</span>
            <select class="ctrl-select az-cp-slot-sel" onchange="setSandboxTargetSlot(Number(this.value))">${buildAzTargetSlotOptionsHtml(azState.finderTargetSlot, (ctx.fullAnalysis && ctx.fullAnalysis.resolvedSlots) || analysis.resolvedSlots)}</select>
          </label>
          <button type="button" class="btn btn-accent-soft" data-cockpit-tool="finder" style="height:26px;font-size:11px;padding:0 10px;" onclick="openFinderForWeakType('${row.type}')">${escapeOcrHtml(t('azFinderBtnFind'))}</button>
        </div>
      </div>
      ${renderAzCockpitCounterRows(candRes.items, { weakType: row.type, needMetaPressure: defNeedMp })}
    </div>`;
}

function renderAzCockpitGridHtml(ctx) {
  const { analysis, isSingles } = ctx;
  const arch = analysis.archetype || { primaryId: isSingles ? 'sgl_balance' : 'dbl_balance', themeTags: [], matchedIds: [], stats: {}, catalog: { doubles: [], singles: [] } };
  const skewTitleKey = arch.skewType === 'pureStall' ? 'azArchSkewStallTitle' : 'azArchSkewOffenseTitle';
  const skewDescKey = arch.skewType === 'pureStall'
    ? (arch.battleMode === 'singles' ? 'azArchSkewStallDescSingles' : 'azArchSkewStallDescDoubles')
    : (arch.battleMode === 'singles' ? 'azArchSkewOffenseDescSingles' : 'azArchSkewOffenseDescDoubles');

  const archTab = azState.cockpitArchTab === 'catalog' ? 'catalog' : 'audits';
  const guideMode = (azState.archGuideMode === 'singles' || azState.archGuideMode === 'doubles') ? azState.archGuideMode : analysis.battleMode;
  const catalogList = (arch.catalog && arch.catalog[guideMode]) || [];
  const matchedSet = guideMode === analysis.battleMode ? new Set(arch.matchedIds || []) : new Set();
  const audits = analysis.audits || [];

  let col1ListHtml = '';
  if (archTab === 'audits') {
    const showAllAudits = Boolean(azState.cockpitShowAllAudits);
    const visibleAudits = showAllAudits ? audits : audits.slice(0, 4);
    const hiddenCount = Math.max(0, audits.length - visibleAudits.length);
    const skewHtml = arch.skewType
      ? `<div class="az-cp-skew-note">⚠ ${escapeOcrHtml(t(skewTitleKey))}: ${escapeOcrHtml(t(skewDescKey))}</div>`
      : '';
    const auditCardsHtml = visibleAudits.length
      ? visibleAudits.map(au => {
          const card = formatAzAuditCard(au);
          const sevCls = card.badgeCls === 'crit' ? 'sev-critical' : `sev-${card.badgeCls}`;
          const monsHtml = renderAzAuditInvolvedMonsHtml(au, true);
          return `
            <div class="az-cp-audit-card ${sevCls}">
              <div class="az-cp-audit-top">
                <span class="az-audit-badge ${card.badgeCls}">${escapeOcrHtml(card.badgeLabel)}</span>
                <span style="color:var(--text-muted);font-size:10.5px;">${escapeOcrHtml(card.catLabel)}</span>
              </div>
              <div class="az-cp-audit-msg">${escapeOcrHtml(card.summary)}</div>
              ${card.reason ? `<div class="az-cp-audit-sub">${escapeOcrHtml(card.reason)}</div>` : ''}
              ${monsHtml}
            </div>`;
        }).join('')
      : `<p class="az-cp-empty-note">${escapeOcrHtml(t('azAuditsClean'))}</p>`;
    const moreAuditsBtn = hiddenCount > 0
      ? `<button type="button" class="az-cp-more-btn" onclick="setAzState('cockpitShowAllAudits', true)">${escapeOcrHtml(t('azCockpitShowAllAudits', { count: hiddenCount }))}</button>`
      : '';
    const catalogTriggerBtn = `<button type="button" class="az-cp-more-btn" data-cockpit-tool="archetype" onclick="openAzFolderModal('archetype', { tab: 'catalog', sourceEl: this })">${escapeOcrHtml(t('azCockpitArchCatalogLink'))}</button>`;
    col1ListHtml = skewHtml + auditCardsHtml + moreAuditsBtn + catalogTriggerBtn;
  } else {
    const modeSwitchHtml = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:2px 2px 4px;">
        <span style="font-size:11px;font-weight:700;color:var(--text-muted);">${escapeOcrHtml(t('azArchGuideHeading', { mode: t(guideMode === 'singles' ? 'azArchModeSingles' : 'azArchModeDoubles') }))}</span>
        <div class="az-cp-seg">
          <button type="button" class="az-cp-seg-btn ${guideMode === 'doubles' ? 'active' : ''}" onclick="setAzState('archGuideMode', 'doubles')">${escapeOcrHtml(t('azArchModeDoubles'))}</button>
          <button type="button" class="az-cp-seg-btn ${guideMode === 'singles' ? 'active' : ''}" onclick="setAzState('archGuideMode', 'singles')">${escapeOcrHtml(t('azArchModeSingles'))}</button>
        </div>
      </div>`;
    const otherArchs = catalogList.filter(it => !(guideMode === analysis.battleMode && it.id === arch.primaryId));
    col1ListHtml = modeSwitchHtml + otherArchs.map(item => {
      const isMatch = matchedSet.has(item.id);
      const isSkew = item.kind === 'skew';
      const statusBadge = isMatch
        ? `<span class="az-cp-arch-status is-match">${escapeOcrHtml(t('azArchMatchedTag'))}</span>`
        : (isSkew ? `<span class="az-cp-arch-status">${escapeOcrHtml(t('azArchSkewTag'))}</span>` : '');
      return `
        <div class="az-cp-arch-card ${isMatch ? 'is-match' : ''}">
          <div class="az-cp-arch-card-head">
            <span class="az-cp-arch-card-title">${escapeOcrHtml(t(`azArchName_${item.id}`))}</span>
            ${statusBadge}
          </div>
          <p class="az-cp-arch-desc">${escapeOcrHtml(t(`azArchDesc_${item.id}`))}</p>
        </div>`;
    }).join('');
  }

  const typeMode = azState.cockpitTypeMode === 'off' ? 'off' : 'def';
  const selType = getCockpitSelectedType(analysis, typeMode);
  const showAllTypes = Boolean(azState.cockpitShowAllTypes);
  let col2RowsHtml = '';
  let typeToggleHtml = '';
  if (typeMode === 'off') {
    const offRows = getOrderedCockpitOffRows(analysis);
    const gapRows = offRows.filter(r => !r.covered || r.isSingleHit || !r.hasStab || r.type === selType);
    const compactOff = gapRows.length >= 6 ? gapRows : offRows.slice(0, Math.min(6, offRows.length));
    const shownOff = showAllTypes ? offRows : compactOff;
    col2RowsHtml = shownOff.map(r => {
      const isSel = r.type === selType;
      const isSingle = Boolean(r.isSingleHit);
      const tileSev = !r.covered ? 'sev-crit' : ((isSingle || !r.hasStab) ? 'sev-warn' : 'sev-good');
      const vCls = !r.covered ? 'v-crit' : ((isSingle || !r.hasStab) ? 'v-warn' : 'v-good');
      const vKey = !r.covered ? 'azCpOffNoHit' : (isSingle ? 'azCpOffSingleWarn' : (r.hasStab ? 'azCpOffStab' : 'azCpOffNonStab'));
      const metricTxt = !r.covered
        ? t('azCpOffNoHit')
        : (isSingle
          ? `${t('azCpOffMoveCount', { n: 1 })} · ${t(r.hasStab ? 'azCpOffStab' : 'azCpOffNonStab')}`
          : t('azCpOffMoveCount', { n: r.hits.length }));
      const vSym = !r.covered ? '! ' : ((isSingle || !r.hasStab) ? '▲ ' : '✓ ');
      const tileTitle = isSingle ? ` title="${escapeOcrHtml(t('azOffSingleTileTip'))}"` : '';
      return `
        <button type="button" class="az-cp-type-tile ${tileSev} ${isSel ? 'is-selected' : ''}" data-cockpit-type="${r.type}" onclick="selectAzCockpitType('off', '${r.type}')"${tileTitle}>
          <div class="az-cp-tile-top">
            <span class="az-cp-type-left">${renderAzTypePill(r.type, '', 'min-width:48px;')}</span>
            <span class="az-cp-tile-verdict ${vCls}">${vSym}${escapeOcrHtml(t(vKey))}</span>
          </div>
          <div class="az-cp-tile-metrics">
            <span class="${!r.covered ? 'az-cp-m-weak is-bad' : (isSingle ? 'az-cp-m-weak is-caution' : '')}">${escapeOcrHtml(metricTxt)}</span>
          </div>
        </button>`;
    }).join('');
    if (compactOff.length < offRows.length) {
      typeToggleHtml = `<button type="button" class="az-cp-seg-btn" style="border:1px solid var(--border-hairline);background:var(--bg-surface);color:var(--text-secondary);" onclick="setAzState('cockpitShowAllTypes', ${!showAllTypes})">${escapeOcrHtml(showAllTypes ? t('azCockpitWeakOnlyBtn') : t('azCockpitShowAllTypes', { count: offRows.length }))}</button>`;
    }
  } else {
    const defRows = getOrderedCockpitDefRows(analysis);
    const threatRows = defRows.filter(r => r.weakCount > 0 || r.safeCount === 0 || r.type === selType);
    const compactDef = threatRows.length >= 6 ? threatRows : defRows.slice(0, Math.min(6, defRows.length));
    const shownDef = showAllTypes ? defRows : compactDef;
    col2RowsHtml = shownDef.map(r => {
      const isSel = r.type === selType;
      const isCrit = r.severity === 'critical' || (r.weakCount >= 2 && r.safeCount === 0);
      const isWarn = !isCrit && (r.severity === 'warn' || r.safeCount === 0 || (r.weakCount >= 2 && r.safeCount <= 1));
      const isGood = !isCrit && !isWarn && r.weakCount === 0 && r.safeCount >= 2;
      const tileSev = isCrit ? 'sev-crit' : (isWarn ? 'sev-warn' : (isGood ? 'sev-good' : ''));
      const vCls = isCrit ? 'v-crit' : (isWarn ? 'v-warn' : (isGood ? 'v-good' : 'v-muted'));
      const vKey = (r.weakCount > 0 && r.safeCount === 0) ? 'azCpTagNoSafe' : (isCrit ? 'azCpTagDanger' : (isWarn ? 'azCpTagWarn' : (isGood ? 'azCpTagGood' : 'azCpTagNeutral')));
      const vSym = isCrit ? '! ' : (isWarn ? '▲ ' : (isGood ? '✓ ' : ''));
      const weakCls = isCrit ? 'is-bad' : (r.weakCount >= 2 ? 'is-caution' : '');
      const safeCls = r.safeCount === 0 ? 'is-zero' : (r.safeCount >= 2 ? 'is-solid' : '');
      return `
        <button type="button" class="az-cp-type-tile ${tileSev} ${isSel ? 'is-selected' : ''}" data-cockpit-type="${r.type}" onclick="selectAzCockpitType('def', '${r.type}')">
          <div class="az-cp-tile-top">
            <span class="az-cp-type-left">
              ${renderAzTypePill(r.type, '', 'min-width:48px;')}
              ${r.isSpread ? `<span class="az-cp-mini-flag">${escapeOcrHtml(t('azSpreadBadge'))}</span>` : ''}
            </span>
            <span class="az-cp-tile-verdict ${vCls}">${vSym}${escapeOcrHtml(t(vKey))}</span>
          </div>
          <div class="az-cp-tile-metrics">
            <span class="az-cp-m-weak ${weakCls}">${escapeOcrHtml(t('azCpWeakNum', { n: r.weakCount }))}</span>
            <span class="az-cp-m-sep">·</span>
            <span class="az-cp-m-safe ${safeCls}">${escapeOcrHtml(t('azCpSafeNum', { n: r.safeCount }))}</span>
            ${r.simKo ? `<span class="az-cp-ko-tag ${r.simKo.tier === 'high' ? 'is-high' : ''}" style="margin-left:auto;">${escapeOcrHtml(t('azSimKoShort', { share: r.simKo.sharePct.toFixed(1) }))}</span>` : ''}
          </div>
        </button>`;
    }).join('');
    if (compactDef.length < defRows.length) {
      typeToggleHtml = `<button type="button" class="az-cp-seg-btn" style="border:1px solid var(--border-hairline);background:var(--bg-surface);color:var(--text-secondary);" onclick="setAzState('cockpitShowAllTypes', ${!showAllTypes})">${escapeOcrHtml(showAllTypes ? t('azCockpitWeakOnlyBtn') : t('azCockpitShowAllTypes', { count: defRows.length }))}</button>`;
    }
  }

  return `
    <div class="az-cockpit-grid" id="azCockpitGrid">
      <section class="az-cp-col" id="azCpColTypes">
        <header class="az-cp-col-head">
          <div class="az-cp-col-title-row">
            <h3 class="az-cp-col-title">${escapeOcrHtml(t(typeMode === 'off' ? 'azCockpitTypeModeOff' : 'azCockpitTypeModeDef'))}</h3>
            <div class="az-cp-col-actions">
              <button type="button" class="az-cp-seg-btn" id="azCpDefCoresBtn" style="border:1px solid var(--border-hairline);background:var(--bg-surface);color:var(--text-secondary);" data-cockpit-tool="defense" onclick="openAzFolderModal('defense', { tab: 'cores', sourceEl: this })">${escapeOcrHtml(t('azDefCoresBtn'))}</button>
              <button type="button" class="az-cp-seg-btn" style="border:1px solid var(--border-hairline);background:var(--bg-surface);color:var(--text-secondary);" data-cockpit-tool="defense" onclick="openAzFolderModal('defense', { tab: 'matrix', sourceEl: this })">${escapeOcrHtml(t('azCockpitMatrixBtn'))}</button>
            </div>
          </div>
          <div class="az-cp-col-title-row" style="flex-wrap:wrap;">
            ${typeToggleHtml}
            <div class="az-cp-seg" role="tablist">
              <button type="button" class="az-cp-seg-btn ${typeMode === 'def' ? 'active' : ''}" onclick="setAzState('cockpitTypeMode', 'def')">${escapeOcrHtml(t('azCockpitTypeModeDef'))}</button>
              <button type="button" class="az-cp-seg-btn ${typeMode === 'off' ? 'active' : ''}" onclick="setAzState('cockpitTypeMode', 'off')">${escapeOcrHtml(t('azCockpitTypeModeOff'))}</button>
            </div>
          </div>
        </header>
        <p class="az-cp-guide-hint">${escapeOcrHtml(t(typeMode === 'off' ? 'azCpOffGuideHint' : 'azCpTypeGuideHint'))}</p>
        <div class="az-cp-body">
          <div class="az-cp-type-grid" id="azCpTypeList">
            ${col2RowsHtml}
          </div>
        </div>
      </section>

      <div class="az-cp-lower-split">
        <section class="az-cp-col" id="azCpColArch">
          <header class="az-cp-col-head">
            <h3 class="az-cp-col-title">${escapeOcrHtml(t(archTab === 'catalog' ? 'azCockpitArchTab' : 'azCockpitAuditTab'))}</h3>
            <div class="az-cp-seg" role="tablist">
              <button type="button" class="az-cp-seg-btn ${archTab === 'audits' ? 'active' : ''}" onclick="setAzState('cockpitArchTab', 'audits')">${escapeOcrHtml(t('azCockpitAuditTab'))} (${audits.length})</button>
              <button type="button" class="az-cp-seg-btn ${archTab === 'catalog' ? 'active' : ''}" onclick="setAzState('cockpitArchTab', 'catalog')">${escapeOcrHtml(t('azCockpitArchTab'))}</button>
            </div>
          </header>
          <div class="az-cp-body">
            ${col1ListHtml}
          </div>
        </section>

        <section class="az-cp-detail-stack" id="azCpColDetail">
          ${renderAzCockpitDetailColHtml(ctx)}
        </section>
      </div>
    </div>`;
}

function renderAzFolderGridHtml(ctx) {
  return renderAzCockpitGridHtml(ctx);
}

function ensureAzCtxForModal() {
  if (azLatestCtx) return azLatestCtx;
  const A = window.DoublesAnalyzer;
  if (!A) return null;
  const isSingles = battleMode === 'singles';
  const pickLimit = isSingles ? 3 : 4;
  const activeSlots = (currentParty || []).filter(s => s && s.speciesId);
  document.body.classList.toggle('party-empty', activeSlots.length === 0);
  const baseOpts = {
    includeModifiers: azState.includeModifiers,
    megaOverride: azState.megaOverride,
    spTargetBulk: azState.spTargetBulk || 'meta',
    battleMode,
    metaSource: azState.metaSource,
    threatConfigs: getCustomMetaThreats(battleMode),
    pickedSlotSet: null,
    skipUncoveredPool: true
  };
  const analysis = A.analyzeParty(currentParty || [], baseOpts);
  azLatestCtx = {
    A,
    analysis,
    fullAnalysis: analysis,
    isSingles,
    baseOpts,
    activeSlots,
    seedAudits: [],
    multiMegaAudit: null,
    pickedSlotSet: null,
    pickLimit
  };
  return azLatestCtx;
}

function openDefensiveCoreGuide(sourceEl) {
  azLatestCtx = null;
  if (activeMainView === 'analyzer' && typeof renderAnalyzer === 'function') {
    renderAnalyzer();
  }
  openAzFolderModal('defense', { tab: 'cores', sourceEl: sourceEl || null });
}

function openAzFolderModal(folderId, opts = {}) {
  if (!azLatestCtx && activeMainView === 'analyzer') {
    renderAnalyzer();
  }
  if (!azLatestCtx) {
    ensureAzCtxForModal();
  }
  if (!azLatestCtx) return;

  const cfg = getAzFolderConfig(folderId);
  const resolvedId = cfg.id;
  if (resolvedId === 'meta') initEditorDatalists();
  if (opts.tab && cfg.tabs.includes(opts.tab)) {
    if (!azState.folderModalTab) azState.folderModalTab = {};
    azState.folderModalTab[resolvedId] = opts.tab;
  }

  const overlay = document.getElementById('azFlipOverlay');
  const modalEl = document.getElementById('azFlipModal');
  if (!overlay || !modalEl) return;

  const wasOpen = Boolean(azState.openFolderId) && !overlay.hidden;
  azFlipCloseToken += 1;
  azState.openFolderId = resolvedId;

  document.querySelectorAll('.az-folder-card').forEach(el => {
    el.classList.toggle('is-modal-active', el.dataset.folderId === resolvedId);
  });

  renderAzFlipModalContents(resolvedId, azLatestCtx, { preserveScroll: false });

  overlay.hidden = false;
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!wasOpen && !opts.instant && !reduceMotion) {
    modalEl.style.willChange = 'transform, opacity';
    modalEl.style.transition = 'none';
    modalEl.style.transform = 'translate3d(0, 10px, 0) scale(0.985)';
    modalEl.style.opacity = '0';
    overlay.classList.remove('is-backdrop-on');
    requestAnimationFrame(() => {
      if (azState.openFolderId !== resolvedId) return;
      modalEl.style.transition = 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1), opacity 140ms ease';
      modalEl.style.transform = 'translate3d(0, 0, 0) scale(1)';
      modalEl.style.opacity = '1';
      overlay.classList.add('is-backdrop-on');
      const clearAnim = () => {
        if (azState.openFolderId !== resolvedId) return;
        modalEl.style.willChange = '';
        modalEl.style.transition = '';
        modalEl.style.transform = '';
      };
      setTimeout(clearAnim, 180);
    });
    return;
  }

  overlay.classList.add('is-backdrop-on');
  modalEl.style.willChange = '';
  modalEl.style.transition = '';
  modalEl.style.transform = '';
  modalEl.style.opacity = '1';
}

function closeAzFolderModal(opts = {}) {
  if (typeof closeMpPopover === 'function') closeMpPopover();
  const overlay = document.getElementById('azFlipOverlay');
  const modalEl = document.getElementById('azFlipModal');
  const closingId = azState.openFolderId;
  if (!overlay || !modalEl || overlay.hidden) {
    azState.openFolderId = null;
    return;
  }

  const token = ++azFlipCloseToken;
  const finalizeClose = () => {
    if (token !== azFlipCloseToken) return;
    overlay.hidden = true;
    overlay.classList.remove('is-backdrop-on');
    modalEl.style.willChange = '';
    modalEl.style.transition = '';
    modalEl.style.transform = '';
    modalEl.style.opacity = '';
    azState.openFolderId = null;
    document.querySelectorAll('.az-folder-card').forEach(el => el.classList.remove('is-modal-active'));
    if (!opts.immediate && closingId) {
      const targetCard = document.querySelector(`.az-folder-card[data-folder-id="${closingId}"], [data-cockpit-tool="${closingId}"]`);
      if (targetCard && typeof targetCard.focus === 'function') {
        try { targetCard.focus({ preventScroll: true }); } catch (_) {}
      }
    }
  };

  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (opts.immediate || reduceMotion) {
    finalizeClose();
    return;
  }

  overlay.classList.remove('is-backdrop-on');
  modalEl.style.willChange = 'transform, opacity';
  modalEl.style.transition = 'transform 130ms ease, opacity 120ms ease';
  modalEl.style.transform = 'translate3d(0, 8px, 0) scale(0.985)';
  modalEl.style.opacity = '0';

  const onEnd = (ev) => {
    if (ev.target !== modalEl || (ev.propertyName !== 'transform' && ev.propertyName !== 'opacity')) return;
    modalEl.removeEventListener('transitionend', onEnd);
    finalizeClose();
  };
  modalEl.addEventListener('transitionend', onEnd);
  setTimeout(finalizeClose, 160);
}

function setAzFolderModalTab(folderId, tabKey) {
  if (typeof closeMpPopover === 'function') closeMpPopover();
  if (!azState.folderModalTab) azState.folderModalTab = {};
  azState.folderModalTab[folderId] = tabKey;
  if (azLatestCtx && azState.openFolderId === folderId) {
    renderAzFlipModalContents(folderId, azLatestCtx, { preserveScroll: false });
  }
}

let azLastExplorerCache = null;
let azFolderSearchTimer = 0;

function getExplorerCacheKey(folderId, ctx) {
  const tab = getAzActiveModalTab(folderId);
  const f = azState.finder || {};
  const finderSig = folderId === 'finder'
    ? `|${azState.finderTargetSlot}|${azState.finderFiltersOpen ? 1 : 0}|${f.resist1}|${f.resist2}|${f.roleKey}|${f.offType}|${f.threatTargetId}|${f.champOnly}|${f.includeMega}|${f.sortBy}`
    : (folderId === 'picksRoles' ? `|${azState.spTargetBulk}|${azState.pairFilter}` : (folderId === 'offense' || folderId === 'meta' ? `|${azState.uncoveredPoolSort}|${azState.uncoveredPoolShowCov}|${azState.metaSource}` : ''));
  return `${folderId}|${tab}${finderSig}`;
}

function getCachedAzExplorer(folderId, ctx) {
  const key = getExplorerCacheKey(folderId, ctx);
  const query = (azState.folderSearch && azState.folderSearch[folderId]) || '';
  if (!ctx._explorerUnfilteredCache) ctx._explorerUnfilteredCache = new Map();
  let baseExplorer = ctx._explorerUnfilteredCache.get(key);
  if (!baseExplorer) {
    const prevQ = (azState.folderSearch && azState.folderSearch[folderId]) || '';
    if (azState.folderSearch) azState.folderSearch[folderId] = '';
    baseExplorer = buildAzFolderExplorer(folderId, ctx);
    if (azState.folderSearch) azState.folderSearch[folderId] = prevQ;
    ctx._explorerUnfilteredCache.set(key, baseExplorer);
  }
  const items = query
    ? baseExplorer.items.filter(it => azMatchesQuery(query, it.searchStr))
    : baseExplorer.items;
  const res = { ...baseExplorer, items };
  azLastExplorerCache = { ctx, key, query, explorer: res };
  return res;
}

function onAzFolderSearchInput(val) {
  const folderId = azState.openFolderId;
  if (!folderId || !azLatestCtx) return;
  if (!azState.folderSearch) azState.folderSearch = {};
  azState.folderSearch[folderId] = String(val || '');
  const clrBtn = document.getElementById('azFmSearchClearBtn');
  if (clrBtn) clrBtn.style.visibility = val ? 'visible' : 'hidden';
  clearTimeout(azFolderSearchTimer);
  azFolderSearchTimer = setTimeout(() => {
    azFolderSearchTimer = 0;
    if (azState.openFolderId === folderId && azLatestCtx) {
      renderAzFlipBodyPanesOnly(folderId, azLatestCtx);
    }
  }, 55);
}

function clearAzFolderSearch() {
  const folderId = azState.openFolderId;
  if (!folderId) return;
  if (!azState.folderSearch) azState.folderSearch = {};
  azState.folderSearch[folderId] = '';
  clearTimeout(azFolderSearchTimer);
  const inp = document.getElementById('azFmSearchInput');
  if (inp) {
    inp.value = '';
    inp.focus();
  }
  const clrBtn = document.getElementById('azFmSearchClearBtn');
  if (clrBtn) clrBtn.style.visibility = 'hidden';
  if (azLatestCtx) renderAzFlipBodyPanesOnly(folderId, azLatestCtx);
}

function selectAzFolderItem(folderId, itemKey) {
  if (typeof closeMpPopover === 'function') closeMpPopover();
  if (!azState.folderSelectedKey) azState.folderSelectedKey = {};
  azState.folderSelectedKey[folderId] = itemKey;
  document.querySelectorAll('#azFmMaster .az-fm-item').forEach(btn => {
    btn.classList.toggle('is-selected', btn.dataset.fmKey === itemKey);
  });
  if (!azLatestCtx) return;
  const cacheKey = getExplorerCacheKey(folderId, azLatestCtx);
  const query = (azState.folderSearch && azState.folderSearch[folderId]) || '';
  const explorer = (azLastExplorerCache && azLastExplorerCache.ctx === azLatestCtx && azLastExplorerCache.key === cacheKey && azLastExplorerCache.query === query)
    ? azLastExplorerCache.explorer
    : getCachedAzExplorer(folderId, azLatestCtx);
  const selected = explorer.items.find(it => it.key === itemKey) || explorer.items[0];
  const detailEl = document.getElementById('azFmDetail');
  if (detailEl) {
    detailEl.innerHTML = selected ? selected.renderDetail() : `<div class="az-fm-empty">${escapeOcrHtml(t('azFolderSelectPrompt'))}</div>`;
    detailEl.scrollTop = 0;
  }
}

function renderAzFlipBodyPanesOnly(folderId, ctx) {
  const masterEl = document.getElementById('azFmMaster');
  const detailEl = document.getElementById('azFmDetail');
  if (!masterEl || !detailEl) return;

  const explorer = getCachedAzExplorer(folderId, ctx);
  if (!explorer.items.length) {
    masterEl.innerHTML = `<div class="az-fm-empty">${escapeOcrHtml(t('azFolderEmptyFilter'))}</div>`;
    detailEl.innerHTML = `<div class="az-fm-empty">${escapeOcrHtml(t('azFolderEmptyFilter'))}</div>`;
    return;
  }

  let selKey = azState.folderSelectedKey && azState.folderSelectedKey[folderId];
  let selItem = explorer.items.find(it => it.key === selKey);
  if (!selItem) {
    selItem = explorer.items[0];
    if (!azState.folderSelectedKey) azState.folderSelectedKey = {};
    azState.folderSelectedKey[folderId] = selItem.key;
  }

  masterEl.innerHTML = explorer.items.map(it => `
    <button type="button" class="az-fm-item ${it.key === selItem.key ? 'is-selected' : ''}" data-fm-folder="${escapeOcrHtml(folderId)}" data-fm-key="${escapeOcrHtml(it.key)}" onclick="selectAzFolderItem(this.dataset.fmFolder, this.dataset.fmKey)">
      ${it.html}
    </button>`).join('');

  detailEl.innerHTML = selItem.renderDetail();
}

function renderAzFlipModalContents(folderId, ctx, opts = {}) {
  const modalEl = document.getElementById('azFlipModal');
  if (!modalEl) return;

  const activeMaster = document.getElementById('azFmMaster');
  const activeDetail = document.getElementById('azFmDetail');
  const activeSearch = document.getElementById('azFmSearchInput');
  const prevMasterTop = (opts.preserveScroll && activeMaster) ? activeMaster.scrollTop : 0;
  const prevDetailTop = (opts.preserveScroll && activeDetail) ? activeDetail.scrollTop : 0;
  const hadSearchFocus = opts.preserveScroll && activeSearch && document.activeElement === activeSearch;
  const selStart = hadSearchFocus ? activeSearch.selectionStart : null;
  const selEnd = hadSearchFocus ? activeSearch.selectionEnd : null;

  const cfg = getAzFolderConfig(folderId);
  const activeTab = getAzActiveModalTab(folderId);
  const searchVal = (azState.folderSearch && azState.folderSearch[folderId]) || '';
  const explorer = getCachedAzExplorer(folderId, ctx);

  let selKey = azState.folderSelectedKey && azState.folderSelectedKey[folderId];
  let selItem = explorer.items.find(it => it.key === selKey);
  if (!selItem && explorer.items.length) {
    selItem = explorer.items[0];
    if (!azState.folderSelectedKey) azState.folderSelectedKey = {};
    azState.folderSelectedKey[folderId] = selItem.key;
  }

  const getTabLabel = (tabKey) => {
    if (folderId === 'meta' && (tabKey === 'hard' || tabKey === 'all')) {
      const metaRows = (ctx.analysis.metaThreats && ctx.analysis.metaThreats.rows) || [];
      const hardCnt = metaRows.filter(r => r.verdict !== 'favorable').length;
      return t(`azFldTab_meta_${tabKey}`, { count: tabKey === 'hard' ? hardCnt : metaRows.length });
    }
    return t(`azFldTab_${folderId}_${tabKey}`);
  };

  const visibleTabs = cfg.tabs.filter(tk => !(folderId === 'archetype' && tk === 'sim' && !ctx.analysis.simLoaded));
  const shownActiveTab = visibleTabs.includes(activeTab) ? activeTab : visibleTabs[0];
  const tabsHtml = visibleTabs.map(tk => `
    <button type="button" class="az-fm-tab ${tk === shownActiveTab ? 'active' : ''}" data-fm-tab="${tk}" onclick="setAzFolderModalTab('${folderId}', '${tk}')">
      ${escapeOcrHtml(getTabLabel(tk))}
    </button>`).join('');

  const pickChipHtml = ctx.pickedSlotSet
    ? `<span class="az-chip info">${escapeOcrHtml(t('azPickFilterBanner', { count: azState.pickedIndices.length, pick: ctx.pickLimit }))}</span>`
    : '';

  const masterListHtml = explorer.items.length
    ? explorer.items.map(it => `
        <button type="button" class="az-fm-item ${it.key === (selItem && selItem.key) ? 'is-selected' : ''}" data-fm-folder="${escapeOcrHtml(folderId)}" data-fm-key="${escapeOcrHtml(it.key)}" onclick="selectAzFolderItem(this.dataset.fmFolder, this.dataset.fmKey)">
          ${it.html}
        </button>`).join('')
    : `<div class="az-fm-empty">${escapeOcrHtml(t('azFolderEmptyFilter'))}</div>`;

  const detailHtml = selItem
    ? selItem.renderDetail()
    : `<div class="az-fm-empty">${escapeOcrHtml(t('azFolderEmptyFilter'))}</div>`;

  modalEl.innerHTML = `
    <div class="az-fm-head">
      <div class="az-fm-title-grp">
        <span class="az-fm-badge">${escapeOcrHtml(t(`azFldCat_${folderId}`))}</span>
        <div>
          <h2 class="az-fm-title" id="azFlipModalTitle">${escapeOcrHtml(t(`azFldTitle_${folderId}`))}</h2>
          <div class="az-fm-subline">${escapeOcrHtml(explorer.subline || t(`azFldDesc_${folderId}`))}</div>
        </div>
      </div>
      <div class="az-fm-head-right">
        ${pickChipHtml}
        <button type="button" class="az-fm-close-btn" id="azFlipCloseBtn" onclick="closeAzFolderModal()">
          <span>× ${escapeOcrHtml(t('azFolderModalClose'))}</span>
          <span class="az-kbd">ESC</span>
        </button>
      </div>
    </div>
    <div class="az-fm-toolbar">
      <div class="az-fm-tabs" role="tablist">${tabsHtml}</div>
      <div class="az-fm-search-wrap">
        <input type="text" id="azFmSearchInput" class="az-fm-search" value="${escapeOcrHtml(searchVal)}" placeholder="${escapeOcrHtml(t('azFolderSearchPh'))}" oninput="onAzFolderSearchInput(this.value)" />
        <button type="button" id="azFmSearchClearBtn" class="az-fm-search-clear" style="visibility:${searchVal ? 'visible' : 'hidden'};" onclick="clearAzFolderSearch()" aria-label="Clear">×</button>
      </div>
    </div>
    ${explorer.extraBarHtml ? `<div class="az-fm-extra-bar">${explorer.extraBarHtml}</div>` : ''}
    <div class="az-fm-body">
      <div class="az-fm-master" id="azFmMaster">${masterListHtml}</div>
      <div class="az-fm-detail" id="azFmDetail">${detailHtml}</div>
    </div>`;

  if (opts.preserveScroll) {
    const newMaster = document.getElementById('azFmMaster');
    const newDetail = document.getElementById('azFmDetail');
    if (newMaster) newMaster.scrollTop = prevMasterTop;
    if (newDetail) newDetail.scrollTop = prevDetailTop;
    if (hadSearchFocus) {
      const newSearch = document.getElementById('azFmSearchInput');
      if (newSearch) {
        newSearch.focus();
        if (selStart != null && selEnd != null) newSearch.setSelectionRange(selStart, selEnd);
      }
    }
  }
}

function buildAzFolderExplorer(folderId, ctx) {
  const tab = getAzActiveModalTab(folderId);
  const query = (azState.folderSearch && azState.folderSearch[folderId]) || '';
  if (folderId === 'archetype') return buildAzExplorer_archetype(ctx, tab, query);
  if (folderId === 'defense') return buildAzExplorer_defense(ctx, tab, query);
  if (folderId === 'offense') return buildAzExplorer_offense(ctx, tab, query);
  if (folderId === 'picksRoles') return buildAzExplorer_picksRoles(ctx, tab, query);
  if (folderId === 'meta') return buildAzExplorer_meta(ctx, tab, query);
  return buildAzExplorer_finder(ctx, tab, query);
}

function buildAzExplorer_archetype(ctx, tab, query) {
  const { analysis } = ctx;
  const arch = analysis.archetype || { primaryId: 'dbl_balance', themeTags: [], matchedIds: [], stats: {}, catalog: { doubles: [], singles: [] } };
  const primaryName = t(`azArchName_${arch.primaryId}`);
  const guideMode = (azState.archGuideMode === 'singles' || azState.archGuideMode === 'doubles') ? azState.archGuideMode : analysis.battleMode;
  const catalogList = (arch.catalog && arch.catalog[guideMode]) || [];
  const matchedSet = guideMode === analysis.battleMode ? new Set(arch.matchedIds || []) : new Set();

  if (tab === 'sim' && analysis.simInsights) {
    const si = analysis.simInsights;
    const mi = si.metaInfo || {};
    const totalSimBattles = (mi.totalBattles || 0).toLocaleString();
    const extraBarHtml = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <span class="modal-subhint">${escapeOcrHtml(mi.confidenceNoteKo || t('azSimBadge', { battles: totalSimBattles }))} · ${escapeOcrHtml((mi.generatedAt || '').replace('T', ' '))}</span>
        <button type="button" class="az-sim-sync-btn" onclick="refreshSimMetaStats(true)">${escapeOcrHtml(t('azSimRefreshBtn'))}</button>
      </div>`;

    const simItems = [
      {
        key: 'sim_matchups',
        searchStr: [getSimArchLabel(si.simArchetypeKey), ...(si.matchups || []).map(m => getSimArchLabel(m.key))],
        html: `
          <div class="az-fm-item-top">
            <span class="az-fm-item-title">${escapeOcrHtml(t('azSimMatchupCardTitle'))}</span>
            <span class="az-sim-stat-chip ${si.overallWinratePct >= 52 ? 'is-good' : (si.overallWinratePct <= 46 ? 'is-warn' : 'is-info')}">${si.overallWinratePct.toFixed(1)}%</span>
          </div>
          <div class="az-fm-item-sub">${escapeOcrHtml(getSimArchLabel(si.simArchetypeKey))}${si.worstMatchup ? ` · ${escapeOcrHtml(t('azSimMatchupWorst'))} ${escapeOcrHtml(getSimArchLabel(si.worstMatchup.key).split(' ')[0])} ${si.worstMatchup.winratePct.toFixed(1)}%` : ''}</div>`,
        renderDetail: () => `
          <div class="az-fm-detail-card">
            <div class="az-fm-detail-head">
              <div class="az-fm-detail-title">
                <span>${escapeOcrHtml(getSimArchLabel(si.simArchetypeKey))}</span>
                <span class="az-sim-stat-chip ${si.overallWinratePct >= 52 ? 'is-good' : (si.overallWinratePct <= 46 ? 'is-warn' : 'is-info')}">${escapeOcrHtml(t('azSimMatchupOverall', { wr: si.overallWinratePct.toFixed(1), games: si.overallGames.toLocaleString() }))}</span>
              </div>
            </div>
            <div class="modal-subhint" style="margin-bottom:8px;">${escapeOcrHtml(t('azSimMatchupNote', { arch: getSimArchLabel(si.simArchetypeKey), battles: totalSimBattles }))}</div>
            <div class="az-sim-bar-list">
              ${(si.matchups || []).map(mu => `
                <div class="az-sim-bar-row">
                  <span class="az-sim-bar-name">vs ${escapeOcrHtml(getSimArchLabel(mu.key))}</span>
                  <div class="az-sim-bar-track"><span class="az-sim-bar-mid"></span><div class="az-sim-bar-fill is-${mu.verdict}" style="width:${Math.max(4, Math.min(100, mu.winratePct))}%;"></div></div>
                  <span class="az-sim-bar-val">${mu.winratePct.toFixed(1)}% <small>(${mu.games})</small></span>
                </div>`).join('')}
            </div>
          </div>
          <div class="az-fm-detail-card">
            <div class="az-fm-detail-head">
              <div class="az-fm-detail-title"><span>${escapeOcrHtml(t('azSimMatchupCardTitle'))} · ALL</span></div>
            </div>
            <div class="az-sim-bar-list">
              ${(si.allArchetypes || []).map(ar => {
                const cls = ar.winratePct >= 54 ? 'good' : (ar.winratePct <= 46 ? 'bad' : 'even');
                return `
                  <div class="az-sim-bar-row" style="${ar.key === si.simArchetypeKey ? 'border-color:var(--accent-tint-border);background:var(--accent-tint-bg);' : ''}">
                    <span class="az-sim-bar-name">${escapeOcrHtml(getSimArchLabel(ar.key))}</span>
                    <div class="az-sim-bar-track"><span class="az-sim-bar-mid"></span><div class="az-sim-bar-fill is-${cls}" style="width:${Math.max(4, Math.min(100, ar.winratePct))}%;"></div></div>
                    <span class="az-sim-bar-val">${ar.winratePct.toFixed(1)}% <small>(${ar.games})</small></span>
                  </div>`;
              }).join('')}
            </div>
          </div>`
      },
      {
        key: 'sim_weather',
        searchStr: ['weather', 'rain', 'snow', 'sun', 'sand', t('azSimWeatherMetaTitle')],
        html: `
          <div class="az-fm-item-top">
            <span class="az-fm-item-title">${escapeOcrHtml(t('azSimWeatherMetaTitle'))}</span>
            <span class="az-sim-stat-chip ${si.antiWeatherReadiness.verdict === 'solid' ? 'is-good' : (si.antiWeatherReadiness.verdict === 'vulnerable' ? 'is-danger' : 'is-warn')}">${escapeOcrHtml(t(si.antiWeatherReadiness.verdict === 'solid' ? 'azSimWeatherAntiSolid' : (si.antiWeatherReadiness.verdict === 'vulnerable' ? 'azSimWeatherAntiVuln' : 'azSimWeatherAntiCaution')))}</span>
          </div>
          <div class="az-fm-item-sub">${(si.weatherSubtypes || []).slice(0, 3).map(w => `${getSimWeatherLabel(w.weatherType).split(' ')[0]} ${w.winratePct.toFixed(1)}%`).join(' · ')}</div>`,
        renderDetail: () => {
          const aw = si.antiWeatherReadiness;
          return `
            <div class="az-fm-detail-card">
              <div class="az-fm-detail-head">
                <div class="az-fm-detail-title">
                  <span>${escapeOcrHtml(t('azSimWeatherMetaTitle'))}</span>
                  <span class="az-sim-stat-chip ${aw.verdict === 'solid' ? 'is-good' : (aw.verdict === 'vulnerable' ? 'is-danger' : 'is-warn')}">${escapeOcrHtml(t(aw.verdict === 'solid' ? 'azSimWeatherAntiSolid' : (aw.verdict === 'vulnerable' ? 'azSimWeatherAntiVuln' : 'azSimWeatherAntiCaution')))}</span>
                </div>
              </div>
              <div class="az-sim-weather-grid">
                ${(si.weatherSubtypes || []).map(w => `
                  <div class="az-sim-weather-cell ${si.partyWeatherSubtype === w.key ? 'is-party' : ''}">
                    <span class="az-sim-weather-lbl">${escapeOcrHtml(getSimWeatherLabel(w.weatherType))}</span>
                    <span class="az-sim-weather-wr">${w.winratePct.toFixed(1)}%</span>
                    <span class="az-sim-weather-games">${w.wins}W / ${w.games}G</span>
                  </div>`).join('')}
              </div>
              <div class="az-pair-tags">
                <span class="az-chip ${aw.hasWeatherControl ? 'good' : 'warn'}">${escapeOcrHtml(t(aw.hasWeatherControl ? 'azSimWeatherCtrlOk' : 'azSimWeatherCtrlNo'))}</span>
                <span class="az-chip ${aw.hasWideGuard ? 'good' : 'caution'}">${escapeOcrHtml(t(aw.hasWideGuard ? 'azSimWeatherWgOk' : 'azSimWeatherWgNo'))}</span>
                ${(aw.exposedThreats || []).map(et => `
                  <button type="button" class="az-sim-atk-chip" onclick="openFinderForThreat('${escapeOcrHtml(et.speciesId)}')">
                    <img src="${getSpriteUrl(et.speciesEntry.sprite)}" onerror="onSpriteError(this,'${et.speciesEntry.sprite}','${et.speciesEntry.sprite}',${et.speciesEntry.num})" alt="" />
                    <span>${escapeOcrHtml(azPick(et.speciesEntry))}</span>
                  </button>`).join('')}
              </div>
            </div>`;
        }
      },
      {
        key: 'sim_roster',
        searchStr: [t('azSimRosterTitle'), ...(si.slotStats || []).map(s => azPick(s.speciesEntry))],
        html: `
          <div class="az-fm-item-top">
            <span class="az-fm-item-title">${escapeOcrHtml(t('azSimRosterTitle'))}</span>
            <span class="az-chip info">${(si.slotStats || []).filter(s => s.found).length}/${(si.slotStats || []).length || 6}</span>
          </div>
          <div class="az-fm-item-sub">${(si.slotStats || []).slice(0, 3).map(s => `${azPick(s.speciesEntry)} ${s.found ? s.winratePct.toFixed(0) + '%' : '-'}`).join(' · ')}</div>`,
        renderDetail: () => `
          <div class="az-fm-detail-card">
            <div class="az-fm-detail-head">
              <div class="az-fm-detail-title"><span>${escapeOcrHtml(t('azSimRosterTitle'))}</span></div>
            </div>
            <div class="modal-subhint" style="margin-bottom:8px;">${escapeOcrHtml(t('azSimRosterNote', { battles: totalSimBattles }))}</div>
            <div class="az-sim-slot-grid">
              ${(si.slotStats || []).map(s => `
                <div class="az-sim-slot-card">
                  <div class="az-sim-slot-head">
                    <span class="az-sim-slot-mon">
                      <img src="${getSpriteUrl(s.speciesEntry.sprite)}" onerror="onSpriteError(this,'${s.speciesEntry.sprite}','${s.speciesEntry.sprite}',${s.speciesEntry.num})" alt="" />
                      <span>#${s.slotIndex + 1} ${escapeOcrHtml(azPick(s.speciesEntry))}</span>
                    </span>
                    ${s.simRank ? `<span class="az-sim-stat-chip is-warn">TOP #${s.simRank}</span>` : (s.formAligned ? `<span class="az-sim-stat-chip is-good">${escapeOcrHtml(t('azRecSimArchFit'))}</span>` : '')}
                  </div>
                  ${s.found ? `
                    <div class="az-sim-metrics-row">
                      <span class="az-sim-stat-chip is-info" style="cursor:help;" title="${escapeOcrHtml(t('azMetaSimPowerTip'))}">${escapeOcrHtml(t('azMetaSimPowerScore', { score: s.threatScore.toFixed(1) }))} ⓘ</span>
                      <span class="az-sim-stat-chip ${s.winratePct >= 54 ? 'is-good' : (s.winratePct <= 45 ? 'is-warn' : '')}">${escapeOcrHtml(t('azMetaSimWr', { wr: s.winratePct.toFixed(1) }))}</span>
                      <span class="az-sim-stat-chip">${escapeOcrHtml(t('azMetaSimBring', { bring: s.bringRatePct.toFixed(0) }))}</span>
                      <span class="az-sim-stat-chip">${escapeOcrHtml(t('azMetaSimKd', { kd: s.kdRatio.toFixed(2) }))}</span>
                      <span class="az-sim-stat-chip">${escapeOcrHtml(t('azMetaSimApp', { n: (s.appearances || 0).toLocaleString() }))}</span>
                    </div>
                    ${s.bestForms && s.bestForms.length ? `<div class="az-pair-tags">${s.bestForms.map(f => `<span class="az-chip ${f === si.simArchetypeKey ? 'good' : ''}">${escapeOcrHtml(getSimArchLabel(f))}</span>`).join('')}</div>` : ''}
                  ` : `<span class="modal-subhint">-</span>`}
                </div>`).join('')}
            </div>
          </div>
          <div class="az-fm-detail-card">
            <div class="az-fm-detail-head">
              <div class="az-fm-detail-title"><span>${escapeOcrHtml(t('azSimPartnerTitle'))}</span></div>
            </div>
            ${si.partyPartnerPairs && si.partyPartnerPairs.length
              ? `<div class="az-pair-tags">${si.partyPartnerPairs.map(pp => `<span class="az-sim-stat-chip ${pp.winratePct >= 55 ? 'is-good' : 'is-info'}">${escapeOcrHtml(azPick(pp.slotA.activeSp))} + ${escapeOcrHtml(azPick(pp.slotB.activeSp))} · ${pp.winratePct.toFixed(1)}% (${pp.games}G)</span>`).join('')}</div>`
              : `<span class="modal-subhint">${escapeOcrHtml(t('azSimPartnerNone'))}</span>`}
          </div>`
      },
      {
        key: 'sim_ko',
        searchStr: [t('azSimKoTitle'), ...(si.topKoMoves || []).map(m => azPick(m.moveEntry))],
        html: `
          <div class="az-fm-item-top">
            <span class="az-fm-item-title">${escapeOcrHtml(t('azSimKoTitle'))}</span>
            <span class="az-chip warn">TOP ${(si.topKoTypes || []).length}</span>
          </div>
          <div class="az-fm-item-sub">${(si.topKoTypes || []).slice(0, 3).map(x => `${azPick(TYPE_INFO[x.type])} ${x.sharePct.toFixed(1)}%`).join(' · ')}</div>`,
        renderDetail: () => `
          <div class="az-fm-detail-card">
            <div class="az-fm-detail-head"><div class="az-fm-detail-title"><span>${escapeOcrHtml(t('azSimKoTitle'))}</span></div></div>
            <div class="az-sim-bar-list">
              ${(si.topKoTypes || []).map(kt => {
                const exposed = kt.severity === 'critical' || (kt.weakCount >= 2 && kt.safeCount === 0);
                return `
                  <div class="az-sim-bar-row" style="${exposed ? 'border-color:var(--sem-danger-border);background:var(--sem-danger-bg);' : ''}">
                    <span class="az-sim-bar-name">${renderAzTypePill(kt.type, '', 'min-width:46px;')} <small style="color:var(--text-muted);">${kt.weakCount}↔${kt.safeCount}</small></span>
                    <div class="az-sim-bar-track"><div class="az-sim-bar-fill ${exposed ? 'is-bad' : 'is-even'}" style="width:${Math.min(100, kt.sharePct * 6.5)}%;"></div></div>
                    <span class="az-sim-bar-val">${kt.sharePct.toFixed(1)}% <small>(${kt.kos.toLocaleString()})</small></span>
                  </div>`;
              }).join('')}
            </div>
          </div>
          <div class="az-fm-detail-card">
            <div class="az-fm-detail-head"><div class="az-fm-detail-title"><span>${escapeOcrHtml(t('azSimKoTopMovesLbl'))}</span></div></div>
            <div class="az-pair-tags">
              ${(si.topKoMoves || []).map(km => `<span class="az-chip ${km.weakCount >= 2 && km.safeCount === 0 ? 'warn' : ''}">${renderAzTypePill(km.type, '', 'padding:0 4px;font-size:9px;')} ${escapeOcrHtml(azPick(km.moveEntry))} <span class="az-sim-atk-score">${km.kos.toLocaleString()}</span></span>`).join('')}
            </div>
          </div>`
      }
    ];

    return {
      subline: `${getSimArchLabel(si.simArchetypeKey)} · ${t('azSimBadge', { battles: (mi.totalBattles || 0).toLocaleString() })}`,
      extraBarHtml,
      items: simItems.filter(it => azMatchesQuery(query, it.searchStr))
    };
  }
  if (tab === 'sim') tab = 'summary';

  let extraBarHtml = '';
  if (tab === 'catalog') {
    extraBarHtml = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <span class="modal-subhint">${escapeOcrHtml(t('azArchGuideHeading', { mode: t(guideMode === 'singles' ? 'azArchModeSingles' : 'azArchModeDoubles') }))}</span>
        <div class="view-switch" role="group" style="height:24px;">
          <button type="button" class="battle-mode-btn ${guideMode === 'doubles' ? 'active' : ''}" id="azArchGuideDoublesBtn" style="height:18px;font-size:10.5px;padding:0 8px;" onclick="setAzState('archGuideMode', 'doubles')">${escapeOcrHtml(t('azArchModeDoubles'))}</button>
          <button type="button" class="battle-mode-btn ${guideMode === 'singles' ? 'active' : ''}" id="azArchGuideSinglesBtn" style="height:18px;font-size:10.5px;padding:0 8px;" onclick="setAzState('archGuideMode', 'singles')">${escapeOcrHtml(t('azArchModeSingles'))}</button>
        </div>
      </div>`;
  }

  const rawItems = [];
  if (tab === 'summary' || tab === 'catalog') {
    if (tab === 'summary') {
      rawItems.push({
        key: 'arch_verdict',
        searchStr: [primaryName, t(`azArchDesc_${arch.primaryId}`), ...(arch.themeTags || []).map(x => t(`azArchTheme_${x}`))],
        html: `
          <div class="az-fm-item-top">
            <span class="az-fm-item-title">${escapeOcrHtml(t('azFldMasterArchCurrent'))}</span>
            <span class="az-chip ${arch.skewType ? 'warn' : 'good'}">${escapeOcrHtml(primaryName)}</span>
          </div>
          <div class="az-fm-item-sub">${escapeOcrHtml(t(`azArchDesc_${arch.primaryId}`))}</div>`,
        renderDetail: () => renderAzPartyArchetypePanel(analysis) + renderAzAuditsStrip(analysis)
      });
    }
    catalogList.forEach(item => {
      const name = t(`azArchName_${item.id}`);
      const desc = t(`azArchDesc_${item.id}`);
      const isMatch = matchedSet.has(item.id);
      const isPrimary = guideMode === analysis.battleMode && arch.primaryId === item.id;
      const isSkew = item.kind === 'skew';
      rawItems.push({
        key: `cat_${item.id}`,
        searchStr: [item.id, name, desc],
        html: `
          <div class="az-fm-item-top">
            <span class="az-fm-item-title">${escapeOcrHtml(name)}</span>
            ${isPrimary ? `<span class="az-chip good">${escapeOcrHtml(t('azArchMatchedTag'))}</span>` : (isMatch ? `<span class="az-chip info">${escapeOcrHtml(t('azArchMatchedTag'))}</span>` : (isSkew ? `<span class="az-chip caution">${escapeOcrHtml(t('azArchSkewTag'))}</span>` : ''))}
          </div>
          <div class="az-fm-item-sub">${escapeOcrHtml(desc)}</div>`,
        renderDetail: () => `
          <div class="az-fm-detail-card">
            <div class="az-fm-detail-head">
              <div class="az-fm-detail-title">
                <span>${escapeOcrHtml(name)}</span>
                ${isPrimary ? `<span class="az-chip good">${escapeOcrHtml(t('azArchMatchedTag'))}</span>` : (isSkew ? `<span class="az-chip caution">${escapeOcrHtml(t('azArchSkewTag'))}</span>` : '')}
              </div>
              <span class="az-chip">${escapeOcrHtml(t(guideMode === 'singles' ? 'azArchModeSingles' : 'azArchModeDoubles'))}</span>
            </div>
            <p style="margin:0;font-size:13px;line-height:1.55;color:var(--text-primary);">${escapeOcrHtml(desc)}</p>
          </div>
          ${renderAzPartyArchetypePanel(analysis)}`
      });
    });
  } else {
    (analysis.audits || []).forEach((au, idx) => {
      const card = formatAzAuditCard(au);
      const cardMsg = formatAzAuditMessage(au);
      const chipCls = card.badgeCls === 'crit' ? 'warn' : (card.badgeCls === 'warn' ? 'caution' : (card.badgeCls === 'good' ? 'good' : 'info'));
      const monSub = getAzAuditInvolvedSummaryText(au);
      const itemSub = monSub ? `${card.catLabel} · ${monSub}` : card.catLabel;
      const monsHtml = renderAzAuditInvolvedMonsHtml(au, false);
      const threatChipsHtml = (!monsHtml && au.params && Array.isArray(au.params.threats) && au.params.threats.length)
        ? `<div class="az-pair-tags">${au.params.threats.map(sp => `<span class="az-chip warn">${escapeOcrHtml(azPick(sp))}</span>`).join('')}</div>`
        : '';
      rawItems.push({
        key: `audit_${au.id || idx}`,
        searchStr: [au.id, cardMsg, au.key, card.catLabel, monSub],
        html: `
          <div class="az-fm-item-top">
            <span class="az-fm-item-title">${escapeOcrHtml(card.summary)}</span>
            <span class="az-chip ${chipCls}">${escapeOcrHtml(card.badgeLabel)}</span>
          </div>
          <div class="az-fm-item-sub">${escapeOcrHtml(itemSub)}</div>`,
        renderDetail: () => `
          <div class="az-fm-detail-card az-audit-detail-card sev-${card.badgeCls}" id="azAuditDetailCard">
            <div class="az-fm-detail-head">
              <div class="az-fm-detail-title">
                <span class="az-audit-badge ${card.badgeCls}">${escapeOcrHtml(card.badgeLabel)}</span>
                <span>${escapeOcrHtml(card.catLabel)}</span>
              </div>
              ${au.slotIndex != null && !(au.involvedMons && au.involvedMons.length > 1) ? `<button type="button" class="btn btn-outline-neutral" style="height:26px;font-size:11px;" onclick="openSlotEditor(${au.slotIndex})">#${au.slotIndex + 1} ${escapeOcrHtml(t('azEditShort'))}</button>` : ''}
            </div>
            <div class="az-audit-summary" style="font-size:13px;">${escapeOcrHtml(card.summary)}</div>
            ${card.reason ? `<div class="az-audit-reason" style="font-size:12px;">${escapeOcrHtml(card.reason)}</div>` : ''}
            ${monsHtml ? `
              <div style="margin-top:4px;">
                <div class="az-subsec-head" style="margin-bottom:5px;"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azAuditInvolvedTitle'))}</span></div>
                ${monsHtml}
              </div>` : threatChipsHtml}
          </div>
          ${renderAzAuditsStrip(analysis)}`
      });
    });
    if (!rawItems.length) {
      rawItems.push({
        key: 'audit_clean',
        searchStr: t('azAuditsClean'),
        html: `<div class="az-fm-item-top"><span class="az-fm-item-title">${escapeOcrHtml(t('azAuditsClean'))}</span><span class="az-chip good">OK</span></div>`,
        renderDetail: () => renderAzAuditsStrip(analysis)
      });
    }
  }

  return {
    subline: `${primaryName} · ${t('azFldCount_archetype', { audits: (analysis.audits || []).length, archs: catalogList.length })}`,
    extraBarHtml,
    items: rawItems.filter(it => azMatchesQuery(query, it.searchStr))
  };
}

function applyDefensiveCorePreset(coreId) {
  const A = window.DoublesAnalyzer;
  const list = (A && A.DEFENSIVE_SWITCH_CORES) || [];
  const core = list.find(c => c.id === coreId);
  if (!core) return;
  const megaAuto = document.getElementById('megaModeSelect') ? document.getElementById('megaModeSelect').value === 'auto' : true;
  const res = parseShowdownPaste(core.paste, megaAuto, { skipEvConversion: true });
  if (!res || !res.party || !res.party.length) return;

  lastErrorKey = '';
  lastErrorMsg = '';
  currentParty = res.party;
  azState.pickedIndices = [];
  azState.sandbox = null;
  azLatestCtx = null;

  const titleEl = document.getElementById('metaTitle');
  const subEl = document.getElementById('metaSubtitle');
  if (titleEl) titleEl.value = azPick(core.title);
  if (subEl) subEl.value = azPick(core.tagline);

  closeAzFolderModal({ immediate: true });
  renderSheet();
  showToast(t('azDefCoreLoadedToast', { name: azPick(core.title) }));
}

function copyDefensiveCorePreset(coreId) {
  const A = window.DoublesAnalyzer;
  const list = (A && A.DEFENSIVE_SWITCH_CORES) || [];
  const core = list.find(c => c.id === coreId);
  if (!core || !core.paste || !navigator.clipboard) return;
  navigator.clipboard.writeText(core.paste).then(() => {
    showToast(t('azDefCoreCopiedToast'));
  }).catch(() => {});
}

function openFinderForCoreGap(weakType) {
  if (activeMainView !== 'analyzer') {
    setMainView('analyzer');
  }
  openFinderForWeakType(weakType);
}

function renderAzDefCoreAuditDetail(ctx, readiness) {
  const r = readiness;
  const checkRows = [
    { ok: r.activeCount > 0 && r.unresistedTypes.length === 0, label: t('azDefCoreChkFull18') },
    { ok: r.activeCount > 0 && r.soleAnchorWeakTypes.length === 0, label: t('azDefCoreChkDoubleSafe') },
    { ok: r.activeCount > 0 && r.netNegativeTypes.length === 0, label: t('azDefCoreChkNet') },
    { ok: r.activeCount > 0 && r.unprotectedQuads.length === 0, label: t('azDefCoreChkQuad') }
  ];

  const checklistHtml = checkRows.map(chk => `
    <div class="az-core-chk-row ${chk.ok ? 'is-ok' : 'is-bad'}">
      <span class="az-core-chk-ico">${chk.ok ? '✓' : '!'}</span>
      <span>${escapeOcrHtml(chk.label)}</span>
    </div>`).join('');

  const gapItems = [];
  for (const u of r.unresistedTypes) {
    gapItems.push(`
      <div class="az-core-gap-item is-crit">
        <div class="az-core-gap-text">
          ${renderAzTypePill(u.type)}
          <span>${escapeOcrHtml(t('azDefCoreUnresItem', { type: azPick(TYPE_INFO[u.type]) }))}</span>
        </div>
        <button type="button" class="btn btn-accent-soft" style="height:26px;font-size:11px;padding:0 9px;flex-shrink:0;" onclick="openFinderForCoreGap('${u.type}')">${escapeOcrHtml(t('azDefCoreGapFixBtn'))}</button>
      </div>`);
  }
  for (const s of r.soleAnchorWeakTypes) {
    const weakNames = s.weakSlots.map(x => `#${x.slot.slotIndex + 1} ${azPick(x.slot.activeSp)}`).join(', ');
    const soleName = `#${s.soleResister.slotIndex + 1} ${azPick(s.soleResister.activeSp)}`;
    gapItems.push(`
      <div class="az-core-gap-item is-warn">
        <div class="az-core-gap-text">
          ${renderAzTypePill(s.type)}
          <span>${escapeOcrHtml(t('azDefCoreSoleItem', { type: azPick(TYPE_INFO[s.type]), weakNames, soleName }))}</span>
        </div>
        <button type="button" class="btn btn-accent-soft" style="height:26px;font-size:11px;padding:0 9px;flex-shrink:0;" onclick="openFinderForCoreGap('${s.type}')">${escapeOcrHtml(t('azDefCoreGapFixBtn'))}</button>
      </div>`);
  }

  return `
    <div class="az-fm-detail-card">
      <div class="az-fm-detail-head">
        <div class="az-fm-detail-title">
          <span>${escapeOcrHtml(t('azDefCoreChecklistTitle', { count: r.activeCount }))}</span>
        </div>
        <span class="az-chip ${r.isComplete ? 'good' : (r.activeCount ? 'caution' : 'info')}">${escapeOcrHtml(t(r.isComplete ? 'azDefCoreStatusReady' : 'azDefCoreStatusGap'))}</span>
      </div>
      ${r.activeCount === 0
        ? `<p class="az-cp-empty-note" style="margin:0;">${escapeOcrHtml(t('azDefCoreGapEmptyPrompt'))}</p>`
        : `<div class="az-core-chk-grid">${checklistHtml}</div>${gapItems.length ? `<div class="az-core-gap-list">${gapItems.slice(0, 8).join('')}</div>` : ''}`}
    </div>
    <div class="az-fm-detail-card">
      <div class="az-fm-detail-head">
        <div class="az-fm-detail-title"><span>${escapeOcrHtml(t('azDefCoreFormulaTitle'))}</span></div>
      </div>
      <div class="az-core-formula-list">
        <div class="az-core-formula-step">${escapeOcrHtml(t('azDefCoreBlock1'))}</div>
        <div class="az-core-formula-step">${escapeOcrHtml(t('azDefCoreBlock2'))}</div>
        <div class="az-core-formula-step">${escapeOcrHtml(t('azDefCoreBlock3'))}</div>
        <div class="az-core-formula-step is-trap">${escapeOcrHtml(t('azDefCoreBlock4'))}</div>
      </div>
    </div>`;
}

function renderAzDefCorePresetDetail(ev) {
  const c = ev.core;
  const kpiChips = `
    <div class="az-pair-tags">
      <span class="az-chip ${ev.unresisted === 0 ? 'good' : 'warn'}">${escapeOcrHtml(t('azDefCoreKpiUnres', { n: ev.unresisted }))}</span>
      <span class="az-chip ${ev.soleAnchor === 0 ? 'good' : 'caution'}">${escapeOcrHtml(t('azDefCoreKpiSole', { n: ev.soleAnchor }))}</span>
      <span class="az-chip ${ev.quadCount === 0 ? 'good' : 'caution'}">${escapeOcrHtml(t('azDefCoreKpiQuad', { n: ev.quadCount }))}</span>
      <span class="az-chip info">${escapeOcrHtml(t('azDefCoreKpiTotals', { weak: ev.totalWeak, safe: ev.totalSafe }))}</span>
      <span class="az-chip info">${escapeOcrHtml(t('azDefCoreKpiImmunes', { types: ev.immuneTypeCount, slots: ev.immuneSlotCount }))}</span>
      <span class="az-chip ${ev.dblRiskMax === 0 ? 'good' : ''}">${escapeOcrHtml(t('azDefCoreKpiPick', { rate: ev.dblRiskMax }))}</span>
    </div>`;

  const rosterCardsHtml = ev.slotSwitchMap.map((entry, idx) => {
    const s = entry.slot;
    const sp = s.activeSp;
    const matchInfo = ev.slotMatchFlags[idx] || {};
    const matchBadge = matchInfo.exactMatch
      ? `<span class="az-chip good" style="font-size:10px;padding:1px 6px;">${escapeOcrHtml(t('azDefCoreSpeciesInParty'))}</span>`
      : (matchInfo.typeMatch ? `<span class="az-chip info" style="font-size:10px;padding:1px 6px;">${escapeOcrHtml(t('azDefCoreTypeInParty'))}</span>` : '');
    const roleDesc = c.slotRoles && c.slotRoles[idx] ? azPick(c.slotRoles[idx]) : '';

    const switchRowsHtml = entry.weakSwitches.length
      ? entry.weakSwitches.map(ws => {
          const partnersTxt = ws.safePartners.slice(0, 3).map(p => `${azPick(p.slot.activeSp)}(${fmtMultLabel(p.mult)})`).join(' · ');
          const extraCnt = ws.safePartners.length > 3 ? ` +${ws.safePartners.length - 3}` : '';
          return `
            <div class="az-core-sw-row">
              ${renderAzTypePill(ws.type, '', 'font-size:9.5px;padding:0 5px;min-width:42px;')}
              <span class="az-core-sw-arrow">→</span>
              <span class="az-core-sw-targets">${escapeOcrHtml(partnersTxt + extraCnt)}</span>
            </div>`;
        }).join('')
      : `<div class="az-core-sw-none">${escapeOcrHtml(t('azDefCoreNoWeakLabel'))}</div>`;

    return `
      <div class="az-core-slot-card ${matchInfo.exactMatch ? 'is-owned' : (matchInfo.typeMatch ? 'is-type-match' : '')}">
        <div class="az-core-slot-head">
          <div class="az-core-slot-ident">
            <img src="${getSpriteUrl(sp.sprite)}" onerror="onSpriteError(this,'${sp.sprite}','${s.baseSp.sprite}',${sp.num})" alt="" />
            <div>
              <div class="az-core-slot-name">
                <span>${escapeOcrHtml(azPick(sp))}</span>
                ${matchBadge}
              </div>
              <div class="az-core-slot-meta">
                ${formatTypePillsInline(sp.types)}
                <span class="az-core-slot-ab">${escapeOcrHtml(azPick(s.shownAbil))}</span>
              </div>
            </div>
          </div>
        </div>
        ${roleDesc ? `<div class="az-core-slot-role">${escapeOcrHtml(roleDesc)}</div>` : ''}
        <div class="az-core-sw-list">${switchRowsHtml}</div>
      </div>`;
  }).join('');

  const typeStripHtml = ev.defense.rows.map(r => {
    const tone = r.safeCount === 0 ? 'is-bad' : (r.weakCount > 0 && r.safeCount === 1 ? 'is-caution' : (r.immuneCount > 0 ? 'is-imm' : (r.safeCount >= 2 ? 'is-good' : '')));
    const immTag = r.immuneCount > 0 ? ` (${r.immuneCount}${azPick({ ko: '무효', ja: '無効', name: 'Imm' })})` : '';
    return `
      <div class="az-core-18tile ${tone}">
        ${renderAzTypePill(r.type, '', 'font-size:9.5px;padding:0 5px;min-width:44px;')}
        <span class="az-core-18val">${r.weakCount}↔${r.safeCount}${escapeOcrHtml(immTag)}</span>
      </div>`;
  }).join('');

  return `
    <div class="az-fm-detail-card">
      <div class="az-fm-detail-head">
        <div class="az-fm-detail-title">
          <span>${escapeOcrHtml(azPick(c.title))}</span>
          <span class="az-chip ${c.pureTypeGuaranteed ? 'good' : 'info'}">${escapeOcrHtml(azPick(c.badge))}</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-outline-neutral" style="height:28px;font-size:11.5px;" onclick="copyDefensiveCorePreset('${c.id}')">${escapeOcrHtml(t('azDefCoreCopyBtn'))}</button>
          <button type="button" class="btn btn-primary-cta" style="height:28px;font-size:11.5px;" onclick="applyDefensiveCorePreset('${c.id}')">${escapeOcrHtml(t('azDefCoreApplyBtn'))}</button>
        </div>
      </div>
      <p style="margin:0;font-size:12.5px;line-height:1.5;color:var(--text-secondary);">${escapeOcrHtml(azPick(c.summary))}</p>
      ${kpiChips}
    </div>
    <div class="az-fm-detail-card">
      <div class="az-fm-detail-head">
        <h4 class="az-cp-card-title">${escapeOcrHtml(t('azDefCoreRosterTitle'))}</h4>
      </div>
      <div class="az-core-slots-grid">${rosterCardsHtml}</div>
    </div>
    <div class="az-fm-detail-card">
      <div class="az-fm-detail-head">
        <h4 class="az-cp-card-title">${escapeOcrHtml(t('azDefCoreAltTitle'))}</h4>
      </div>
      <p style="margin:0;font-size:12px;line-height:1.5;color:var(--text-secondary);">${escapeOcrHtml(azPick(c.altNote))}</p>
      <div class="az-subsec-head" style="margin-top:4px;"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azDefCoreMatrix18Title'))}</span></div>
      <div class="az-core-18grid">${typeStripHtml}</div>
    </div>`;
}

function buildAzExplorer_defense_cores(ctx, query) {
  const { A, analysis, isSingles } = ctx;
  const readiness = typeof A.analyzeDefensiveSwitchReadiness === 'function'
    ? A.analyzeDefensiveSwitchReadiness(analysis.resolvedSlots, battleMode)
    : { activeCount: 0, unresistedTypes: [], soleAnchorWeakTypes: [], netNegativeTypes: [], unprotectedQuads: [], isComplete: false };

  const cores = (A && A.DEFENSIVE_SWITCH_CORES) || [];
  const evals = cores.map(core => A.evaluateDefensiveSwitchCore(core, analysis.resolvedSlots, { battleMode }));

  const items = [
    {
      key: 'core_audit_guide',
      searchStr: [t('azDefCoreMasterAuditTitle'), t('azDefCoreFormulaTitle'), t('azDefCoreChkFull18')],
      html: `
        <div class="az-fm-item-top">
          <span class="az-fm-item-title">${escapeOcrHtml(t('azDefCoreMasterAuditTitle'))}</span>
          <span class="az-chip ${readiness.isComplete ? 'good' : (readiness.activeCount ? 'caution' : 'info')}">${escapeOcrHtml(t(readiness.isComplete ? 'azDefCoreStatusReady' : 'azDefCoreStatusGap'))}</span>
        </div>
        <div class="az-fm-item-sub">${escapeOcrHtml(t('azDefCoreMasterAuditSub', { unres: readiness.unresistedTypes.length, sole: readiness.soleAnchorWeakTypes.length, neg: readiness.netNegativeTypes.length }))}</div>`,
      renderDetail: () => renderAzDefCoreAuditDetail(ctx, readiness)
    },
    ...evals.map(ev => {
      const c = ev.core;
      const typesSummary = ev.active.map(s => s.activeSp.types.map(tp => azPick(TYPE_INFO[tp])).join('/')).join(' · ');
      const monNames = ev.active.flatMap(s => azSpeciesSearchTerms(s.activeSp));
      const matchBadge = readiness.activeCount > 0 && ev.typeSignatureMatches > 0
        ? `<span class="az-chip info">${escapeOcrHtml(t('azDefCoreMatchBadge', { match: ev.typeSignatureMatches }))}</span>`
        : '';
      return {
        key: `core_${c.id}`,
        searchStr: [azPick(c.title), azPick(c.badge), azPick(c.tagline), typesSummary, ...monNames],
        html: `
          <div class="az-fm-item-top">
            <span class="az-fm-item-title">${escapeOcrHtml(azPick(c.title))}</span>
            <span class="az-chip ${c.pureTypeGuaranteed ? 'good' : 'info'}">${escapeOcrHtml(azPick(c.badge))}</span>
          </div>
          <div class="az-fm-item-sub">${escapeOcrHtml(typesSummary)}</div>
          ${matchBadge ? `<div style="margin-top:3px;">${matchBadge}</div>` : ''}`,
        renderDetail: () => renderAzDefCorePresetDetail(ev)
      };
    })
  ];

  // Put recommended order: prioritize audit if party is incomplete, or let user inspect presets smoothly
  return {
    subline: `${t('azFldTab_defense_cores')} · ${t(isSingles ? 'azArchModeSingles' : 'azArchModeDoubles')} (${cores.length})`,
    extraBarHtml: '',
    items: items.filter(it => azMatchesQuery(query, it.searchStr))
  };
}

function buildAzExplorer_defense(ctx, tab, query) {
  if (tab === 'cores') {
    return buildAzExplorer_defense_cores(ctx, query);
  }
  const { analysis } = ctx;
  const activeCols = analysis.resolvedSlots.filter(s => !s.empty);
  const bucketRank = (r) => (r.severity === 'critical' ? 0 : (r.isOverlap && r.severity === 'warn' ? 1 : (r.isOverlap ? 2 : (r.severity === 'warn' ? 3 : 4))));
  const sortedRows = [...analysis.defense.rows].sort((a, b) => (bucketRank(a) - bucketRank(b)) || (b.weakCount - a.weakCount) || (a.safeCount - b.safeCount));

  if (tab === 'combo') {
    const combos = (analysis.comboCoverage || []);
    const raw = combos.map((cc, idx) => {
      const lbl = cc.label[currentUiLang] || cc.label.ko;
      const chipCls = cc.status === 'critical' ? 'warn' : (cc.status === 'warn' ? 'caution' : 'good');
      return {
        key: `combo_${idx}`,
        searchStr: [lbl, ...cc.types.flatMap(azTypeSearchTerms), ...cc.safeResisters.flatMap(x => azSpeciesSearchTerms(x.slot.activeSp))],
        html: `
          <div class="az-fm-item-top">
            <span class="az-fm-item-title">${escapeOcrHtml(lbl)}</span>
            <span class="az-chip ${chipCls}">${cc.safeResisters.length || 0} ${escapeOcrHtml(t('azColSafe'))}</span>
          </div>
          <div class="az-fm-item-sub">${cc.types.map(tp => azPick(TYPE_INFO[tp])).join(' + ')}</div>`,
        renderDetail: () => `
          <div class="az-fm-detail-card">
            <div class="az-fm-detail-head">
              <div class="az-fm-detail-title">
                ${cc.types.map(tp => renderAzTypePill(tp)).join('')}
                <span>${escapeOcrHtml(lbl)}</span>
              </div>
              <button type="button" class="btn btn-accent-soft" style="height:28px;font-size:11.5px;" onclick="openFinderWithFilters({ resist1: '${cc.types[0]}', resist2: '${cc.types[1] || ''}' })">${escapeOcrHtml(t('azFinderBtnFind'))}</button>
            </div>
            <div class="az-mon-chips">
              ${cc.safeResisters.length
                ? cc.safeResisters.map(({ slot }) => `
                  <span class="az-mon-mini-chip safe">
                    <img src="${getSpriteUrl(slot.activeSp.sprite)}" onerror="onSpriteError(this,'${slot.activeSp.sprite}','${slot.baseSp.sprite}',${slot.activeSp.num})" alt="" />
                    <span>#${slot.slotIndex + 1} ${escapeOcrHtml(azPick(slot.activeSp))}</span>
                  </span>`).join('')
                : `<span class="az-chip warn">${escapeOcrHtml(t('azComboNoRes'))}</span>`}
            </div>
          </div>`
      };
    });
    return {
      subline: `${t('azComboTitle')} (${combos.length})`,
      extraBarHtml: '',
      items: raw.filter(it => azMatchesQuery(query, it.searchStr))
    };
  }

  const displayRows = tab === 'weak' ? sortedRows : analysis.defense.rows;
  const renderMatrixHtml = (highlightType) => `
    <div class="az-matrix-wrap">
      <table class="az-matrix-table">
        <thead>
          <tr>
            <th class="col-left">${escapeOcrHtml(t('azColType'))}</th>
            ${activeCols.map(s => `<th title="${escapeOcrHtml(azPick(s.activeSp))}">#${s.slotIndex + 1} ${escapeOcrHtml(azPick(s.activeSp).slice(0, 5))}</th>`).join('')}
            <th>${escapeOcrHtml(t('azColWeak'))}</th>
            <th>${escapeOcrHtml(t('azColSafe'))}</th>
            <th>${escapeOcrHtml(t('azColStatus'))}</th>
          </tr>
        </thead>
        <tbody>
          ${analysis.defense.rows.map(r => {
            const sevKey = `azSev${r.severity.charAt(0).toUpperCase()}${r.severity.slice(1)}`;
            const isSel = r.type === highlightType;
            const cellsHtml = activeCols.map(s => {
              const c = r.cells.find(x => x.slotIndex === s.slotIndex);
              const mult = c ? c.mult : 1;
              const mod = c ? c.modifier : null;
              const modIcon = mod ? (mod.kind === 'ability' ? '★' : '◆') : '';
              return `<td><span class="az-mult-pill ${multCssClass(mult)}">${fmtMultLabel(mult)}${modIcon}</span></td>`;
            }).join('');
            return `
              <tr class="az-matrix-row" style="cursor:pointer;${isSel ? 'background:var(--bg-surface-selected);box-shadow:inset 3px 0 0 var(--accent-primary);' : ''}" onclick="selectAzFolderItem('defense', '${r.type}')">
                <td class="col-left"><div class="az-type-cell">${renderAzTypePill(r.type, '', 'min-width:50px;')}${r.isSpread ? `<span class="az-spread-tag">${escapeOcrHtml(t('azSpreadBadge'))}</span>` : ''}</div></td>
                ${cellsHtml}
                <td><strong style="color:${r.weakCount >= 2 ? 'var(--sem-crit-fg)' : 'inherit'}">${r.weakCount}</strong></td>
                <td><strong style="color:${r.safeCount >= 2 ? 'var(--sem-ok-fg)' : 'inherit'}">${r.safeCount}</strong></td>
                <td><span class="az-sev-badge az-sev-${r.severity}">${escapeOcrHtml(t(sevKey))}</span></td>
              </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;

  const raw = displayRows.map(row => {
    const isCovOverlap = row.isOverlap && row.severity !== 'critical' && row.severity !== 'warn';
    const sevBadgeCls = isCovOverlap ? 'az-sev-overlap' : `az-sev-${row.severity}`;
    const sevKey = `azSev${row.severity.charAt(0).toUpperCase()}${row.severity.slice(1)}`;
    const sevText = row.severity === 'critical'
      ? (row.isOverlap ? t('azSevCritOverlap', { count: row.weakCount }) : t('azSevCritical'))
      : (row.severity === 'warn' ? (row.isOverlap ? t('azSevWarnOverlap', { count: row.weakCount }) : t('azSevWarn')) : (isCovOverlap ? t('azSevCoveredOverlapCount', { count: row.weakCount }) : t(sevKey)));

    return {
      key: row.type,
      searchStr: [...azTypeSearchTerms(row.type), ...row.weakPokemon.flatMap(w => azSpeciesSearchTerms(w.slot.activeSp)), ...row.safePokemon.flatMap(s => azSpeciesSearchTerms(s.slot.activeSp))],
      html: `
        <div class="az-fm-item-top">
          <div class="az-fm-item-left">
            ${renderAzTypePill(row.type, '', 'min-width:50px;')}
            ${row.isSpread ? `<span class="az-spread-tag">${escapeOcrHtml(t('azSpreadBadge'))}</span>` : ''}
          </div>
          <span class="az-sev-badge ${sevBadgeCls}">${row.weakCount}↔${row.safeCount}</span>
        </div>
        <div class="az-fm-item-sub">${escapeOcrHtml(sevText)}</div>`,
      renderDetail: () => {
        const weakHtml = row.weakPokemon.length
          ? row.weakPokemon.map(({ slot, mult }) => `
            <span class="az-mon-mini-chip weak" style="cursor:pointer;" onclick="openSlotEditor(${slot.slotIndex})">
              <img src="${getSpriteUrl(slot.activeSp.sprite)}" onerror="onSpriteError(this,'${slot.activeSp.sprite}','${slot.baseSp.sprite}',${slot.activeSp.num})" alt="" />
              <span>#${slot.slotIndex + 1} ${escapeOcrHtml(azPick(slot.activeSp))}</span>
              <strong style="color:var(--sem-crit-fg);">${fmtMultLabel(mult)}</strong>
            </span>`).join('')
          : `<span class="modal-subhint">${escapeOcrHtml(t('azFmTypeWeakEmpty'))}</span>`;
        const safeHtml = row.safePokemon.length
          ? row.safePokemon.map(({ slot, mult, modifier }) => {
            const modTag = modifier ? (modifier.kind === 'ability' ? '★' : '◆') : '';
            return `
              <span class="az-mon-mini-chip ${mult === 0 ? 'immune' : 'safe'}">
                <img src="${getSpriteUrl(slot.activeSp.sprite)}" onerror="onSpriteError(this,'${slot.activeSp.sprite}','${slot.baseSp.sprite}',${slot.activeSp.num})" alt="" />
                <span>#${slot.slotIndex + 1} ${escapeOcrHtml(azPick(slot.activeSp))}</span>
                <strong style="color:${mult === 0 ? 'var(--sem-info-fg)' : 'var(--sem-ok-fg)'};">${fmtMultLabel(mult)}${modTag}</strong>
              </span>`;
          }).join('')
          : `<span class="az-chip warn">${escapeOcrHtml(t('azDefNoSwitchIn'))}</span>`;

        const cardHtml = `
          <div class="az-fm-detail-card">
            <div class="az-fm-detail-head">
              <div class="az-fm-detail-title">
                ${renderAzTypePill(row.type, '', 'min-width:56px;')}
                <span class="az-sev-badge ${sevBadgeCls}">${escapeOcrHtml(sevText)}</span>
                ${row.isSpread ? `<span class="az-spread-tag">${escapeOcrHtml(t('azSpreadBadge'))}</span>` : ''}
                ${row.isMutualSelfSe && row.safeCount <= 1 ? `<span class="az-chip caution">${escapeOcrHtml(t('azMutualSelfTag'))}</span>` : ''}
              </div>
              <button type="button" class="btn btn-accent-soft" style="height:28px;font-size:11.5px;" onclick="openFinderForWeakType('${row.type}')">${escapeOcrHtml(t('azFinderBtnFind'))}</button>
            </div>
            <div>
              <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azWeakColWeak'))} (${row.weakCount})</span></div>
              <div class="az-mon-chips">${weakHtml}</div>
            </div>
            <div>
              <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azWeakColSafe'))} (${row.safeCount})</span></div>
              <div class="az-mon-chips">${safeHtml}</div>
            </div>
          </div>`;
        return tab === 'matrix' ? `${cardHtml}${renderMatrixHtml(row.type)}` : cardHtml;
      }
    };
  });

  return {
    subline: `${t('azDefMatrixTitle')} · ${t('azOverlapSummary', { count: analysis.defense.overlapTypes.length })}`,
    extraBarHtml: '',
    items: raw.filter(it => azMatchesQuery(query, it.searchStr))
  };
}

function buildAzExplorer_offense(ctx, tab, query) {
  const { A, analysis, baseOpts } = ctx;
  if (tab === 'pool') {
    if (!analysis.uncoveredPoolThreats && A && typeof A.findUncoveredChampionsThreats === 'function') {
      const db = typeof A.getCachedDb === 'function' ? A.getCachedDb() : null;
      analysis.uncoveredPoolThreats = A.findUncoveredChampionsThreats(
        analysis.resolvedSlots,
        db,
        analysis.battleMode,
        baseOpts && baseOpts.threatConfigs,
        null,
        { metaSource: 'ranked' }
      );
    }
    const pool = analysis.uncoveredPoolThreats || { items: [], totalChecked: 0 };
    const allItems = [...(pool.items || [])];
    const rawPoolSort = azState.uncoveredPoolSort;
    const poolSort = (rawPoolSort === 'offense' || rawPoolSort === 'rankedTier') ? rawPoolSort : 'partyRisk';
    if (poolSort === 'offense') {
      allItems.sort((a, b) => (b.maxOffense - a.maxOffense) || (b.bst - a.bst) || (b.spe - a.spe));
    } else if (poolSort === 'rankedTier') {
      allItems.sort((a, b) => ((b.metaRisk ? b.metaRisk.score : 0) - (a.metaRisk ? a.metaRisk.score : 0)) || ((a.rankedRank || 9999) - (b.rankedRank || 9999)) || (b.maxOffense - a.maxOffense));
    } else {
      allItems.sort((a, b) => ((b.partyRisk ? b.partyRisk.score : 0) - (a.partyRisk ? a.partyRisk.score : 0)) || ((b.metaRisk ? b.metaRisk.score : 0) - (a.metaRisk ? a.metaRisk.score : 0)) || (b.maxOffense - a.maxOffense));
    }
    const stabItems = allItems.filter(it => it.stabUncovered);
    const covMode = azState.uncoveredPoolShowCov !== false;
    const poolSlice = covMode ? allItems : stabItems;
    const sortToggleHtml = `<div class="view-switch" role="group" style="height:26px;">
         <button type="button" class="battle-mode-btn ${poolSort === 'partyRisk' ? 'active' : ''}" style="height:20px;font-size:10.5px;padding:0 8px;" onclick="setAzState('uncoveredPoolSort', 'partyRisk')">${escapeOcrHtml(t('azUncovSortPartyRisk'))}</button>
         <button type="button" class="battle-mode-btn ${poolSort === 'rankedTier' ? 'active' : ''}" style="height:20px;font-size:10.5px;padding:0 8px;" onclick="setAzState('uncoveredPoolSort', 'rankedTier')">${escapeOcrHtml(t('azUncovSortRankedTier'))}</button>
         <button type="button" class="battle-mode-btn ${poolSort === 'offense' ? 'active' : ''}" style="height:20px;font-size:10.5px;padding:0 8px;" onclick="setAzState('uncoveredPoolSort', 'offense')">${escapeOcrHtml(t('azUncovSortOff'))}</button>
       </div>`;
    const extraBarHtml = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <span class="modal-subhint">${escapeOcrHtml(t(covMode ? 'azUncoveredPoolSubCov' : 'azUncoveredPoolSub', { checked: pool.totalChecked }))}</span>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          ${sortToggleHtml}
          <div class="view-switch" role="group" style="height:26px;">
            <button type="button" class="battle-mode-btn ${covMode ? 'active' : ''}" id="azUncovModeCovBtn" style="height:20px;font-size:10.5px;padding:0 8px;" onclick="setAzState('uncoveredPoolShowCov', true)">${escapeOcrHtml(t('azUncoveredPoolModeCov', { count: allItems.length }))}</button>
            <button type="button" class="battle-mode-btn ${!covMode ? 'active' : ''}" id="azUncovModeStabBtn" style="height:20px;font-size:10.5px;padding:0 8px;" onclick="setAzState('uncoveredPoolShowCov', false)">${escapeOcrHtml(t('azUncoveredPoolModeStab', { count: stabItems.length }))}</button>
          </div>
        </div>
      </div>`;
    const items = poolSlice.slice(0, 60).map(it => {
      const sp = it.speciesEntry;
      const tierKey = it.speTier === 'min0'
        ? 'azMetaTierMin0'
        : (it.speTier === 'scarf' ? 'azMetaTierScarf' : (it.speTier === 'max0' ? 'azMetaTierMax0' : 'azMetaTierMaxPlus'));
      const tierShort = it.speTier === 'scarf' ? t(tierKey) : t(tierKey).split(' ')[0];
      const covTypesCsv = (it.covTypes && it.covTypes.length ? it.covTypes : sp.types || []).join(',');
      const statLblKey = it.offenseStat === 'atk'
        ? 'azUncoveredPoolStatAtk'
        : (it.offenseStat === 'spa' ? 'azUncoveredPoolStatSpa' : 'azUncoveredPoolStatBoth');
      const isElevated = Boolean(poolSort !== 'offense' && poolSort !== 'rankedTier' && it.partyRisk && it.partyRisk.elevated);
      const listBadgeHtml = (poolSort === 'offense')
        ? `<span class="az-chip warn">${escapeOcrHtml(t(statLblKey, { val: it.maxOffense }))}</span>`
        : (isElevated
          ? renderAzRiskTierBadge(it.metaRisk, { mode: 'party', partyRisk: it.partyRisk })
          : renderAzRiskTierBadge(it.metaRisk, { mode: 'meta' }));
      const detailRiskBadgesHtml = [
        renderAzRiskTierBadge(it.metaRisk, { mode: 'meta', hideRank: Boolean(it.rankedRank) }),
        (it.partyRisk && it.partyRisk.elevated)
          ? renderAzRiskTierBadge(it.metaRisk, { mode: 'party', partyRisk: it.partyRisk })
          : ''
      ].filter(Boolean).join('');
      const metaSubBit = (poolSort === 'offense')
        ? ((it.metaRisk && it.metaRisk.rank)
          ? ` · ${t('azRiskCompactRank', { label: getAzRiskTierLabel(it.metaRisk.tier), rank: it.metaRisk.rank })}`
          : (it.metaRisk ? ` · ${t('azRiskBadgeMetaOnly', { label: getAzRiskTierLabel(it.metaRisk.tier) })}` : ''))
        : (isElevated && it.metaRisk
          ? (it.metaRisk.rank
            ? ` · ${t('azRiskCompactBase', { label: getAzRiskTierLabel(it.metaRisk.tier), rank: it.metaRisk.rank })}`
            : ` · ${t('azRiskBadgeMetaOnly', { label: getAzRiskTierLabel(it.metaRisk.tier) })}`)
          : (!it.rankedRank ? ` · ${t(statLblKey, { val: it.maxOffense })}` : ''));
      const reasonTxt = it.stabUncovered
        ? t('azUncoveredPoolReasonStab')
        : (it.uncoveredReason === 'simKit'
          ? t('azUncoveredPoolReasonRankedKit')
          : t('azUncoveredPoolReasonCov', { moves: (it.killerCovMoves || []).slice(0, 3).map(k => `${azPick(k.move)}(${k.bp})`).join('·') }));
      return {
        key: `pool_${it.speciesId}`,
        searchStr: [...azSpeciesSearchTerms(sp), ...(it.killerCovMoves || []).map(k => azPick(k.move)), ...(it.simTopMoves || []).map(m => azPick(m.moveEntry))],
        html: `
          <div class="az-fm-item-top">
            <div class="az-fm-item-left">
              <img src="${getSpriteUrl(sp.sprite)}" onerror="onSpriteError(this,'${sp.sprite}','${sp.sprite}',${sp.num})" alt="" />
              <span class="az-fm-item-title">${escapeOcrHtml(azPick(sp))}</span>
            </div>
            ${listBadgeHtml}
          </div>
          <div class="az-fm-item-sub az-fm-item-sub-flex">
            <span class="az-list-type-grp">${(sp.types || ['Normal']).map(tp => { const ti = TYPE_INFO[tp] || TYPE_INFO.Normal; return `<span class="az-list-type-pill" style="${getTypeContrastStyleFromHex(ti.color)}">${escapeOcrHtml(azPick(ti))}</span>`; }).join('')}</span>
            <span>${escapeOcrHtml(tierShort)} S ${it.threatSpe}${escapeOcrHtml(metaSubBit)}</span>
          </div>`,
        renderDetail: () => {
          const poolTpl = (A && typeof A.buildCandidateSlotTemplate === 'function')
            ? A.buildCandidateSlotTemplate(sp.id, {
                battleMode: analysis.battleMode,
                metaSource: 'ranked',
                preferredMoves: []
              })
            : null;
          const poolActionsHtml = `
            <button type="button" class="btn btn-outline-neutral az-meta-act-btn" onclick="openFinderForThreat('${escapeOcrHtml(it.speciesId)}')">${escapeOcrHtml(t('azMetaFindCounterBtn'))}</button>
            ${it.tracked
              ? `<span class="az-chip good">${escapeOcrHtml(t('azUncoveredPoolAdded'))}</span>`
              : `<button type="button" class="btn btn-primary-cta az-meta-act-btn" onclick="addMetaThreatFromPool('${escapeOcrHtml(it.speciesId)}', '${escapeOcrHtml(covTypesCsv)}', '${escapeOcrHtml(it.speTier || '')}')">${escapeOcrHtml(t('azUncoveredPoolAddBtn'))}</button>`}`;
          const poolCardHtml = renderCandidate16x9SheetCard(sp, poolTpl, {
            rank: it.rankedRank || null,
            statusHtml: detailRiskBadgesHtml,
            topMetaHtml: `
              <span class="az-meta-speed-summary">
                <strong class="az-stat-mono">${escapeOcrHtml(tierShort)} S ${it.threatSpe}</strong>
                <span class="az-chip ${it.outspeedSlots.length ? 'good' : 'warn'}">${escapeOcrHtml(it.outspeedSlots.length ? t('azMetaFastBadge', { count: it.outspeedSlots.length }) : t('azMetaSlowBadge'))}</span>
              </span>`,
            actionsHtml: poolActionsHtml
          });
          return `
            <div class="az-meta-detail-wrap">
              ${poolCardHtml}
              <div class="az-meta-diag-grid">
                <div class="az-meta-diag-box is-full">
                  <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azUncoveredPoolColReason'))}</span></div>
                  <div class="az-uncov-reason ${it.stabUncovered ? 'is-stab' : 'is-cov'}">${escapeOcrHtml(reasonTxt)}</div>
                </div>
                <div class="az-meta-diag-box is-full">
                  <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azUncoveredPoolColHit'))}</span></div>
                  <div class="az-mon-chips">
                    ${it.seHits.length
                      ? it.seHits.map(h => `
                        <span class="az-mon-mini-chip ${h.isMutualWeak ? 'weak' : 'safe'}" onclick="openSlotEditor(${h.slot.slotIndex})" style="cursor:pointer;">
                          <img src="${getSpriteUrl(h.slot.activeSp.sprite)}" onerror="onSpriteError(this,'${h.slot.activeSp.sprite}','${(h.slot.baseSp || h.slot.activeSp).sprite}',${h.slot.activeSp.num})" alt="" />
                          <span>${escapeOcrHtml(azPick(h.slot.activeSp))}</span>
                          <strong>${h.move ? `${escapeOcrHtml(azPick(h.move))} ` : ''}${h.mult}×</strong>
                        </span>`).join('')
                      : `<span class="az-chip warn">${escapeOcrHtml(t('azMetaNoHit'))}</span>`}
                  </div>
                </div>
              </div>
            </div>`;
        }
      };
    });
    return {
      subline: t('azUncoveredPoolCount', { count: (pool.items || []).length, checked: pool.totalChecked }),
      extraBarHtml,
      items: items.filter(it => azMatchesQuery(query, it.searchStr))
    };
  }

  if (tab === 'dual') {
    const duals = analysis.offense.dualChecks || [];
    const sorted = [...duals].sort((a, b) => (Number(a.covered) - Number(b.covered)) || (Number(!a.isSingleHit) - Number(!b.isSingleHit)));
    const items = sorted.map((dc, idx) => {
      const lbl = dc.label[currentUiLang] || dc.label.ko;
      const isSingle = Boolean(dc.isSingleHit);
      const dualBadgeCls = !dc.covered ? 'warn' : (isSingle ? 'caution' : 'good');
      const dualBadgeTxt = !dc.covered
        ? t('azDualWeak')
        : (isSingle ? t('azOffSingleDualTag', { mult: dc.bestMult }) : `${dc.bestMult}×`);
      return {
        key: `dual_${idx}`,
        searchStr: [lbl, ...dc.seHits.map(h => azPick(h.move))],
        html: `
          <div class="az-fm-item-top">
            <span class="az-fm-item-title">${escapeOcrHtml(lbl)}</span>
            <span class="az-chip ${!dc.covered ? 'caution' : dualBadgeCls}">${escapeOcrHtml(dualBadgeTxt)}</span>
          </div>
          <div class="az-fm-item-sub">${escapeOcrHtml(dc.seHits.slice(0, 2).map(h => azPick(h.move)).join(' · ') || '-')}</div>`,
        renderDetail: () => `
          <div class="az-fm-detail-card">
            <div class="az-fm-detail-head">
              <div class="az-fm-detail-title">
                <span>${escapeOcrHtml(lbl)}</span>
                <span class="az-chip ${dualBadgeCls}">${escapeOcrHtml(dualBadgeTxt)}</span>
              </div>
              <button type="button" class="btn btn-outline-neutral" style="height:28px;font-size:11.5px;" onclick="openAzFolderModal('finder', { tab: 'db' })">${escapeOcrHtml(t('azFinderBtnFind'))}</button>
            </div>
            ${isSingle ? `<div class="az-off-single-warn">▲ ${escapeOcrHtml(t('azOffSingleDualWarnMsg'))}</div>` : ''}
            <div class="az-pair-tags">
              ${dc.seHits.length
                ? dc.seHits.map(h => {
                    const shiftUi = getAzAbilityShiftDisplay(h);
                    return `<span class="az-chip ${h.isStab ? 'good' : 'info'}"${shiftUi.titleAttr}>${h.slot ? `#${h.slot.slotIndex + 1} ${escapeOcrHtml(azPick(h.slot.activeSp))} · ` : ''}${escapeOcrHtml(azPick(h.move))}${escapeOcrHtml(shiftUi.note)} (${h.mult}×${h.isStab ? '★' : ''})</span>`;
                  }).join('')
                : `<span class="az-chip warn">${escapeOcrHtml(t('azFmOffHitEmpty'))}</span>`}
            </div>
          </div>`
      };
    });
    return {
      subline: `${t(ctx.isSingles ? 'azDualChecksTitleSingles' : 'azDualChecksTitle')}`,
      extraBarHtml: '',
      items: items.filter(it => azMatchesQuery(query, it.searchStr))
    };
  }

  const offRows = getOrderedCockpitOffRows(analysis);
  const singleHitCount = (analysis.offense.singleHitTypes || []).length;
  const items = offRows.map(r => {
    const isSingle = Boolean(r.isSingleHit);
    const tagTxt = !r.covered
      ? '0×'
      : (isSingle
        ? t(r.hasStab ? 'azOffSingleStabTag' : 'azOffSingleTag')
        : (r.hasStab ? '2× ★' : '2×'));
    const tagCls = !r.covered ? 'warn' : ((isSingle || !r.hasStab) ? 'caution' : 'good');
    const subMoves = r.hits.slice(0, 2).map(h => azPick(h.move)).join(' · ') || t('azFmOffHitEmpty');
    return {
      key: r.type,
      searchStr: [...azTypeSearchTerms(r.type), ...r.hits.flatMap(h => [azPick(h.move), ...(h.slot ? azSpeciesSearchTerms(h.slot.activeSp) : [])])],
      html: `
        <div class="az-fm-item-top">
          ${renderAzTypePill(r.type, '', 'min-width:50px;')}
          <span class="az-chip ${tagCls}">${escapeOcrHtml(tagTxt)}</span>
        </div>
        <div class="az-fm-item-sub">${escapeOcrHtml(subMoves)}</div>`,
      renderDetail: () => `
        <div class="az-fm-detail-card">
          <div class="az-fm-detail-head">
            <div class="az-fm-detail-title">
              ${renderAzTypePill(r.type, '', 'min-width:56px;')}
              <span class="az-chip ${tagCls}">${escapeOcrHtml(tagTxt)}</span>
            </div>
            <button type="button" class="btn btn-accent-soft" style="height:28px;font-size:11.5px;" onclick="openFinderWithFilters({ offType: '${r.type}' })">${escapeOcrHtml(t('azFinderBtnFind'))}</button>
          </div>
          ${isSingle ? `<div class="az-off-single-warn">▲ ${escapeOcrHtml(t('azOffSingleWarnMsg', { type: azPick(TYPE_INFO[r.type] || TYPE_INFO.Normal) }))}</div>` : ''}
          <div>
            <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azFmOffHitTitle'))}</span></div>
            <div class="az-mon-chips">
              ${r.hits.length
                ? r.hits.map(h => {
                    const shiftUi = getAzAbilityShiftDisplay(h);
                    return `
                  <span class="az-mon-mini-chip ${h.isStab ? 'immune' : 'safe'}"${shiftUi.titleAttr}>
                    ${h.slot ? `<img src="${getSpriteUrl(h.slot.activeSp.sprite)}" onerror="onSpriteError(this,'${h.slot.activeSp.sprite}','${(h.slot.baseSp || h.slot.activeSp).sprite}',${h.slot.activeSp.num})" alt="" /><span>#${h.slot.slotIndex + 1} ${escapeOcrHtml(azPick(h.slot.activeSp))} ·</span>` : ''}
                    <strong>${escapeOcrHtml(azPick(h.move))}${escapeOcrHtml(shiftUi.note)}${h.isStab ? ' ★' : ''}</strong>
                  </span>`;
                  }).join('')
                : `<span class="az-chip warn">${escapeOcrHtml(t('azFmOffHitEmpty'))}</span>`}
            </div>
          </div>
        </div>`
    };
  });

  return {
    subline: `${t('azOffMatrixTitle')} · ${analysis.offense.coveredCount}/18 (${t('azOffSingleSummaryLbl')} ${singleHitCount} · ${t('azNoStabTitle')} ${analysis.offense.noStabTypes.length})`,
    extraBarHtml: '',
    items: items.filter(it => azMatchesQuery(query, it.searchStr))
  };
}

function buildAzExplorer_picksRoles(ctx, tab, query) {
  const { analysis, fullAnalysis, isSingles } = ctx;
  const roleDefs = ROLE_DEFS_BY_MODE[analysis.battleMode] || ROLE_DEFS_BY_MODE.doubles;

  if (tab === 'spNature') {
    const bulkMode = azState.spTargetBulk || 'meta';
    const adv = (analysis.spNatureAdvice && analysis.spNatureAdvice.targetBulkMode === bulkMode)
      ? analysis.spNatureAdvice
      : (window.DoublesAnalyzer && window.DoublesAnalyzer.analyzePartySpAndNature
        ? window.DoublesAnalyzer.analyzePartySpAndNature(
            analysis.resolvedSlots,
            analysis.roles,
            analysis.battleMode,
            window.DoublesAnalyzer.getCachedSimMetaStats ? window.DoublesAnalyzer.getCachedSimMetaStats() : null,
            bulkMode,
            azState.metaSource || 'ranked'
          )
        : null);
    const bulkModeLbl = t(`azSpAdvBulkMode_${bulkMode}`);
    const bulkDescTxt = bulkMode === 'meta'
      ? (adv && adv.metaSpreadActive
        ? t('azSpAdvBulkDesc_meta')
        : t('azSpAdvBulkDesc_metaOffline'))
      : t(`azSpAdvBulkDesc_${bulkMode}`);
    const bulkExtraBarHtml = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <span class="modal-subhint"><strong>${escapeOcrHtml(t('azSpAdvBulkModeLbl'))}:</strong> ${escapeOcrHtml(bulkDescTxt)}</span>
        <div class="view-switch" role="group" style="height:24px;" id="azSpBulkSwitch">
          ${['meta', 'h2', 'h32', 'hbhd', 'full'].map(bm => `<button type="button" class="battle-mode-btn ${bulkMode === bm ? 'active' : ''}" data-sp-bulk="${bm}" style="height:18px;font-size:10.5px;padding:0 8px;" onclick="setAzState('spTargetBulk', '${bm}')">${escapeOcrHtml(t(`azSpAdvBulkMode_${bm}`))}</button>`).join('')}
        </div>
      </div>`;
    const statLbl = { hp: 'HP', atk: 'Atk', def: 'Def', spa: 'SpA', spd: 'SpD', spe: 'Spe' };
    const fmtSp = (spObj) => ['hp', 'atk', 'def', 'spa', 'spd', 'spe']
      .filter(k => Number(spObj && spObj[k]) > 0)
      .map(k => `${spObj[k]} ${statLbl[k]}`)
      .join(' / ') || '0 SP';
    const spCsv = (spObj) => ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].map(k => Number(spObj && spObj[k]) || 0).join(',');
    const natName = (nat) => azPick(NATURES[nat] || { name: nat, ko: nat, ja: nat, en: nat });
    const fmtTierTag = (tier) => {
      if (!tier) return '';
      const key = tier === 'max+' ? 'azSpAdvTier_maxPlus' : `azSpAdvTier_${tier}`;
      const val = t(key);
      return (val && val !== key) ? val : '';
    };
    const fmtBenchMon = (b) => {
      const spObj = D.dex[b.speciesId];
      const lbl = spObj ? azPick(spObj) : b.speciesId;
      const tierTxt = fmtTierTag(b.tier);
      const tieTxt = b.isTie ? ` ${t('azSpAdvTieSuffix')}` : '';
      return `${tierTxt ? `${tierTxt} ` : ''}${lbl}(${b.spe}${tieTxt})`;
    };
    const isRankedAdv = Boolean(adv && adv.rankedActive);
    const fmtSpreadTagLoc = (tagStr) => {
      if (!tagStr) return '';
      return String(tagStr).replace(/^Cmd\+2\b/, t('azCmdShortTag'));
    };
    const fmtTargetMon = (tid, spreadTag, simRank) => {
      const spObj = D.dex[tid];
      const lbl = spObj ? azPick(spObj) : tid;
      const rankTxt = simRank
        ? (isRankedAdv ? ` [${t('azSpAdvRankRanked', { rank: simRank })}]` : ` [Sim #${simRank}]`)
        : '';
      const dispTag = fmtSpreadTagLoc(spreadTag);
      return `${lbl}${dispTag ? `(${dispTag})` : ''}${rankTxt}`;
    };
    const fmtMoveName = (mid, fallback) => {
      const mvObj = D.moves[mid];
      return mvObj ? azPick(mvObj) : (fallback || mid);
    };
    const fmtMoveLabel = (fl) => {
      const spObj = D.dex[fl.speciesId];
      const mvObj = D.moves[fl.moveId];
      const atkN = spObj ? azPick(spObj) : fl.speciesId;
      const mvN = mvObj ? azPick(mvObj) : fl.moveId;
      const tagTxt = fl.tag ? ` · ${t(`azSpAdvTag_${fl.tag}`)}` : '';
      const rankTxt = fl.simRank
        ? (isRankedAdv ? ` [${t('azSpAdvRankRanked', { rank: fl.simRank })}]` : ` [Sim #${fl.simRank}]`)
        : '';
      const spBit = fl.atkSpreadTag ? ` (${fl.atkSpreadTag})` : '';
      return `${atkN}${spBit}${rankTxt} ${mvN}${tagTxt}`;
    };
    const getSpGridColsCls = (len) => (len <= 1 ? 'cols-1' : (len === 2 ? 'cols-2' : 'cols-3'));
    const renderSpCardSprite = (speciesId, sm = false) => {
      const spObj = D.dex[speciesId];
      if (!spObj) return '';
      const baseKey = spObj.baseSpecies ? String(spObj.baseSpecies).toLowerCase().replace(/[^a-z0-9]/g, '') : '';
      const baseSp = (baseKey && D.dex[baseKey]) || spObj;
      return `<img class="az-sp-card-sprite${sm ? ' is-sm' : ''}" src="${getSpriteUrl(spObj.sprite)}" onerror="onSpriteError(this,'${spObj.sprite}','${baseSp.sprite}',${spObj.num})" alt="" loading="lazy" />`;
    };
    const fmtMonNameOnly = (speciesId) => {
      const spObj = D.dex[speciesId];
      return spObj ? azPick(spObj) : speciesId;
    };
    const fmtMoveWithTag = (moveId, tag, fallback, atkSpreadTag = '') => {
      const mvN = fmtMoveName(moveId, fallback);
      const tagVal = tag ? t(`azSpAdvTag_${tag}`) : '';
      const hasTag = Boolean(tag && tagVal && tagVal !== `azSpAdvTag_${tag}`);
      const parts = [];
      if (atkSpreadTag) parts.push(atkSpreadTag);
      parts.push(mvN);
      if (hasTag) parts.push(tagVal);
      return parts.join(' · ');
    };

    const items = ((adv && adv.members) || []).map(m => {
      const oa = m.offenseAnalysis || {};
      const badges = [];
      if (m.commanderBoost) badges.push(`<span class="az-chip good">${escapeOcrHtml(t('azCmdShortTag'))}</span>`);
      if (oa.natureMismatch) badges.push(`<span class="az-chip warn">${escapeOcrHtml(natName(oa.natureMismatch.fixNature))}</span>`);
      if (m.unspentSp >= 2) badges.push(`<span class="az-chip warn">-${m.unspentSp} SP</span>`);
      if (m.natureEfficiency) badges.push(`<span class="az-chip good">+${m.natureEfficiency.savedSp} SP</span>`);
      if (oa.attackNatureUpgrade && oa.attackNatureUpgrade.ohkoFlipCount > 0) {
        badges.push(`<span class="az-chip good">${escapeOcrHtml(t('azSpAdvAtkNatOhko', { n: oa.attackNatureUpgrade.ohkoFlipCount }))}</span>`);
      }
      if (m.speedAnalysis.trNatureNote) badges.push(`<span class="az-chip info">${escapeOcrHtml(natName(m.speedAnalysis.trNatureNote.altNature))}</span>`);
      if (m.freeFlipCount > 0) badges.push(`<span class="az-chip good">${escapeOcrHtml(t('azSpAdvFreeFlipTag'))} ×${m.freeFlipCount}</span>`);
      else if (m.bulkOpt.bulkBudget >= 8 && m.bulkOpt.gainPct >= 1.0) badges.push(`<span class="az-chip info">+${m.bulkOpt.gainPct}%</span>`);
      else if (!m.hasAction) badges.push(`<span class="az-chip">${escapeOcrHtml(t('azSpAdvBadgeOptimal'))}</span>`);

      const renderFlipList = (flips, secTitle) => {
        if (!flips || !flips.length) return '';
        const colCls = getSpGridColsCls(flips.length);
        return `
          <div class="az-fm-detail-card">
            <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(secTitle)}</span></div>
            <div class="az-sp-card-grid ${colCls}" style="margin-top:8px;">
              ${flips.map(fl => {
                const sol = fl.solution;
                const isFree = sol.mode === 'same_budget';
                const tag = isFree
                  ? t('azSpAdvFreeFlipTag')
                  : t('azSpAdvExtraFlipTag', { n: sol.extraSp, donor: statLbl[sol.donorKey] || sol.donorKey });
                const monName = fmtMonNameOnly(fl.speciesId);
                const mvText = fmtMoveWithTag(fl.moveId, fl.tag, fl.moveId, fl.atkSpreadTag || '');
                const beforeTxt = fl.ohkoPct >= 100
                  ? t('azSpAdvFlipBeforeOhko', { min: fl.minPct, max: fl.maxPct })
                  : t('azSpAdvFlipBeforeRoll', { min: fl.minPct, max: fl.maxPct, ohko: fl.ohkoPct });
                const afterTxt = t('azSpAdvFlipAfterSurv', { nextMax: sol.newMaxPct });
                const spStr = fmtSp(sol.suggestedSp);
                return `
                  <div class="az-sp-card is-action${isFree ? ' is-free' : ''}">
                    <div class="az-sp-card-top">
                      ${renderSpCardSprite(fl.speciesId)}
                      <div class="az-sp-card-meta">
                        <div class="az-sp-card-head-row">
                          <span class="az-sp-card-name" title="${escapeOcrHtml(monName)}">${escapeOcrHtml(monName)}${fl.simRank ? ` <span class="az-sp-card-rank">#${fl.simRank}</span>` : ''}</span>
                          <span class="az-chip ${isFree ? 'good' : 'info'} az-sp-card-badge">${escapeOcrHtml(tag)}</span>
                        </div>
                        <div class="az-sp-card-move" title="${escapeOcrHtml(mvText)}">${escapeOcrHtml(mvText)}${fl.spreadSingleApplied ? ` <span class="az-chip caution" style="font-size:9.5px;padding:0 4px;">${escapeOcrHtml(t('azSpAdvSpreadSingleChip'))}</span>` : ''}</div>
                      </div>
                    </div>
                    <div class="az-sp-card-dmg">
                      <div class="az-sp-card-dmg-before">${escapeOcrHtml(beforeTxt)}</div>
                      <div class="az-sp-card-dmg-after is-good">→ ${escapeOcrHtml(afterTxt)}</div>
                    </div>
                    <div class="az-sp-card-foot">
                      <span class="az-sp-card-sp az-stat-mono" title="${escapeOcrHtml(spStr)}">${escapeOcrHtml(spStr)}</span>
                      <button type="button" class="btn btn-outline-neutral az-sp-card-apply" title="${escapeOcrHtml(t('azSpAdvApplyBtn'))}" onclick="applySpNatureAdvice(${m.slotIndex}, '${escapeOcrHtml(m.nature)}', '${spCsv(sol.suggestedSp)}')">${escapeOcrHtml(t('azSpAdvCardApplyShort'))}</button>
                    </div>
                  </div>`;
              }).join('')}
            </div>
          </div>`;
      };

      return {
        key: `spnat_${m.slotIndex}`,
        searchStr: [...azSpeciesSearchTerms(m.activeSp), m.nature, natName(m.nature)],
        html: `
          <div class="az-fm-item-top">
            <span class="az-fm-item-title">#${m.slotIndex + 1} ${escapeOcrHtml(azPick(m.activeSp))}</span>
            <span style="display:flex;gap:4px;flex-wrap:wrap;">${badges.slice(0, 2).join('')}</span>
          </div>
          <div class="az-fm-item-sub">${escapeOcrHtml(natName(m.nature))} · ${escapeOcrHtml(fmtSp(m.sp))}</div>`,
        renderDetail: () => {
          const rs = m.realStats;
          const atkDisp = m.isAegislash ? `${m.offRealStats.atk} (Blade)` : `${rs.atk}`;
          const ne = m.natureEfficiency;
          const bo = m.bulkOpt;
          const sa = m.speedAnalysis;
          const curBulkTxt = `${bo.curBulk[0]} HP / ${bo.curBulk[1]} Def / ${bo.curBulk[2]} SpD`;
          const optBulkTxt = `${bo.optBulk[0]} HP / ${bo.optBulk[1]} Def / ${bo.optBulk[2]} SpD`;

          const alertBanners = [];
          if (oa.natureMismatch) {
            alertBanners.push(`
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:8px;padding:8px 10px;border-radius:8px;border:1px solid var(--sem-warn-bd,rgba(245,158,11,0.45));background:var(--sem-warn-bg,rgba(245,158,11,0.1));">
                <strong style="font-size:12px;">⚠ ${escapeOcrHtml(t('azSpAdvMismatch', { cur: natName(oa.natureMismatch.curNature), fix: natName(oa.natureMismatch.fixNature) }))}</strong>
                <button type="button" class="btn btn-primary-cta" style="height:26px;font-size:11px;flex-shrink:0;" onclick="applySpNatureAdvice(${m.slotIndex}, '${escapeOcrHtml(oa.natureMismatch.fixNature)}', '${spCsv(m.sp)}')">${escapeOcrHtml(t('azSpAdvApplyNatBtn'))}</button>
              </div>`);
          }
          if (m.unspentSp >= 2) {
            alertBanners.push(`<div class="az-chip warn" style="margin-top:6px;width:fit-content;">⚠ ${escapeOcrHtml(t('azSpAdvUnspent', { n: m.unspentSp, sum: m.spSum }))}</div>`);
          }

          const natureCard = `
            <div class="az-fm-detail-card">
              <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azSpAdvSecNature'))}</span></div>
              ${ne ? `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:6px;">
                  <div>
                    <div style="font-weight:700;font-size:12.5px;color:var(--sem-good-fg,#16a34a);">${escapeOcrHtml(t('azSpAdvNatureFree', { cur: natName(m.nature), better: natName(ne.betterNature), saved: ne.savedSp }))}</div>
                    <div class="az-stat-mono" style="font-size:11px;margin-top:3px;">${escapeOcrHtml(natName(ne.betterNature))} · ${escapeOcrHtml(fmtSp(ne.suggestedSp))}</div>
                  </div>
                  <button type="button" class="btn btn-primary-cta" style="height:26px;font-size:11px;" onclick="applySpNatureAdvice(${m.slotIndex}, '${escapeOcrHtml(ne.betterNature)}', '${spCsv(ne.suggestedSp)}')">${escapeOcrHtml(t('azSpAdvApplyBtn'))}</button>
                </div>` : `
                <div class="modal-subhint" style="margin-top:4px;">✓ ${escapeOcrHtml(t('azSpAdvNatureOk', { nature: natName(m.nature) }))}</div>`}
            </div>`;

          // 2) Offensive Nature & 16-Roll KO Breakpoints Card
          const fmtOffMoveLabel = (item) => {
            const baseNm = fmtMoveName(item.moveId, item.moveName);
            if (item && item.lrBp != null) {
              return t('azSpAdvLrMoveTag', { move: baseNm, bp: item.lrBp, ko: item.lrFainted });
            }
            return baseNm;
          };
          const renderSpTargetItemBadge = (itemId, pct) => {
            if (!itemId || !D.items || !D.items[itemId]) return '';
            const nm = azPick(D.items[itemId]);
            const pctBit = pct > 0 ? ` ${Math.round(pct)}%` : '';
            return `<span class="az-sp-card-item-tag">${escapeOcrHtml(nm + pctBit)}</span>`;
          };
          const offBlocks = [];
          if (oa.attackNatureUpgrade) {
            const up = oa.attackNatureUpgrade;
            const tradeTxt = up.lostSpeeds && up.lostSpeeds.length
              ? t('azSpAdvAtkNatTradeSpe', { before: up.curEffSpe, after: up.altEffSpe, lost: up.lostSpeeds.map(fmtBenchMon).join(', ') })
              : (up.lostStatKey
                ? t('azSpAdvAtkNatTradeStat', { stat: statLbl[up.lostStatKey] || up.lostStatKey, before: up.lostStatBefore, after: up.lostStatAfter })
                : t('azSpAdvAtkNatTradeZero'));
            const flipLbl = (k) => k === 'ohko' ? t('azSpAdvFlipOhko') : (k === '2hko' ? t('azSpAdvFlip2hko') : t('azSpAdvFlipHighOhko'));
            offBlocks.push(`
              <div style="padding:8px 10px;border-radius:8px;border:1px solid var(--sem-good-bd,rgba(22,163,74,0.35));background:var(--sem-good-bg,rgba(22,163,74,0.06));">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                  <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <strong style="font-size:12px;">${escapeOcrHtml(t('azSpAdvAtkNatTitle', { cur: natName(m.nature), alt: natName(up.altNature), stat: statLbl[up.statKey] || up.statKey, before: up.curOffStat, after: up.altOffStat }))}</strong>
                    ${up.ohkoFlipCount > 0 ? `<span class="az-chip good">${escapeOcrHtml(t('azSpAdvAtkNatOhko', { n: up.ohkoFlipCount }))}</span>` : ''}
                    ${up.twohkoFlipCount > 0 ? `<span class="az-chip info">${escapeOcrHtml(t('azSpAdvAtkNat2hko', { n: up.twohkoFlipCount }))}</span>` : ''}
                  </div>
                  <button type="button" class="btn btn-primary-cta" style="height:26px;font-size:11px;flex-shrink:0;" onclick="applySpNatureAdvice(${m.slotIndex}, '${escapeOcrHtml(up.altNature)}', '${spCsv(m.sp)}')">${escapeOcrHtml(t('azSpAdvApplyNatBtn'))}</button>
                </div>
                <div class="modal-subhint" style="margin-top:4px;">${escapeOcrHtml(tradeTxt)}</div>
                <div style="display:flex;flex-direction:column;gap:3px;margin-top:6px;font-size:11.5px;">
                  ${up.gains.slice(0, 4).map(g => {
                    const befSub = (g.beforeOhkoPct > 0 && g.beforeOhkoPct < 100) ? ` (${t('azSpAdvBeforeOhkoRoll', { pct: g.beforeOhkoPct })})` : '';
                    return `<div>• <strong>${escapeOcrHtml(fmtTargetMon(g.targetId, g.spreadTag, g.simRank))}</strong> (${escapeOcrHtml(fmtOffMoveLabel(g))}): ${escapeOcrHtml(g.beforeRange)}${escapeOcrHtml(befSub)} → <strong>${escapeOcrHtml(g.afterRange)}</strong> <span class="az-chip ${g.flipKind === 'ohko' ? 'good' : 'info'}" style="font-size:10px;">${escapeOcrHtml(flipLbl(g.flipKind))}</span></div>`;
                  }).join('')}
                </div>
              </div>`);
          }
          if (oa.speedNatureTradeoff) {
            const stTr = oa.speedNatureTradeoff;
            const gainTxt = stTr.gainedSpeeds.map(fmtBenchMon).join(', ');
            const fmtLostBadge = (x) => {
              if (x.lostKind === 'ohko') {
                return x.afterOhkoPct > 0
                  ? t('azSpAdvLostOhkoToRoll', { pct: x.afterOhkoPct })
                  : t('azSpAdvLostOhkoTo2hko');
              }
              return t('azSpAdvLost2hkoToRoll');
            };
            const lostHtml = stTr.lostKos.length
              ? `<div style="display:flex;flex-direction:column;gap:3px;margin-top:3px;">
                  ${stTr.lostKos.map(x => `
                    <div>• <strong>${escapeOcrHtml(fmtTargetMon(x.targetId, x.spreadTag, x.simRank))}</strong> (${escapeOcrHtml(fmtOffMoveLabel(x))}): ${escapeOcrHtml(x.beforeRange)} → <strong>${escapeOcrHtml(x.afterRange)}</strong> <span class="az-chip ${x.lostKind === 'ohko' ? 'warn' : 'info'}" style="font-size:10px;">${escapeOcrHtml(fmtLostBadge(x))}</span></div>
                  `).join('')}
                </div>`
              : `<span style="color:var(--sem-good-fg,#16a34a);">${escapeOcrHtml(t('azSpAdvSpeNatLostZero'))}</span>`;
            offBlocks.push(`
              <div style="padding:8px 10px;border-radius:8px;border:1px solid var(--border-subtle,rgba(148,163,184,0.25));background:var(--surface-2,rgba(255,255,255,0.03));">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                  <strong style="font-size:12px;">${escapeOcrHtml(t('azSpAdvSpeNatCompare', { cur: natName(m.nature), alt: natName(stTr.altNature), before: stTr.curEffSpe, after: stTr.altEffSpe, stat: statLbl[stTr.offStatKey] || stTr.offStatKey || 'Off', offBefore: stTr.curOffStat, offAfter: stTr.altOffStat }))}</strong>
                  <button type="button" class="btn btn-outline-neutral" style="height:26px;font-size:11px;flex-shrink:0;" onclick="applySpNatureAdvice(${m.slotIndex}, '${escapeOcrHtml(stTr.altNature)}', '${spCsv(m.sp)}')">${escapeOcrHtml(t('azSpAdvApplyNatBtn'))}</button>
                </div>
                <div style="font-size:11.5px;margin-top:5px;display:flex;flex-direction:column;gap:4px;">
                  <div><strong>${escapeOcrHtml(t('azSpAdvSpeNatGain'))}:</strong> ${escapeOcrHtml(gainTxt)}</div>
                  <div><strong>${escapeOcrHtml(t('azSpAdvSpeNatLost'))}:</strong> ${stTr.lostKos.length ? '' : lostHtml}</div>
                  ${stTr.lostKos.length ? lostHtml : ''}
                </div>
              </div>`);
          }
          if (oa.offenseSpFlips && oa.offenseSpFlips.length) {
            const shownOffFlips = oa.offenseSpFlips.slice(0, 6);
            offBlocks.push(`
              <div style="display:flex;flex-direction:column;gap:6px;">
                <div style="font-size:11.5px;font-weight:700;opacity:0.9;">${escapeOcrHtml(t('azSpAdvOffSpTitle'))}</div>
                <div class="az-sp-card-grid ${getSpGridColsCls(shownOffFlips.length)}">
                  ${shownOffFlips.map(fl => {
                    const tag = t('azSpAdvOffSpTag', { stat: statLbl[fl.statKey] || fl.statKey, n: fl.deltaSp, total: fl.newOffSp });
                    const kindLbl = fl.flipKind === 'ohko' ? t('azSpAdvFlipOhko') : t('azSpAdvFlip2hko');
                    const monName = fmtMonNameOnly(fl.targetId);
                    const mvText = fmtOffMoveLabel(fl);
                    const subTag = fl.spreadTag ? `(${fl.spreadTag})` : (fl.simRank ? `#${fl.simRank}` : '');
                    const spStr = fmtSp(fl.suggestedSp);
                    return `
                      <div class="az-sp-card is-action is-offense">
                        <div class="az-sp-card-top">
                          ${renderSpCardSprite(fl.targetId)}
                          <div class="az-sp-card-meta">
                            <div class="az-sp-card-head-row">
                              <span class="az-sp-card-name" title="${escapeOcrHtml(monName)}">${escapeOcrHtml(monName)}${subTag ? ` <span class="az-sp-card-rank">${escapeOcrHtml(subTag)}</span>` : ''}</span>
                              <span class="az-chip good az-sp-card-badge">${escapeOcrHtml(tag)}</span>
                            </div>
                            <div class="az-sp-card-move" title="${escapeOcrHtml(mvText)}">${escapeOcrHtml(mvText)}</div>
                          </div>
                        </div>
                        <div class="az-sp-card-dmg">
                          <div class="az-sp-card-dmg-before">${escapeOcrHtml(fl.beforeRange)} ${renderSpTargetItemBadge(fl.targetItemId, fl.targetItemPct)}</div>
                          <div class="az-sp-card-dmg-after is-good">→ ${escapeOcrHtml(fl.afterRange)} · ${escapeOcrHtml(kindLbl)}</div>
                        </div>
                        <div class="az-sp-card-foot">
                          <span class="az-sp-card-sp az-stat-mono" title="${escapeOcrHtml(spStr)}">${escapeOcrHtml(spStr)}</span>
                          <button type="button" class="btn btn-outline-neutral az-sp-card-apply" title="${escapeOcrHtml(t('azSpAdvApplyBtn'))}" onclick="applySpNatureAdvice(${m.slotIndex}, '${escapeOcrHtml(m.nature)}', '${spCsv(fl.suggestedSp)}')">${escapeOcrHtml(t('azSpAdvCardApplyShort'))}</button>
                        </div>
                      </div>`;
                  }).join('')}
                </div>
              </div>`);
          }
          if (oa.securedOhkos && oa.securedOhkos.length) {
            const shownSec = oa.securedOhkos.slice(0, 6);
            offBlocks.push(`
              <div>
                <div class="modal-subhint" style="margin-bottom:6px;">${escapeOcrHtml(t('azSpAdvSecuredOhko'))}</div>
                <div class="az-sp-card-grid is-compact ${getSpGridColsCls(shownSec.length)}">
                  ${shownSec.map(x => {
                    const monName = fmtMonNameOnly(x.targetId);
                    const mvText = fmtMoveName(x.moveId, x.moveName);
                    const rangeTxt = x.maxPct ? `${x.minPct}~${x.maxPct}%` : `${x.minPct}%~`;
                    return `
                      <div class="az-sp-card is-target is-good-tone">
                        <div class="az-sp-card-top">
                          ${renderSpCardSprite(x.targetId, true)}
                          <div class="az-sp-card-meta">
                            <div class="az-sp-card-head-row">
                              <span class="az-sp-card-name" title="${escapeOcrHtml(monName)}">${escapeOcrHtml(monName)}${x.spreadTag ? ` <span class="az-sp-card-rank">${escapeOcrHtml(fmtSpreadTagLoc(x.spreadTag))}</span>` : ''}</span>
                              <span class="az-chip good az-sp-card-badge">${escapeOcrHtml(t('azSpAdvSecuredOhkoTag'))}</span>
                            </div>
                            <div class="az-sp-card-move" title="${escapeOcrHtml(mvText)}">${escapeOcrHtml(mvText)}</div>
                          </div>
                        </div>
                        <div class="az-sp-card-stat">
                          <span class="az-stat-mono az-sp-card-pct is-good">${escapeOcrHtml(rangeTxt)}</span>
                          ${renderSpTargetItemBadge(x.targetItemId, x.targetItemPct)}
                        </div>
                      </div>`;
                  }).join('')}
                </div>
              </div>`);
          }
          if (oa.lastRespectsTargets && oa.lastRespectsTargets.length) {
            const shownLr = oa.lastRespectsTargets.slice(0, 9);
            offBlocks.push(`
              <div id="azSpLrSection">
                <div class="modal-subhint" style="margin-bottom:6px;">${escapeOcrHtml(t('azSpAdvLrTitle'))}</div>
                <div class="az-sp-card-grid is-compact ${getSpGridColsCls(shownLr.length)}">
                  ${shownLr.map(x => {
                    const monName = fmtMonNameOnly(x.targetId);
                    const badgeCls = x.minOhkoFainted <= 1 ? 'good' : (x.minOhkoFainted === 2 ? 'info' : 'caution');
                    const badgeTxt = t('azSpAdvLrBadge', { bp: x.minOhkoBp, ko: x.minOhkoFainted });
                    const mvText = `${fmtMoveName(x.moveId, x.moveName)} · ${t('azSpAdvSecuredOhkoTag')}`;
                    const prevTxt = x.prevStack
                      ? (x.prevStack.ohkoPct > 0
                        ? t('azSpAdvLrPrevRoll', { bp: x.prevStack.bp, pct: x.prevStack.ohkoPct })
                        : t('azSpAdvLrPrevRange', { bp: x.prevStack.bp, min: x.prevStack.minPct, max: x.prevStack.maxPct }))
                      : '';
                    return `
                      <div class="az-sp-card is-target ${x.minOhkoFainted <= 1 ? 'is-good-tone' : ''}">
                        <div class="az-sp-card-top">
                          ${renderSpCardSprite(x.targetId, true)}
                          <div class="az-sp-card-meta">
                            <div class="az-sp-card-head-row">
                              <span class="az-sp-card-name" title="${escapeOcrHtml(monName)}">${escapeOcrHtml(monName)}${x.spreadTag ? ` <span class="az-sp-card-rank">${escapeOcrHtml(fmtSpreadTagLoc(x.spreadTag))}</span>` : ''}</span>
                              <span class="az-chip ${badgeCls} az-sp-card-badge">${escapeOcrHtml(badgeTxt)}</span>
                            </div>
                            <div class="az-sp-card-move" title="${escapeOcrHtml(mvText)}">${escapeOcrHtml(mvText)}</div>
                          </div>
                        </div>
                        <div class="az-sp-card-stat">
                          <span class="az-stat-mono az-sp-card-pct is-good">${x.minPct}~${x.maxPct}%</span>
                          ${prevTxt ? `<span class="az-sp-card-subpct">${escapeOcrHtml(prevTxt)}</span>` : ''}
                        </div>
                      </div>`;
                  }).join('')}
                </div>
              </div>`);
          }
          if (oa.rollOhkos && oa.rollOhkos.length) {
            const shownRoll = oa.rollOhkos.slice(0, 6);
            offBlocks.push(`
              <div>
                <div class="modal-subhint" style="margin-bottom:6px;">${escapeOcrHtml(t('azSpAdvRollOhko'))}</div>
                <div class="az-sp-card-grid is-compact ${getSpGridColsCls(shownRoll.length)}">
                  ${shownRoll.map(x => {
                    const monName = fmtMonNameOnly(x.targetId);
                    const mvText = fmtMoveName(x.moveId, x.moveName);
                    return `
                      <div class="az-sp-card is-target is-warn-tone">
                        <div class="az-sp-card-top">
                          ${renderSpCardSprite(x.targetId, true)}
                          <div class="az-sp-card-meta">
                            <div class="az-sp-card-head-row">
                              <span class="az-sp-card-name" title="${escapeOcrHtml(monName)}">${escapeOcrHtml(monName)}${x.spreadTag ? ` <span class="az-sp-card-rank">${escapeOcrHtml(fmtSpreadTagLoc(x.spreadTag))}</span>` : ''}</span>
                              <span class="az-chip caution az-sp-card-badge">${escapeOcrHtml(t('azSpAdvRollOhkoShort', { pct: x.ohkoPct }))}</span>
                            </div>
                            <div class="az-sp-card-move" title="${escapeOcrHtml(mvText)}">${escapeOcrHtml(mvText)}</div>
                          </div>
                        </div>
                        <div class="az-sp-card-stat">
                          <span class="az-stat-mono az-sp-card-pct is-warn">${x.minPct}~${x.maxPct}%</span>
                          ${renderSpTargetItemBadge(x.targetItemId, x.targetItemPct)}
                        </div>
                      </div>`;
                  }).join('')}
                </div>
              </div>`);
          }
          if (oa.commanderOffense && ((oa.commanderOffense.securedOhkos && oa.commanderOffense.securedOhkos.length) || (oa.commanderOffense.rollOhkos && oa.commanderOffense.rollOhkos.length))) {
            const cmdSec = (oa.commanderOffense.securedOhkos || []).slice(0, 6);
            const cmdRoll = (oa.commanderOffense.rollOhkos || []).slice(0, 6);
            if (cmdSec.length) {
              offBlocks.push(`
                <div style="margin-top:4px;padding-top:8px;border-top:1px solid var(--border-hairline);">
                  <div class="modal-subhint" style="margin-bottom:6px;display:flex;align-items:center;gap:6px;"><span class="az-chip good">${escapeOcrHtml(t('azCmdShortTag'))}</span><span>${escapeOcrHtml(t('azSpAdvCmdOffTitle'))}</span></div>
                  <div class="az-sp-card-grid is-compact ${getSpGridColsCls(cmdSec.length)}">
                    ${cmdSec.map(x => {
                      const monName = fmtMonNameOnly(x.targetId);
                      const mvText = fmtMoveName(x.moveId, x.moveName);
                      const rangeTxt = x.maxPct ? `${x.minPct}~${x.maxPct}%` : `${x.minPct}%~`;
                      return `
                        <div class="az-sp-card is-target is-good-tone">
                          <div class="az-sp-card-top">
                            ${renderSpCardSprite(x.targetId, true)}
                            <div class="az-sp-card-meta">
                              <div class="az-sp-card-head-row">
                                <span class="az-sp-card-name" title="${escapeOcrHtml(monName)}">${escapeOcrHtml(monName)}${x.spreadTag ? ` <span class="az-sp-card-rank">${escapeOcrHtml(fmtSpreadTagLoc(x.spreadTag))}</span>` : ''}</span>
                                <span class="az-chip good az-sp-card-badge">${escapeOcrHtml(t('azSpAdvSecuredOhkoTag'))}</span>
                              </div>
                              <div class="az-sp-card-move" title="${escapeOcrHtml(mvText)}">${escapeOcrHtml(mvText)}</div>
                            </div>
                          </div>
                          <div class="az-sp-card-stat">
                            <span class="az-stat-mono az-sp-card-pct is-good">${escapeOcrHtml(rangeTxt)}</span>
                            ${renderSpTargetItemBadge(x.targetItemId, x.targetItemPct)}
                          </div>
                        </div>`;
                    }).join('')}
                  </div>
                </div>`);
            }
            if (cmdRoll.length) {
              offBlocks.push(`
                <div>
                  <div class="modal-subhint" style="margin-bottom:6px;display:flex;align-items:center;gap:6px;"><span class="az-chip info">${escapeOcrHtml(t('azCmdShortTag'))}</span><span>${escapeOcrHtml(t('azSpAdvCmdRollTitle'))}</span></div>
                  <div class="az-sp-card-grid is-compact ${getSpGridColsCls(cmdRoll.length)}">
                    ${cmdRoll.map(x => {
                      const monName = fmtMonNameOnly(x.targetId);
                      const mvText = fmtMoveName(x.moveId, x.moveName);
                      return `
                        <div class="az-sp-card is-target is-warn-tone">
                          <div class="az-sp-card-top">
                            ${renderSpCardSprite(x.targetId, true)}
                            <div class="az-sp-card-meta">
                              <div class="az-sp-card-head-row">
                                <span class="az-sp-card-name" title="${escapeOcrHtml(monName)}">${escapeOcrHtml(monName)}${x.spreadTag ? ` <span class="az-sp-card-rank">${escapeOcrHtml(fmtSpreadTagLoc(x.spreadTag))}</span>` : ''}</span>
                                <span class="az-chip caution az-sp-card-badge">${escapeOcrHtml(t('azSpAdvRollOhkoShort', { pct: x.ohkoPct }))}</span>
                              </div>
                              <div class="az-sp-card-move" title="${escapeOcrHtml(mvText)}">${escapeOcrHtml(mvText)}</div>
                            </div>
                          </div>
                          <div class="az-sp-card-stat">
                            <span class="az-stat-mono az-sp-card-pct is-warn">${x.minPct}~${x.maxPct}%</span>
                            ${renderSpTargetItemBadge(x.targetItemId, x.targetItemPct)}
                          </div>
                        </div>`;
                    }).join('')}
                  </div>
                </div>`);
            }
          }
          const offenseCard = oa.primaryOffKey ? `
            <div class="az-fm-detail-card">
              <div class="az-subsec-head" style="justify-content:space-between;gap:6px;flex-wrap:wrap;">
                <span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azSpAdvSecOffense', { mode: bulkModeLbl }))}</span>
                <span style="display:flex;gap:4px;flex-wrap:wrap;">
                  ${oa.hasAdaptability ? `<span class="az-chip info" id="azSpAdaptBadge">${escapeOcrHtml(t('azSpAdvAdaptabilityTag'))}</span>` : ''}
                  ${oa.hasSpecialOrder ? `<span class="az-chip good">${escapeOcrHtml(t('azSpAdvTag_specialorder'))}</span>` : ''}
                  ${oa.hasToxicBoost2x ? `<span class="az-chip good">${escapeOcrHtml(t('azSpAdvTag_toxicboost'))}</span>` : ''}
                </span>
              </div>
              <div style="display:flex;flex-direction:column;gap:8px;margin-top:6px;">
                ${offBlocks.join('') || `<div class="modal-subhint">✓ ${escapeOcrHtml(t('azSpAdvOffNone'))}</div>`}
              </div>
            </div>` : '';

          const boSeed = m.bulkOptSeed;
          const optSeedBulkTxt = boSeed ? `${boSeed.optBulk[0]} HP / ${boSeed.optBulk[1]} Def / ${boSeed.optBulk[2]} SpD` : '';
          const bulkSeedSubHtml = (m.seedBoost && boSeed && boSeed.bulkBudget >= 6) ? `
            <div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border-hairline);">
              <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
                <span class="az-chip info">${escapeOcrHtml(t('azSpAdvBulkSeedLabel'))}</span>
              </div>
              ${(boSeed.gainPct >= 0.8 && curBulkTxt !== optSeedBulkTxt) ? `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                  <div style="font-size:12px;">${escapeOcrHtml(t('azSpAdvBulkGain', { budget: boSeed.bulkBudget, cur: curBulkTxt, opt: optSeedBulkTxt, gain: boSeed.gainPct, cp: boSeed.curPhysBulk.toLocaleString(), op: boSeed.optPhysBulk.toLocaleString(), cs: boSeed.curSpecBulk.toLocaleString(), os: boSeed.optSpecBulk.toLocaleString() }))}</div>
                  <button type="button" class="btn btn-outline-neutral" style="height:26px;font-size:11px;flex-shrink:0;" onclick="applySpNatureAdvice(${m.slotIndex}, '${escapeOcrHtml(m.nature)}', '${spCsv(boSeed.optSp)}')">${escapeOcrHtml(t('azSpAdvApplyBtn'))}</button>
                </div>` : `
                <div class="modal-subhint">✓ ${escapeOcrHtml(t('azSpAdvBulkOk', { cur: curBulkTxt, gain: boSeed.gainPct }))} (${boSeed.curPhysBulk.toLocaleString()} / ${boSeed.curSpecBulk.toLocaleString()})</div>`}
            </div>` : '';

          const boCmd = m.bulkOptCommander;
          const optCmdBulkTxt = boCmd ? `${boCmd.optBulk[0]} HP / ${boCmd.optBulk[1]} Def / ${boCmd.optBulk[2]} SpD` : '';
          const bulkCmdSubHtml = (m.commanderBoost && boCmd && boCmd.bulkBudget >= 6) ? `
            <div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border-hairline);">
              <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
                <span class="az-chip good">${escapeOcrHtml(t('azSpAdvBulkCmdLabel'))}</span>
              </div>
              ${(boCmd.gainPct >= 0.8 && curBulkTxt !== optCmdBulkTxt) ? `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
                  <div style="font-size:12px;">${escapeOcrHtml(t('azSpAdvBulkGain', { budget: boCmd.bulkBudget, cur: curBulkTxt, opt: optCmdBulkTxt, gain: boCmd.gainPct, cp: boCmd.curPhysBulk.toLocaleString(), op: boCmd.optPhysBulk.toLocaleString(), cs: boCmd.curSpecBulk.toLocaleString(), os: boCmd.optSpecBulk.toLocaleString() }))}</div>
                  <button type="button" class="btn btn-outline-neutral" style="height:26px;font-size:11px;flex-shrink:0;" onclick="applySpNatureAdvice(${m.slotIndex}, '${escapeOcrHtml(m.nature)}', '${spCsv(boCmd.optSp)}')">${escapeOcrHtml(t('azSpAdvApplyBtn'))}</button>
                </div>` : `
                <div class="modal-subhint">✓ ${escapeOcrHtml(t('azSpAdvBulkOk', { cur: curBulkTxt, gain: boCmd.gainPct }))} (${boCmd.curPhysBulk.toLocaleString()} / ${boCmd.curSpecBulk.toLocaleString()})</div>`}
            </div>` : '';

          const bulkCard = bo.bulkBudget >= 6 ? `
            <div class="az-fm-detail-card">
              <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azSpAdvSecBulk'))}</span></div>
              ${(bo.gainPct >= 0.8 && curBulkTxt !== optBulkTxt) ? `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:6px;">
                  <div>
                    <div style="font-size:12px;">${escapeOcrHtml(t('azSpAdvBulkGain', { budget: bo.bulkBudget, cur: curBulkTxt, opt: optBulkTxt, gain: bo.gainPct, cp: bo.curPhysBulk.toLocaleString(), op: bo.optPhysBulk.toLocaleString(), cs: bo.curSpecBulk.toLocaleString(), os: bo.optSpecBulk.toLocaleString() }))}</div>
                  </div>
                  <button type="button" class="btn btn-outline-neutral" style="height:26px;font-size:11px;flex-shrink:0;" onclick="applySpNatureAdvice(${m.slotIndex}, '${escapeOcrHtml(m.nature)}', '${spCsv(bo.optSp)}')">${escapeOcrHtml(t('azSpAdvApplyBtn'))}</button>
                </div>` : `
                <div class="modal-subhint" style="margin-top:4px;">✓ ${escapeOcrHtml(t('azSpAdvBulkOk', { cur: curBulkTxt, gain: bo.gainPct }))}</div>`}
              ${bulkSeedSubHtml}
              ${bulkCmdSubHtml}
            </div>` : '';

          const speedLines = [];
          if (sa.justBelow.length) speedLines.push(`<div><strong>${escapeOcrHtml(t('azSpAdvSpeBeat'))}:</strong> ${escapeOcrHtml(sa.justBelow.map(fmtBenchMon).join(', '))}</div>`);
          if (sa.twJustBelow.length) speedLines.push(`<div><strong>${escapeOcrHtml(t('azSpAdvSpeTwBeat'))}:</strong> ${escapeOcrHtml(sa.twJustBelow.map(fmtBenchMon).join(', '))}</div>`);
          if (sa.cmdJustBelow && sa.cmdJustBelow.length) speedLines.push(`<div><strong>${escapeOcrHtml(t('azSpAdvSpeCmdBeat'))}:</strong> ${escapeOcrHtml(sa.cmdJustBelow.map(fmtBenchMon).join(', '))}</div>`);
          if (sa.ties.length) {
            const tieSuffix = sa.isMinSpeIntent
              ? ` (${t('azSpAdvSpeTieTr')})`
              : (sa.curSpeSp >= 32 ? ` (${t('azSpAdvSpeTieMax')})` : '');
            speedLines.push(`<div><strong>${escapeOcrHtml(t('azSpAdvSpeTie'))}:</strong> ${escapeOcrHtml(sa.ties.map(fmtBenchMon).join(', '))}${escapeOcrHtml(tieSuffix)}</div>`);
          }
          if (sa.cmdTies && sa.cmdTies.length) {
            speedLines.push(`<div><strong>${escapeOcrHtml(t('azSpAdvSpeCmdTie'))}:</strong> ${escapeOcrHtml(sa.cmdTies.map(fmtBenchMon).join(', '))}</div>`);
          }
          if (sa.deadzoneSp >= 2) speedLines.push(`<div class="az-chip info" style="width:fit-content;">${escapeOcrHtml(t('azSpAdvSpeDeadzone', { n: sa.deadzoneSp }))}</div>`);
          if (sa.reachableUp.length) {
            const upTxt = sa.reachableUp.map(u => `${fmtBenchMon(u)} → Spe ${u.needSp} (+${u.deltaSp}, S ${u.newSpe})`).join(' · ');
            speedLines.push(`<div><strong>${escapeOcrHtml(t('azSpAdvSpeUp'))}:</strong> ${escapeOcrHtml(upTxt)}</div>`);
          }
          if (sa.twReachable.length) {
            const twTxt = sa.twReachable.map(u => `${fmtBenchMon(u)} → Spe ${u.needSp} (+${u.deltaSp}, TW ${u.newTwSpe})`).join(' · ');
            speedLines.push(`<div><strong>${escapeOcrHtml(t('azSpAdvSpeTwUp'))}:</strong> ${escapeOcrHtml(twTxt)}</div>`);
          }
          if (sa.cmdReachable && sa.cmdReachable.length) {
            const cmdTxt = sa.cmdReachable.map(u => `${fmtBenchMon(u)} → Spe ${u.needSp} (+${u.deltaSp}, +2 S ${u.newCmdSpe})`).join(' · ');
            speedLines.push(`<div><strong>${escapeOcrHtml(t('azSpAdvSpeCmdUp'))}:</strong> ${escapeOcrHtml(cmdTxt)}</div>`);
          }
          const trNoteHtml = sa.trNatureNote ? `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:8px;padding:8px 10px;border-radius:8px;border:1px solid var(--sem-info-bd,rgba(29,101,193,0.28));background:var(--sem-info-bg,rgba(29,101,193,0.08));">
              <div style="font-size:12px;">
                <strong>${escapeOcrHtml(t('azSpAdvTrNatSuggest', { cur: natName(m.nature), curSpe: sa.trNatureNote.curSpe, alt: natName(sa.trNatureNote.altNature), altSpe: sa.trNatureNote.altSpe }))}</strong>
              </div>
              <button type="button" class="btn btn-primary-cta" style="height:26px;font-size:11px;flex-shrink:0;" onclick="applySpNatureAdvice(${m.slotIndex}, '${escapeOcrHtml(sa.trNatureNote.altNature)}', '${spCsv(m.sp)}')">${escapeOcrHtml(t('azSpAdvApplyNatBtn'))}</button>
            </div>` : '';

          const speModeBadge = sa.commanderSpe
            ? t('azSpAdvSpeModeCommander', { spe: sa.commanderSpe })
            : (sa.speedMode === 'scarf'
              ? t('azSpAdvSpeModeScarf', { spe: sa.effSpe })
              : (sa.speedMode === 'quickfeet'
                ? t('azSpAdvSpeModeQuickFeet', { spe: sa.effSpe })
                : (sa.speedMode === 'slowstart'
                  ? t('azSpAdvSpeModeSlowStart', { spe: sa.effSpe })
                  : (sa.speedMode === 'weather2x'
                    ? t('azSpAdvSpeModeWeather', { spe: sa.effSpe })
                    : (isSingles ? `+1 ${sa.plusOneSpe}` : `TW ${sa.twSpe}`)))));

          const speedCard = `
            <div class="az-fm-detail-card">
              <div class="az-subsec-head">
                <span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azSpAdvSecSpeed'))}</span>
                <span class="az-stat-mono" style="font-size:11.5px;font-weight:700;">S ${sa.curSpe} (${escapeOcrHtml(speModeBadge)})</span>
              </div>
              <div style="display:flex;flex-direction:column;gap:4px;font-size:12px;margin-top:6px;">
                ${speedLines.join('') || `<div class="modal-subhint">S ${sa.curSpe}</div>`}
              </div>
              ${trNoteHtml}
            </div>`;

          const survRawCard = m.itemId === 'focussash'
            ? `<div class="az-fm-detail-card"><div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azSpAdvSecSurv'))}</span></div><div class="modal-subhint" style="margin-top:4px;">${escapeOcrHtml(t('azSpAdvSashNote'))}</div></div>`
            : (m.flipsRaw.length
              ? renderFlipList(m.flipsRaw, t('azSpAdvSecSurv'))
              : `<div class="az-fm-detail-card"><div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azSpAdvSecSurv'))}</span></div><div class="modal-subhint" style="margin-top:4px;">✓ ${escapeOcrHtml(t('azSpAdvNoFlips'))}</div></div>`);

          const survIntimCard = (m.isIntimidate && m.flipsIntim.length)
            ? renderFlipList(m.flipsIntim, t('azSpAdvSecSurvIntim'))
            : '';

          const survSeedSavedCard = (m.seedBoost && m.seedSavedBenchmarks && m.seedSavedBenchmarks.length) ? `
            <div class="az-fm-detail-card">
              <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azSpAdvSecSurvSeedSaved'))}</span></div>
              <div class="az-sp-card-grid is-compact ${getSpGridColsCls(m.seedSavedBenchmarks.length)}" style="margin-top:8px;">
                ${m.seedSavedBenchmarks.map(r => {
                  const monName = fmtMonNameOnly(r.speciesId);
                  const mvText = fmtMoveWithTag(r.moveId, r.tag, r.moveId, r.atkSpreadTag || '');
                  return `
                    <div class="az-sp-card is-target is-good-tone">
                      <div class="az-sp-card-top">
                        ${renderSpCardSprite(r.speciesId, true)}
                        <div class="az-sp-card-meta">
                          <div class="az-sp-card-head-row">
                            <span class="az-sp-card-name" title="${escapeOcrHtml(monName)}">${escapeOcrHtml(monName)}${r.simRank ? ` <span class="az-sp-card-rank">#${r.simRank}</span>` : ''}</span>
                            <span class="az-chip good az-sp-card-badge">${escapeOcrHtml(t('azSeedShortTag'))}</span>
                          </div>
                          <div class="az-sp-card-move" title="${escapeOcrHtml(mvText)}">${escapeOcrHtml(mvText)}</div>
                        </div>
                      </div>
                      <div class="az-sp-card-stat">
                        <span class="az-stat-mono az-sp-card-pct is-good">${r.minPct}~${r.maxPct}%</span>
                        <span class="az-sp-card-subpct">${escapeOcrHtml(t('azSpAdvSeedSavedDetail', { rmin: r.rawMinPct, rmax: r.rawMaxPct, rohko: r.rawOhkoPct, smin: r.minPct, smax: r.maxPct }))}</span>
                      </div>
                    </div>`;
                }).join('')}
              </div>
            </div>` : '';

          const survSeedCard = (m.seedBoost && m.flipsSeed && m.flipsSeed.length)
            ? renderFlipList(m.flipsSeed, t('azSpAdvSecSurvSeed'))
            : '';

          const survCmdSavedCard = (m.commanderBoost && m.commanderSavedBenchmarks && m.commanderSavedBenchmarks.length) ? `
            <div class="az-fm-detail-card">
              <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azSpAdvSecSurvCmdSaved'))}</span></div>
              <div class="az-sp-card-grid is-compact ${getSpGridColsCls(m.commanderSavedBenchmarks.length)}" style="margin-top:8px;">
                ${m.commanderSavedBenchmarks.map(r => {
                  const monName = fmtMonNameOnly(r.speciesId);
                  const mvText = fmtMoveWithTag(r.moveId, r.tag, r.moveId, r.atkSpreadTag || '');
                  return `
                    <div class="az-sp-card is-target is-good-tone">
                      <div class="az-sp-card-top">
                        ${renderSpCardSprite(r.speciesId, true)}
                        <div class="az-sp-card-meta">
                          <div class="az-sp-card-head-row">
                            <span class="az-sp-card-name" title="${escapeOcrHtml(monName)}">${escapeOcrHtml(monName)}${r.simRank ? ` <span class="az-sp-card-rank">#${r.simRank}</span>` : ''}</span>
                            <span class="az-chip good az-sp-card-badge">${escapeOcrHtml(t('azCmdShortTag'))}</span>
                          </div>
                          <div class="az-sp-card-move" title="${escapeOcrHtml(mvText)}">${escapeOcrHtml(mvText)}${r.spreadSingleApplied ? ` <span class="az-chip caution" style="font-size:9.5px;padding:0 4px;">${escapeOcrHtml(t('azSpAdvSpreadSingleChip'))}</span>` : ''}</div>
                        </div>
                      </div>
                      <div class="az-sp-card-stat">
                        <span class="az-stat-mono az-sp-card-pct is-good">${r.minPct}~${r.maxPct}%</span>
                        <span class="az-sp-card-subpct">${escapeOcrHtml(t('azSpAdvCmdSavedDetail', { rmin: r.rawMinPct, rmax: r.rawMaxPct, rohko: r.rawOhkoPct, smin: r.minPct, smax: r.maxPct }))}</span>
                      </div>
                    </div>`;
                }).join('')}
              </div>
            </div>` : '';

          const survCmdCard = (m.commanderBoost && m.flipsCommander && m.flipsCommander.length)
            ? renderFlipList(m.flipsCommander, t('azSpAdvSecSurvCmd'))
            : '';

          const close2hkoCard = m.close2hko.length ? `
            <div class="az-fm-detail-card">
              <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azSpAdvClose2hko'))}</span></div>
              <div class="az-sp-card-grid is-compact ${getSpGridColsCls(m.close2hko.length)}" style="margin-top:8px;">
                ${m.close2hko.map(r => {
                  const monName = fmtMonNameOnly(r.speciesId);
                  const mvText = fmtMoveWithTag(r.moveId, r.tag, r.moveId, r.atkSpreadTag || '');
                  const seedSub = (r.seedMaxPct != null)
                    ? ` · ${t('azSeedShortTag')}: ${r.seedMinPct}~${r.seedMaxPct}%`
                    : '';
                  const cmdSub = (r.cmdMaxPct != null)
                    ? ` · ${t('azCmdShortTag')}: ${r.cmdMinPct}~${r.cmdMaxPct}%`
                    : '';
                  return `
                    <div class="az-sp-card is-target is-good-tone">
                      <div class="az-sp-card-top">
                        ${renderSpCardSprite(r.speciesId, true)}
                        <div class="az-sp-card-meta">
                          <div class="az-sp-card-head-row">
                            <span class="az-sp-card-name" title="${escapeOcrHtml(monName)}">${escapeOcrHtml(monName)}${r.simRank ? ` <span class="az-sp-card-rank">#${r.simRank}</span>` : ''}</span>
                            <span class="az-chip good az-sp-card-badge">${escapeOcrHtml(t('azSpAdvSurviveSafeTag'))}</span>
                          </div>
                          <div class="az-sp-card-move" title="${escapeOcrHtml(mvText)}">${escapeOcrHtml(mvText)}</div>
                        </div>
                      </div>
                      <div class="az-sp-card-stat">
                        <span class="az-stat-mono az-sp-card-pct is-good">${r.minPct}~${r.maxPct}%</span>
                        <span class="az-sp-card-subpct">${escapeOcrHtml(t('azSpAdvSurviveMaxTag', { max: r.maxPct }) + seedSub + cmdSub)}</span>
                      </div>
                    </div>`;
                }).join('')}
              </div>
            </div>` : '';

          const ri = m.rankedHeldItems;
          const rankedItemCard = (ri && Array.isArray(ri.items) && ri.items.length) ? (() => {
            const curItemEntry = m.itemId && D.items ? D.items[m.itemId] : null;
            const curItemName = curItemEntry ? azPick(curItemEntry) : (m.itemEntry ? azPick(m.itemEntry) : '');
            const curRankLabel = !m.itemId
              ? t('azSpAdvCurItemNone')
              : (ri.currentRank
                ? t('azSpAdvCurItemRanked', { item: curItemName, rank: ri.currentRank })
                : t('azSpAdvCurItemOffMeta', { item: curItemName }));
            const curRankCls = !m.itemId ? 'warn' : (ri.currentRank ? 'good' : 'info');
            return `
              <div class="az-fm-detail-card">
                <div class="az-subsec-head" style="justify-content:space-between;gap:6px;flex-wrap:wrap;">
                  <span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azSpAdvSecRankedItems'))}</span>
                  <span class="az-chip ${curRankCls}">${escapeOcrHtml(curRankLabel)}</span>
                </div>
                <div class="az-pair-tags" style="margin-top:6px;">
                  ${renderAzRankedItemPills(ri, { limit: 5, pickedItemId: m.itemId, slotIndex: m.slotIndex })}
                </div>
              </div>`;
          })() : '';

          const rp = m.rankedProfile;
          const rankedProfileCard = (rp && (rp.topMoves.length || rp.topPartners.length || rp.topAbilities.length))
            ? `<div class="az-fm-detail-card ed-ranked-ref-card-sp">
                 <div class="az-subsec-head" style="justify-content:space-between;gap:6px;flex-wrap:wrap;">
                   <span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('edRankedRefTitle'))}${rp.rank ? ` · #${rp.rank}` : ''}</span>
                   ${rp.url ? `<a class="btn btn-outline-neutral" style="height:24px;font-size:11px;padding:0 8px;display:inline-flex;align-items:center;text-decoration:none;" href="${escapeOcrHtml(rp.url)}" target="_blank" rel="noopener noreferrer">${escapeOcrHtml(t('azMetaRankedSourceLink'))}</a>` : ''}
                 </div>
                 ${buildEntryRankedRefInnerHtml(rp, {
                   mode: 'spAdv',
                   slotIndex: m.slotIndex,
                   currentBaseAbilId: m.baseAbilId || m.shownAbilId,
                   shownAbilId: m.shownAbilId,
                   currentNature: m.nature,
                   currentMoveIds: (m.moves || []).map(mv => mv && mv.id).filter(Boolean)
                 })}
               </div>`
            : '';

          const mdNotesHtml = (Array.isArray(m.mdNotes) && m.mdNotes.length) ? `
            <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:6px;">
              ${m.mdNotes.map(n => {
                const txt = t(`azMdNote_${n.kind}`, { stat: statLbl[n.orderUpStat] || n.orderUpStat || 'Atk' });
                return `<span class="az-chip ${n.tone || 'info'}" style="font-size:10.5px;">${escapeOcrHtml(txt)}</span>`;
              }).join('')}
            </div>` : '';

          return `
            <div class="az-fm-detail-card">
              <div class="az-fm-detail-head">
                <div class="az-fm-detail-title">
                  <img src="${getSpriteUrl(m.activeSp.sprite)}" onerror="onSpriteError(this,'${m.activeSp.sprite}','${m.baseSp.sprite}',${m.activeSp.num})" style="width:32px;height:32px;object-fit:contain;" alt="" />
                  <span>#${m.slotIndex + 1} ${escapeOcrHtml(azPick(m.activeSp))}</span>
                  <span class="az-chip">${escapeOcrHtml(natName(m.nature))}</span>
                  <span class="az-stat-mono" style="font-size:11px;opacity:0.85;">${m.spSum}/66 SP</span>
                </div>
                <button type="button" class="btn btn-outline-neutral" style="height:26px;font-size:11px;" onclick="closeAzFolderModal({immediate:true}); openSlotEditor(${m.slotIndex});">${escapeOcrHtml(t('btnEdit'))}</button>
              </div>
              <div class="az-stat-mono" style="font-size:11.5px;margin-top:6px;display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
                <span>HP <strong>${rs.hp}</strong></span>
                <span>Atk <strong>${escapeOcrHtml(atkDisp)}</strong>${m.commanderBoost ? ` <span class="az-chip good" style="font-size:10px;padding:0 5px;">${escapeOcrHtml(t('azSpAdvCmdStatNote', { val: rs.atk * 2 }))}</span>` : ''}</span>
                <span>Def <strong>${rs.def}</strong>${m.seedBoost && m.seedBoost.boostStat === 'def' ? ` <span class="az-chip info" style="font-size:10px;padding:0 5px;">${escapeOcrHtml(t('azSpAdvSeedStatNote', { val: Math.floor(rs.def * 1.5) }))}</span>` : ''}${m.commanderBoost ? ` <span class="az-chip good" style="font-size:10px;padding:0 5px;">${escapeOcrHtml(t('azSpAdvCmdStatNote', { val: rs.def * 2 }))}</span>` : ''}</span>
                <span>SpA <strong>${rs.spa}</strong>${m.shownAbilId === 'specialorder' ? ` <span class="az-chip good" style="font-size:10px;padding:0 5px;">+1: ${Math.floor(rs.spa * 1.5)}</span>` : ''}${m.commanderBoost ? ` <span class="az-chip good" style="font-size:10px;padding:0 5px;">${escapeOcrHtml(t('azSpAdvCmdStatNote', { val: rs.spa * 2 }))}</span>` : ''}</span>
                <span>SpD <strong>${rs.spd}</strong>${m.seedBoost && m.seedBoost.boostStat === 'spd' ? ` <span class="az-chip info" style="font-size:10px;padding:0 5px;">${escapeOcrHtml(t('azSpAdvSeedStatNote', { val: Math.floor(rs.spd * 1.5) }))}</span>` : ''}${m.commanderBoost ? ` <span class="az-chip good" style="font-size:10px;padding:0 5px;">${escapeOcrHtml(t('azSpAdvCmdStatNote', { val: rs.spd * 2 }))}</span>` : ''}</span>
                <span>Spe <strong>${rs.spe}</strong>${m.commanderBoost ? ` <span class="az-chip good" style="font-size:10px;padding:0 5px;">${escapeOcrHtml(t('azSpAdvCmdStatNote', { val: rs.spe * 2 }))}</span>` : ''}</span>
              </div>
              <div class="modal-subhint" style="margin-top:3px;">${escapeOcrHtml(fmtSp(m.sp))}</div>
              ${mdNotesHtml}
              ${alertBanners.join('')}
            </div>
            ${rankedItemCard}
            ${natureCard}
            ${offenseCard}
            ${bulkCard}
            ${speedCard}
            ${survRawCard}
            ${survIntimCard}
            ${survSeedSavedCard}
            ${survSeedCard}
            ${survCmdSavedCard}
            ${survCmdCard}
            ${close2hkoCard}
            ${rankedProfileCard}`;
        }
      };
    });

    return {
      subline: t('azSpAdvSubline'),
      extraBarHtml: bulkExtraBarHtml,
      items: items.filter(it => azMatchesQuery(query, it.searchStr))
    };
  }

  if (tab === 'picks') {
    const pb = fullAnalysis.pickBottlenecks;
    if (!pb || !pb.applicable) {
      return {
        subline: t('azPickTitle'),
        extraBarHtml: '',
        items: [{
          key: 'need_more',
          searchStr: '',
          html: `<div class="az-fm-item-top"><span class="az-fm-item-title">${escapeOcrHtml(t('azPickTitle'))}</span></div>`,
          renderDetail: () => renderAzPickRiskPanel(fullAnalysis)
        }]
      };
    }
    const items = [];
    pb.riskDefTypes.forEach(r => {
      const names = (r.resisters || []).map(s => azPick(s.activeSp));
      items.push({
        key: `pick_def_${r.type}`,
        searchStr: [...azTypeSearchTerms(r.type), ...names],
        html: `
          <div class="az-fm-item-top">
            <div class="az-fm-item-left">${renderAzTypePill(r.type, '', 'min-width:48px;')}<span class="az-chip warn">0 ${escapeOcrHtml(t('azColSafe'))}</span></div>
            <span class="az-stat-mono">${r.exposedCombos}/${r.totalCombos}</span>
          </div>
          <div class="az-fm-item-sub">${escapeOcrHtml(names.join(' · ') || '-')}</div>`,
        renderDetail: () => renderAzPickRiskPanel(fullAnalysis)
      });
    });
    pb.riskOffTypes.forEach(r => {
      const names = (r.carriers || []).map(s => azPick(s.activeSp));
      items.push({
        key: `pick_off_${r.type}`,
        searchStr: [...azTypeSearchTerms(r.type), ...names],
        html: `
          <div class="az-fm-item-top">
            <div class="az-fm-item-left">${renderAzTypePill(r.type, '', 'min-width:48px;')}<span class="az-chip caution">0 2×</span></div>
            <span class="az-stat-mono">${r.droppedCombos}/${r.totalCombos}</span>
          </div>
          <div class="az-fm-item-sub">${escapeOcrHtml(names.join(' · ') || '-')}</div>`,
        renderDetail: () => renderAzPickRiskPanel(fullAnalysis)
      });
    });
    if (!items.length) {
      items.push({
        key: 'pick_ok',
        searchStr: '',
        html: `<div class="az-fm-item-top"><span class="az-fm-item-title">${escapeOcrHtml(t('azPickNoRiskDef'))}</span><span class="az-chip good">OK</span></div>`,
        renderDetail: () => renderAzPickRiskPanel(fullAnalysis)
      });
    }
    return {
      subline: t('azPickSub', { count: pb.activeCount, pick: pb.pickSize, total: pb.totalCombos }),
      extraBarHtml: '',
      items: items.filter(it => azMatchesQuery(query, it.searchStr))
    };
  }

  if (tab === 'speed') {
    let pairList = analysis.leadPairs.pairs || [];
    if (azState.pairFilter === 'risky') pairList = analysis.leadPairs.riskyPairs || [];
    else if (azState.pairFilter === 'best') pairList = pairList.slice(0, 6);

    const extraBarHtml = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <span class="modal-subhint">${escapeOcrHtml(t(isSingles ? 'azPairsTitleSingles' : 'azPairsTitle'))}</span>
        <select class="ctrl-select" style="height:26px;font-size:11px;" onchange="setAzState('pairFilter', this.value)">
          <option value="best" ${azState.pairFilter === 'best' ? 'selected' : ''}>${escapeOcrHtml(t(isSingles ? 'azPairFilterBestSingles' : 'azPairFilterBest'))}</option>
          <option value="risky" ${azState.pairFilter === 'risky' ? 'selected' : ''}>${escapeOcrHtml(t(isSingles ? 'azPairFilterRiskySingles' : 'azPairFilterRisky'))}</option>
          <option value="all" ${azState.pairFilter === 'all' ? 'selected' : ''}>${escapeOcrHtml(t('azPairFilterAll'))}</option>
        </select>
      </div>`;

    const items = pairList.map(p => ({
      key: `pair_${p.a.slotIndex}_${p.b.slotIndex}`,
      searchStr: [...azSpeciesSearchTerms(p.a.activeSp), ...azSpeciesSearchTerms(p.b.activeSp)],
      html: `
        <div class="az-fm-item-top">
          <span class="az-fm-item-title">#${p.a.slotIndex + 1} ${escapeOcrHtml(azPick(p.a.activeSp))} + #${p.b.slotIndex + 1} ${escapeOcrHtml(azPick(p.b.activeSp))}</span>
          <span class="az-grade-pill az-grade-${p.grade}">${p.grade} · ${p.score}</span>
        </div>
        <div class="az-fm-item-sub">${escapeOcrHtml(p.sharedWeaknesses.length ? p.sharedWeaknesses.map(sw => azPick(TYPE_INFO[sw.type])).join(', ') : t('azPairNoShared'))}</div>`,
      renderDetail: () => {
        const cutlines = (analysis.metaThreats && analysis.metaThreats.cutlines) || [];
        const maxEffSpe = Math.max(175, ...analysis.roles.speedLine.map(x => x.effSpe));
        const speedRowsHtml = analysis.roles.speedLine.map(spItem => {
          const pct = Math.max(6, Math.min(100, Math.round((spItem.effSpe / maxEffSpe) * 100)));
          const isPairMon = spItem.slotIndex === p.a.slotIndex || spItem.slotIndex === p.b.slotIndex;
          return `
            <div class="az-speed-row">
              <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:${isPairMon ? '800' : '600'};color:${isPairMon ? 'var(--sem-info-fg)' : 'inherit'};">#${spItem.slotIndex + 1} ${escapeOcrHtml(azPick(spItem.activeSp))}</span>
              <div class="az-speed-track"><div class="az-speed-fill ${isPairMon ? 'is-top' : ''}" style="width:${pct}%"></div></div>
              <span class="az-speed-num">${spItem.effSpe} (${isSingles ? `+1 ${spItem.plusOneSpe}` : `TW ${spItem.tailwindSpe}`})</span>
            </div>`;
        }).join('');
        return `
          <div class="az-fm-detail-card">
            <div class="az-fm-detail-head">
              <div class="az-fm-detail-title">
                <img src="${getSpriteUrl(p.a.activeSp.sprite)}" onerror="onSpriteError(this,'${p.a.activeSp.sprite}','${p.a.baseSp.sprite}',${p.a.activeSp.num})" style="width:28px;height:28px;object-fit:contain;" alt="" />
                <img src="${getSpriteUrl(p.b.activeSp.sprite)}" onerror="onSpriteError(this,'${p.b.activeSp.sprite}','${p.b.baseSp.sprite}',${p.b.activeSp.num})" style="width:28px;height:28px;object-fit:contain;" alt="" />
                <span>#${p.a.slotIndex + 1} ${escapeOcrHtml(azPick(p.a.activeSp))} + #${p.b.slotIndex + 1} ${escapeOcrHtml(azPick(p.b.activeSp))}</span>
                <span class="az-grade-pill az-grade-${p.grade}">${p.grade} · ${p.score}</span>
              </div>
              <button type="button" class="btn btn-outline-neutral" style="height:26px;font-size:11px;" onclick="previewPickCombo([${p.a.slotIndex}, ${p.b.slotIndex}])">${escapeOcrHtml(t('azPickPreviewWorst'))}</button>
            </div>
            <div class="az-pair-tags">
              ${p.sharedWeaknesses.length ? p.sharedWeaknesses.map(sw => `<span class="az-chip warn">${escapeOcrHtml(t('azPairShared'))}: ${escapeOcrHtml(azPick(TYPE_INFO[sw.type]))}</span>`).join('') : `<span class="az-chip good">${escapeOcrHtml(t('azPairNoShared'))}</span>`}
              <span class="az-chip info">${escapeOcrHtml(t('azPairCover', { count: p.mutualCovers.length }))}</span>
              ${p.synergyTags.map(st => `<span class="az-chip ${st.bonus < 0 ? 'warn' : ''}">${escapeOcrHtml(t(`azPairTag_${st.key}`))}</span>`).join('')}
            </div>
          </div>
          <div class="az-fm-detail-card">
            <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t(isSingles ? 'azSpeedLineTitleSingles' : 'azSpeedLineTitle'))}</span></div>
            <div class="az-speed-list">${speedRowsHtml}</div>
            ${cutlines.length ? `<div class="az-speed-cutlines-legend">${cutlines.slice(0, 4).map(cl => `<span>┆ ${escapeOcrHtml(azPick(cl.speciesEntry))} ${cl.spe}</span>`).join('')}</div>` : ''}
          </div>`;
      }
    }));

    return {
      subline: `${t(isSingles ? 'azSpeedLineTitleSingles' : 'azSpeedLineTitle')} · ${pairList.length} pairs`,
      extraBarHtml,
      items: items.filter(it => azMatchesQuery(query, it.searchStr))
    };
  }

  const formatRoleDetail = (h) => {
    if (h.detail.kind === 'move') return azPick(h.detail.move);
    if (h.detail.kind === 'item') return azPick(h.detail.item || D.items[h.detail.id] || { name: h.detail.id });
    return azPick(D.abilities[h.detail.id] || { name: h.detail.id });
  };

  const sf = analysis.speedFieldDefense || null;
  const oppSfItem = (!isSingles && sf && sf.common)
    ? [{
        key: 'opp_speed_field',
        searchStr: [t('azOppTwTitle'), t('azOppTrTitle'), t('azOppSfTitle')],
        html: `
          <div class="az-fm-item-top">
            <span class="az-fm-item-title">${escapeOcrHtml(t('azOppSfTitle'))}</span>
            <span class="az-chip ${(sf.tailwind.verdict === 'vulnerable' || sf.trickRoom.verdict === 'vulnerable') ? 'warn' : 'good'}">TW / TR</span>
          </div>
          <div class="az-fm-item-sub">${escapeOcrHtml(t('azOppSfSub'))}</div>`,
        renderDetail: () => renderAzSpeedFieldDefensePanel(analysis)
      }]
    : [];
  const items = [
    ...oppSfItem,
    ...roleDefs.map(rd => {
      const holders = analysis.roles.roleHolders[rd.key] || [];
      return {
        key: `role_${rd.key}`,
        searchStr: [rd.key, t(rd.labelKey), ...holders.flatMap(h => [...azSpeciesSearchTerms(h.activeSp), formatRoleDetail(h)])],
        html: `
          <div class="az-fm-item-top">
            <span class="az-fm-item-title">${escapeOcrHtml(t(rd.labelKey))}</span>
            <span class="az-chip ${holders.length ? 'good' : 'caution'}">${holders.length}</span>
          </div>
          <div class="az-fm-item-sub">${escapeOcrHtml(holders.map(h => azPick(h.activeSp)).join(' · ') || t('azMissingRolesLbl'))}</div>`,
        renderDetail: () => `
          <div class="az-fm-detail-card">
            <div class="az-fm-detail-head">
              <div class="az-fm-detail-title">
                <span>${escapeOcrHtml(t(rd.labelKey))}</span>
                <span class="az-chip ${holders.length ? 'good' : 'warn'}">${holders.length}</span>
              </div>
              <button type="button" class="btn btn-accent-soft" style="height:28px;font-size:11.5px;" onclick="openFinderWithFilters({ roleKey: '${rd.key}' })">${escapeOcrHtml(t('azFinderBtnFind'))}</button>
            </div>
            <div class="az-mon-chips">
              ${holders.length
                ? holders.map(h => `
                  <span class="az-mon-mini-chip safe">
                    <img src="${getSpriteUrl(h.activeSp.sprite)}" onerror="onSpriteError(this,'${h.activeSp.sprite}','${(h.baseSp || h.activeSp).sprite}',${h.activeSp.num})" alt="" />
                    <span>#${h.slotIndex + 1} ${escapeOcrHtml(azPick(h.activeSp))}</span>
                    <strong>${escapeOcrHtml(formatRoleDetail(h))}</strong>
                  </span>`).join('')
                : `<span class="az-chip warn">${escapeOcrHtml(t('azMissingRolesLbl'))}: ${escapeOcrHtml(t(rd.labelKey))}</span>`}
            </div>
          </div>
          ${renderAzSpeedFieldDefensePanel(analysis)}`
      };
    })
  ];

  return {
    subline: `${t(isSingles ? 'azRolesTitleSingles' : 'azRolesTitle')} · ${t('azOppSfTitle')}`,
    extraBarHtml: '',
    items: items.filter(it => azMatchesQuery(query, it.searchStr))
  };
}

function buildAzExplorer_meta(ctx, tab, query) {
  const { analysis } = ctx;
  if (tab === 'pool') {
    return buildAzExplorer_offense(ctx, 'pool', query);
  }

  const mt = analysis.metaThreats || { rows: [] };
  const indexedRows = mt.rows.map((r, origIdx) => ({ ...r, origIdx }));
  const verdictRank = { vulnerable: 0, even: 1, favorable: 2 };
  const rowPri = (r) => (r.partyRisk && r.partyRisk.score) || (r.metaRisk && r.metaRisk.score) || 0;
  const difficultRows = indexedRows
    .filter(r => r.verdict !== 'favorable')
    .sort((a, b) => ((verdictRank[a.verdict] ?? 2) - (verdictRank[b.verdict] ?? 2)) || (rowPri(b) - rowPri(a)) || ((a.rankedRank || 999) - (b.rankedRank || 999)));
  const shownRows = tab === 'all'
    ? [...difficultRows, ...indexedRows.filter(r => r.verdict === 'favorable')]
    : difficultRows;

  const rankedSt = (window.DoublesAnalyzer && typeof window.DoublesAnalyzer.getLiveRankedMetaStatus === 'function')
    ? window.DoublesAnalyzer.getLiveRankedMetaStatus()
    : { loaded: false, loading: false, season: '', generatedAt: '' };
  const rankedBtnText = rankedSt.loaded
    ? t('azMetaSrcRankedBtn')
    : (rankedSt.loading ? t('azRankedLoading') : t('azMetaSrcRankedBtnFallback'));
  const sourceSwitcherHtml = `
    <div class="az-meta-source-bar" id="azMetaSourceBar">
      <span class="az-meta-src-btn is-active" style="cursor:default;">${escapeOcrHtml(rankedBtnText)}</span>
      <button type="button" class="az-sim-sync-btn ${azState.rankedSyncing ? 'is-syncing' : ''}" id="azRankedSyncBtn" onclick="refreshLiveRankedMeta(true)" title="${escapeOcrHtml(t('azRankedRefreshTitle'))}">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
        <span>${escapeOcrHtml(t('azRankedRefreshBtn'))}</span>
      </button>
      <span class="az-meta-attrib" id="azMetaAttribution">
        Battle data provided by <a href="https://championsbattledata.com/" target="_blank" rel="noopener noreferrer">Pokémon Champions Battle Data</a>${rankedSt.generatedAt ? ` (${escapeOcrHtml(rankedSt.generatedAt.slice(0, 10))})` : ''}
      </span>
    </div>`;

  const covSummaryHtml = (mt.rankedActive && mt.simSummary)
    ? `<span class="az-sim-stat-chip ${mt.simSummary.weightedCoveragePct >= 80 ? 'is-good' : (mt.simSummary.weightedCoveragePct >= 60 ? 'is-warn' : 'is-danger')}">${escapeOcrHtml(t('azMetaRankedCovLabel', { pct: mt.simSummary.weightedCoveragePct }))}</span>`
    : '';
  const mp = mt.metaPressure;
  const mpUi = getAzMetaPressureUi(mp);
  const mpStripHtml = mpUi
    ? (() => {
        const slotChipsHtml = (mp.slotBreakdown || []).map(sb => {
          const cls = sb.isMetaStrong ? 'is-strong' : (sb.strongCount > 0 ? 'is-partial' : 'is-zero');
          const topNames = (sb.strongAgainst || []).slice(0, 4).map(x => azPick(x.speciesEntry)).join(', ');
          const slotTip = topNames ? `${azPick(sb.speciesEntry)}: ${topNames}` : `${azPick(sb.speciesEntry)}: ${t('azMetaMpItemNone')}`;
          return `<span class="az-meta-mp-slot ${cls}" title="${escapeOcrHtml(slotTip)}">#${sb.slotIndex + 1} ${escapeOcrHtml(azPick(sb.speciesEntry))} <strong>${sb.strongCount}</strong></span>`;
        }).join('');
        const unpList = (mp.unpressuredThreats || []).slice(0, 4);
        const unpHtml = unpList.length
          ? `<div class="az-meta-mp-unp">
               <span class="az-meta-mp-unp-lbl">${escapeOcrHtml(t('azMetaMpUnpressuredLbl'))}:</span>
               ${unpList.map(u => `<span class="az-chip warn">${escapeOcrHtml(((u.rankedRank || u.simRank) ? `#${u.rankedRank || u.simRank} ` : '') + azPick(u.speciesEntry))}</span>`).join('')}
               <button type="button" class="az-mini-btn mega-on" onclick="openFinderForMetaPressure()">${escapeOcrHtml(t('azMetaMpFindRecBtn'))}</button>
             </div>`
          : `<div class="az-meta-mp-unp"><span class="az-chip good">${escapeOcrHtml(t('azMetaMpAllPressured'))}</span></div>`;
        return `
          <div class="az-meta-mp-strip ${mpUi.tone.cls}" id="azMetaMpStrip">
            <div class="az-meta-mp-top">
              <div class="az-meta-mp-head">
                <span class="az-meta-mp-title">${escapeOcrHtml(t('azMetaMpSummaryTitle'))}</span>
                <span class="az-sim-stat-chip ${mpUi.tone.sim}" style="cursor:help;" title="${escapeOcrHtml(mpUi.tipText)}">${escapeOcrHtml(mpUi.levelLabel)} · ${escapeOcrHtml(mpUi.countLabel)} ⓘ</span>
                <span class="az-meta-mp-cov">${escapeOcrHtml(t('azMetaMpCoveragePct', { core: mp.coreThreatCount, pressured: mp.pressuredCount, pct: mp.pressuredPct }))}</span>
              </div>
              <div class="az-meta-mp-slots">${slotChipsHtml}</div>
            </div>
            ${unpHtml}
          </div>`;
      })()
    : '';
  const resetBtnKey = mt.rankedActive ? 'azMetaResetRankedBtn' : 'azMetaResetBtn';
  const extraBarHtml = `
    <div style="display:flex;flex-direction:column;gap:8px;">
      ${sourceSwitcherHtml}
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          ${covSummaryHtml}
          <span class="modal-subhint">${escapeOcrHtml(t('azMetaSub'))}</span>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <input type="text" id="azMetaAddInput" class="ctrl-input" list="speciesDatalist" style="width:170px;height:26px;font-size:11px;" placeholder="${escapeOcrHtml(t('azMetaAddPh'))}" onkeydown="if(event.key==='Enter'){event.preventDefault();addCustomMetaThreat();}" />
          <button type="button" class="btn" style="height:26px;font-size:11px;" onclick="addCustomMetaThreat()">${escapeOcrHtml(t('azMetaAddBtn'))}</button>
          <button type="button" class="btn" style="height:26px;font-size:11px;" onclick="resetMetaThreatsPreset()">${escapeOcrHtml(t(resetBtnKey))}</button>
        </div>
      </div>
      ${mpStripHtml}
    </div>`;

  const verdictCls = { favorable: 'good', even: 'caution', vulnerable: 'warn' };
  const getVerdictText = (r) => {
    if (r.verdict === 'favorable') return t('azMetaFav');
    if (r.verdictDetail === 'commanderRisk') return t('azMetaCommanderRisk');
    if (r.verdictDetail === 'ohkoBreaksCheck') return t('azMetaOhkoBreaksCheck');
    if (r.verdictDetail === 'twoHitCheckBreak') return t('azMetaTwoHitCheckBreak');
    if (r.verdictDetail === 'multiHitGrind') return t('azMetaMultiHitGrind');
    if (r.verdict === 'vulnerable') return t('azMetaVuln');
    if (r.verdictDetail === 'mutualSpeed') return t('azMetaMutualSpeed');
    if (r.verdictDetail === 'noSwitchOutspeed') return t('azMetaNoSwitchOutspeed');
    return t('azMetaEven');
  };
  const fmtDmgMoveLbl = (dm) => {
    if (!dm || !dm.moveEntry) return '-';
    const mvNm = azPick(dm.moveEntry);
    const tagTxt = dm.tag ? t(`azSpAdvTag_${dm.tag}`) : '';
    const validTag = tagTxt && tagTxt !== `azSpAdvTag_${dm.tag}` ? tagTxt : '';
    const bits = [];
    if (dm.atkSpreadTag) bits.push(dm.atkSpreadTag);
    if (validTag) bits.push(validTag);
    return bits.length ? `${mvNm}(${bits.join(' · ')})` : mvNm;
  };
  const renderMetaPartyDamageHtml = (pd) => {
    if (!pd || !pd.slotResults || !pd.slotResults.length) return '';
    const lethalSlots = [...(pd.ohkoSlots || []), ...(pd.rollOhkoSlots || [])];
    const ohkoRowsHtml = lethalSlots.length
      ? `<div class="az-meta-dmg-list">
          ${lethalSlots.map(sr => {
            const raw = sr.worstRaw;
            const isOhko = sr.status === 'ohko';
            const badgeTxt = isOhko ? t('azMetaDmgOhkoTag') : t('azMetaDmgRollTag', { pct: raw.ohkoPct });
            const intimHtml = sr.intimFlipsSurvival && sr.worstIntim
              ? `<span class="az-sim-stat-chip is-good">${escapeOcrHtml(t('azMetaDmgIntimSurvive', { min: sr.worstIntim.minPct, max: sr.worstIntim.maxPct }))}</span>`
              : (sr.intimReducesDmg && sr.worstIntim
                ? `<span class="az-sim-stat-chip is-warn">${escapeOcrHtml(t('azMetaDmgIntimReduce', { min: sr.worstIntim.minPct, max: sr.worstIntim.maxPct }))}</span>`
                : '');
            const seedHtml = sr.seedFlipsSurvival && sr.worstSeed
              ? `<span class="az-sim-stat-chip is-good">${escapeOcrHtml(t('azMetaDmgSeedSurvive', { min: sr.worstSeed.minPct, max: sr.worstSeed.maxPct }))}</span>`
              : (sr.seedReducesDmg && sr.worstSeed
                ? `<span class="az-sim-stat-chip is-warn">${escapeOcrHtml(t('azMetaDmgSeedReduce', { min: sr.worstSeed.minPct, max: sr.worstSeed.maxPct }))}</span>`
                : '');
            const seedIntimHtml = sr.seedIntimFlipsSurvival && sr.worstSeedIntim
              ? `<span class="az-sim-stat-chip is-good">${escapeOcrHtml(t('azMetaDmgSeedIntimSurvive', { min: sr.worstSeedIntim.minPct, max: sr.worstSeedIntim.maxPct }))}</span>`
              : '';
            const cmdHtml = sr.commanderFlipsSurvival && sr.worstCommander
              ? `<span class="az-sim-stat-chip is-good">${escapeOcrHtml(t('azMetaDmgCmdSurvive', { min: sr.worstCommander.minPct, max: sr.worstCommander.maxPct }))}</span>`
              : (sr.commanderReducesDmg && sr.worstCommander
                ? `<span class="az-sim-stat-chip is-warn">${escapeOcrHtml(t('azMetaDmgCmdReduce', { min: sr.worstCommander.minPct, max: sr.worstCommander.maxPct }))}</span>`
                : '');
            return `
              <div class="az-meta-dmg-row ${isOhko ? 'is-ohko' : 'is-roll'}">
                <div class="az-meta-dmg-mon">
                  <img src="${getSpriteUrl(sr.speciesEntry.sprite)}" onerror="onSpriteError(this,'${sr.speciesEntry.sprite}','${sr.speciesEntry.sprite}',${sr.speciesEntry.num})" alt="" />
                  <span>#${sr.slotIndex + 1} ${escapeOcrHtml(azPick(sr.speciesEntry))}</span>
                </div>
                <div class="az-meta-dmg-info">
                  <span class="az-meta-dmg-move">${escapeOcrHtml(fmtDmgMoveLbl(raw))}</span>
                  <span class="az-stat-mono az-meta-dmg-pct">${raw.minPct}~${raw.maxPct}%</span>
                  <span class="az-chip ${isOhko ? 'warn' : 'caution'}">${escapeOcrHtml(badgeTxt)}</span>
                  ${sr.isFocusSash ? `<span class="az-chip info">${escapeOcrHtml(t('azMetaDmgSashTag'))}</span>` : ''}
                  ${intimHtml}
                  ${seedHtml}
                  ${seedIntimHtml}
                  ${cmdHtml}
                </div>
              </div>`;
          }).join('')}
         </div>`
      : `<div class="az-pair-tags"><span class="az-chip good">${escapeOcrHtml(t('azMetaDmgNoOhko'))}</span></div>`;

    const intimSecHtml = (pd.intimSavedSlots && pd.intimSavedSlots.length)
      ? `<div>
           <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azMetaDmgIntimTitle'))}</span></div>
           <div class="az-pair-tags">
             ${pd.intimSavedSlots.map(sr => `<span class="az-chip good">#${sr.slotIndex + 1} ${escapeOcrHtml(azPick(sr.speciesEntry))} · ${escapeOcrHtml(fmtDmgMoveLbl(sr.worstIntim))} (${sr.worstIntim.minPct}~${sr.worstIntim.maxPct}%)</span>`).join('')}
           </div>
         </div>`
      : '';

    const seedSecHtml = (pd.seedSavedSlots && pd.seedSavedSlots.length)
      ? `<div>
           <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azMetaDmgSeedTitle'))}</span></div>
           <div class="az-pair-tags">
             ${pd.seedSavedSlots.map(sr => `<span class="az-chip good">#${sr.slotIndex + 1} ${escapeOcrHtml(azPick(sr.speciesEntry))} · ${escapeOcrHtml(fmtDmgMoveLbl(sr.worstSeed))} (${sr.worstSeed.minPct}~${sr.worstSeed.maxPct}%)</span>`).join('')}
           </div>
         </div>`
      : '';

    const cmdSecHtml = (pd.commanderSavedSlots && pd.commanderSavedSlots.length)
      ? `<div>
           <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azMetaDmgCmdTitle'))}</span></div>
           <div class="az-pair-tags">
             ${pd.commanderSavedSlots.map(sr => `<span class="az-chip good">#${sr.slotIndex + 1} ${escapeOcrHtml(azPick(sr.speciesEntry))} · ${escapeOcrHtml(fmtDmgMoveLbl(sr.worstCommander))} (${sr.worstCommander.minPct}~${sr.worstCommander.maxPct}%)</span>`).join('')}
           </div>
         </div>`
      : '';

    const survSecHtml = `
      <div>
        <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azMetaDmgSurviveTitle'))}</span></div>
        <div class="az-pair-tags">
          ${(pd.surviveSlots && pd.surviveSlots.length)
            ? pd.surviveSlots.map(sr => {
                if (!sr.worstRaw) {
                  return `<span class="az-chip info">#${sr.slotIndex + 1} ${escapeOcrHtml(azPick(sr.speciesEntry))} (${escapeOcrHtml(t('azMetaDmgImmune'))})</span>`;
                }
                const cls = sr.status === 'closeSurvive' ? 'caution' : 'good';
                const seedDual = (sr.seedBoost && sr.seedReducesDmg && sr.worstSeed)
                  ? ` → ${t('azSeedShortTag')}: ${sr.worstSeed.maxPct}%`
                  : '';
                const cmdDual = (sr.isAllyCommanderDozo && sr.commanderReducesDmg && sr.worstCommander)
                  ? ` → ${t('azCmdShortTag')}: ${sr.worstCommander.maxPct}%`
                  : '';
                return `<span class="az-chip ${cls}">#${sr.slotIndex + 1} ${escapeOcrHtml(azPick(sr.speciesEntry))} · ${escapeOcrHtml(fmtDmgMoveLbl(sr.worstRaw))} (${sr.worstRaw.maxPct}%${escapeOcrHtml(seedDual + cmdDual)})</span>`;
              }).join('')
            : `<span class="az-chip warn">${escapeOcrHtml(t('azMetaDmgSafeNone'))}</span>`}
        </div>
      </div>`;

    return `
      <div>
        <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azMetaDmgOhkoTitle'))}</span></div>
        ${ohkoRowsHtml}
      </div>
      ${intimSecHtml}
      ${seedSecHtml}
      ${cmdSecHtml}
      ${survSecHtml}`;
  };

  if (!shownRows.length) {
    return {
      subline: t('azMetaAllFavMsg', { count: indexedRows.length }),
      extraBarHtml,
      items: [{
        key: 'meta_all_ok',
        searchStr: '',
        html: `<div class="az-fm-item-top"><span class="az-fm-item-title">${escapeOcrHtml(t('azMetaAllFavMsg', { count: indexedRows.length }))}</span><span class="az-chip good">OK</span></div>`,
        renderDetail: () => `
          <div class="az-rec-banner">
            <div class="az-rec-banner-main">
              <span class="az-chip good">${escapeOcrHtml(t('azMetaFav'))}</span>
              <span>${escapeOcrHtml(t('azMetaAllFavMsg', { count: indexedRows.length }))}</span>
            </div>
            <button type="button" class="btn btn-outline-neutral" style="height:26px;font-size:11px;" onclick="setAzFolderModalTab('meta', 'all')">${escapeOcrHtml(t('azMetaFilterAll', { count: indexedRows.length }))}</button>
          </div>`
      }]
    };
  }

  const uiLang = (window.APP_I18N && typeof window.APP_I18N.getUiLang === 'function') ? window.APP_I18N.getUiLang() : 'ko';
  const isJaUi = uiLang === 'ja';
  const isEnUi = uiLang === 'en';
  const lblAbil = isJaUi ? '特性' : (isEnUi ? 'Ability' : '특성');
  const lblItem = isJaUi ? '持ち物' : (isEnUi ? 'Item' : '도구');
  const lblNat = isJaUi ? '性格' : (isEnUi ? 'Nature' : '성격');
  const lblSpeed = t('azMetaColSpeed');
  const A_ENG = window.DoublesAnalyzer;

  const items = shownRows.map(r => {
    const sp = r.speciesEntry;
    const idx = r.origIdx;
    const vText = getVerdictText(r);
    const displayRank = r.rankedRank || null;
    const rankPrefix = displayRank ? `#${displayRank} ` : '';
    const isMegaSp = Boolean(sp.forme && /(?:^|-)Mega(?:\b|[XYZ])/i.test(sp.forme));
    const strongSlots = Array.isArray(r.strongSlots) ? r.strongSlots : [];
    const strongBit = strongSlots.length
      ? t('azMetaMpItemHas', { count: strongSlots.length })
      : t('azMetaMpItemNone');
    const tierSubBit = r.metaRisk
      ? t('azRiskBadgeMetaOnly', { label: getAzRiskTierLabel(r.metaRisk.tier) })
      : '';
    const partySubBit = (r.partyRisk && r.partyRisk.elevated)
      ? t('azRiskBadgePartyUp', { label: getAzRiskTierLabel(r.partyRisk.tier) })
      : '';
    const subStats = [
      `S ${r.threatSpe}`,
      partySubBit || tierSubBit,
      strongBit
    ].filter(Boolean).join(' · ');

    // Resolve effective ability for 16:9 card display & move skin-type conversion
    const spAbList = Array.isArray(sp.ab) ? sp.ab : [];
    const effAbilId = (spAbList.length === 1)
      ? toEnKey(spAbList[0])
      : (r.rankedTopAbId || toEnKey(spAbList[0] || ''));
    const abilEntry = effAbilId && D.abilities ? D.abilities[effAbilId] : null;
    const abilDisplay = abilEntry ? azPick(abilEntry) : (spAbList[0] || '-');
    const abilPctHtml = (spAbList.length > 1 && r.rankedTopAbPct > 0)
      ? `<span class="az-meta-item-pct">${r.rankedTopAbPct}%</span>`
      : '';
    const abilTip = (Array.isArray(r.rankedTopAbilities) && r.rankedTopAbilities.length > 1)
      ? r.rankedTopAbilities.map(a => `#${a.rank} ${azPick(a.abilityEntry)}${a.pct ? ` ${a.pct}%` : ''}`).join(' · ')
      : abilDisplay;

    // Resolve #1 held item (with icon)
    let topItemEntry = (r.simTopItems && r.simTopItems[0] && r.simTopItems[0].itemEntry) || null;
    if (!topItemEntry && isMegaSp && sp.reqItem && D.items) {
      topItemEntry = D.items[toEnKey(sp.reqItem)] || null;
    }
    const topItemIconUrl = (topItemEntry && topItemEntry.sp != null) ? getItemIconDataUrl(topItemEntry.sp) : '';
    const topItemIconHtml = (topItemEntry && topItemEntry.sp != null)
      ? `<img class="item-icon az-meta-item-icon" data-sp="${topItemEntry.sp}" src="${topItemIconUrl}" alt="" />`
      : '';
    const topItemDisplay = topItemEntry ? azPick(topItemEntry) : '-';
    const topItemPctHtml = (r.rankedTopItemPct > 0 && topItemEntry)
      ? `<span class="az-meta-item-pct">${r.rankedTopItemPct}%</span>`
      : '';

    // Resolve Nature + 16:9 stat modifier pill + ranked % & #1..#4 hover tooltip
    const natKey = (r.rankedTopNature && NATURES[r.rankedTopNature]) ? r.rankedTopNature : '';
    const natObj = natKey ? NATURES[natKey] : null;
    const natNameTxt = natObj ? azPick(natObj) : '-';
    const natPctHtml = (natObj && r.rankedTopNaturePct > 0)
      ? `<span class="az-meta-item-pct">${r.rankedTopNaturePct}%</span>`
      : '';
    const natTip = (Array.isArray(r.rankedTopNatures) && r.rankedTopNatures.length > 1)
      ? r.rankedTopNatures.map(n => {
          const nObj = NATURES[n.nature] || { name: n.nature, ko: n.nature, ja: n.nature };
          return `#${n.rank} ${azPick(nObj)}${n.pct ? ` ${n.pct}%` : ''}`;
        }).join(' · ')
      : natNameTxt;
    let natModHtml = '';
    if (natObj && natObj.plus && natObj.minus) {
      const pLbl = isJaUi ? STAT_LABELS[natObj.plus].ja : (isEnUi ? STAT_LABELS[natObj.plus].en : STAT_LABELS[natObj.plus].ko);
      const mLbl = isJaUi ? STAT_LABELS[natObj.minus].ja : (isEnUi ? STAT_LABELS[natObj.minus].en : STAT_LABELS[natObj.minus].ko);
      natModHtml = `<span class="az-meta-nat-mod"><span class="up">+${escapeOcrHtml(pLbl)}</span><span class="az-meta-nat-sep">/</span><span class="down">-${escapeOcrHtml(mLbl)}</span></span>`;
    }

    // Compute Lv.50 stats & SP 6-column footer (exact 16:9 card layout)
    const hasRankedSp = Boolean(Array.isArray(r.rankedTopSp) && r.rankedTopSp.length >= 6);
    const spMap = hasRankedSp
      ? {
          hp: Number(r.rankedTopSp[0]) || 0,
          atk: Number(r.rankedTopSp[1]) || 0,
          def: Number(r.rankedTopSp[2]) || 0,
          spa: Number(r.rankedTopSp[3]) || 0,
          spd: Number(r.rankedTopSp[4]) || 0,
          spe: Number(r.rankedTopSp[5]) || 0
        }
      : { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    const lv50Stats = typeof calcChampionsStats === 'function'
      ? calcChampionsStats(sp.bs, spMap, natKey || 'Serious', sp.id)
      : (sp.bs || { hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe: 80 });

    const stats6Html = STAT_KEYS.map(k => {
      const sVal = spMap[k] || 0;
      const isInvested = hasRankedSp ? sVal > 0 : (k === 'spe');
      const mod = hasRankedSp
        ? (natObj && natObj.plus === k ? 'up' : (natObj && natObj.minus === k ? 'down' : ''))
        : (k === 'spe' && (r.speTier === 'max+' || r.speTier === 'scarf') ? 'up' : (k === 'spe' && r.speTier === 'min0' ? 'down' : ''));
      const arrow = mod === 'up' ? '▲' : (mod === 'down' ? '▼' : '');
      const lbl = isJaUi ? STAT_LABELS[k].ja : (isEnUi ? STAT_LABELS[k].en : STAT_LABELS[k].ko);
      const dispNum = (k === 'spe' && !hasRankedSp) ? r.threatSpe : lv50Stats[k];
      const pillTxt = hasRankedSp
        ? (sVal > 0 ? `+${sVal}` : '0')
        : (k === 'spe'
          ? (r.speTier === 'scarf' ? '×1.5' : (r.speTier === 'min0' ? 'min' : '+32'))
          : `BS ${sp.bs ? (sp.bs[k] || 0) : 0}`);
      const scarfBit = (hasRankedSp && k === 'spe' && r.speTier === 'scarf' && r.threatSpe > lv50Stats.spe)
        ? `<span class="az-meta-scarf-note">×1.5 ${r.threatSpe}</span>`
        : '';
      return `
        <div class="az-meta-stat-box ${isInvested ? 'invested' : ''}">
          <span class="az-meta-st-lbl ${mod}">${escapeOcrHtml(lbl)}${arrow}</span>
          <span class="az-meta-st-num ${mod}">${dispNum}</span>
          <span class="az-meta-st-sp">${escapeOcrHtml(pillTxt)}</span>
          ${scarfBit}
        </div>`;
    }).join('');

    // Build 16:9-style 4 Move Rows (with skin/voice effective type conversion!)
    const moves4Html = [0, 1, 2, 3].map(mIdx => {
      const mObj = (r.simTopMoves && r.simTopMoves[mIdx]) || null;
      if (!mObj || !mObj.moveEntry) {
        return `<div class="az-meta-move-row is-empty"><span class="az-meta-mv-name">-</span></div>`;
      }
      const mv = mObj.moveEntry;
      const effType = (A_ENG && typeof A_ENG.resolveMoveEffectiveType === 'function')
        ? A_ENG.resolveMoveEffectiveType(mv, effAbilId, null, azState.includeModifiers)
        : (mv.type || 'Normal');
      const ti = TYPE_INFO[effType] || TYPE_INFO.Normal;
      const typeBadgeTxt = isEnUi ? ti.en.slice(0, 3).toUpperCase() : (isJaUi ? ti.ja : ti.ko);
      const catLabel = isJaUi
        ? (mv.cat === 'Physical' ? '物理' : (mv.cat === 'Special' ? '特殊' : '変化'))
        : (isEnUi ? (mv.cat || 'Sta').slice(0, 3) : (mv.cat === 'Physical' ? '물리' : (mv.cat === 'Special' ? '특수' : '변화')));
      const shiftedByAb = effType !== (mv.type || 'Normal') && abilEntry;
      const mvTip = shiftedByAb
        ? `${azPick(TYPE_INFO[mv.type] || TYPE_INFO.Normal)} → ${azPick(ti)} (${azPick(abilEntry)})`
        : `${azPick(ti)}${mv.bp ? ` · ${mv.bp}` : ''}`;
      return `
        <div class="az-meta-move-row" title="${escapeOcrHtml(mvTip)}">
          <div class="az-meta-mv-left">
            <span class="az-meta-mv-type-sq" style="${getTypeContrastStyleFromHex(ti.color)}">${escapeOcrHtml(typeBadgeTxt)}</span>
            <span class="az-meta-mv-name">${escapeOcrHtml(azPick(mv))}</span>
            ${shiftedByAb ? `<span class="az-meta-mv-skin-tag">${escapeOcrHtml(azPick(abilEntry))}</span>` : ''}
          </div>
          <div class="az-meta-mv-right">
            <span class="az-meta-mv-cat">${escapeOcrHtml(catLabel)}</span>
          </div>
        </div>`;
    }).join('');

    // Runner-up Ranked Held Items strip (with item icons)
    const rankedItemsBarHtml = (r.simTopItems && r.simTopItems.length > 1)
      ? `<div class="az-meta-items-bar">
           <span class="az-meta-items-bar-lbl">${escapeOcrHtml(t(r.fromRanked ? 'azMetaRankedItemsTitle' : 'azMetaSimMovesTitle'))}</span>
           <div class="az-meta-items-bar-list">
             ${r.simTopItems.map((im, imIdx) => {
               const rk = im.rank || (imIdx + 1);
               const iUrl = (im.itemEntry && im.itemEntry.sp != null) ? getItemIconDataUrl(im.itemEntry.sp) : '';
               const iImg = (im.itemEntry && im.itemEntry.sp != null)
                 ? `<img class="item-icon az-meta-mini-item-icon" data-sp="${im.itemEntry.sp}" src="${iUrl}" alt="" />`
                 : '';
               const pctBit = im.pct > 0 ? `<span class="ed-ranked-item-pct">${im.pct}%</span>` : '';
               return `<span class="az-ranked-item-pill ${rk === 1 ? 'is-top' : ''}"><span class="az-ri-rk">#${rk}</span>${iImg}<span>${escapeOcrHtml(azPick(im.itemEntry))}</span>${pctBit}</span>`;
             }).join('')}
           </div>
         </div>`
      : '';

    const simStatsStripHtml = '';
    const metaRiskBadgeHtml = renderAzRiskTierBadge(r.metaRisk, { mode: 'meta', hideRank: Boolean(displayRank) });
    const partyRiskBadgeHtml = (r.partyRisk && r.partyRisk.elevated)
      ? renderAzRiskTierBadge(r.metaRisk, { mode: 'party', partyRisk: r.partyRisk })
      : '';

    const partyDmgHtml = renderMetaPartyDamageHtml(r.partyDamage);
    const commanderScenarioHtml = (r.commanderScenario && r.commanderScenario.partyDamage) ? (() => {
      const cs = r.commanderScenario;
      const csDmgHtml = renderMetaPartyDamageHtml(cs.partyDamage);
      const csHitsHtml = (cs.bestHits && cs.bestHits.length)
        ? `<div style="margin-top:8px;">
             <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azMetaCmdBestHitsTitle'))}</span></div>
             <div class="az-pair-tags">
               ${cs.bestHits.map(h => {
                 const cls = h.canOhko ? 'good' : (h.maxPct >= 50 ? 'info' : 'caution');
                 const tags = [];
                 if (h.ignoresBoosts) tags.push(t('azMetaCmdIgnoresBoosts'));
                 if (h.spreadSingle) tags.push(t('azSpAdvSpreadSingleChip'));
                 const tagBit = tags.length ? ` · ${tags.join('·')}` : '';
                 return `<span class="az-chip ${cls}">#${h.slotIndex + 1} ${escapeOcrHtml(azPick(h.speciesEntry))} · ${escapeOcrHtml(azPick(h.move))} (${h.minPct}~${h.maxPct}%${escapeOcrHtml(tagBit)})</span>`;
               }).join('')}
             </div>
           </div>`
        : '';
      return `
        <div class="az-meta-diag-box az-meta-dmg-card" style="border-color:var(--sem-warn-bd,rgba(245,158,11,0.45));">
          <div class="az-subsec-head" style="justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
            <span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azMetaCmdSecTitle', { spe: cs.threatSpe }))}</span>
            <span class="az-chip ${cs.outspeedSlots.length ? 'good' : 'warn'}">${escapeOcrHtml(cs.outspeedSlots.length ? t('azMetaFastBadge', { count: cs.outspeedSlots.length }) : t('azMetaSlowBadge'))}</span>
          </div>
          ${csDmgHtml}
          ${csHitsHtml}
        </div>`;
    })() : '';
    const nameSubTxt = (!isEnUi && sp.name && sp.name !== azPick(sp)) ? sp.name : '';
    const typeChips16x9Html = (sp.types || ['Normal']).map(tp => {
      const ti = TYPE_INFO[tp] || TYPE_INFO.Normal;
      return `<span class="az-meta-type-chip" style="${getTypeContrastStyleFromHex(ti.color)}">${escapeOcrHtml(azPick(ti))}</span>`;
    }).join('');
    const leftTypePillsHtml = (sp.types || ['Normal']).map(tp => {
      const ti = TYPE_INFO[tp] || TYPE_INFO.Normal;
      return `<span class="az-list-type-pill" style="${getTypeContrastStyleFromHex(ti.color)}">${escapeOcrHtml(azPick(ti))}</span>`;
    }).join('');

    return {
      key: `meta_${sp.id}_${idx}`,
      searchStr: [...azSpeciesSearchTerms(sp), vText, ...(r.simTopMoves || []).map(m => azPick(m.moveEntry))],
      html: `
        <div class="az-fm-item-top">
          <div class="az-fm-item-left">
            <img src="${getSpriteUrl(sp.sprite)}" onerror="onSpriteError(this,'${sp.sprite}','${sp.sprite}',${sp.num})" alt="" />
            <span class="az-fm-item-title">${escapeOcrHtml(rankPrefix + azPick(sp))}</span>
          </div>
          <span class="az-chip ${verdictCls[r.verdict]}">${escapeOcrHtml(vText)}</span>
        </div>
        <div class="az-fm-item-sub az-fm-item-sub-flex">
          <span class="az-list-type-grp">${leftTypePillsHtml}</span>
          <span>${escapeOcrHtml(subStats)}</span>
        </div>`,
      renderDetail: () => `
        <div class="az-meta-detail-wrap">
          <article class="az-meta-sheet-card ${isMegaSp ? 'is-mega-active' : ''}">
            <span class="az-meta-sheet-watermark" aria-hidden="true">${escapeOcrHtml(String(displayRank || sp.num || ''))}</span>
            <div class="az-meta-sheet-topbar">
              <div class="az-meta-sheet-name-group">
                ${displayRank ? `<span class="az-meta-rank-pill">${escapeOcrHtml(t('azMetaRankedRankChip', { rank: displayRank }))}</span>` : ''}
                <span class="az-meta-p-name">${escapeOcrHtml(azPick(sp))}</span>
                ${sp.gender === 'M' ? '<span class="az-meta-gender-circle gender-M" title="♂">♂</span>' : (sp.gender === 'F' ? '<span class="az-meta-gender-circle gender-F" title="♀">♀</span>' : '')}
                ${nameSubTxt ? `<span class="az-meta-p-sub">${escapeOcrHtml(nameSubTxt)}</span>` : ''}
                ${metaRiskBadgeHtml}
                ${partyRiskBadgeHtml}
                <span class="az-chip ${verdictCls[r.verdict]}">${escapeOcrHtml(vText)}</span>
              </div>
              <div class="az-meta-sheet-head-right">
                ${isMegaSp ? '<span class="az-meta-mega-tag">MEGA</span>' : ''}
                ${typeChips16x9Html}
              </div>
            </div>

            <div class="az-meta-sheet-split">
              <div class="az-meta-sheet-left">
                <div class="az-meta-sprite-anchor">
                  <img class="az-meta-poke-img" src="${getSpriteUrl(sp.sprite)}" onerror="onSpriteError(this,'${sp.sprite}','${sp.sprite}',${sp.num})" alt="${escapeOcrHtml(sp.name || '')}" />
                </div>
                <div class="az-meta-left-top-meta">
                  <span class="az-meta-speed-summary">
                    <strong class="az-stat-mono">S ${r.threatSpe}</strong>
                    <span class="az-chip ${r.outspeedSlots.length ? 'good' : 'warn'}">${escapeOcrHtml(r.outspeedSlots.length ? t('azMetaFastBadge', { count: r.outspeedSlots.length }) : t('azMetaSlowBadge'))}</span>
                  </span>
                </div>
                <div class="az-meta-info-stack">
                  <div class="az-meta-info-block" title="${escapeOcrHtml(abilTip)}">
                    <span class="az-meta-ib-tag">${escapeOcrHtml(lblAbil)}</span>
                    <span class="az-meta-ib-val"><span class="az-meta-ib-txt">${escapeOcrHtml(abilDisplay)}</span>${abilPctHtml}</span>
                  </div>
                  <div class="az-meta-info-block">
                    <span class="az-meta-ib-tag">${escapeOcrHtml(lblItem)}</span>
                    <span class="az-meta-ib-val">${topItemIconHtml}<span class="az-meta-ib-txt">${escapeOcrHtml(topItemDisplay)}</span>${topItemPctHtml}</span>
                  </div>
                  <div class="az-meta-info-block" title="${escapeOcrHtml(natTip)}">
                    <span class="az-meta-ib-tag">${escapeOcrHtml(lblNat)}</span>
                    <span class="az-meta-ib-val"><span class="az-meta-ib-txt">${escapeOcrHtml(natNameTxt)}</span>${natModHtml}${natPctHtml}</span>
                  </div>
                  <div class="az-meta-info-block is-speed-ctrl">
                    <span class="az-meta-ib-tag">${escapeOcrHtml(lblSpeed)}</span>
                    <div class="az-meta-speed-ctrl-right">
                      <select class="az-meta-tier-sel" onchange="updateMetaThreatTier(${idx}, this.value)">
                        <option value="max+" ${r.speTier === 'max+' ? 'selected' : ''}>${escapeOcrHtml(t('azMetaTierMaxPlus'))}</option>
                        <option value="max0" ${r.speTier === 'max0' ? 'selected' : ''}>${escapeOcrHtml(t('azMetaTierMax0'))}</option>
                        <option value="scarf" ${r.speTier === 'scarf' ? 'selected' : ''}>${escapeOcrHtml(t('azMetaTierScarf'))}</option>
                        <option value="min0" ${r.speTier === 'min0' ? 'selected' : ''}>${escapeOcrHtml(t('azMetaTierMin0'))}</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <div class="az-meta-sheet-moves">
                ${moves4Html}
              </div>
            </div>

            <div class="az-meta-sheet-stats">
              <div class="az-meta-stats-6cols">
                ${stats6Html}
              </div>
            </div>
          </article>

          <div class="az-meta-action-strip">
            <div class="az-meta-action-strip-items">
              ${rankedItemsBarHtml || `<span class="az-meta-items-bar-lbl">${escapeOcrHtml(azPick(sp))}</span>`}
            </div>
            <div class="az-meta-sheet-actions">
              ${r.fromRanked && r.rankedUrl ? `<a class="btn btn-outline-neutral az-meta-act-btn" href="${escapeOcrHtml(r.rankedUrl)}" target="_blank" rel="noopener noreferrer">${escapeOcrHtml(t('azMetaRankedSourceLink'))}</a>` : ''}
              <button type="button" class="btn btn-accent-soft az-meta-act-btn" onclick="openFinderForThreat('${escapeOcrHtml(sp.id)}')">${escapeOcrHtml(t('azMetaFindCounterBtn'))}</button>
              <button type="button" class="az-mini-btn btn-danger-soft az-meta-act-del" onclick="removeCustomMetaThreat(${idx})" title="${escapeOcrHtml(t('btnClose'))}">×</button>
            </div>
          </div>

          ${simStatsStripHtml ? `<div class="az-meta-diag-box">${simStatsStripHtml}</div>` : ''}

          <div class="az-meta-diag-grid">
            <div class="az-meta-diag-box">
              <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azMetaMpThreatSecTitle'))}</span></div>
              <div class="az-mon-chips">
                ${strongSlots.length
                  ? strongSlots.map(ss => `
                    <span class="az-mon-mini-chip ${ss.reason === 'checkSe' ? 'immune' : 'safe'}" onclick="openSlotEditor(${ss.slotIndex})" style="cursor:pointer;">
                      <img src="${getSpriteUrl(ss.speciesEntry.sprite)}" onerror="onSpriteError(this,'${ss.speciesEntry.sprite}','${ss.speciesEntry.sprite}',${ss.speciesEntry.num})" alt="" />
                      <span>#${ss.slotIndex + 1} ${escapeOcrHtml(azPick(ss.speciesEntry))}</span>
                      <strong>${escapeOcrHtml(azPick(ss.move))} ${ss.mult}×</strong>
                      <span class="az-meta-reason-tag">${escapeOcrHtml(t(`azMetaMpReason_${ss.reason}`))}${ss.canOhko === false ? ` · ${escapeOcrHtml(t('azMetaHit2Tag'))}` : ''}</span>
                    </span>`).join('')
                  : `<span class="az-chip warn">${escapeOcrHtml(t('azMetaMpThreatNone'))}</span>`}
              </div>
            </div>

            <div class="az-meta-diag-box">
              <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azMetaColOffense'))}</span></div>
              <div class="az-mon-chips">
                ${r.seHits.length
                  ? r.seHits.map(h => `
                    <span class="az-mon-mini-chip ${h.isMutualWeak ? 'weak' : 'safe'}" onclick="openSlotEditor(${h.slot.slotIndex})" style="cursor:pointer;">
                      <img src="${getSpriteUrl(h.slot.activeSp.sprite)}" onerror="onSpriteError(this,'${h.slot.activeSp.sprite}','${(h.slot.baseSp || h.slot.activeSp).sprite}',${h.slot.activeSp.num})" alt="" />
                      <span>${escapeOcrHtml(azPick(h.slot.activeSp))}</span>
                      <strong>${h.move ? `${escapeOcrHtml(azPick(h.move))} ` : ''}${h.mult}×</strong>
                    </span>`).join('')
                  : `<span class="az-chip warn">${escapeOcrHtml(t('azMetaNoHit'))}</span>`}
              </div>
            </div>

            <div class="az-meta-diag-box is-full">
              <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azMetaColDefense'))}</span></div>
              <div class="az-mon-chips">
                ${r.safeCheckIns.length
                  ? r.safeCheckIns.map(c => `
                    <span class="az-mon-mini-chip immune" onclick="openSlotEditor(${c.slot.slotIndex})" style="cursor:pointer;">
                      <img src="${getSpriteUrl(c.slot.activeSp.sprite)}" onerror="onSpriteError(this,'${c.slot.activeSp.sprite}','${(c.slot.baseSp || c.slot.activeSp).sprite}',${c.slot.activeSp.num})" alt="" />
                      <span>#${c.slot.slotIndex + 1} ${escapeOcrHtml(azPick(c.slot.activeSp))}</span>
                    </span>`).join('')
                  : `<span class="az-chip warn">${escapeOcrHtml(t('azMetaNoCheck'))}</span>`}
              </div>
            </div>

            ${(r.simTopPartners && r.simTopPartners.length) ? `
              <div class="az-meta-diag-box is-full">
                <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t(r.fromRanked ? 'azMetaRankedPartnersTitle' : 'azMetaSimPartnersTitle'))}</span></div>
                <div class="az-meta-partners-grid">
                  ${r.simTopPartners.slice(0, 10).map((p, pIdx) => `
                    <div class="az-meta-partner-pill" title="#${p.rank || (pIdx + 1)} ${escapeOcrHtml(azPick(p.speciesEntry))}">
                      <span class="az-meta-partner-rk">#${p.rank || (pIdx + 1)}</span>
                      <img src="${getSpriteUrl(p.speciesEntry.sprite)}" onerror="onSpriteError(this,'${p.speciesEntry.sprite}','${p.speciesEntry.sprite}',${p.speciesEntry.num})" alt="" />
                      <span class="az-meta-partner-name">${escapeOcrHtml(azPick(p.speciesEntry))}</span>
                      ${p.games > 0 ? `<span class="az-meta-partner-meta">${p.winratePct.toFixed(0)}%</span>` : ''}
                    </div>`).join('')}
                </div>
              </div>` : ''}
          </div>

          ${partyDmgHtml ? `<div class="az-meta-diag-box az-meta-dmg-card">${partyDmgHtml}</div>` : ''}
          ${commanderScenarioHtml}
        </div>`
    };
  });

  return {
    subline: `${t('azMetaTitle')} · ${difficultRows.length}/${indexedRows.length}`,
    extraBarHtml,
    items: items.filter(it => azMatchesQuery(query, it.searchStr))
  };
}

function renderCandidate16x9SheetCard(sp, tpl, cardOpts = {}) {
  if (!sp) return '';
  const A_ENG = window.DoublesAnalyzer;
  const isJaUi = currentUiLang === 'ja';
  const isEnUi = currentUiLang === 'en';
  const lblAbil = isJaUi ? '特性' : (isEnUi ? 'Ability' : '특성');
  const lblItem = isJaUi ? '持ち物' : (isEnUi ? 'Item' : '도구');
  const lblNat = isJaUi ? '性格' : (isEnUi ? 'Nature' : '성격');
  const lblBst = isJaUi ? '種族値' : (isEnUi ? 'Base' : '종족값');

  const isMegaSp = Boolean(sp.forme && /(?:^|-)Mega(?:\b|[XYZ])/i.test(sp.forme));
  const useRanked = azState.metaSource !== 'sim';
  const rankedProf = cardOpts.rankedProfile !== undefined
    ? cardOpts.rankedProfile
    : ((useRanked && A_ENG && typeof A_ENG.getRankedProfileForSpecies === 'function')
        ? A_ENG.getRankedProfileForSpecies(sp.id, battleMode)
        : null);
  const displayRank = cardOpts.rank != null ? cardOpts.rank : (rankedProf && rankedProf.rank ? rankedProf.rank : null);
  const rankedUrl = cardOpts.rankedUrl || (rankedProf && rankedProf.url) || '';

  // Ability resolution (Mega uses its own Mega ability; Base uses template / ranked #1)
  const spAbList = Array.isArray(sp.ab) ? sp.ab : [];
  const tplAbId = tpl && tpl.abilityId ? toEnKey(tpl.abilityId) : '';
  const topAbObj = (rankedProf && Array.isArray(rankedProf.topAbilities) && rankedProf.topAbilities[0]) || null;
  const effAbilId = isMegaSp
    ? toEnKey(spAbList[0] || '')
    : (tplAbId || (topAbObj && topAbObj.abilityId) || toEnKey(spAbList[0] || ''));
  const abilEntry = (effAbilId && D.abilities) ? D.abilities[effAbilId] : null;
  const abilDisplay = abilEntry ? azPick(abilEntry) : (spAbList[0] || '-');
  const matchedRankedAb = (rankedProf && Array.isArray(rankedProf.topAbilities))
    ? rankedProf.topAbilities.find(a => a.abilityId === effAbilId)
    : null;
  const abilPctHtml = (spAbList.length > 1 && matchedRankedAb && matchedRankedAb.pct > 0)
    ? `<span class="az-meta-item-pct">${matchedRankedAb.pct}%</span>`
    : '';
  const abilTip = (rankedProf && Array.isArray(rankedProf.topAbilities) && rankedProf.topAbilities.length > 1)
    ? rankedProf.topAbilities.map(a => `#${a.rank} ${azPick(a.abilityEntry)}${a.pct ? ` ${a.pct}%` : ''}`).join(' · ')
    : abilDisplay;

  // Held item resolution (with icon & ranked %)
  let itemId = (tpl && tpl.itemId) ? toEnKey(tpl.itemId) : '';
  if (!itemId && isMegaSp && sp.reqItem) itemId = toEnKey(sp.reqItem);
  if (!itemId && rankedProf && rankedProf.topItemId) itemId = toEnKey(rankedProf.topItemId);
  const itemEntry = (itemId && D.items) ? D.items[itemId] : null;
  const itemIconUrl = (itemEntry && itemEntry.sp != null) ? getItemIconDataUrl(itemEntry.sp) : '';
  const itemIconHtml = (itemEntry && itemEntry.sp != null)
    ? `<img class="item-icon az-meta-item-icon" data-sp="${itemEntry.sp}" src="${itemIconUrl}" alt="" />`
    : '';
  const itemDisplay = itemEntry ? azPick(itemEntry) : '-';
  const itemPct = (tpl && tpl.fromRankedItem && tpl.rankedItemPct > 0)
    ? tpl.rankedItemPct
    : ((rankedProf && rankedProf.topItemId === itemId && rankedProf.topItemPct > 0) ? rankedProf.topItemPct : 0);
  const itemPctHtml = (itemPct > 0 && itemEntry)
    ? `<span class="az-meta-item-pct">${itemPct}%</span>`
    : '';

  // Nature resolution (+stat/-stat pill, %, #1..#4 tooltip)
  const rawNat = (tpl && tpl.nature && NATURES[tpl.nature])
    ? tpl.nature
    : ((rankedProf && rankedProf.topNatures && rankedProf.topNatures[0] && NATURES[rankedProf.topNatures[0].nature])
        ? rankedProf.topNatures[0].nature
        : '');
  const natObj = rawNat ? NATURES[rawNat] : null;
  const natNameTxt = natObj ? azPick(natObj) : '-';
  const matchedRankedNat = (rankedProf && Array.isArray(rankedProf.topNatures))
    ? rankedProf.topNatures.find(n => n.nature === rawNat)
    : null;
  const natPct = (tpl && tpl.fromRankedNature && tpl.rankedNaturePct > 0)
    ? tpl.rankedNaturePct
    : ((matchedRankedNat && matchedRankedNat.pct > 0) ? matchedRankedNat.pct : 0);
  const natPctHtml = (natObj && natPct > 0)
    ? `<span class="az-meta-item-pct">${natPct}%</span>`
    : '';
  const natTip = (rankedProf && Array.isArray(rankedProf.topNatures) && rankedProf.topNatures.length > 1)
    ? rankedProf.topNatures.map(n => {
        const no = NATURES[n.nature] || { name: n.nature, ko: n.nature, ja: n.nature };
        return `#${n.rank} ${azPick(no)}${n.pct ? ` ${n.pct}%` : ''}`;
      }).join(' · ')
    : natNameTxt;
  let natModHtml = '';
  if (natObj && natObj.plus && natObj.minus) {
    const pLbl = isJaUi ? STAT_LABELS[natObj.plus].ja : (isEnUi ? STAT_LABELS[natObj.plus].en : STAT_LABELS[natObj.plus].ko);
    const mLbl = isJaUi ? STAT_LABELS[natObj.minus].ja : (isEnUi ? STAT_LABELS[natObj.minus].en : STAT_LABELS[natObj.minus].ko);
    natModHtml = `<span class="az-meta-nat-mod"><span class="up">+${escapeOcrHtml(pLbl)}</span><span class="az-meta-nat-sep">/</span><span class="down">-${escapeOcrHtml(mLbl)}</span></span>`;
  }

  // SP & Lv.50 stats
  const tplSp = (tpl && tpl.sp) ? tpl.sp : null;
  const rankedSpArr = (rankedProf && Array.isArray(rankedProf.topSp) && rankedProf.topSp.length >= 6) ? rankedProf.topSp : null;
  const spMap = tplSp
    ? {
        hp: Number(tplSp.hp) || 0,
        atk: Number(tplSp.atk) || 0,
        def: Number(tplSp.def) || 0,
        spa: Number(tplSp.spa) || 0,
        spd: Number(tplSp.spd) || 0,
        spe: Number(tplSp.spe) || 0
      }
    : (rankedSpArr
      ? {
          hp: Number(rankedSpArr[0]) || 0,
          atk: Number(rankedSpArr[1]) || 0,
          def: Number(rankedSpArr[2]) || 0,
          spa: Number(rankedSpArr[3]) || 0,
          spd: Number(rankedSpArr[4]) || 0,
          spe: Number(rankedSpArr[5]) || 0
        }
      : { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
  const hasSpInvested = STAT_KEYS.some(k => spMap[k] > 0);
  const lv50Stats = typeof calcChampionsStats === 'function'
    ? calcChampionsStats(sp.bs, spMap, rawNat || 'Serious', sp.id)
    : (sp.bs || { hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe: 80 });
  const bst = STAT_KEYS.reduce((acc, k) => acc + Number((sp.bs && sp.bs[k]) || 0), 0);

  const stats6Html = STAT_KEYS.map(k => {
    const sVal = spMap[k] || 0;
    const isInvested = sVal > 0;
    const mod = natObj && natObj.plus === k ? 'up' : (natObj && natObj.minus === k ? 'down' : '');
    const arrow = mod === 'up' ? '▲' : (mod === 'down' ? '▼' : '');
    const lbl = isJaUi ? STAT_LABELS[k].ja : (isEnUi ? STAT_LABELS[k].en : STAT_LABELS[k].ko);
    const pillTxt = hasSpInvested ? (sVal > 0 ? `+${sVal}` : '0') : `BS ${(sp.bs && sp.bs[k]) || 0}`;
    return `
      <div class="az-meta-stat-box ${isInvested ? 'invested' : ''}">
        <span class="az-meta-st-lbl ${mod}">${escapeOcrHtml(lbl)}${arrow}</span>
        <span class="az-meta-st-num ${mod}">${lv50Stats[k]}</span>
        <span class="az-meta-st-sp">${escapeOcrHtml(pillTxt)}</span>
      </div>`;
  }).join('');

  // 4 colored move rows (with skin/voice effective type shift)
  const moveIds = (tpl && Array.isArray(tpl.moves) && tpl.moves.some(Boolean))
    ? tpl.moves
    : ((rankedProf && Array.isArray(rankedProf.topMoves)) ? rankedProf.topMoves.slice(0, 4).map(m => m.moveId) : []);
  const moves4Html = [0, 1, 2, 3].map(mIdx => {
    const rawMid = moveIds[mIdx];
    const mv = rawMid && D.moves ? D.moves[toEnKey(rawMid)] : null;
    if (!mv) {
      return `<div class="az-meta-move-row is-empty"><span class="az-meta-mv-name">-</span></div>`;
    }
    const effType = (A_ENG && typeof A_ENG.resolveMoveEffectiveType === 'function')
      ? A_ENG.resolveMoveEffectiveType(mv, effAbilId, null, azState.includeModifiers)
      : (mv.type || 'Normal');
    const ti = TYPE_INFO[effType] || TYPE_INFO.Normal;
    const typeBadgeTxt = isEnUi ? ti.en.slice(0, 3).toUpperCase() : (isJaUi ? ti.ja : ti.ko);
    const catLabel = isJaUi
      ? (mv.cat === 'Physical' ? '物理' : (mv.cat === 'Special' ? '特殊' : '変化'))
      : (isEnUi ? (mv.cat || 'Sta').slice(0, 3) : (mv.cat === 'Physical' ? '물리' : (mv.cat === 'Special' ? '특수' : '변화')));
    const shiftedByAb = effType !== (mv.type || 'Normal') && abilEntry;
    const mvTip = shiftedByAb
      ? `${azPick(TYPE_INFO[mv.type] || TYPE_INFO.Normal)} → ${azPick(ti)} (${azPick(abilEntry)})`
      : `${azPick(ti)}${mv.bp ? ` · ${mv.bp}` : ''}`;
    return `
      <div class="az-meta-move-row" title="${escapeOcrHtml(mvTip)}">
        <div class="az-meta-mv-left">
          <span class="az-meta-mv-type-sq" style="${getTypeContrastStyleFromHex(ti.color)}">${escapeOcrHtml(typeBadgeTxt)}</span>
          <span class="az-meta-mv-name">${escapeOcrHtml(azPick(mv))}</span>
          ${shiftedByAb ? `<span class="az-meta-mv-skin-tag">${escapeOcrHtml(azPick(abilEntry))}</span>` : ''}
        </div>
        <div class="az-meta-mv-right">
          <span class="az-meta-mv-cat">${escapeOcrHtml(catLabel)}</span>
        </div>
      </div>`;
  }).join('');

  const nameSubTxt = (!isEnUi && sp.name && sp.name !== azPick(sp)) ? sp.name : '';
  const typeChipsHtml = (sp.types || ['Normal']).map(tp => {
    const ti = TYPE_INFO[tp] || TYPE_INFO.Normal;
    return `<span class="az-meta-type-chip" style="${getTypeContrastStyleFromHex(ti.color)}">${escapeOcrHtml(azPick(ti))}</span>`;
  }).join('');
  const defaultTopMetaHtml = `
    <span class="az-meta-speed-summary">
      <strong class="az-stat-mono">S ${lv50Stats.spe}</strong>
      <span class="az-chip">${escapeOcrHtml(lblBst)} ${bst}</span>
    </span>`;
  const fourthInfoHtml = cardOpts.fourthInfoBlockHtml || `
    <div class="az-meta-info-block">
      <span class="az-meta-ib-tag">${escapeOcrHtml(lblBst)}</span>
      <span class="az-meta-ib-val"><span class="az-meta-ib-txt az-stat-mono">${bst}</span><span class="az-meta-item-pct">S ${lv50Stats.spe}</span></span>
    </div>`;
  const rankBadgeHtml = displayRank
    ? `<span class="az-meta-rank-pill">${escapeOcrHtml(useRanked ? t('azMetaRankedRankChip', { rank: displayRank }) : `#${displayRank}`)}</span>`
    : '';

  const actionBarHtml = (cardOpts.actionsHtml || cardOpts.leftBarHtml || rankedUrl)
    ? `<div class="az-meta-card-actions-bar">
         <div class="az-cand-bar-left">${cardOpts.leftBarHtml || ''}</div>
         <div class="az-meta-card-actions-right">
           ${rankedUrl ? `<a class="btn btn-outline-neutral az-meta-act-btn" href="${escapeOcrHtml(rankedUrl)}" target="_blank" rel="noopener noreferrer">${escapeOcrHtml(t('azMetaRankedSourceLink'))}</a>` : ''}
           ${cardOpts.actionsHtml || ''}
         </div>
       </div>`
    : '';

  return `
    <article class="az-meta-sheet-card ${isMegaSp ? 'is-mega-active' : ''}">
      <span class="az-meta-sheet-watermark" aria-hidden="true">${escapeOcrHtml(String(displayRank || sp.num || ''))}</span>
      <div class="az-meta-sheet-topbar">
        <div class="az-meta-sheet-name-group">
          ${rankBadgeHtml}
          <span class="az-meta-p-name">${escapeOcrHtml(azPick(sp))}</span>
          ${sp.gender === 'M' ? '<span class="az-meta-gender-circle gender-M" title="♂">♂</span>' : (sp.gender === 'F' ? '<span class="az-meta-gender-circle gender-F" title="♀">♀</span>' : '')}
          ${nameSubTxt ? `<span class="az-meta-p-sub">${escapeOcrHtml(nameSubTxt)}</span>` : ''}
          ${cardOpts.statusHtml || ''}
        </div>
        <div class="az-meta-sheet-head-right">
          ${isMegaSp ? '<span class="az-meta-mega-tag">MEGA</span>' : ''}
          ${typeChipsHtml}
        </div>
      </div>

      <div class="az-meta-sheet-split">
        <div class="az-meta-sheet-left">
          <div class="az-meta-sprite-anchor">
            <img class="az-meta-poke-img" src="${getSpriteUrl(sp.sprite)}" onerror="onSpriteError(this,'${sp.sprite}','${sp.sprite}',${sp.num})" alt="${escapeOcrHtml(sp.name || '')}" />
          </div>
          <div class="az-meta-left-top-meta">
            ${cardOpts.topMetaHtml || defaultTopMetaHtml}
          </div>
          <div class="az-meta-info-stack">
            <div class="az-meta-info-block" title="${escapeOcrHtml(abilTip)}">
              <span class="az-meta-ib-tag">${escapeOcrHtml(lblAbil)}</span>
              <span class="az-meta-ib-val"><span class="az-meta-ib-txt">${escapeOcrHtml(abilDisplay)}</span>${abilPctHtml}</span>
            </div>
            <div class="az-meta-info-block">
              <span class="az-meta-ib-tag">${escapeOcrHtml(lblItem)}</span>
              <span class="az-meta-ib-val">${itemIconHtml}<span class="az-meta-ib-txt">${escapeOcrHtml(itemDisplay)}</span>${itemPctHtml}</span>
            </div>
            <div class="az-meta-info-block" title="${escapeOcrHtml(natTip)}">
              <span class="az-meta-ib-tag">${escapeOcrHtml(lblNat)}</span>
              <span class="az-meta-ib-val"><span class="az-meta-ib-txt">${escapeOcrHtml(natNameTxt)}</span>${natModHtml}${natPctHtml}</span>
            </div>
            ${fourthInfoHtml}
          </div>
        </div>
        <div class="az-meta-sheet-moves">
          ${moves4Html}
        </div>
      </div>

      <div class="az-meta-sheet-stats">
        <div class="az-meta-stats-6cols">${stats6Html}</div>
      </div>
    </article>
    ${actionBarHtml}`;
}

// ---- Hover / Click Floating Popover for Meta-Pressure Target Lists ----
const azMpPopoverRegistry = new Map();
let azMpPopoverSeq = 0;
let azMpPopoverCloseTimer = 0;
let azMpPopoverPinned = false;
let azMpPopoverCurrentId = '';
let azMpPopoverGlobalsBound = false;

function registerMpPopoverPayload(payload) {
  const id = `mp_${++azMpPopoverSeq}`;
  setBoundedMap(azMpPopoverRegistry, id, payload, 180);
  return id;
}

function renderMpInteractiveChip(opts = {}) {
  const { label, cls = 'is-info', candidateSp, targets = [], mode = 'all', stopProp = false } = opts;
  const list = Array.isArray(targets) ? targets : [];
  const filtered = mode === 'gap' ? list.filter(x => x && x.fillsGap) : list;
  if (!filtered.length) {
    return `<span class="az-sim-stat-chip ${cls}">${escapeOcrHtml(label)}</span>`;
  }
  const id = registerMpPopoverPayload({
    candidateSp,
    mode,
    title: label,
    targets: filtered
  });
  const stopBit = stopProp ? 'event.stopPropagation(); ' : '';
  return `<span role="button" tabindex="0" class="az-sim-stat-chip ${cls} is-mp-interactive" data-mp-pop="${id}" onmouseenter="openMpPopoverFromEl(this, false)" onmouseleave="scheduleMpPopoverClose()" onclick="${stopBit}toggleMpPopoverFromEl(this)" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();${stopBit}toggleMpPopoverFromEl(this);}"><span>${escapeOcrHtml(label)}</span><span class="az-mp-chip-caret" aria-hidden="true">▾</span></span>`;
}

function ensureMpPopoverEl() {
  let el = document.getElementById('azMpPopover');
  if (!el) {
    el = document.createElement('div');
    el.id = 'azMpPopover';
    el.className = 'az-mp-popover';
    el.setAttribute('role', 'dialog');
    el.hidden = true;
    el.addEventListener('mouseenter', () => {
      cancelMpPopoverClose();
    });
    el.addEventListener('mouseleave', () => {
      if (!azMpPopoverPinned) scheduleMpPopoverClose(110);
    });
    document.body.appendChild(el);
  }
  if (!azMpPopoverGlobalsBound) {
    azMpPopoverGlobalsBound = true;
    document.addEventListener('click', (e) => {
      const pop = document.getElementById('azMpPopover');
      if (!pop || pop.hidden) return;
      if (pop.contains(e.target)) return;
      if (e.target && e.target.closest && e.target.closest('[data-mp-pop]')) return;
      closeMpPopover();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const pop = document.getElementById('azMpPopover');
        if (pop && !pop.hidden) {
          closeMpPopover();
          e.stopPropagation();
        }
      }
    }, true);
  }
  return el;
}

function cancelMpPopoverClose() {
  if (azMpPopoverCloseTimer) {
    clearTimeout(azMpPopoverCloseTimer);
    azMpPopoverCloseTimer = 0;
  }
}

function closeMpPopover() {
  cancelMpPopoverClose();
  azMpPopoverPinned = false;
  azMpPopoverCurrentId = '';
  const el = document.getElementById('azMpPopover');
  if (el) el.hidden = true;
}

function scheduleMpPopoverClose(delayMs = 170) {
  if (azMpPopoverPinned) return;
  cancelMpPopoverClose();
  azMpPopoverCloseTimer = setTimeout(() => {
    azMpPopoverCloseTimer = 0;
    if (!azMpPopoverPinned) closeMpPopover();
  }, delayMs);
}

function positionMpPopover(popEl, anchorEl) {
  if (!popEl || !anchorEl) return;
  const rect = anchorEl.getBoundingClientRect();
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 800;
  popEl.style.left = '12px';
  popEl.style.top = '12px';
  const popRect = popEl.getBoundingClientRect();
  const pw = popRect.width || 370;
  const ph = popRect.height || 260;

  let left = rect.left;
  if (left + pw > vw - 12) left = vw - pw - 12;
  if (left < 12) left = 12;

  let top = rect.bottom + 8;
  if (top + ph > vh - 12 && rect.top - ph - 8 >= 12) {
    top = rect.top - ph - 8;
  } else if (top + ph > vh - 12) {
    top = Math.max(12, vh - ph - 12);
  }
  popEl.style.left = `${Math.round(left)}px`;
  popEl.style.top = `${Math.round(top)}px`;
}

function openMpPopoverFromEl(anchorEl, pin = false) {
  if (!anchorEl) return;
  const id = anchorEl.getAttribute('data-mp-pop');
  if (!id || !azMpPopoverRegistry.has(id)) return;
  cancelMpPopoverClose();
  const data = azMpPopoverRegistry.get(id);
  const popEl = ensureMpPopoverEl();
  azMpPopoverCurrentId = id;
  if (pin) azMpPopoverPinned = true;

  const candSp = data.candidateSp;
  const candImgHtml = candSp
    ? `<img class="az-mp-pop-cand-img" src="${getSpriteUrl(candSp.sprite)}" onerror="onSpriteError(this,'${candSp.sprite}','${candSp.sprite}',${candSp.num})" alt="" />`
    : '';
  const candPrefix = candSp ? `${azPick(candSp)} · ` : '';
  const subKey = data.mode === 'gap' ? 'azMpPopGapSub' : 'azMpPopAllSub';
  const rowsHtml = (data.targets || []).map(mt => {
    const tsp = mt.speciesEntry;
    if (!tsp) return '';
    const tpPills = (tsp.types || ['Normal']).map(tp => {
      const ti = TYPE_INFO[tp] || TYPE_INFO.Normal;
      return `<span class="az-list-type-pill" style="${getTypeContrastStyleFromHex(ti.color)}">${escapeOcrHtml(azPick(ti))}</span>`;
    }).join('');
    const moveName = mt.move ? azPick(mt.move) : '';
    const reasonKey = mt.reason ? `azMetaMpReason_${mt.reason}` : '';
    const reasonTxt = reasonKey ? t(reasonKey) : '';
    return `
      <button type="button" class="az-mp-pop-row${mt.fillsGap ? ' is-gap' : ''}" onclick="openMetaThreatFromPopover('${escapeOcrHtml(tsp.id)}')">
        <div class="az-mp-pop-left">
          <img src="${getSpriteUrl(tsp.sprite)}" onerror="onSpriteError(this,'${tsp.sprite}','${tsp.sprite}',${tsp.num})" alt="" />
          <div class="az-mp-pop-mon">
            <div class="az-mp-pop-mon-name">${mt.simRank ? `<span class="az-mp-pop-rk">#${mt.simRank}</span>` : ''}${escapeOcrHtml(azPick(tsp))}</div>
            <div class="az-list-type-grp">${tpPills}</div>
          </div>
        </div>
        <div class="az-mp-pop-right">
          <div class="az-mp-pop-move">${escapeOcrHtml(moveName ? `${moveName} ${mt.mult}×` : `${mt.mult}×`)}</div>
          <div class="az-mp-pop-tags">
            ${reasonTxt ? `<span class="az-mp-pop-reason">${escapeOcrHtml(reasonTxt)}${mt.canOhko === false ? ` · ${escapeOcrHtml(t('azMetaHit2Tag'))}` : ''}</span>` : ''}
            ${mt.fillsGap ? `<span class="az-mp-pop-gap-tag">${escapeOcrHtml(t('azMpPopGapBadge'))}</span>` : ''}
          </div>
        </div>
      </button>`;
  }).join('');

  popEl.innerHTML = `
    <div class="az-mp-pop-head">
      <div class="az-mp-pop-title-grp">
        ${candImgHtml}
        <span class="az-mp-pop-title">${escapeOcrHtml(candPrefix + data.title)}</span>
      </div>
      <button type="button" class="az-mp-pop-close" onclick="closeMpPopover()" aria-label="${escapeOcrHtml(t('btnClose'))}">×</button>
    </div>
    <p class="az-mp-pop-sub">${escapeOcrHtml(t(subKey))}</p>
    <div class="az-mp-pop-list">${rowsHtml}</div>
    <div class="az-mp-pop-foot">${escapeOcrHtml(t('azMpPopClickHint'))}</div>`;

  popEl.hidden = false;
  positionMpPopover(popEl, anchorEl);
}

function toggleMpPopoverFromEl(anchorEl) {
  if (!anchorEl) return;
  const id = anchorEl.getAttribute('data-mp-pop');
  const popEl = document.getElementById('azMpPopover');
  if (popEl && !popEl.hidden && azMpPopoverPinned && azMpPopoverCurrentId === id) {
    closeMpPopover();
    return;
  }
  openMpPopoverFromEl(anchorEl, true);
}

function openMetaThreatFromPopover(speciesId) {
  closeMpPopover();
  if (!speciesId) return;
  const rows = (azLatestCtx && azLatestCtx.analysis && azLatestCtx.analysis.metaThreats && azLatestCtx.analysis.metaThreats.rows) || [];
  const matchIdx = rows.findIndex(r => r && r.speciesId === speciesId);
  if (!azState.folderSelectedKey) azState.folderSelectedKey = {};
  if (matchIdx >= 0) {
    azState.folderSelectedKey.meta = `meta_${speciesId}_${matchIdx}`;
  }
  openAzFolderModal('meta', { tab: 'all' });
}

function toggleFinderFilters() {
  azState.finderFiltersOpen = !azState.finderFiltersOpen;
  if (azLatestCtx && azState.openFolderId === 'finder') {
    renderAzFlipModalContents('finder', azLatestCtx, { preserveScroll: true });
  }
}

function buildAzExplorer_finder(ctx, tab, query) {
  const { A, fullAnalysis, baseOpts } = ctx;
  if (tab === 'empty') {
    let rec = ctx._emptyRecCache;
    if (rec === undefined) {
      rec = typeof A.recommendForEmptySlots === 'function' ? A.recommendForEmptySlots(currentParty, baseOpts) : null;
      ctx._emptyRecCache = rec;
    }
    const items = [];
    const targetSlotNum = (rec && rec.targetSlot != null ? rec.targetSlot : 0) + 1;
    let emptyExtraBarHtml = '';
    if (rec && rec.applicable) {
      const resistPills = (rec.needResistTypes || []).slice(0, 4).map(r => renderAzTypePill(r.type)).join('');
      const offPills = (rec.needOffenseTypes || []).slice(0, 4).map(tp => renderAzTypePill(tp)).join('');
      const partnerHint = rec.anyEntryPartnerCount > 0
        ? `<span class="az-sim-stat-chip ${rec.allEntryPartnerCount > 0 ? 'is-good' : 'is-info'}">${escapeOcrHtml(rec.allEntryPartnerCount > 0 ? t('azRecEntryPartnerSummaryAll', { all: rec.allEntryPartnerCount, any: rec.anyEntryPartnerCount }) : t('azRecEntryPartnerSummary', { any: rec.anyEntryPartnerCount }))}</span>`
        : '';
      emptyExtraBarHtml = `
        <div class="az-finder-summary-bar">
          <div class="az-finder-summary-chips">
            <span class="az-chip info">#${targetSlotNum} ${escapeOcrHtml(t('azRecTargetSlotLbl'))}</span>
            ${partnerHint}
            ${resistPills ? `<span class="az-finder-sum-grp"><span class="az-finder-sum-lbl">${escapeOcrHtml(t('azRecSecResists'))}</span>${resistPills}</span>` : ''}
            ${offPills ? `<span class="az-finder-sum-grp"><span class="az-finder-sum-lbl">${escapeOcrHtml(t('azRecSecOffense'))}</span>${offPills}</span>` : ''}
          </div>
          <button type="button" class="btn btn-outline-neutral" style="height:28px;font-size:11.5px;flex-shrink:0;" onclick="setAzFolderModalTab('finder', 'db')">${escapeOcrHtml(t('azRecBtnFinder'))}</button>
        </div>`;
    }
    if (rec && rec.applicable && rec.candidates && rec.candidates.length) {
      rec.candidates.forEach(c => {
        const sp = c.speciesEntry;
        const resists = c.defResists || [];
        const offHits = c.offHits || [];
        const sm = c.simMeta;
        const epMatches = Array.isArray(c.entryPartnerMatches) ? c.entryPartnerMatches : [];
        const epBadgeText = c.isAllEntryPartner
          ? t('azRecEntryPartnerAll', { matched: c.entryPartnerCount, total: c.entryPartnerTotalTracked })
          : (c.entryPartnerTotalTracked >= 2
            ? t('azRecEntryPartnerSome', { matched: c.entryPartnerCount, total: c.entryPartnerTotalTracked })
            : t('azRecEntryPartnerSingle'));
        const mpTargets = Array.isArray(c.strongMetaTargets) ? c.strongMetaTargets : [];
        const rightChip = epMatches.length
          ? `<span class="az-sim-stat-chip ${c.isAllEntryPartner ? 'is-good' : 'is-info'}">${escapeOcrHtml(c.isAllEntryPartner ? `★ ${c.entryPartnerCount}/${c.entryPartnerTotalTracked}` : (c.entryPartnerTotalTracked >= 2 ? `${c.entryPartnerCount}/${c.entryPartnerTotalTracked}` : `#${c.entryPartnerBestRank}`))}</span>`
          : (c.strongMetaCount > 0
            ? renderMpInteractiveChip({
                label: t('azRecMpCandChip', { count: c.strongMetaCount }),
                cls: c.isMetaStrongCand ? 'is-good' : 'is-info',
                candidateSp: sp,
                targets: mpTargets,
                mode: 'all',
                stopProp: true
              })
            : `<span class="az-stat-mono">S ${sp.bs.spe} · ${c.bst}</span>`);
        const leftTypePillsHtml = (sp.types || ['Normal']).map(tp => {
          const ti = TYPE_INFO[tp] || TYPE_INFO.Normal;
          return `<span class="az-list-type-pill" style="${getTypeContrastStyleFromHex(ti.color)}">${escapeOcrHtml(azPick(ti))}</span>`;
        }).join('');
        const epSubBit = epMatches.length
          ? epMatches.slice(0, 2).map(m => `${azPick(m.speciesEntry)}#${m.rank}`).join(' ')
          : '';
        const mpSubBit = (!epMatches.length && resists.length)
          ? resists.slice(0, 2).map(x => `${azPick(TYPE_INFO[x.type])} ${fmtMultLabel(x.mult)}`).join(' ')
          : '';
        const subMetaTxt = [epSubBit, mpSubBit].filter(Boolean).join(' · ');
        items.push({
          key: `rec_${c.speciesId}`,
          searchStr: [...azSpeciesSearchTerms(sp), ...resists.flatMap(x => azTypeSearchTerms(x.type)), ...epMatches.map(m => azPick(m.speciesEntry))],
          html: `
            <div class="az-fm-item-top">
              <div class="az-fm-item-left">
                <img src="${getSpriteUrl(sp.sprite)}" onerror="onSpriteError(this,'${sp.sprite}','${sp.sprite}',${sp.num})" alt="" />
                <span class="az-fm-item-title">${escapeOcrHtml(azPick(sp))}</span>
              </div>
              ${rightChip}
            </div>
            <div class="az-fm-item-sub az-fm-item-sub-flex">
              <span class="az-list-type-grp">${leftTypePillsHtml}</span>
              ${subMetaTxt ? `<span>${escapeOcrHtml(subMetaTxt)}</span>` : ''}
            </div>`,
          renderDetail: () => {
            const statusBadges = [
              c.metaRisk ? renderAzRiskTierBadge(c.metaRisk, { mode: 'meta', hideRank: true }) : '',
              epMatches.length ? `<span class="az-sim-stat-chip ${c.isAllEntryPartner ? 'is-good' : 'is-info'}">${escapeOcrHtml(epBadgeText)}</span>` : '',
              c.megaConflict ? `<span class="az-chip warn">${escapeOcrHtml(t('azRecMegaConflict'))}</span>` : ''
            ].filter(Boolean).join('');
            const actionsHtml = `
              <button type="button" class="btn btn-outline-neutral az-meta-act-btn" onclick="compareEmptyRecCandidate('${sp.id}')">${escapeOcrHtml(t('azFinderBtnCompare'))}</button>
              <button type="button" class="btn btn-primary-cta az-meta-act-btn" onclick="applyEmptyRecCandidate('${sp.id}')">${escapeOcrHtml(t('azRecBtnAdd', { slot: targetSlotNum }))}</button>`;
            const cardHtml = renderCandidate16x9SheetCard(sp, c.slotTemplate, {
              rank: c.rankedRank || null,
              statusHtml: statusBadges,
              actionsHtml
            });
            const cautions = Array.isArray(c.cautionWeaks) ? c.cautionWeaks : [];
            const partnerBox = epMatches.length
              ? `<div class="az-meta-diag-box is-full">
                   <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azCandSecPartner'))}</span></div>
                   <div class="az-pair-tags">
                     ${epMatches.map(m => `<span class="az-rec-partner-chip"><img src="${getSpriteUrl(m.speciesEntry.sprite)}" onerror="onSpriteError(this,'${m.speciesEntry.sprite}','${m.speciesEntry.sprite}',${m.speciesEntry.num})" alt="" /><span>${escapeOcrHtml(azPick(m.speciesEntry))}</span><strong>#${m.rank}</strong></span>`).join('')}
                   </div>
                 </div>`
              : '';
            const coverageBox = (resists.length || offHits.length || cautions.length)
              ? `<div class="az-meta-diag-box${c.strongMetaCount > 0 ? '' : ' is-full'}">
                   <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azCandSecCoverage'))}</span></div>
                   <div class="az-pair-tags">
                     ${resists.map(x => `<span class="az-chip good">${escapeOcrHtml(azPick(TYPE_INFO[x.type]))} ${fmtMultLabel(x.mult)}</span>`).join('')}
                     ${offHits.map(tp => `<span class="az-chip info">2× ${escapeOcrHtml(azPick(TYPE_INFO[tp]))}</span>`).join('')}
                     ${cautions.map(tp => `<span class="az-chip warn">${escapeOcrHtml(t('azRecCandCautionLbl'))} ${escapeOcrHtml(azPick(TYPE_INFO[tp]))}</span>`).join('')}
                   </div>
                 </div>`
              : '';
            const metaBox = c.strongMetaCount > 0
              ? `<div class="az-meta-diag-box${(resists.length || offHits.length || cautions.length) ? '' : ' is-full'}">
                   <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azCandSecMeta'))}</span></div>
                   <div class="az-pair-tags">
                     ${renderMpInteractiveChip({ label: t('azRecMpCandChip', { count: c.strongMetaCount }), cls: c.isMetaStrongCand ? 'is-good' : 'is-info', candidateSp: sp, targets: mpTargets, mode: 'all' })}
                     ${c.strongMetaGapCount > 0 ? renderMpInteractiveChip({ label: t('azRecMpGapChip', { count: c.strongMetaGapCount }), cls: 'is-warn', candidateSp: sp, targets: mpTargets, mode: 'gap' }) : ''}
                     ${mpTargets.slice(0, 5).map(mt => `<span class="az-chip ${mt.fillsGap ? 'good' : ''}">${mt.fillsGap ? '★' : ''}${escapeOcrHtml(azPick(mt.speciesEntry))} (${mt.mult}×)</span>`).join('')}
                   </div>
                 </div>`
              : '';
            const rankedItemsBox = (c.rankedHeldItems && c.rankedHeldItems.items && c.rankedHeldItems.items.length)
              ? `<div class="az-meta-diag-box is-full">
                   <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azCandSecItems'))}</span></div>
                   <div class="az-pair-tags">
                     ${renderAzRankedItemPills(c.rankedHeldItems, { limit: 5, pickedItemId: c.slotTemplate ? c.slotTemplate.itemId : '' })}
                   </div>
                 </div>`
              : '';
            const simBox = '';
            return `
              <div class="az-meta-detail-wrap">
                ${cardHtml}
                <div class="az-meta-diag-grid">
                  ${partnerBox}
                  ${coverageBox}
                  ${metaBox}
                  ${rankedItemsBox}
                  ${simBox}
                </div>
              </div>`;
          }
        });
      });
    } else {
      items.push({
        key: 'rec_full',
        searchStr: '',
        html: `<div class="az-fm-item-top"><span class="az-fm-item-title">${escapeOcrHtml(t('azRecTitle'))}</span><span class="az-chip good">6/6</span></div>`,
        renderDetail: () => `
          <div class="az-fm-detail-card">
            <div class="az-fm-detail-head">
              <div class="az-fm-detail-title"><span>${escapeOcrHtml(t('azRecTitle'))}</span><span class="az-chip good">6/6</span></div>
              <button type="button" class="btn btn-primary-cta" style="height:32px;font-size:12px;" onclick="setAzFolderModalTab('finder', 'db')">${escapeOcrHtml(t('azFldTab_finder_db'))}</button>
            </div>
            <div class="modal-subhint">${escapeOcrHtml(t('azFinderSub'))}</div>
          </div>`
      });
    }
    const emptyCnt = (rec && rec.emptySlotIndices) ? rec.emptySlotIndices.length : 0;
    return {
      subline: rec && rec.applicable ? t('azRecSubCount', { empty: emptyCnt, slot: targetSlotNum }) : t('azRecTitle'),
      extraBarHtml: emptyExtraBarHtml,
      items: items.filter(it => azMatchesQuery(query, it.searchStr))
    };
  }

  const f = azState.finder;
  const rankedMeta = (A && typeof A.getCachedLiveRankedMeta === 'function')
    ? A.getCachedLiveRankedMeta()
    : null;
  const rankedListForMode = rankedMeta
    ? (fullAnalysis.battleMode === 'singles' ? rankedMeta.singles : rankedMeta.doubles)
    : null;
  const rankedActive = Boolean(Array.isArray(rankedListForMode) && rankedListForMode.length > 0);
  const typeOpts = (sel) => `<option value="">${escapeOcrHtml(t('azFinderAnyType'))}</option>` + A.ALL_TYPES.map(tp => `<option value="${tp}" ${sel === tp ? 'selected' : ''}>${escapeOcrHtml(azPick(TYPE_INFO[tp]))}</option>`).join('');
  const rolesList = ROLE_DEFS_BY_MODE[fullAnalysis.battleMode] || ROLE_DEFS_BY_MODE.doubles;
  const roleOpts = `<option value="">${escapeOcrHtml(t('azFinderAnyRole'))}</option>` + rolesList.map(r => `<option value="${r.key}" ${f.roleKey === r.key ? 'selected' : ''}>${escapeOcrHtml(t(r.labelKey))}</option>`).join('');
  const slotOpts = Array.from({ length: 6 }, (_, idx) => {
    const rs = fullAnalysis.resolvedSlots[idx];
    const lbl = rs && !rs.empty ? `#${idx + 1} ${azPick(rs.activeSp)}` : `#${idx + 1} (${t('azEmptySlotCta')})`;
    return `<option value="${idx}" ${azState.finderTargetSlot === idx ? 'selected' : ''}>${escapeOcrHtml(lbl)}</option>`;
  }).join('');

  const effectiveSort = rankedActive
    ? ((f.sortBy === 'simWinrate' || f.sortBy === 'simUsage') ? 'simThreat' : (f.sortBy || 'simThreat'))
    : ((f.sortBy === 'simThreat' || f.sortBy === 'simWinrate' || f.sortBy === 'simUsage') ? 'metaPressure' : (f.sortBy || 'metaPressure'));
  const activeFilterCount = [f.resist1, f.resist2, f.roleKey, f.offType].filter(Boolean).length;
  const hasQuery = Boolean(activeFilterCount > 0 || f.threatTargetId || f.sortBy === 'metaPressure');
  const filtersExpanded = Boolean(azState.finderFiltersOpen || activeFilterCount > 0);
  const threatSp = f.threatTargetId && D.dex[f.threatTargetId] ? D.dex[f.threatTargetId] : null;
  const threatBannerHtml = threatSp
    ? `<div class="az-finder-threat-banner">
         <span>${escapeOcrHtml(t('azFinderThreatBanner', { name: azPick(threatSp) }))}</span>
         <button type="button" class="az-mini-btn" onclick="clearFinderThreatTarget()">${escapeOcrHtml(t('azFinderThreatClear'))}</button>
       </div>`
    : '';
  const partyMp = fullAnalysis.metaThreats && fullAnalysis.metaThreats.metaPressure;
  const partyMpUi = getAzMetaPressureUi(partyMp);
  const mpBannerHtml = (partyMpUi && !threatSp && (partyMp.level === 'none' || partyMp.level === 'few'))
    ? `<div class="az-finder-mp-banner ${partyMpUi.tone.cls}">
         <div class="az-finder-mp-left">
           <span class="az-sim-stat-chip ${partyMpUi.tone.sim}" style="cursor:help;" title="${escapeOcrHtml(partyMpUi.tipText)}">${escapeOcrHtml(partyMpUi.levelLabel)} · ${escapeOcrHtml(partyMpUi.countLabel)} ⓘ</span>
           <span>${escapeOcrHtml(t('azFinderMpBanner', { level: partyMpUi.levelLabel, count: partyMp.strongSlotCount, core: partyMp.coreThreatCount, pressured: partyMp.pressuredCount }))}</span>
         </div>
         ${effectiveSort !== 'metaPressure' ? `<button type="button" class="az-mini-btn mega-on" onclick="updateFinderFilter('sortBy', 'metaPressure')">${escapeOcrHtml(t('azFinderMpSortBtn'))}</button>` : ''}
       </div>`
    : '';
  const simSortOptionsHtml = rankedActive
    ? `<option value="simThreat" ${effectiveSort === 'simThreat' ? 'selected' : ''}>${escapeOcrHtml(t('azFinderSortRankedTop'))}</option>
       <option value="metaPressure" ${effectiveSort === 'metaPressure' ? 'selected' : ''}>${escapeOcrHtml(t('azFinderSortMetaPressure'))}</option>`
    : `<option value="metaPressure" ${effectiveSort === 'metaPressure' ? 'selected' : ''}>${escapeOcrHtml(t('azFinderSortMetaPressure'))}</option>`;
  const extraBarHtml = `
    <div style="display:flex;flex-direction:column;gap:8px;">
      ${threatBannerHtml}
      ${mpBannerHtml}
      <div class="az-finder-compact-bar">
        <div class="az-finder-compact-left">
          <button type="button" class="btn ${filtersExpanded ? 'btn-accent-soft' : 'btn-outline-neutral'} az-finder-filter-btn" onclick="toggleFinderFilters()">
            <span>${escapeOcrHtml(t('azFinderFilterToggle'))}</span>
            ${activeFilterCount > 0 ? `<span class="az-finder-filter-badge">${activeFilterCount}</span>` : ''}
            <span aria-hidden="true">${filtersExpanded ? '▴' : '▾'}</span>
          </button>
          <label class="az-finder-inline-ctrl">
            <span>${escapeOcrHtml(t('azFinderTargetSlot'))}</span>
            <select class="ctrl-select" onchange="setAzState('finderTargetSlot', Number(this.value))">${slotOpts}</select>
          </label>
          ${hasQuery ? `<button type="button" class="btn btn-outline-neutral" id="azFinderResetBtn" style="height:28px;font-size:11.5px;padding:0 10px;" onclick="resetFinderFilters()">${escapeOcrHtml(t('azFinderReset'))}</button>` : ''}
        </div>
        <div class="az-finder-compact-right">
          <label class="az-finder-inline-ctrl">
            <span>${escapeOcrHtml(t('azFinderSort'))}</span>
            <select class="ctrl-select" onchange="updateFinderFilter('sortBy', this.value)">
              ${simSortOptionsHtml}
              <option value="spe" ${effectiveSort === 'spe' ? 'selected' : ''}>${escapeOcrHtml(t('azFinderSortSpe'))}</option>
              <option value="speAsc" ${effectiveSort === 'speAsc' ? 'selected' : ''}>${escapeOcrHtml(t('azFinderSortSpeAsc'))}</option>
              <option value="bst" ${effectiveSort === 'bst' ? 'selected' : ''}>${escapeOcrHtml(t('azFinderSortBst'))}</option>
              <option value="hp" ${effectiveSort === 'hp' ? 'selected' : ''}>${escapeOcrHtml(t('azFinderSortHp'))}</option>
              <option value="def" ${effectiveSort === 'def' ? 'selected' : ''}>${escapeOcrHtml(t('azFinderSortDef'))}</option>
              <option value="spd" ${effectiveSort === 'spd' ? 'selected' : ''}>${escapeOcrHtml(t('azFinderSortSpd'))}</option>
            </select>
          </label>
        </div>
      </div>
      ${filtersExpanded ? `
        <div class="az-finder-filter-drawer">
          <div class="az-finder-filters">
            <div class="az-filter-field"><span>${escapeOcrHtml(t('azFinderResist1'))}</span><select class="ctrl-select" onchange="updateFinderFilter('resist1', this.value)">${typeOpts(f.resist1)}</select></div>
            <div class="az-filter-field"><span>${escapeOcrHtml(t('azFinderResist2'))}</span><select class="ctrl-select" onchange="updateFinderFilter('resist2', this.value)">${typeOpts(f.resist2)}</select></div>
            <div class="az-filter-field"><span>${escapeOcrHtml(t('azFinderRole'))}</span><select class="ctrl-select" onchange="updateFinderFilter('roleKey', this.value)">${roleOpts}</select></div>
            <div class="az-filter-field"><span>${escapeOcrHtml(t('azFinderOffType'))}</span><select class="ctrl-select" onchange="updateFinderFilter('offType', this.value)">${typeOpts(f.offType)}</select></div>
          </div>
          <div class="az-finder-toggles-row">
            <label><input type="checkbox" ${f.champOnly ? 'checked' : ''} onchange="updateFinderFilter('champOnly', this.checked)" /><span>${escapeOcrHtml(t('azFinderChampOnly'))}</span></label>
            <label><input type="checkbox" ${f.includeMega ? 'checked' : ''} onchange="updateFinderFilter('includeMega', this.checked)" /><span>${escapeOcrHtml(t('azFinderIncludeMega'))}</span></label>
          </div>
        </div>` : ''}
    </div>`;

  const activeSpeciesIds = ((fullAnalysis.resolvedSlots || []).filter(s => s && !s.empty && s.activeSp).map(s => s.activeSp.id));
  const fullMetaRows = (fullAnalysis.metaThreats && fullAnalysis.metaThreats.rows) || [];
  const vulnMetaThreats = fullMetaRows.filter(r => r.verdict !== 'favorable');
  const targetSlot = Math.max(0, Math.min(5, Number(azState.finderTargetSlot) || 0));
  const sharedSearchOpts = {
    battleMode: fullAnalysis.battleMode,
    metaSource: azState.metaSource,
    includeModifiers: azState.includeModifiers,
    activeSpeciesIds,
    excludeParty: currentParty,
    replaceSlotIndex: targetSlot,
    vulnerableThreats: vulnMetaThreats,
    metaThreatRows: fullMetaRows,
    metaPressureLevel: (partyMp && partyMp.level) || '',
    champOnly: f.champOnly,
    includeMega: f.includeMega
  };

  let res = { totalMatches: 0, items: [] };
  if (hasQuery) {
    res = A.searchSwapCandidates({
      ...sharedSearchOpts,
      resistTypes: [f.resist1, f.resist2].filter(Boolean),
      roleKey: f.roleKey,
      offenseType: f.offType,
      threatTargetId: f.threatTargetId || '',
      threatAtkTypes: Array.isArray(f.threatAtkTypes) ? f.threatAtkTypes : [],
      sortBy: effectiveSort,
      limit: 40
    });
  } else {
    const defaultDbSort = rankedActive ? 'simThreat' : 'bst';
    res = A.searchSwapCandidates({
      ...sharedSearchOpts,
      sortBy: effectiveSort || defaultDbSort,
      limit: 40
    });
  }

  const items = res.items.map(it => {
    const sp = it.speciesEntry;
    const bs = sp.bs;
    const multTags = Object.entries(it.defMults || {}).map(([tp, info]) => `<span class="az-chip ${info.mult === 0 ? 'info' : 'good'}">${escapeOcrHtml(azPick(TYPE_INFO[tp]))} ${fmtMultLabel(info.mult)}${info.modifier ? '★' : ''}</span>`).join(' ');
    const roleMoves = (Array.isArray(it.matchedRoleMoves) ? it.matchedRoleMoves : (it.matchedMoves || [])).slice(0, 3);
    const offMoves = (Array.isArray(it.matchedOffenseMoves) ? it.matchedOffenseMoves : []).slice(0, 3);
    const leftTypePillsHtml = (sp.types || ['Normal']).map(tp => {
      const ti = TYPE_INFO[tp] || TYPE_INFO.Normal;
      return `<span class="az-list-type-pill" style="${getTypeContrastStyleFromHex(ti.color)}">${escapeOcrHtml(azPick(ti))}</span>`;
    }).join('');
    const mpTargetsAll = Array.isArray(it.strongMetaTargets) ? it.strongMetaTargets : [];
    const rightMetricHtml = (effectiveSort === 'metaPressure' && it.strongMetaCount > 0)
      ? renderMpInteractiveChip({
          label: `${t('azRecMpCandChip', { count: it.strongMetaCount })}${it.strongMetaGapCount > 0 ? ` · ★${it.strongMetaGapCount}` : ''}`,
          cls: it.isMetaStrongCand ? 'is-good' : 'is-info',
          candidateSp: sp,
          targets: mpTargetsAll,
          mode: 'all',
          stopProp: true
        })
      : (rankedActive && it.metaRisk && it.metaRisk.rank
        ? renderAzRiskTierBadge(it.metaRisk, { mode: 'compact' })
        : `<span class="az-stat-mono">S ${bs.spe} · ${it.bst}</span>`);
    const rankSub = (rankedActive && effectiveSort === 'metaPressure' && it.metaRisk && it.metaRisk.rank)
      ? ` · ${t('azRiskCompactRank', { label: getAzRiskTierLabel(it.metaRisk.tier), rank: it.metaRisk.rank })}`
      : '';
    const partnerSub = (rankedActive && it.rankedPartnerMatches && it.rankedPartnerMatches[0])
      ? ` · ★${azPick(it.rankedPartnerMatches[0].speciesEntry)} #${it.rankedPartnerMatches[0].rank}`
      : '';
    const candNatObj = (it.rankedTopNature && NATURES[it.rankedTopNature]) ? NATURES[it.rankedTopNature] : null;
    const candNatSub = candNatObj ? ` · ${azPick(candNatObj)}` : '';

    return {
      key: sp.id,
      searchStr: [...azSpeciesSearchTerms(sp), azPick(it.bestAbility), ...(candNatObj ? [azPick(candNatObj), candNatObj.name] : []), ...roleMoves.map(m => azPick(m)), ...offMoves.map(m => azPick(m))],
      html: `
        <div class="az-fm-item-top">
          <div class="az-fm-item-left">
            <img src="${getSpriteUrl(sp.sprite)}" onerror="onSpriteError(this,'${sp.sprite}','${sp.sprite}',${sp.num})" alt="" />
            <span class="az-fm-item-title">${escapeOcrHtml(azPick(sp))}</span>
          </div>
          ${rightMetricHtml}
        </div>
        <div class="az-fm-item-sub az-fm-item-sub-flex">
          <span class="az-list-type-grp">${leftTypePillsHtml}</span>
          <span>${escapeOcrHtml(azPick(it.bestAbility))}${escapeOcrHtml(candNatSub)}${escapeOcrHtml(rankSub)}${escapeOcrHtml(partnerSub)}</span>
        </div>`,
      renderDetail: () => {
        const preferredMoves = (it.matchedMoves || []).map(m => m.id);
        const tpl = A.buildCandidateSlotTemplate(sp.id, {
          battleMode,
          metaSource: azState.metaSource,
          abilityId: it.bestAbilityId,
          party: currentParty,
          replaceSlotIndex: targetSlot,
          preferredMoves
        });
        let diffHtml = '';
        if (tpl) {
          if (!ctx._swapDiffCache) ctx._swapDiffCache = new Map();
          const diffKey = `${targetSlot}_${sp.id}_${preferredMoves.join(',')}`;
          let diff = ctx._swapDiffCache.get(diffKey);
          if (!diff) {
            diff = A.compareSwapDiff(currentParty, targetSlot, tpl, { ...baseOpts, pickedSlotSet: null, skipMetaThreats: false });
            ctx._swapDiffCache.set(diffKey, diff);
          }
          const fmtDelta = (v, inv) => v === 0 ? `<span class="az-diff-delta flat">(=0)</span>` : `<span class="az-diff-delta ${(inv ? v < 0 : v > 0) ? 'good' : 'bad'}">(${v > 0 ? '+' + v : v})</span>`;
          const resPills = [...new Set([...diff.resolvedCritTypes, ...diff.resolvedOverlapTypes])].map(tp => renderAzTypePill(tp)).join('');
          const addPills = [...new Set([...diff.newCritTypes, ...diff.newOverlapTypes])].map(tp => renderAzTypePill(tp)).join('');
          const metaCard = diff.metaVulnDelta != null
            ? `<div class="az-diff-card"><span class="az-diff-lbl">${escapeOcrHtml(t('azSandboxMetaVuln'))}</span><div class="az-diff-val">${diff.metaVulnBefore} → ${diff.metaVulnAfter} ${fmtDelta(diff.metaVulnDelta, true)}</div></div>`
            : '';
          const metaStrongCard = diff.metaStrongDelta != null
            ? `<div class="az-diff-card"><span class="az-diff-lbl">${escapeOcrHtml(t('azSandboxMetaStrong'))}</span><div class="az-diff-val">${diff.metaStrongBefore} → ${diff.metaStrongAfter} ${fmtDelta(diff.metaStrongDelta, false)}</div></div>`
            : '';
          diffHtml = `
            <div class="az-meta-diag-box is-full">
              <div class="az-subsec-head">
                <span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azFmCurrentCompareTag'))}</span>
                <span class="az-chip info">#${targetSlot + 1}</span>
              </div>
              <div class="az-sandbox-diffs">
                <div class="az-diff-card"><span class="az-diff-lbl">${escapeOcrHtml(t('azSandboxCrit'))}</span><div class="az-diff-val">${diff.before.defense.criticalTypes.length} → ${diff.after.defense.criticalTypes.length} ${fmtDelta(diff.critDelta, true)}</div></div>
                <div class="az-diff-card"><span class="az-diff-lbl">${escapeOcrHtml(t('azSandboxOverlap'))}</span><div class="az-diff-val">${diff.before.defense.overlapTypes.length} → ${diff.after.defense.overlapTypes.length} ${fmtDelta(diff.overlapDelta, true)}</div></div>
                <div class="az-diff-card"><span class="az-diff-lbl">${escapeOcrHtml(t('azSandboxOff'))}</span><div class="az-diff-val">${diff.before.offense.coveredCount}/18 → ${diff.after.offense.coveredCount}/18 ${fmtDelta(diff.offenseDelta, false)}</div></div>
                ${metaCard}
                ${metaStrongCard}
              </div>
              ${resPills ? `<div class="az-pair-tags"><span class="az-weak-group-lbl">${escapeOcrHtml(t('azSandboxResolved'))}</span>${resPills}</div>` : ''}
              ${addPills ? `<div class="az-pair-tags"><span class="az-weak-group-lbl">${escapeOcrHtml(t('azSandboxAdded'))}</span>${addPills}</div>` : ''}
            </div>`;
        }
        const mpTargets = mpTargetsAll;
        const statusHtml = [
          (it.metaRisk && it.metaRisk.rank) ? renderAzRiskTierBadge(it.metaRisk, { mode: 'meta', hideRank: Boolean(rankedActive && it.rankedRank) }) : '',
          (it.threatCounterInfo && it.threatCounterInfo.bestSeMove)
            ? `<span class="az-sim-stat-chip is-warn">${escapeOcrHtml(t('azFinderSeCounterTag', { move: azPick(it.threatCounterInfo.bestSeMove), mult: it.threatCounterInfo.bestSeMult }))}</span>`
            : (it.strongMetaGapCount > 0 ? renderMpInteractiveChip({ label: t('azRecMpGapChip', { count: it.strongMetaGapCount }), cls: 'is-good', candidateSp: sp, targets: mpTargets, mode: 'gap' }) : '')
        ].filter(Boolean).join('');
        const actionsHtml = `
          <button type="button" class="btn btn-outline-neutral az-meta-act-btn" onclick="compareFinderCandidate('${sp.id}')">${escapeOcrHtml(t('azFinderBtnCompare'))}</button>
          <button type="button" class="btn btn-primary-cta az-meta-act-btn" onclick="applyFinderCandidate('${sp.id}')">${escapeOcrHtml(t('azFinderBtnApply'))}</button>`;
        const cardHtml = renderCandidate16x9SheetCard(sp, tpl, {
          rank: rankedActive ? it.rankedRank : null,
          rankedUrl: it.rankedUrl || '',
          statusHtml,
          actionsHtml
        });

        const hasMatched = Boolean(multTags || roleMoves.length || offMoves.length);
        const partnerBox = (rankedActive && it.rankedPartnerMatches && it.rankedPartnerMatches.length)
          ? `<div class="az-meta-diag-box${it.strongMetaCount > 0 ? '' : ' is-full'}">
               <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azCandSecPartner'))}</span></div>
               <div class="az-pair-tags">
                 ${it.rankedPartnerMatches.slice(0, 4).map(p => `<span class="az-rec-partner-chip"><img src="${getSpriteUrl(p.speciesEntry.sprite)}" onerror="onSpriteError(this,'${p.speciesEntry.sprite}','${p.speciesEntry.sprite}',${p.speciesEntry.num})" alt="" /><span>${escapeOcrHtml(azPick(p.speciesEntry))}</span><strong>#${p.rank}</strong></span>`).join('')}
               </div>
             </div>`
          : '';
        const metaBox = it.strongMetaCount > 0
          ? `<div class="az-meta-diag-box${partnerBox ? '' : ' is-full'}">
               <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azCandSecMeta'))}</span></div>
               <div class="az-pair-tags">
                 ${renderMpInteractiveChip({ label: t('azRecMpCandChip', { count: it.strongMetaCount }), cls: it.isMetaStrongCand ? 'is-good' : 'is-info', candidateSp: sp, targets: mpTargets, mode: 'all' })}
                 ${it.strongMetaGapCount > 0 ? renderMpInteractiveChip({ label: t('azRecMpGapChip', { count: it.strongMetaGapCount }), cls: 'is-warn', candidateSp: sp, targets: mpTargets, mode: 'gap' }) : ''}
                 ${mpTargets.slice(0, 4).map(mt => `<span class="az-chip ${mt.fillsGap ? 'good' : ''}">${mt.fillsGap ? '★' : ''}${escapeOcrHtml(azPick(mt.speciesEntry))} (${mt.mult}×)</span>`).join('')}
               </div>
             </div>`
          : '';
        const matchedBox = hasMatched
          ? `<div class="az-meta-diag-box is-full">
               <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azCandSecMatched'))}</span></div>
               <div class="az-pair-tags">
                 ${multTags}
                 ${roleMoves.map(mv => `<span class="az-chip">${escapeOcrHtml(azPick(mv))}</span>`).join('')}
                 ${offMoves.map(mv => `<span class="az-chip info">${escapeOcrHtml(azPick(mv))}</span>`).join('')}
               </div>
             </div>`
          : '';
        const rankedItemsBox = (it.rankedHeldItems && it.rankedHeldItems.items && it.rankedHeldItems.items.length)
          ? `<div class="az-meta-diag-box is-full">
               <div class="az-subsec-head"><span class="az-subsec-title"><span class="az-subsec-bar"></span>${escapeOcrHtml(t('azCandSecItems'))}</span></div>
               <div class="az-pair-tags">
                 ${renderAzRankedItemPills(it.rankedHeldItems, { limit: 5, pickedItemId: tpl ? tpl.itemId : '' })}
               </div>
             </div>`
          : '';
        const simStatsBox = '';

        return `
          <div class="az-meta-detail-wrap">
            ${cardHtml}
            <div class="az-meta-diag-grid">
              ${diffHtml}
              ${partnerBox}
              ${metaBox}
              ${matchedBox}
              ${rankedItemsBox}
              ${simStatsBox}
            </div>
          </div>`;
      }
    };
  });

  return {
    subline: hasQuery ? t('azFinderMatches', { count: res.totalMatches }) : t('azFinderSub'),
    extraBarHtml,
    items: items.filter(it => azMatchesQuery(query, it.searchStr))
  };
}

function syncAzSubbarControls() {
  const modChk = document.getElementById('azModAbilitiesCheck');
  if (modChk) modChk.checked = Boolean(azState.includeModifiers);
  const megaSel = document.getElementById('azMegaOverrideSel');
  if (megaSel) megaSel.value = azState.megaOverride || 'auto';
}

function toggleAzDock() {
  azState.dockCollapsed = !azState.dockCollapsed;
  renderAnalyzer();
}

function toggleAzSection(secKey) {
  if (!azState.collapsedSecs) azState.collapsedSecs = {};
  azState.collapsedSecs[secKey] = !azState.collapsedSecs[secKey];
  renderAnalyzer();
}

function scrollAnalyzerMainTop() {
  const sc = document.getElementById('azMainScroll');
  if (sc) sc.scrollTo({ top: 0, behavior: 'smooth' });
  const vp = document.getElementById('analyzerView');
  if (vp) vp.scrollTo({ top: 0, behavior: 'smooth' });
}

function setAzState(key, val) {
  azState[key] = val;
  renderAnalyzer();
}

function setAzSubTab(tabName) {
  const folderMap = { overview: 'defense', picksRoles: 'picksRoles', meta: 'meta', finder: 'finder', archetype: 'archetype', defense: 'defense', offense: 'offense' };
  const targetFolder = folderMap[tabName] || 'defense';
  azState.activeSubTab = tabName;
  openAzFolderModal(targetFolder);
}

function togglePickSlot(idx) {
  const limit = battleMode === 'singles' ? 3 : 4;
  const list = [...(azState.pickedIndices || [])];
  const pos = list.indexOf(idx);
  if (pos >= 0) {
    list.splice(pos, 1);
  } else {
    if (list.length >= limit) list.shift();
    list.push(idx);
  }
  azState.pickedIndices = list;
  renderAnalyzer();
}

function previewPickCombo(slotIndices) {
  if (!Array.isArray(slotIndices)) return;
  azState.pickedIndices = [...slotIndices];
  azState.activeSubTab = 'overview';
  renderAnalyzer();
}

function clearPickPreview() {
  azState.pickedIndices = [];
  renderAnalyzer();
}

function openSwapSandbox(slotIdx) {
  initEditorDatalists();
  azState.sandbox = {
    slotIndex: slotIdx,
    speciesId: '',
    customSlot: null
  };
  azState.finderTargetSlot = slotIdx;
  if (azState.openFolderId) closeAzFolderModal({ immediate: true });
  renderAnalyzer();
  requestAnimationFrame(() => {
    const panel = document.getElementById('azSandboxPanel');
    scrollAnalyzerPanelIntoViewIfNeeded(panel);
    const inp = document.getElementById('azSandboxSpeciesInput');
    if (inp && typeof inp.focus === 'function') {
      try { inp.focus({ preventScroll: true }); } catch (_) {}
    }
  });
}

function setSandboxSpeciesFromInput(rawVal) {
  const spId = resolveSpeciesInputId(rawVal);
  if (!spId || !azState.sandbox || !window.DoublesAnalyzer) return;
  const tpl = window.DoublesAnalyzer.buildCandidateSlotTemplate(spId, {
    battleMode,
    metaSource: azState.metaSource,
    party: currentParty,
    replaceSlotIndex: azState.sandbox.slotIndex
  });
  if (!tpl) return;
  azState.sandbox.speciesId = spId;
  azState.sandbox.customSlot = tpl;
  renderAnalyzer();
}

function applyRankedItemToSlot(slotIdx, itemId) {
  const slot = currentParty[slotIdx];
  const it = D && D.items ? D.items[itemId] : null;
  if (!slot || !slot.speciesId || !it) return;
  slot.itemId = it.id;
  if (it.mega) slot.showMega = true;
  renderSheet();
  if (activeMainView !== 'analyzer') renderAnalyzer();
  const spObj = D.dex[slot.speciesId];
  showToast(t('azSpAdvItemAppliedToast', {
    slot: slotIdx + 1,
    name: spObj ? azPick(spObj) : slot.speciesId,
    item: azPick(it)
  }));
}

function applySpNatureAdvice(slotIdx, nextNature, spCsv) {
  const slot = currentParty[slotIdx];
  if (!slot || !slot.speciesId) return;
  if (nextNature && NATURES[nextNature]) {
    slot.nature = nextNature;
  }
  const parts = String(spCsv || '').split(',').map(x => Math.max(0, Math.min(32, Math.round(Number(x) || 0))));
  if (parts.length === 6) {
    const keys = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
    const sum = parts.reduce((a, b) => a + b, 0);
    if (sum <= 66) {
      slot.sp = slot.sp || { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
      keys.forEach((k, i) => { slot.sp[k] = parts[i]; });
    }
  }
  renderSheet();
  if (activeMainView !== 'analyzer') renderAnalyzer();
  const spObj = D.dex[slot.speciesId];
  showToast(t('azSpAdvAppliedToast', { name: spObj ? azPick(spObj) : slot.speciesId }));
}

function commitSwapSandbox() {
  if (!azState.sandbox || !azState.sandbox.customSlot) return;
  const idx = azState.sandbox.slotIndex;
  while (currentParty.length <= idx) currentParty.push(createBlankSlot());
  currentParty[idx] = JSON.parse(JSON.stringify(azState.sandbox.customSlot));
  azState.sandbox = null;
  azState.pickedIndices = [];
  renderSheet();
  showToast(t('toastSwapCommitted'));
}

function closeSwapSandbox() {
  azState.sandbox = null;
  renderAnalyzer();
}

function openFinderForWeakType(weakType) {
  azState.activeSubTab = 'finder';
  azState.showFinder = true;
  azState.finder.resist1 = weakType || '';
  azState.finder.resist2 = '';
  azState.finder.offType = '';
  azState.finder.roleKey = '';
  azState.finder.threatTargetId = '';
  azState.finder.threatAtkTypes = [];
  if (!azState.folderSearch) azState.folderSearch = {};
  azState.folderSearch.finder = '';
  renderAnalyzer();
  openAzFolderModal('finder', { tab: 'db' });
}

function openFinderForThreat(speciesId, customAtkTypes = null) {
  if (!speciesId || !D.dex[speciesId]) return;
  const A = window.DoublesAnalyzer;
  azState.activeSubTab = 'finder';
  azState.showFinder = true;
  azState.finder.resist1 = '';
  azState.finder.resist2 = '';
  azState.finder.offType = '';
  azState.finder.roleKey = '';
  azState.finder.threatTargetId = speciesId;
  azState.finder.threatAtkTypes = Array.isArray(customAtkTypes) ? [...customAtkTypes] : [];
  const hasRanked = Boolean(azState.metaSource !== 'sim' && A && A.getCachedLiveRankedMeta && A.getCachedLiveRankedMeta());
  if (hasRanked || (A && A.isSimStatsActiveForMode && A.isSimStatsActiveForMode(battleMode))) {
    azState.finder.sortBy = 'simThreat';
  }
  if (!azState.folderSearch) azState.folderSearch = {};
  azState.folderSearch.finder = '';
  if (azState.folderSelectedKey) delete azState.folderSelectedKey.finder;
  renderAnalyzer();
  openAzFolderModal('finder', { tab: 'db' });
}

function clearFinderThreatTarget() {
  azState.finder.threatTargetId = '';
  azState.finder.threatAtkTypes = [];
  renderAnalyzer();
}

function updateFinderFilter(key, val) {
  azState.finder[key] = val;
  azState.showFinder = true;
  renderAnalyzer();
}

function resetFinderFilters() {
  const A = window.DoublesAnalyzer;
  const hasRanked = Boolean(azState.metaSource !== 'sim' && A && A.getCachedLiveRankedMeta && A.getCachedLiveRankedMeta());
  const simActive = Boolean(A && A.isSimStatsActiveForMode && A.isSimStatsActiveForMode(battleMode));
  azState.finder.resist1 = '';
  azState.finder.resist2 = '';
  azState.finder.roleKey = '';
  azState.finder.offType = '';
  azState.finder.threatTargetId = '';
  azState.finder.threatAtkTypes = [];
  azState.finder.sortBy = (hasRanked || simActive) ? 'simThreat' : 'spe';
  azState.finder.champOnly = true;
  azState.finder.includeMega = true;
  renderAnalyzer();
}

function compareFinderCandidate(spId, opts = {}) {
  if (!window.DoublesAnalyzer) return;
  const targetSlot = Math.max(0, Math.min(5, Number(azState.finderTargetSlot) || 0));
  const preferredMoves = [];
  let preferredAbilityId = '';
  const f = azState.finder;
  if (f.roleKey || f.offType || f.threatTargetId) {
    const cands = window.DoublesAnalyzer.searchSwapCandidates({
      battleMode,
      metaSource: azState.metaSource,
      includeModifiers: azState.includeModifiers,
      resistTypes: [f.resist1, f.resist2].filter(Boolean),
      roleKey: f.roleKey,
      offenseType: f.offType,
      threatTargetId: f.threatTargetId || '',
      threatAtkTypes: Array.isArray(f.threatAtkTypes) ? f.threatAtkTypes : [],
      excludeParty: currentParty,
      champOnly: f.champOnly,
      includeMega: f.includeMega,
      sortBy: f.sortBy,
      limit: 60
    }).items;
    const hit = cands.find(x => x.speciesEntry.id === spId);
    if (hit) {
      if (hit.bestAbilityId) preferredAbilityId = hit.bestAbilityId;
      if (hit.matchedMoves) hit.matchedMoves.forEach(m => preferredMoves.push(m.id));
    }
  }
  const tpl = window.DoublesAnalyzer.buildCandidateSlotTemplate(spId, {
    battleMode,
    metaSource: azState.metaSource,
    abilityId: preferredAbilityId,
    party: currentParty,
    replaceSlotIndex: targetSlot,
    preferredMoves
  });
  if (!tpl) return;
  azState.sandbox = {
    slotIndex: targetSlot,
    speciesId: spId,
    customSlot: tpl
  };
  if (!opts.keepModal && azState.openFolderId) {
    closeAzFolderModal({ immediate: true });
  }
  if (opts.skipRender) return;
  renderAnalyzer();
  if (!opts.keepModal) {
    requestAnimationFrame(() => {
      const el = document.getElementById('azSandboxPanel');
      scrollAnalyzerPanelIntoViewIfNeeded(el);
    });
  }
}

function applyFinderCandidate(spId) {
  compareFinderCandidate(spId, { keepModal: true, skipRender: true });
  commitSwapSandbox();
}

function addMetaThreatSpeciesById(spId, customAtkTypes = null, customSpeTier = '') {
  if (!spId || !D.dex[spId]) return false;
  const sp = D.dex[spId];
  const list = getCustomMetaThreats(battleMode);
  const resolvedTypes = Array.isArray(customAtkTypes) && customAtkTypes.length
    ? customAtkTypes
    : [...(sp.types || ['Normal'])];
  if (!list.some(x => x.speciesId === spId)) {
    const rankedProf = (azState.metaSource !== 'sim' && window.DoublesAnalyzer && typeof window.DoublesAnalyzer.getRankedProfileForSpecies === 'function')
      ? window.DoublesAnalyzer.getRankedProfileForSpecies(spId, battleMode)
      : null;
    const newItem = {
      speciesId: spId,
      atkTypes: resolvedTypes,
      speTier: customSpeTier || (rankedProf && rankedProf.speTier) || (sp.bs && sp.bs.spe < 45 ? 'min0' : 'max+')
    };
    list.unshift(newItem);
    saveCustomMetaThreats(battleMode, list);
    if (!azState.metaShowAll && window.DoublesAnalyzer) {
      const resolved = window.DoublesAnalyzer.resolvePartySlots(currentParty, {
        includeModifiers: azState.includeModifiers,
        megaOverride: azState.megaOverride
      });
      const evalRes = window.DoublesAnalyzer.evaluateMetaThreats(resolved, [newItem], battleMode);
      if (evalRes.rows[0] && evalRes.rows[0].verdict === 'favorable') {
        azState.metaShowAll = true;
        showToast(t('azMetaAddedFavNotice', { name: azPick(sp) }));
      }
    }
  }
  return true;
}

function addCustomMetaThreat() {
  const input = document.getElementById('azMetaAddInput');
  const spId = resolveSpeciesInputId(input ? input.value : '');
  if (!addMetaThreatSpeciesById(spId)) return;
  if (input) input.value = '';
  renderAnalyzer();
}

function addMetaThreatFromPool(spId, atkTypesCsv, speTier = '') {
  const extraTypes = atkTypesCsv
    ? String(atkTypesCsv).split(',').map(x => x.trim()).filter(Boolean)
    : null;
  if (!addMetaThreatSpeciesById(spId, extraTypes, speTier)) return;
  renderAnalyzer();
}

function updateMetaThreatTier(idx, nextTier) {
  const list = getCustomMetaThreats(battleMode);
  if (!list[idx]) return;
  list[idx].speTier = nextTier;
  saveCustomMetaThreats(battleMode, list);
  renderAnalyzer();
}

function removeCustomMetaThreat(idx) {
  const list = getCustomMetaThreats(battleMode);
  if (idx < 0 || idx >= list.length) return;
  list.splice(idx, 1);
  saveCustomMetaThreats(battleMode, list);
  renderAnalyzer();
}

function resetMetaThreatsPreset() {
  const m = battleMode === 'singles' ? 'singles' : 'doubles';
  const src = azState.metaSource === 'sim' ? 'sim' : 'ranked';
  saveMetaThreatDelta(m, { added: [], removed: [], tierOverrides: {} }, src);
  try {
    const raw = localStorage.getItem(META_THREAT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      delete parsed[m];
      localStorage.setItem(META_THREAT_STORAGE_KEY, JSON.stringify(parsed));
    }
  } catch (_) {}
  renderAnalyzer();
}

function addNewEditorSlotAndOpen() {
  if (currentParty.length < 6) {
    currentParty.push(createBlankSlot());
    renderSheet();
    openSlotEditor(currentParty.length - 1);
  } else {
    openSlotEditor(0);
  }
}

function removeSlotFromAnalyzer(idx) {
  if (idx < 0 || idx >= currentParty.length) return;
  currentParty.splice(idx, 1);
  azState.pickedIndices = [];
  if (azState.sandbox && azState.sandbox.slotIndex >= currentParty.length) {
    azState.sandbox = null;
  }
  renderSheet();
}

function toggleShowAllEmptyRec() {
  azState.showAllEmptyRec = !azState.showAllEmptyRec;
  renderAnalyzer();
}

function focusEmptyRecPanel() {
  azState.activeSubTab = 'finder';
  if (!azState.collapsedSecs) azState.collapsedSecs = {};
  azState.collapsedSecs.emptyRec = false;
  renderAnalyzer();
  openAzFolderModal('finder', { tab: 'empty' });
}

function resolveEmptyRecCandidateSlot(spId) {
  const rec = getLiveEmptyRecState();
  const targetIdx = (rec && rec.emptySlotIndices && rec.emptySlotIndices.length)
    ? rec.emptySlotIndices[0]
    : (currentParty.length < 6 ? currentParty.length : -1);
  if (targetIdx < 0) return null;
  const cand = rec && rec.candidates ? rec.candidates.find(c => c.speciesId === spId) : null;
  const tpl = (cand && cand.slotTemplate)
    ? JSON.parse(JSON.stringify(cand.slotTemplate))
    : (window.DoublesAnalyzer ? window.DoublesAnalyzer.buildCandidateSlotTemplate(spId, {
        battleMode,
        metaSource: azState.metaSource,
        party: currentParty,
        replaceSlotIndex: targetIdx
      }) : null);
  if (!tpl) return null;
  return { targetIdx, tpl };
}

function compareEmptyRecCandidate(spId) {
  const resolved = resolveEmptyRecCandidateSlot(spId);
  if (!resolved) return;
  azState.sandbox = {
    slotIndex: resolved.targetIdx,
    speciesId: spId,
    customSlot: resolved.tpl
  };
  azState.finderTargetSlot = resolved.targetIdx;
  if (azState.openFolderId) closeAzFolderModal({ immediate: true });
  renderAnalyzer();
  requestAnimationFrame(() => {
    const el = document.getElementById('azSandboxPanel');
    scrollAnalyzerPanelIntoViewIfNeeded(el);
  });
}

function applyEmptyRecCandidate(spId) {
  const resolved = resolveEmptyRecCandidateSlot(spId);
  if (!resolved) return;
  const { targetIdx, tpl } = resolved;
  if (targetIdx < currentParty.length) {
    currentParty[targetIdx] = tpl;
  } else {
    currentParty.push(tpl);
  }
  azState.sandbox = null;
  azState.pickedIndices = [];
  renderSheet();
  const sp = D && D.dex ? D.dex[spId] : null;
  showToast(t('toastRecApplied', { slot: targetIdx + 1, name: sp ? azPick(sp) : spId }));
}

function openFinderWithFilters({ resist1 = '', resist2 = '', offType = '', roleKey = '', targetSlot = 0 } = {}) {
  const A = window.DoublesAnalyzer;
  azState.activeSubTab = 'finder';
  azState.showFinder = true;
  azState.finderTargetSlot = Math.max(0, Math.min(5, Number(targetSlot) || 0));

  let r1 = resist1 || '';
  let r2 = resist2 || '';
  if (A && typeof A.searchSwapCandidates === 'function' && r1 && r2) {
    const probe = A.searchSwapCandidates({
      battleMode,
      excludeParty: currentParty,
      resistTypes: [r1, r2],
      champOnly: azState.finder.champOnly,
      includeMega: azState.finder.includeMega,
      limit: 5
    });
    if (!probe || !probe.items || !probe.items.length) r2 = '';
  }

  azState.finder.resist1 = r1;
  azState.finder.resist2 = r2;
  azState.finder.offType = offType || '';
  azState.finder.roleKey = roleKey || '';
  azState.finder.threatTargetId = '';
  azState.finder.threatAtkTypes = [];
  if (!azState.folderSearch) azState.folderSearch = {};
  azState.folderSearch.finder = '';
  renderAnalyzer();
  openAzFolderModal('finder', { tab: 'db' });
}

function openFinderWithRecommendedBlueprint(targetSlot) {
  const rec = getLiveEmptyRecState();
  const resist1 = rec && rec.needResistTypes[0] ? rec.needResistTypes[0].type : '';
  const resist2 = rec && rec.needResistTypes[1] ? rec.needResistTypes[1].type : '';
  const offType = (!resist1 && rec && rec.needOffenseTypes[0]) ? rec.needOffenseTypes[0] : '';
  const roleKey = (!resist1 && !offType && rec && rec.neededRoles[0] && rec.neededRoles[0].finderRoleKey)
    ? rec.neededRoles[0].finderRoleKey
    : '';
  openFinderWithFilters({
    resist1,
    resist2,
    offType,
    roleKey,
    targetSlot: targetSlot != null ? targetSlot : (rec ? rec.targetSlot : 0)
  });
}

function openFinderForRecCombo(res1, res2, offType, targetSlot) {
  openFinderWithFilters({
    resist1: res1 || '',
    resist2: res2 || '',
    offType: (!res1 && offType) ? offType : '',
    roleKey: '',
    targetSlot
  });
}

function openFinderForMetaPressure() {
  azState.activeSubTab = 'finder';
  azState.showFinder = true;
  azState.finder.resist1 = '';
  azState.finder.resist2 = '';
  azState.finder.offType = '';
  azState.finder.roleKey = '';
  azState.finder.threatTargetId = '';
  azState.finder.threatAtkTypes = [];
  azState.finder.sortBy = 'metaPressure';
  if (!azState.folderSearch) azState.folderSearch = {};
  azState.folderSearch.finder = '';
  const hasEmptySlot = currentParty.filter(s => s && s.speciesId).length < 6;
  renderAnalyzer();
  openAzFolderModal('finder', { tab: hasEmptySlot ? 'empty' : 'db' });
}
