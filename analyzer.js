// Pokémon Champions Singles & Doubles Battle Weakness Coverage and Synergy Engine
(function (root) {
  'use strict';

  function normalizeBattleMode(mode) {
    return mode === 'singles' ? 'singles' : 'doubles';
  }

  const ALL_TYPES = [
    'Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice',
    'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug',
    'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'
  ];

  // Gen 6–9 / Pokémon Champions 18x18 Type Effectiveness Chart: TYPE_CHART[atkType][defType]
  const TYPE_CHART = {
    Normal:   { Rock: 0.5, Ghost: 0, Steel: 0.5 },
    Fire:     { Fire: 0.5, Water: 0.5, Grass: 2, Ice: 2, Bug: 2, Rock: 0.5, Dragon: 0.5, Steel: 2 },
    Water:    { Fire: 2, Water: 0.5, Grass: 0.5, Ground: 2, Rock: 2, Dragon: 0.5 },
    Grass:    { Fire: 0.5, Water: 2, Grass: 0.5, Poison: 0.5, Ground: 2, Flying: 0.5, Bug: 0.5, Rock: 2, Dragon: 0.5, Steel: 0.5 },
    Electric: { Water: 2, Grass: 0.5, Electric: 0.5, Ground: 0, Flying: 2, Dragon: 0.5 },
    Ice:      { Fire: 0.5, Water: 0.5, Grass: 2, Ice: 0.5, Ground: 2, Flying: 2, Dragon: 2, Steel: 0.5 },
    Fighting: { Normal: 2, Ice: 2, Poison: 0.5, Flying: 0.5, Psychic: 0.5, Bug: 0.5, Rock: 2, Ghost: 0, Dark: 2, Steel: 2, Fairy: 0.5 },
    Poison:   { Grass: 2, Poison: 0.5, Ground: 0.5, Rock: 0.5, Ghost: 0.5, Steel: 0, Fairy: 2 },
    Ground:   { Fire: 2, Grass: 0.5, Electric: 2, Poison: 2, Flying: 0, Bug: 0.5, Rock: 2, Steel: 2 },
    Flying:   { Grass: 2, Electric: 0.5, Fighting: 2, Bug: 2, Rock: 0.5, Steel: 0.5 },
    Psychic:  { Fighting: 2, Poison: 2, Psychic: 0.5, Dark: 0, Steel: 0.5 },
    Bug:      { Fire: 0.5, Grass: 2, Fighting: 0.5, Poison: 0.5, Flying: 0.5, Psychic: 2, Ghost: 0.5, Dark: 2, Steel: 0.5, Fairy: 0.5 },
    Rock:     { Fire: 2, Ice: 2, Fighting: 0.5, Ground: 0.5, Flying: 2, Bug: 2, Steel: 0.5 },
    Ghost:    { Normal: 0, Psychic: 2, Ghost: 2, Dark: 0.5 },
    Dragon:   { Dragon: 2, Steel: 0.5, Fairy: 0 },
    Dark:     { Fighting: 0.5, Psychic: 2, Ghost: 2, Dark: 0.5, Fairy: 0.5 },
    Steel:    { Fire: 0.5, Water: 0.5, Electric: 0.5, Ice: 2, Rock: 2, Steel: 0.5, Fairy: 2 },
    Fairy:    { Fire: 0.5, Fighting: 2, Poison: 0.5, Dragon: 2, Dark: 2, Steel: 0.5 }
  };

  // Attacking types frequently seen as spread moves in Double Battles
  const COMMON_SPREAD_TYPES = new Set([
    'Rock', 'Ground', 'Fire', 'Fairy', 'Ice', 'Water', 'Steel', 'Psychic', 'Dark', 'Normal', 'Electric'
  ]);

  // Types that hit themselves super-effectively (require mirror/speed distinction)
  const MUTUAL_SE_TYPES = new Set(['Dragon', 'Ghost']);

  // Classic two-type offensive combos that punish disjoint switch-ins (e.g. Ground immunity 4x weak to Rock)
  const COMBO_THREAT_CHECKS = [
    { id: 'ground-rock', types: ['Ground', 'Rock'], label: { ko: '땅 + 바위 (엣지퀘이크)', ja: 'じめん＋いわ', en: 'Ground + Rock' } },
    { id: 'ice-electric', types: ['Ice', 'Electric'], label: { ko: '얼음 + 전기 (볼트빔)', ja: 'こおり＋でんき', en: 'Ice + Electric' } },
    { id: 'fairy-ground', types: ['Fairy', 'Ground'], label: { ko: '페어리 + 땅', ja: 'フェアリー＋じめん', en: 'Fairy + Ground' } },
    { id: 'water-ice', types: ['Water', 'Ice'], label: { ko: '물 + 얼음', ja: 'みず＋こおり', en: 'Water + Ice' } },
    { id: 'ghost-fighting', types: ['Ghost', 'Fighting'], label: { ko: '고스트 + 격투', ja: 'ゴースト＋かくとう', en: 'Ghost + Fighting' } },
    { id: 'fire-ground', types: ['Fire', 'Ground'], label: { ko: '불꽃 + 땅', ja: 'ほのお＋じめん', en: 'Fire + Ground' } }
  ];

  // Major dual-type defensive benchmarks per battle format
  const KEY_DUAL_CHECKS_DOUBLES = [
    { id: 'steel-fairy', types: ['Steel', 'Fairy'], label: { ko: '강철·페어리', ja: 'はがね・フェアリー', en: 'Steel / Fairy' } },
    { id: 'water-ground', types: ['Water', 'Ground'], label: { ko: '물·땅', ja: 'みず・じめん', en: 'Water / Ground' } },
    { id: 'fire-flying', types: ['Fire', 'Flying'], label: { ko: '불꽃·비행', ja: 'ほのお・ひこう', en: 'Fire / Flying' } },
    { id: 'dragon-ground', types: ['Dragon', 'Ground'], label: { ko: '드래곤·땅', ja: 'ドラゴン・じめん', en: 'Dragon / Ground' } },
    { id: 'ghost-dark', types: ['Ghost', 'Dark'], label: { ko: '고스트·악', ja: 'ゴースト・あく', en: 'Ghost / Dark' } },
    { id: 'fire-dark', types: ['Fire', 'Dark'], label: { ko: '불꽃·악', ja: 'ほのお・あく', en: 'Fire / Dark' } },
    { id: 'grass-poison', types: ['Grass', 'Poison'], label: { ko: '풀·독', ja: 'くさ・どく', en: 'Grass / Poison' } },
    { id: 'steel-ghost', types: ['Steel', 'Ghost'], label: { ko: '강철·고스트', ja: 'はがね・ゴースト', en: 'Steel / Ghost' } }
  ];

  const KEY_DUAL_CHECKS_SINGLES = [
    { id: 'steel-flying', types: ['Steel', 'Flying'], label: { ko: '강철·비행', ja: 'はがね・ひこう', en: 'Steel / Flying' } },
    { id: 'water-ground', types: ['Water', 'Ground'], label: { ko: '물·땅', ja: 'みず・じめん', en: 'Water / Ground' } },
    { id: 'steel-fairy', types: ['Steel', 'Fairy'], label: { ko: '강철·페어리', ja: 'はがね・フェアリー', en: 'Steel / Fairy' } },
    { id: 'water-fairy', types: ['Water', 'Fairy'], label: { ko: '물·페어리', ja: 'みず・フェアリー', en: 'Water / Fairy' } },
    { id: 'dragon-ground', types: ['Dragon', 'Ground'], label: { ko: '드래곤·땅', ja: 'ドラゴン・じめん', en: 'Dragon / Ground' } },
    { id: 'steel-ghost', types: ['Steel', 'Ghost'], label: { ko: '강철·고스트', ja: 'はがね・ゴースト', en: 'Steel / Ghost' } },
    { id: 'fire-dark', types: ['Fire', 'Dark'], label: { ko: '불꽃·악', ja: 'ほのお・あく', en: 'Fire / Dark' } },
    { id: 'grass-poison', types: ['Grass', 'Poison'], label: { ko: '풀·독', ja: 'くさ・どく', en: 'Grass / Poison' } }
  ];

  const KEY_DUAL_CHECKS = KEY_DUAL_CHECKS_DOUBLES;

  // Ability defensive overrides
  const LEVITATING_ABILITIES = new Set(['levitate', 'eelevate']);
  const ABILITY_DEF_MODS = {
    levitate:      { Ground: 0 },
    eelevate:      { Ground: 0 },
    eartheater:    { Ground: 0 },
    flashfire:     { Fire: 0 },
    wellbakedbody: { Fire: 0 },
    waterabsorb:   { Water: 0 },
    dryskin:       { Water: 0, Fire: 1.25 },
    stormdrain:    { Water: 0 },
    voltabsorb:    { Electric: 0 },
    motordrive:    { Electric: 0 },
    lightningrod:  { Electric: 0 },
    sapsipper:     { Grass: 0 },
    thickfat:      { Fire: 0.5, Ice: 0.5 },
    heatproof:     { Fire: 0.5 },
    waterbubble:   { Fire: 0.5 },
    purifyingsalt: { Ghost: 0.5 },
    fluffy:        { Fire: 2 }
  };

  const SE_REDUCTION_ABILITIES = new Set(['filter', 'solidrock', 'prismarmor']);

  // Ability offensive move-type overrides (-ate / skin abilities, Normalize, Liquid Voice)
  const NORMAL_SKIN_ABILITIES = {
    pixilate: 'Fairy',
    aerilate: 'Flying',
    refrigerate: 'Ice',
    galvanize: 'Electric',
    dragonize: 'Dragon'
  };
  const NORMALIZE_SKIP_MOVES = new Set([
    'weatherball', 'terrainpulse', 'judgment', 'technoblast', 'multiattack',
    'naturalgift', 'revelationdance', 'ivycudgel', 'terastarstorm', 'struggle', 'hiddenpower'
  ]);
  const SP_ADV_SOUND_MOVES = new Set([
    'hypervoice', 'boomburst', 'bugbuzz', 'overdrive', 'snarl', 'alluringvoice',
    'psychicnoise', 'clangingscales', 'sparklingaria', 'torchsong', 'uproar',
    'disarmingvoice', 'round', 'echoedvoice', 'relicsong', 'chatter', 'snore', 'eeriespell'
  ]);

  // Competitive move, ability & item classifications for Doubles and Singles
  const ROLE_SETS = {
    protect: new Set(['protect', 'detect', 'spikyshield', 'kingsshield', 'banefulbunker', 'silktrap', 'burningbulwark', 'obstruct']),
    fakeout: new Set(['fakeout']),
    redirection: new Set(['followme', 'ragepowder', 'allyswitch', 'spotlight']),
    wideguard: new Set(['wideguard']),
    quickguard: new Set(['quickguard', 'matblock']),
    tailwind: new Set(['tailwind']),
    trickroom: new Set(['trickroom']),
    speedDrop: new Set(['icywind', 'electroweb', 'bulldoze', 'scaryface', 'stringshot', 'rocktomb', 'cottonspore', 'glaciate', 'bleakwindstorm']),
    speedSupport: new Set(['afteryou', 'quash']),
    priority: new Set([
      'fakeout', 'extremespeed', 'suckerpunch', 'grassyglide', 'aquajet', 'jetpunch',
      'bulletpunch', 'iceshard', 'machpunch', 'vacuumwave', 'quickattack', 'shadowsneak',
      'accelerock', 'firstimpression', 'feint', 'upperhand', 'thunderclap', 'watershuriken'
    ]),
    mitigation: new Set([
      'partingshot', 'snarl', 'breakingswipe', 'willowisp', 'reflect', 'lightscreen',
      'auroraveil', 'helpinghand', 'coaching', 'pollenpuff', 'healpulse', 'taunt',
      'encore', 'haze', 'clearsmog', 'chillingwater', 'strugglebug', 'skittersmack',
      'mysticalfire', 'charm', 'featherdance', 'eerieimpulse'
    ]),
    pivot: new Set(['uturn', 'voltswitch', 'flipturn', 'partingshot', 'chillyreception', 'shedtail', 'batonpass', 'teleport']),
    spread: new Set([
      'earthquake', 'rockslide', 'heatwave', 'eruption', 'dazzlinggleam', 'blizzard',
      'muddywater', 'surf', 'hypervoice', 'makeitrain', 'expandingforce', 'waterspout',
      'originpulse', 'precipiceblades', 'astralbarrage', 'glacialance', 'discharge',
      'sludgewave', 'snarl', 'icywind', 'electroweb', 'breakingswipe', 'bleakwindstorm',
      'sandsearstorm', 'wildboltstorm', 'springtidestorm', 'matchagotcha', 'dragonenergy'
    ]),
    allyHitSpread: new Set(['earthquake', 'surf', 'discharge', 'sludgewave', 'bulldoze', 'lavaplume', 'explosion', 'selfdestruct']),
    weatherAbilities: new Set(['drought', 'drizzle', 'sandstream', 'snowwarning', 'orichalcumpulse']),
    terrainAbilities: new Set(['electricsurge', 'psychicsurge', 'grassysurge', 'mistysurge', 'hadronengine', 'seedsower']),
    priorityBlockAbilities: new Set(['armortail', 'dazzling', 'queenlymajesty']),
    setup: new Set([
      'swordsdance', 'nastyplot', 'dragondance', 'calmmind', 'quiverdance',
      'bulkup', 'shellsmash', 'coil', 'bellydrum', 'irondefense', 'agility',
      'workup', 'shiftgear', 'tailglow', 'victorydance', 'tidyup', 'clangoroussoul',
      'noretreat', 'cosmicpower', 'curse', 'growth'
    ]),
    recovery: new Set([
      'recover', 'roost', 'slackoff', 'softboiled', 'synthesis', 'morningsun',
      'moonlight', 'shoreup', 'strengthsap', 'wish', 'milkdrink', 'healorder',
      'rest', 'painsplit', 'leechseed'
    ]),
    recoveryAbilities: new Set(['regenerator', 'poisonheal']),
    hazards: new Set(['stealthrock', 'spikes', 'toxicspikes', 'stickyweb', 'stoneaxe', 'ceaselessedge']),
    hazardRemoval: new Set(['rapidspin', 'defog', 'tidyup', 'mortalspin', 'courtchange']),
    statusMoves: new Set(['willowisp', 'thunderwave', 'yawn', 'toxic', 'spore', 'sleeppowder', 'hypnosis', 'stunspore', 'glare', 'nuzzle', 'toxicthread']),
    antiSetup: new Set(['taunt', 'encore', 'haze', 'clearsmog', 'whirlwind', 'roar', 'dragontail', 'circlethrow', 'perishsong']),
    itemControl: new Set(['knockoff', 'trick', 'switcheroo', 'corrosivegas']),
    screens: new Set(['reflect', 'lightscreen', 'auroraveil', 'memento', 'partingshot']),
    sashScarfItems: new Set(['focussash', 'choicescarf', 'custapberry']),
    sashGuaranteeAbilities: new Set(['sturdy', 'disguise', 'multiscale', 'shadowshield', 'iceface']),
    speedBoostMoves: new Set(['dragondance', 'quiverdance', 'agility', 'trailblaze', 'flamecharge', 'rapidspin', 'scaleshot', 'shiftgear', 'victorydance', 'tidyup', 'esperwing', 'aquastep']),
    speedBoostAbilities: new Set(['speedboost', 'unburden', 'chlorophyll', 'swiftswim', 'sandrush', 'slushrush', 'protosynthesis', 'quarkdrive'])
  };

  let dbPromise = null;
  let dbCache = null;

  let simStatsPromise = null;
  let simStatsCache = null;
  let simStatsMeta = {
    loaded: false,
    source: null,
    signature: '',
    lastCheckedAt: 0
  };

  function getDex() {
    return (root.POKEMON_DATA && root.POKEMON_DATA.dex) || {};
  }
  function getMoves() {
    return (root.POKEMON_DATA && root.POKEMON_DATA.moves) || {};
  }
  function getItems() {
    return (root.POKEMON_DATA && root.POKEMON_DATA.items) || {};
  }
  function getAbilities() {
    return (root.POKEMON_DATA && root.POKEMON_DATA.abilities) || {};
  }

  function normId(raw) {
    return typeof root.toEnKey === 'function'
      ? root.toEnKey(raw)
      : String(raw || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function isMegaForme(forme) {
    return Boolean(forme && /(?:^|-)Mega(?:\b|[XYZ])/i.test(String(forme)));
  }

  const ALLY_HIT_SPREAD_ALL = new Set([
    'earthquake', 'surf', 'discharge', 'sludgewave', 'bulldoze', 'lavaplume',
    'explosion', 'selfdestruct', 'brutalswing', 'paraboliccharge', 'petalblizzard',
    'boomburst', 'mistyexplosion', 'mindblown'
  ]);
  const CRIT_GUARANTEED_MOVES = new Set([
    'frostbreath', 'stormthrow', 'wickedblow', 'surgingstrikes', 'flowertrick', 'zippyzap'
  ]);
  const IGNORE_DEF_STAGE_MOVES = new Set([
    'sacredsword', 'chipaway', 'darkestlariat'
  ]);
  const ORB_STATUS_ITEMS = new Set(['flameorb', 'toxicorb']);

  /**
   * Pokémon Champions Regulation M-D Commander rule:
   * While Tatsugiri is inside Dondozo, Tatsugiri is treated as off-field, so foe-only spread moves
   * hit only Dondozo at 1.0x single-target damage instead of 0.75x spread damage.
   * Ally-hitting spread moves (Earthquake, Surf, Discharge, etc.) still hit the opponent's partner (0.75x).
   */
  function isCommanderSingleTargetSpread(moveId, isSpread) {
    if (!isSpread) return false;
    return !ALLY_HIT_SPREAD_ALL.has(normId(moveId));
  }

  function isTatsugiriSpeciesId(id) {
    const nid = normId(id);
    return nid === 'tatsugiri' || nid.startsWith('tatsugiri');
  }

  function getTatsugiriOrderUpStat(spEntry) {
    const sid = normId(spEntry && (spEntry.id || spEntry.name));
    if (sid.includes('droopy')) return 'def';
    if (sid.includes('stretchy')) return 'spe';
    return 'atk';
  }

  /**
   * Detect active Commander (Dondozo + Commander Tatsugiri) pairing in Doubles.
   * Supports Mega-capable Tatsugiri holding Tatsugirinite whose base ability is Commander.
   */
  function detectPartyCommanderInfo(resolvedSlots, battleMode = 'doubles') {
    if (normalizeBattleMode(battleMode) !== 'doubles') return null;
    const active = (resolvedSlots || []).filter(s => s && !s.empty);
    const dondozoSlot = active.find(s => normId((s.activeSp && s.activeSp.id) || (s.baseSp && s.baseSp.id)) === 'dondozo');
    if (!dondozoSlot) return null;
    const tatsugiriSlot = active.find(s => {
      const baseId = normId((s.baseSp && s.baseSp.id) || (s.activeSp && s.activeSp.id));
      if (!isTatsugiriSpeciesId(baseId)) return false;
      const shownAb = normId(s.shownAbilId);
      const baseAb = normId(s.baseAbilId || (s.baseAbil && (s.baseAbil.id || s.baseAbil.name)));
      return shownAb === 'commander' || baseAb === 'commander';
    });
    if (!tatsugiriSlot) return null;
    const baseTatsu = tatsugiriSlot.baseSp || tatsugiriSlot.activeSp;
    return {
      active: true,
      dondozoSlotIndex: dondozoSlot.slotIndex,
      tatsugiriSlotIndex: tatsugiriSlot.slotIndex,
      tatsugiriSp: baseTatsu,
      tatsugiriMegaCapable: Boolean(tatsugiriSlot.megaSp),
      orderUpStat: getTatsugiriOrderUpStat(baseTatsu),
      stageBoost: 2,
      singleTargetSpread: true
    };
  }

  function getEffectiveSlotSpeed(rawSpe, itemId = '', abilId = '', opts = {}) {
    const base = Number(rawSpe || 0);
    if (base <= 0) return 0;
    const it = normId(itemId);
    const ab = normId(abilId);
    let spe = base;
    if (opts.commanderStage) spe = Math.floor(spe * ((2 + opts.commanderStage) / 2));
    if (it === 'choicescarf') spe = Math.floor(spe * 1.5);
    else if (ab === 'quickfeet' && ORB_STATUS_ITEMS.has(it)) spe = Math.floor(spe * 1.5);
    else if (ab === 'slowstart' && !opts.hasNeutralizingGas) spe = Math.floor(spe * 0.5);
    return spe;
  }

  function getSpeciesDexNum(spOrId, dex = getDex()) {
    if (!spOrId) return 0;
    const sp = typeof spOrId === 'string'
      ? (dex[spOrId] || dex[normId(spOrId)] || null)
      : spOrId;
    if (!sp) return 0;
    const directNum = Number(sp.num);
    if (directNum > 0) return directNum;
    if (sp.base) {
      const baseSp = dex[sp.base] || dex[normId(sp.base)];
      const baseNum = baseSp ? Number(baseSp.num) : 0;
      if (baseNum > 0) return baseNum;
    }
    return 0;
  }

  function buildExcludedSpeciesMatcher(opts = {}, dex = getDex()) {
    const excludedNums = new Set();
    const excludedIds = new Set();

    const addSpeciesObj = (sp) => {
      if (!sp) return;
      const nid = normId(sp.id || sp.name);
      if (nid) excludedIds.add(nid);
      if (sp.base) {
        const bid = normId(sp.base);
        if (bid) excludedIds.add(bid);
      }
      const num = getSpeciesDexNum(sp, dex);
      if (num > 0) excludedNums.add(num);
    };

    const addSpeciesRef = (ref) => {
      if (!ref) return;
      if (typeof ref === 'number') {
        if (ref > 0) excludedNums.add(ref);
        return;
      }
      if (typeof ref === 'string') {
        const nid = normId(ref);
        if (nid) excludedIds.add(nid);
        const sp = dex[ref] || (nid ? dex[nid] : null);
        if (sp) addSpeciesObj(sp);
        return;
      }
      if (typeof ref === 'object') {
        if (ref.empty) return;
        if (ref.baseSp) addSpeciesObj(ref.baseSp);
        if (ref.activeSp) addSpeciesObj(ref.activeSp);
        if (ref.megaSp) addSpeciesObj(ref.megaSp);
        if (ref.speciesEntry) addSpeciesObj(ref.speciesEntry);
        if (ref.speciesId) addSpeciesRef(ref.speciesId);
        if (ref.slot && ref.slot.speciesId) addSpeciesRef(ref.slot.speciesId);
        if (ref.id && (ref.num || ref.types || ref.bs || ref.base)) addSpeciesObj(ref);
      }
    };

    if (Array.isArray(opts.excludeSpeciesNums)) {
      for (const n of opts.excludeSpeciesNums) {
        const num = Number(n);
        if (num > 0) excludedNums.add(num);
      }
    }
    if (Array.isArray(opts.excludeSpeciesIds)) {
      for (const ref of opts.excludeSpeciesIds) addSpeciesRef(ref);
    }
    if (Array.isArray(opts.excludeParty)) {
      for (const slot of opts.excludeParty) addSpeciesRef(slot);
    }
    if (Array.isArray(opts.party)) {
      for (const slot of opts.party) addSpeciesRef(slot);
    }
    if (opts.excludeActiveSpecies !== false && Array.isArray(opts.activeSpeciesIds)) {
      for (const ref of opts.activeSpeciesIds) addSpeciesRef(ref);
    }

    return {
      excludedNums,
      excludedIds,
      isExcluded(sp) {
        if (!sp) return false;
        const num = getSpeciesDexNum(sp, dex);
        if (num > 0 && excludedNums.has(num)) return true;
        const nid = normId(sp.id || sp.name);
        if (nid && excludedIds.has(nid)) return true;
        if (sp.base && excludedIds.has(normId(sp.base))) return true;
        return false;
      }
    };
  }

  function loadScriptFallback(src) {
    return new Promise((resolve, reject) => {
      if (root.__CHAMPIONS_DB_FALLBACK__) {
        resolve(root.__CHAMPIONS_DB_FALLBACK__);
        return;
      }
      if (typeof document === 'undefined') {
        reject(new Error('No document'));
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => {
        if (root.__CHAMPIONS_DB_FALLBACK__) resolve(root.__CHAMPIONS_DB_FALLBACK__);
        else reject(new Error('Fallback DB missing'));
      };
      s.onerror = () => reject(new Error('Failed to load fallback DB'));
      document.head.appendChild(s);
    });
  }

  async function fetchWithTimeout(url, options, timeoutMs = 12000) {
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : 0;
    try {
      const opts = ctrl ? { ...(options || {}), signal: ctrl.signal } : options;
      return await fetch(url, opts);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function ensureChampionsDb() {
    if (dbCache) return dbCache;
    if (dbPromise) return dbPromise;

    dbPromise = (async () => {
      if (root.ChampionsOcr && typeof root.ChampionsOcr.loadDb === 'function' && (!root.location || root.location.protocol !== 'file:')) {
        try {
          dbCache = await root.ChampionsOcr.loadDb();
          return dbCache;
        } catch (_) {}
      }
      try {
        if (!root.location || root.location.protocol !== 'file:') {
          const res = await fetchWithTimeout('./data/champions-db.json?v=20261204a', undefined, 12000);
          if (res.ok) {
            dbCache = await res.json();
            return dbCache;
          }
        }
      } catch (_) {}

      try {
        dbCache = await loadScriptFallback('./data/champions-db-data.js?v=20261204a');
        return dbCache;
      } catch (_) {
        return null;
      }
    })();

    return dbPromise;
  }

  function setDbForTest(db) {
    dbCache = db;
  }

  function getCachedDb() {
    return dbCache || root.__CHAMPIONS_DB_FALLBACK__ || null;
  }

  function computeSimSignature(raw) {
    if (!raw || typeof raw !== 'object') return '';
    const sample = raw.sampleSize || {};
    const threatsLen = Array.isArray(raw.metaThreatsDoubles) ? raw.metaThreatsDoubles.length : 0;
    const singlesLen = Array.isArray(raw.metaThreatsSingles) ? raw.metaThreatsSingles.length : 0;
    const speciesCount = raw.speciesStats ? Object.keys(raw.speciesStats).length : 0;
    return `${raw.schemaVersion || 1}|${raw.generatedAt || ''}|${sample.totalBattles || 0}|${threatsLen}|${singlesLen}|${speciesCount}`;
  }

  function normalizeSimMetaStats(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (!raw.speciesStats && !Array.isArray(raw.metaThreatsDoubles)) return null;

    const speciesMap = {};
    const rawSpecies = raw.speciesStats || {};
    for (const [k, v] of Object.entries(rawSpecies)) {
      if (!v || typeof v !== 'object') continue;
      const sid = normId(v.speciesId || k);
      if (!sid) continue;
      speciesMap[sid] = {
        ...v,
        speciesId: sid,
        appearances: Number(v.appearances) || 0,
        brought: Number(v.brought) || 0,
        bringRatePct: Number(v.bringRatePct) || 0,
        winratePct: Number(v.winratePct) || 0,
        broughtWinratePct: Number(v.broughtWinratePct) || 0,
        kos: Number(v.kos) || 0,
        fainted: Number(v.fainted) || 0,
        kdRatio: Number(v.kdRatio) || 0,
        threatScore: Number(v.threatScore) || 0,
        atkTypes: Array.isArray(v.atkTypes) ? v.atkTypes : [],
        topMoves: Array.isArray(v.topMoves) ? v.topMoves : [],
        topItems: Array.isArray(v.topItems) ? v.topItems : [],
        topPartners: Array.isArray(v.topPartners) ? v.topPartners : [],
        bestForms: Array.isArray(v.bestForms) ? v.bestForms : []
      };
    }

    const threatsDoubles = (Array.isArray(raw.metaThreatsDoubles) ? raw.metaThreatsDoubles : [])
      .map((item, idx) => {
        const sid = normId(item && item.speciesId);
        if (!sid) return null;
        return {
          ...item,
          speciesId: sid,
          rank: idx + 1,
          atkTypes: Array.isArray(item.atkTypes) && item.atkTypes.length ? item.atkTypes : (Array.isArray(item.types) ? item.types : []),
          speTier: item.speTier || 'max+',
          threatScore: Number(item.threatScore) || 0,
          winratePct: Number(item.winratePct) || 0,
          bringRatePct: Number(item.bringRatePct) || 0,
          kdRatio: Number(item.kdRatio) || 0,
          appearances: Number(item.appearances) || 0,
          kos: Number(item.kos) || 0
        };
      })
      .filter(Boolean);

    const threatsSingles = (Array.isArray(raw.metaThreatsSingles) ? raw.metaThreatsSingles : [])
      .map((item, idx) => {
        const sid = normId(item && item.speciesId);
        if (!sid) return null;
        return {
          ...item,
          speciesId: sid,
          rank: idx + 1,
          atkTypes: Array.isArray(item.atkTypes) && item.atkTypes.length ? item.atkTypes : (Array.isArray(item.types) ? item.types : []),
          speTier: item.speTier || 'max+'
        };
      })
      .filter(Boolean);

    const threatRankMapDoubles = new Map();
    for (const t of threatsDoubles) {
      threatRankMapDoubles.set(t.speciesId, t);
    }

    const koTypeMap = new Map();
    const sortedKoTypes = (Array.isArray(raw.topKoTypes) ? [...raw.topKoTypes] : [])
      .sort((a, b) => (Number(b.sharePct) || 0) - (Number(a.sharePct) || 0));
    sortedKoTypes.forEach((entry, idx) => {
      if (!entry || !entry.type) return;
      const sharePct = Number(entry.sharePct) || 0;
      const rank = idx + 1;
      const tier = (sharePct >= 8.0 || rank <= 4) ? 'high' : ((sharePct >= 4.5 || rank <= 10) ? 'mid' : 'low');
      koTypeMap.set(entry.type, {
        type: entry.type,
        kos: Number(entry.kos) || 0,
        sharePct,
        rank,
        tier
      });
    });

    const koMovesByType = new Map();
    const rawKoMoves = Array.isArray(raw.topKoMoves) ? raw.topKoMoves : [];
    for (const mv of rawKoMoves) {
      if (!mv || !mv.type) continue;
      if (!koMovesByType.has(mv.type)) koMovesByType.set(mv.type, []);
      koMovesByType.get(mv.type).push({
        move: mv.move,
        moveId: normId(mv.moveId || mv.move),
        type: mv.type,
        kos: Number(mv.kos) || 0
      });
    }

    const speciesByAtkType = new Map();
    const allSpeciesSorted = Object.values(speciesMap)
      .sort((a, b) => (b.threatScore - a.threatScore) || (b.appearances - a.appearances));
    for (const spStat of allSpeciesSorted) {
      if (spStat.appearances < 20 && !threatRankMapDoubles.has(spStat.speciesId)) continue;
      for (const tp of spStat.atkTypes) {
        if (!speciesByAtkType.has(tp)) speciesByAtkType.set(tp, []);
        const arr = speciesByAtkType.get(tp);
        if (arr.length < 8) arr.push(spStat);
      }
    }

    return {
      schemaVersion: raw.schemaVersion || 1,
      format: raw.format || '',
      generatedAt: raw.generatedAt || '',
      sampleSize: raw.sampleSize || { totalBattles: 0, avgTurns: 0, confidenceLevel: 'unknown', confidenceNoteKo: '' },
      metaThreatsDoubles: threatsDoubles,
      metaThreatsSingles: threatsSingles,
      archetypeMatchups: raw.archetypeMatchups || {},
      weatherSubtypes: raw.weatherSubtypes || {},
      topKoTypes: sortedKoTypes,
      topKoMoves: rawKoMoves,
      speciesStats: rawSpecies,
      // Pre-indexed lookups
      speciesMap,
      threatRankMapDoubles,
      koTypeMap,
      koMovesByType,
      speciesByAtkType,
      allSpeciesSorted,
      signature: computeSimSignature(raw)
    };
  }

  function loadSimScriptFallback(src, forceReload = false) {
    return new Promise((resolve, reject) => {
      if (!forceReload && root.__SIM_META_STATS__) {
        resolve(root.__SIM_META_STATS__);
        return;
      }
      if (typeof document === 'undefined') {
        reject(new Error('No document'));
        return;
      }
      const prev = root.__SIM_META_STATS__;
      const oldEl = document.getElementById('simMetaStatsLiveScript');
      if (oldEl && oldEl.parentNode) oldEl.parentNode.removeChild(oldEl);
      if (forceReload) {
        try { delete root.__SIM_META_STATS__; } catch (_) { root.__SIM_META_STATS__ = undefined; }
      }
      const s = document.createElement('script');
      s.id = 'simMetaStatsLiveScript';
      s.src = src;
      s.onload = () => {
        if (root.__SIM_META_STATS__) {
          resolve(root.__SIM_META_STATS__);
        } else if (prev) {
          root.__SIM_META_STATS__ = prev;
          resolve(prev);
        } else {
          reject(new Error('Sim stats fallback missing'));
        }
      };
      s.onerror = () => {
        if (prev && !root.__SIM_META_STATS__) root.__SIM_META_STATS__ = prev;
        reject(new Error('Failed to load sim stats fallback'));
      };
      document.head.appendChild(s);
    });
  }

  async function ensureSimMetaStats() {
    return {
      data: null,
      updated: false,
      firstLoad: false,
      source: null,
      signature: ''
    };
  }

  function setSimMetaStatsForTest() {
    simStatsCache = null;
    simStatsMeta = { loaded: false, source: null, signature: '', lastCheckedAt: 0 };
    return null;
  }

  function getCachedSimMetaStats() {
    return null;
  }

  function isSimStatsActiveForMode() {
    return false;
  }

  function getSimSpeciesStat() {
    return null;
  }

  // ==================== LIVE OFFICIAL RANKED META (championsbattledata.com) ====================
  // Battle data provided by Pokémon Champions Battle Data (https://championsbattledata.com/)
  // Reasonable client-side TTL caching (12h) to minimize duplicate requests; never mirrored in repo.
  const LIVE_RANKED_API_URL = 'https://championsbattledata.com/api';
  const LIVE_RANKED_CACHE_KEY = 'champions_ranked_meta_v8';
  const LIVE_RANKED_CACHE_VERSION = 8;
  const LIVE_RANKED_TTL_MS = 12 * 60 * 60 * 1000;
  const LIVE_RANKED_TOP_LIMIT = 25;
  const LIVE_RANKED_ITEM_LIMIT = 6;
  const LIVE_RANKED_PARTNER_LIMIT = 10;
  const LIVE_RANKED_MOVE_LIMIT = 10;
  let cachedLiveRankedMeta = null;
  let liveRankedMetaPromise = null;
  let liveRankedMetaStatus = { loading: false, error: '', source: null };

  function inferRankedSpeTier(topItemId, topNature, topSp) {
    if (topItemId === 'choicescarf') return 'scarf';
    const naturesMap = (typeof NATURES !== 'undefined' && NATURES) || root.NATURES || (root.POKEMON_DATA && root.POKEMON_DATA.NATURES) || {};
    const nat = naturesMap[topNature] || {};
    const speSp = Array.isArray(topSp) ? Number(topSp[5] || 0) : 0;
    if (nat.minus === 'spe' && speSp === 0) return 'min0';
    if (nat.plus === 'spe' && speSp >= 16) return 'max+';
    if (speSp >= 16) return 'max0';
    return 'max0';
  }

  function formatCompactDefSpreadTag(sp, nature, itemId = '', isAegislash = false) {
    const natInfo = (typeof SP_ADV_NATURES !== 'undefined' && SP_ADV_NATURES[nature])
      || ((typeof NATURES !== 'undefined' && NATURES[nature]) || (root.NATURES && root.NATURES[nature]))
      || { plus: null, minus: null };
    const hp = Number((sp && sp.hp) || 0);
    const def = Number((sp && sp.def) || 0);
    const spd = Number((sp && sp.spd) || 0);
    const parts = [`H${hp}`];
    const bSign = natInfo.plus === 'def' ? '+' : (natInfo.minus === 'def' ? '-' : '');
    const dSign = natInfo.plus === 'spd' ? '+' : (natInfo.minus === 'spd' ? '-' : '');
    if (def > 0 || bSign) parts.push(`B${def}${bSign}`);
    if (spd > 0 || dSign) parts.push(`D${spd}${dSign}`);
    if (itemId === 'assaultvest') parts.push('AV');
    else if (itemId === 'eviolite') parts.push('Evo');
    else if (itemId && typeof SP_ADV_RESIST_BERRIES !== 'undefined' && SP_ADV_RESIST_BERRIES[itemId]) {
      const itObj = getItems()[itemId];
      parts.push(itObj && itObj.name ? itObj.name.replace(/\s*Berry$/i, '') : itemId);
    }
    const body = parts.join(' ');
    return isAegislash ? `Shield ${body}` : body;
  }

  function formatCompactAtkSpreadTag(statKey, spVal, nature) {
    const natInfo = (typeof SP_ADV_NATURES !== 'undefined' && SP_ADV_NATURES[nature])
      || ((typeof NATURES !== 'undefined' && NATURES[nature]) || (root.NATURES && root.NATURES[nature]))
      || { plus: null, minus: null };
    const letter = statKey === 'def' ? 'B' : (statKey === 'spa' ? 'C' : 'A');
    const sign = natInfo.plus === statKey ? '+' : (natInfo.minus === statKey ? '-' : '');
    return `${letter}${Math.max(0, Math.round(Number(spVal) || 0))}${sign}`;
  }

  function getCanonicalMateKey(spOrId, dexOverride = null) {
    const dex = dexOverride || getDex();
    const sp = (spOrId && typeof spOrId === 'object') ? spOrId : dex[normId(spOrId)];
    if (!sp) return normId(spOrId);
    const isMega = Boolean(isMegaForme(sp.forme));
    if (isMega && sp.base) return normId(sp.base);
    return normId(sp.id || spOrId);
  }

  function getDominantRankedSpeciesId(baseId, mode = 'doubles') {
    const battleMode = normalizeBattleMode(mode);
    const data = getCachedLiveRankedMeta();
    if (!data) return '';
    const map = battleMode === 'singles' ? data.singlesBaseToSpecies : data.doublesBaseToSpecies;
    const key = normId(baseId);
    return (map && key && map[key]) ? map[key] : '';
  }

  function getRankedPartnersForSpecies(speciesId, mode = 'doubles', limit = LIVE_RANKED_PARTNER_LIMIT) {
    const battleMode = normalizeBattleMode(mode);
    const data = getCachedLiveRankedMeta();
    if (!data) return [];
    const dex = getDex();
    const sid = normId(speciesId);
    if (!sid) return [];
    const spEntry = dex[sid] || null;
    const baseId = (spEntry && isMegaForme(spEntry.forme) && spEntry.base && dex[spEntry.base])
      ? normId(spEntry.base)
      : sid;
    const partnersMap = battleMode === 'singles' ? data.singlesPartners : data.doublesPartners;
    const rankedList = battleMode === 'singles' ? data.singles : data.doubles;
    let rawIds = (partnersMap && (partnersMap[sid] || partnersMap[baseId])) || null;
    if ((!Array.isArray(rawIds) || !rawIds.length) && Array.isArray(rankedList)) {
      const row = rankedList.find(r => r && (r.speciesId === sid || r.baseId === baseId || r.speciesId === baseId));
      if (row && Array.isArray(row.topPartners)) rawIds = row.topPartners;
    }
    if (!Array.isArray(rawIds) || !rawIds.length) return [];
    const cap = Math.max(1, Number(limit) || LIVE_RANKED_PARTNER_LIMIT);
    const out = [];
    const seen = new Set();
    for (const rawId of rawIds) {
      const nid = normId(rawId);
      const pid = (nid && dex[nid]) ? getCanonicalMateKey(dex[nid], dex) : nid;
      if (!pid || !dex[pid] || seen.has(pid)) continue;
      seen.add(pid);
      out.push({
        rank: out.length + 1,
        speciesId: pid,
        baseId: getCanonicalMateKey(dex[pid], dex),
        speciesEntry: dex[pid],
        games: 0,
        winratePct: 0,
        fromRanked: true
      });
      if (out.length >= cap) break;
    }
    return out;
  }

  function getRankedProfileForSpecies(speciesId, mode = 'doubles') {
    const battleMode = normalizeBattleMode(mode);
    const data = getCachedLiveRankedMeta();
    if (!data) return null;
    const dex = getDex();
    const movesMap = getMoves();
    const abilitiesMap = getAbilities();
    const sid = normId(speciesId);
    if (!sid) return null;
    const spEntry = dex[sid] || null;
    const baseId = (spEntry && isMegaForme(spEntry.forme) && spEntry.base && dex[spEntry.base])
      ? normId(spEntry.base)
      : sid;

    const spreadsMap = battleMode === 'singles' ? data.singlesSpreads : data.doublesSpreads;
    const metaMap = battleMode === 'singles' ? data.singlesMeta : data.doublesMeta;
    const spreadEntry = (spreadsMap && (spreadsMap[sid] || spreadsMap[baseId])) || null;
    const metaEntry = (metaMap && (metaMap[sid] || metaMap[baseId])) || null;
    const topPartners = getRankedPartnersForSpecies(sid, battleMode, LIVE_RANKED_PARTNER_LIMIT);
    if (!spreadEntry && !metaEntry && !topPartners.length) return null;

    const rank = spreadEntry ? (Number(spreadEntry[0]) || null) : null;
    const topNature = spreadEntry ? String(spreadEntry[1] || '') : '';
    const topSp = (spreadEntry && Array.isArray(spreadEntry[2]) && spreadEntry[2].length >= 6) ? spreadEntry[2] : null;
    const topItemId = spreadEntry ? normId(spreadEntry[3] || '') : '';
    const topItemPct = spreadEntry ? (Number(spreadEntry[4]) || 0) : 0;
    const topAbId = spreadEntry ? normId(spreadEntry[5] || '') : '';
    const spPct = spreadEntry ? (Number(spreadEntry[6]) || 0) : 0;
    const topItems = (spreadEntry && Array.isArray(spreadEntry[7])) ? spreadEntry[7] : (topItemId ? [topItemId] : []);

    const slug = (metaEntry && metaEntry[0]) ? String(metaEntry[0]) : baseId;
    const rawMoveIds = (metaEntry && Array.isArray(metaEntry[1])) ? metaEntry[1] : [];
    const topMovePct = metaEntry ? (Number(metaEntry[2]) || 0) : 0;
    const rawAbIds = (metaEntry && Array.isArray(metaEntry[3])) ? metaEntry[3] : (topAbId ? [topAbId] : []);
    const topAbPct = metaEntry ? (Number(metaEntry[4]) || 0) : 0;
    const rawNatures = (metaEntry && Array.isArray(metaEntry[5])) ? metaEntry[5] : (topNature ? [topNature] : []);
    const topNaturePct = metaEntry ? (Number(metaEntry[6]) || 0) : 0;

    const topMoves = [];
    const seenMoves = new Set();
    for (const rawMid of rawMoveIds) {
      const mid = normId(rawMid);
      if (!mid || !movesMap[mid] || seenMoves.has(mid)) continue;
      seenMoves.add(mid);
      topMoves.push({
        rank: topMoves.length + 1,
        moveId: mid,
        moveEntry: movesMap[mid],
        pct: (topMoves.length === 0 && topMovePct > 0) ? topMovePct : null
      });
      if (topMoves.length >= LIVE_RANKED_MOVE_LIMIT) break;
    }

    const topAbilities = [];
    const seenAbs = new Set();
    for (const rawAb of rawAbIds) {
      const aid = normId(rawAb);
      if (!aid || seenAbs.has(aid)) continue;
      seenAbs.add(aid);
      topAbilities.push({
        rank: topAbilities.length + 1,
        abilityId: aid,
        abilityEntry: abilitiesMap[aid] || { id: aid, name: aid },
        pct: (topAbilities.length === 0 && topAbPct > 0) ? topAbPct : null
      });
    }

    const topNatures = [];
    const seenNats = new Set();
    for (const nat of rawNatures) {
      const nm = String(nat || '').trim();
      if (!nm || seenNats.has(nm)) continue;
      seenNats.add(nm);
      topNatures.push({
        rank: topNatures.length + 1,
        nature: nm,
        pct: (topNatures.length === 0 && topNaturePct > 0) ? topNaturePct : null
      });
    }

    const topNatureResolved = (topNatures[0] && topNatures[0].nature) || topNature;
    const speTier = (topItemId || topNatureResolved || topSp)
      ? inferRankedSpeTier(topItemId, topNatureResolved, topSp)
      : '';

    return {
      rank,
      speciesId: sid,
      baseId,
      slug,
      url: slug ? `https://championsbattledata.com/pokemon/${slug}/` : '',
      topMoves,
      topPartners,
      topAbilities,
      topNatures,
      topItemId,
      topItemPct,
      topItems,
      topSp,
      spPct,
      speTier
    };
  }

  function deriveRankedAtkTypesForSpecies(sp, rankedProf, movesMap) {
    if (!sp || !rankedProf || !Array.isArray(rankedProf.topMoves) || !rankedProf.topMoves.length) return [];
    const mvMap = movesMap || getMoves();
    const spAbIds = (sp.ab || []).map(a => normId(a)).filter(Boolean);
    const topAbId = (rankedProf.topAbilities && rankedProf.topAbilities[0] && rankedProf.topAbilities[0].abilityId) || '';
    const effectiveAbForAtk = spAbIds.length === 1
      ? spAbIds[0]
      : (topAbId || spAbIds.find(a => NORMAL_SKIN_ABILITIES[a] || a === 'liquidvoice' || a === 'drought' || a === 'orichalcumpulse' || a === 'megasol' || a === 'drizzle' || a === 'sandstream' || a === 'snowwarning') || spAbIds[0] || '');

    const atkTypes = [];
    for (const tm of rankedProf.topMoves.slice(0, 4)) {
      const mid = normId(tm && (tm.moveId || tm.id || tm));
      const mv = mid ? mvMap[mid] : null;
      if (!mv || mv.cat === 'Status') continue;
      let tp = resolveMoveEffectiveType(mv, effectiveAbForAtk, null, true);
      if (mid === 'weatherball' && tp === 'Normal') {
        if (spAbIds.includes('drought') || spAbIds.includes('orichalcumpulse') || spAbIds.includes('megasol')) tp = 'Fire';
        else if (spAbIds.includes('drizzle')) tp = 'Water';
        else if (spAbIds.includes('sandstream')) tp = 'Rock';
        else if (spAbIds.includes('snowwarning')) tp = 'Ice';
      }
      if (!atkTypes.includes(tp)) atkTypes.push(tp);
      if (atkTypes.length >= 4) break;
    }
    for (const stp of (sp.types || ['Normal'])) {
      if (!atkTypes.includes(stp) && atkTypes.length < 4) atkTypes.push(stp);
    }
    return atkTypes;
  }

  // ==================== RANKED HYBRID RISK RATING (0~100 -> S/A/B/C) ====================
  const RISK_TIER_ORDER = { S: 0, A: 1, B: 2, C: 3 };

  function scoreToRiskTier(score) {
    const v = Number(score) || 0;
    if (v >= 75) return 'S';
    if (v >= 50) return 'A';
    if (v >= 25) return 'B';
    return 'C';
  }

  function computeRankedMetaRisk(speciesId, mode = 'doubles', opts = {}) {
    const battleMode = normalizeBattleMode(mode);
    const dex = getDex();
    const sid = normId(speciesId);
    const sp = (opts && opts.speciesEntry) || (sid ? dex[sid] : null);
    const isMega = Boolean(sp && isMegaForme(sp.forme));
    const bs = (sp && sp.bs) || { hp: 70, atk: 70, def: 70, spa: 70, spd: 70, spe: 70 };
    const bst = (Number(bs.hp) || 0) + (Number(bs.atk) || 0) + (Number(bs.def) || 0) + (Number(bs.spa) || 0) + (Number(bs.spd) || 0) + (Number(bs.spe) || 0);

    const data = getCachedLiveRankedMeta();
    const prof = (opts && opts.profile !== undefined)
      ? opts.profile
      : (sid ? getRankedProfileForSpecies(sid, battleMode) : null);

    // Ensure non-dominant Mega/base forms do not inherit another form's rank unless explicitly requested
    let isExactForm = opts && opts.isExactForm !== undefined ? Boolean(opts.isExactForm) : true;
    if (opts && opts.isExactForm === undefined && data && sp) {
      const baseToSp = battleMode === 'singles' ? data.singlesBaseToSpecies : data.doublesBaseToSpecies;
      const spreadsMap = battleMode === 'singles' ? data.singlesSpreads : data.doublesSpreads;
      const baseId = (isMega && sp.base && dex[sp.base]) ? normId(sp.base) : sid;
      const domId = (baseToSp && baseToSp[baseId]) || '';
      if (domId) {
        isExactForm = (sid === domId);
      } else if (spreadsMap) {
        isExactForm = Boolean(spreadsMap[sid]);
      }
    }

    const rawRank = (opts && opts.rankOverride !== undefined)
      ? opts.rankOverride
      : ((isExactForm && prof && prof.rank) ? prof.rank : null);
    const rank = (rawRank != null && Number(rawRank) > 0) ? Math.round(Number(rawRank)) : null;

    const topItemPct = (opts && opts.topItemPct != null)
      ? Number(opts.topItemPct) || 0
      : ((isExactForm && prof) ? (Number(prof.topItemPct) || 0) : 0);
    const topNaturePct = (opts && opts.topNaturePct != null)
      ? Number(opts.topNaturePct) || 0
      : ((isExactForm && prof && Array.isArray(prof.topNatures) && prof.topNatures[0]) ? (Number(prof.topNatures[0].pct) || 0) : 0);
    const spPct = (opts && opts.spPct != null)
      ? Number(opts.spPct) || 0
      : ((isExactForm && prof) ? (Number(prof.spPct) || 0) : 0);

    if (!rank) {
      const unrankedScore = Math.round(Math.max(4, Math.min(18, (bst - 360) / 16)) * 10) / 10;
      return {
        rank: null,
        baseScore: unrankedScore,
        diversityMult: 1.0,
        score: unrankedScore,
        tier: 'C',
        isMega,
        topItemPct: 0,
        topNaturePct: 0,
        spPct: 0,
        fromRanked: false
      };
    }

    // Power-law rank decay calibrated to: #1=100, #10≈75 (S), #28-30≈50 (A), #58-60≈25 (B), #61+ (C)
    const baseScore = 100 * Math.exp(-0.049 * Math.pow(Math.max(0, rank - 1), 0.85));

    // Mega-fair form diversity multiplier: 1.00 ~ 1.15
    let divIdx = 0;
    if (isMega) {
      const nDiv = topNaturePct > 0 ? Math.max(0, Math.min(1, 1 - (topNaturePct / 100))) : 0.35;
      const sDiv = spPct > 0 ? Math.max(0, Math.min(1, 1 - (spPct / 100))) : 0.35;
      divIdx = 0.5 * nDiv + 0.5 * sDiv;
    } else {
      const iDiv = topItemPct > 0 ? Math.max(0, Math.min(1, 1 - (topItemPct / 100))) : 0;
      const sDiv = spPct > 0 ? Math.max(0, Math.min(1, 1 - (spPct / 100))) : iDiv;
      divIdx = 0.75 * iDiv + 0.25 * sDiv;
    }
    const diversityMult = Math.round((1 + 0.15 * Math.max(0, Math.min(1, divIdx))) * 1000) / 1000;
    const score = Math.min(100, Math.round(baseScore * diversityMult * 10) / 10);

    return {
      rank,
      baseScore: Math.round(baseScore * 10) / 10,
      diversityMult,
      score,
      tier: scoreToRiskTier(score),
      isMega,
      topItemPct,
      topNaturePct,
      spPct,
      fromRanked: true
    };
  }

  function computePartyThreatRisk(metaRisk, ctx = {}) {
    const base = metaRisk || { rank: null, score: 15, tier: 'C', fromRanked: false };
    const activeCount = Math.max(1, Number(ctx.activeCount) || 1);
    const weakCount = Math.max(0, Number(ctx.weakCount) || 0);
    const koThreatCount = ctx.koThreatCount != null ? Math.max(0, Number(ctx.koThreatCount) || 0) : null;
    const safeCount = Math.max(0, Number(ctx.safeCount) || 0);
    const strongCount = ctx.strongCount != null ? Math.max(0, Number(ctx.strongCount) || 0) : null;
    const outspeedCount = Math.max(0, Number(ctx.outspeedCount) || 0);
    const stabUncovered = Boolean(ctx.stabUncovered);
    const maxOffense = Number(ctx.maxOffense) || 0;

    const weakRatio = Math.min(1, weakCount / activeCount);
    const koRatio = koThreatCount != null ? Math.min(1, koThreatCount / activeCount) : 0;
    const isFavorable = ctx.verdict === 'favorable';

    let mult = 0.85;
    mult += 0.45 * weakRatio;
    if (koThreatCount != null) mult += 0.25 * koRatio;
    else if (stabUncovered) mult += 0.14;

    if (safeCount === 0) {
      mult += 0.28;
    } else if (safeCount >= 2) {
      mult -= 0.20;
    } else {
      mult -= 0.08;
    }

    if (strongCount === 0) mult += 0.16;
    else if (strongCount != null && strongCount >= 2) mult -= 0.12;
    else if (strongCount === 1) mult -= 0.05;

    if (outspeedCount === 0) mult += 0.08;
    if (safeCount === 0 && maxOffense >= 130) mult += 0.08;
    mult = Math.max(0.50, Math.min(2.05, mult));

    let effBase = Number(base.score) || 10;
    if (safeCount === 0 && (weakRatio >= 0.5 || koRatio >= 0.5)) {
      effBase = Math.max(effBase, 44);
    } else if (safeCount === 0 && stabUncovered && weakRatio >= 0.33 && maxOffense >= 120) {
      effBase = Math.max(effBase, 34);
    }

    let score = Math.min(100, Math.max(0, Math.round(effBase * mult * 10) / 10));
    if (isFavorable && safeCount >= 1) {
      score = Math.min(score, Number(base.score) || score);
    }
    const tier = scoreToRiskTier(score);
    const elevated = (RISK_TIER_ORDER[tier] ?? 3) < (RISK_TIER_ORDER[base.tier] ?? 3);

    return {
      score,
      tier,
      baseTier: base.tier,
      baseScore: base.score,
      rank: base.rank,
      mult: Math.round(mult * 100) / 100,
      elevated,
      weakCount,
      activeCount,
      koThreatCount,
      safeCount,
      strongCount,
      outspeedCount
    };
  }

  function getRankedSpreadForSpecies(speciesId, mode = 'doubles') {
    const battleMode = normalizeBattleMode(mode);
    const data = getCachedLiveRankedMeta();
    if (!data) return null;
    const spreadsMap = battleMode === 'singles' ? data.singlesSpreads : data.doublesSpreads;
    const sid = normId(speciesId);
    if (!sid || !spreadsMap || !spreadsMap[sid]) return null;
    const entry = spreadsMap[sid];
    if (!Array.isArray(entry) || !Array.isArray(entry[2]) || entry[2].length < 6) return null;
    const spArr = entry[2];
    const topItemId = String(entry[3] || '');
    const topItems = Array.isArray(entry[7]) && entry[7].length
      ? entry[7].map(x => normId(x)).filter(Boolean)
      : (topItemId ? [topItemId] : []);
    return {
      rank: Number(entry[0]) || 999,
      nature: String(entry[1] || 'Hardy'),
      spArr,
      sp: {
        hp: Number(spArr[0] || 0),
        atk: Number(spArr[1] || 0),
        def: Number(spArr[2] || 0),
        spa: Number(spArr[3] || 0),
        spd: Number(spArr[4] || 0),
        spe: Number(spArr[5] || 0)
      },
      topItemId,
      topItemPct: Number(entry[4] || 0),
      topAbId: String(entry[5] || ''),
      spPct: Number(entry[6] || 0),
      topItems
    };
  }

  function getRankedHeldItemsForSpecies(speciesId, mode = 'doubles', opts = {}) {
    const battleMode = normalizeBattleMode(mode);
    const data = getCachedLiveRankedMeta();
    if (!data) return null;
    const dex = getDex();
    const itemsMap = getItems();
    const sid = normId(speciesId);
    if (!sid) return null;
    const spEntry = dex[sid] || null;
    const baseId = (spEntry && isMegaForme(spEntry.forme) && spEntry.base && dex[spEntry.base])
      ? normId(spEntry.base)
      : sid;
    const spreadsMap = battleMode === 'singles' ? data.singlesSpreads : data.doublesSpreads;
    const rankedList = battleMode === 'singles' ? data.singles : data.doubles;

    let entry = (spreadsMap && (spreadsMap[sid] || spreadsMap[baseId])) || null;
    let listRow = null;
    if (!entry && Array.isArray(rankedList)) {
      listRow = rankedList.find(r => r && (r.speciesId === sid || r.baseId === baseId || r.speciesId === baseId)) || null;
    }
    if (!entry && !listRow) return null;

    const speciesRank = entry ? (Number(entry[0]) || null) : (Number(listRow.rank) || null);
    const topItemId = normId(entry ? entry[3] : listRow.topItemId);
    const topItemPct = Number(entry ? entry[4] : listRow.topItemPct) || 0;
    const rawList = entry
      ? (Array.isArray(entry[7]) && entry[7].length ? entry[7] : (topItemId ? [topItemId] : []))
      : (Array.isArray(listRow.topItems) && listRow.topItems.length ? listRow.topItems : (topItemId ? [topItemId] : []));

    const usedItemSlotMap = new Map();
    const excludeSlotIdx = (opts.excludeSlotIndex != null && opts.excludeSlotIndex >= 0) ? Number(opts.excludeSlotIndex) : -1;
    if (Array.isArray(opts.usedItemIds)) {
      for (const rawId of opts.usedItemIds) {
        const iid = normId(rawId);
        if (iid && !usedItemSlotMap.has(iid)) usedItemSlotMap.set(iid, []);
      }
    }
    if (Array.isArray(opts.party)) {
      opts.party.forEach((slot, idx) => {
        if (!slot || slot.empty) return;
        const slotIdx = typeof slot.slotIndex === 'number' ? slot.slotIndex : idx;
        if (excludeSlotIdx >= 0 && slotIdx === excludeSlotIdx) return;
        const iid = normId(slot.itemId || (slot.slot && slot.slot.itemId) || (slot.itemEntry && slot.itemEntry.id));
        if (!iid) return;
        if (!usedItemSlotMap.has(iid)) usedItemSlotMap.set(iid, []);
        usedItemSlotMap.get(iid).push(slotIdx);
      });
    }

    let activeTerrainSet = null;
    if (Array.isArray(opts.activeTerrains) || opts.activeTerrains instanceof Set) {
      activeTerrainSet = new Set(opts.activeTerrains);
    } else if (Array.isArray(opts.party)) {
      activeTerrainSet = new Set();
      for (const slot of opts.party) {
        if (!slot || slot.empty) continue;
        const abId = normId(slot.shownAbilId || slot.abilityId || (slot.slot && slot.slot.abilityId));
        const mvList = Array.isArray(slot.moves) ? slot.moves : (slot.slot && Array.isArray(slot.slot.moves) ? slot.slot.moves : []);
        const mvIds = mvList.map(m => normId(typeof m === 'string' ? m : (m && (m.id || m.name))));
        if (abId === 'electricsurge' || abId === 'hadronengine' || mvIds.includes('electricterrain')) activeTerrainSet.add('electric');
        if (abId === 'grassysurge' || abId === 'seedsower' || mvIds.includes('grassyterrain')) activeTerrainSet.add('grassy');
        if (abId === 'mistysurge' || mvIds.includes('mistyterrain')) activeTerrainSet.add('misty');
        if (abId === 'psychicsurge' || mvIds.includes('psychicterrain')) activeTerrainSet.add('psychic');
      }
    }

    const isMega = Boolean(spEntry && isMegaForme(spEntry.forme));
    const reqMegaItemId = (isMega && spEntry && spEntry.reqItem) ? normId(spEntry.reqItem) : '';
    const seedMap = (typeof SEED_TERRAIN_MAP !== 'undefined' && SEED_TERRAIN_MAP) ? SEED_TERRAIN_MAP : {};
    const limit = Math.max(1, Math.min(LIVE_RANKED_ITEM_LIMIT, Number(opts.limit) || LIVE_RANKED_ITEM_LIMIT));

    const seen = new Set();
    const items = [];
    for (const rawId of rawList) {
      const iid = normId(rawId);
      if (!iid || seen.has(iid) || !itemsMap[iid]) continue;
      seen.add(iid);
      const itemEntry = itemsMap[iid];
      const rank = items.length + 1;
      const isMegaStone = Boolean(itemEntry.mega);
      const conflictSlots = usedItemSlotMap.has(iid) ? usedItemSlotMap.get(iid) : null;
      const seedSpec = seedMap[iid] || null;
      items.push({
        rank,
        itemId: iid,
        itemEntry,
        pct: (rank === 1 && iid === topItemId && topItemPct > 0) ? topItemPct : null,
        isMegaStone,
        matchesMegaForm: Boolean(reqMegaItemId && iid === reqMegaItemId),
        conflictInParty: Boolean(conflictSlots),
        conflictSlotIndices: conflictSlots ? [...conflictSlots] : [],
        missingTerrain: Boolean(seedSpec && activeTerrainSet && !activeTerrainSet.has(seedSpec.terrain))
      });
      if (items.length >= limit) break;
    }

    if (!items.length && !reqMegaItemId) return null;

    let recommended = null;
    let fallbackReason = '';
    if (reqMegaItemId && itemsMap[reqMegaItemId]) {
      const existing = items.find(x => x.itemId === reqMegaItemId);
      recommended = existing || {
        rank: null,
        itemId: reqMegaItemId,
        itemEntry: itemsMap[reqMegaItemId],
        pct: null,
        isMegaStone: true,
        matchesMegaForm: true,
        conflictInParty: usedItemSlotMap.has(reqMegaItemId),
        conflictSlotIndices: usedItemSlotMap.has(reqMegaItemId) ? [...usedItemSlotMap.get(reqMegaItemId)] : [],
        missingTerrain: false
      };
    } else {
      const eligible = opts.allowMegaStone ? items : items.filter(x => !x.isMegaStone);
      recommended = eligible.find(x => !x.conflictInParty && !x.missingTerrain)
        || eligible.find(x => !x.conflictInParty)
        || eligible[0]
        || null;
      if (recommended && items[0] && recommended.itemId !== items[0].itemId) {
        if (items[0].isMegaStone && !opts.allowMegaStone) fallbackReason = 'nonMega';
        else if (items[0].conflictInParty) fallbackReason = 'dupItem';
        else if (items[0].missingTerrain) fallbackReason = 'missingTerrain';
      }
    }

    const curId = normId(opts.currentItemId || '');
    const curHit = curId ? items.find(x => x.itemId === curId) : null;

    return {
      season: data.season || '',
      mode: battleMode,
      speciesId: sid,
      speciesRank,
      topItemId,
      topItemPct,
      items,
      recommended,
      fallbackReason,
      currentRank: curHit ? curHit.rank : null,
      currentPct: curHit ? curHit.pct : null
    };
  }

  function parseLiveRankedPayload(raw) {
    if (!raw || !Array.isArray(raw.pokemon)) return null;
    const dex = getDex();
    const movesMap = getMoves();
    const itemsMap = getItems();
    const itemToMegas = new Map();
    for (const [id, sp] of Object.entries(dex)) {
      if (sp && sp.reqItem) {
        const key = normId(sp.reqItem);
        if (!itemToMegas.has(key)) itemToMegas.set(key, []);
        itemToMegas.get(key).push(sp);
      }
    }
    const resolveMegaIdForBase = (baseId, itemId) => {
      const cands = itemToMegas.get(itemId);
      if (!cands || !cands.length) return null;
      if (cands.length === 1) return cands[0].id;
      const baseSp = dex[baseId];
      const baseForme = normId((baseSp && baseSp.forme) || '');
      if (baseForme) {
        const exact = cands.find(c => normId(c.forme || '').startsWith(baseForme));
        if (exact) return exact.id;
      } else {
        const plain = cands.find(c => normId(c.forme || '') === 'mega' || normId(c.forme || '').startsWith('curly'));
        if (plain) return plain.id;
      }
      const sameBase = cands.find(c => normId(c.base || '') === baseId || normId(c.id).startsWith(baseId));
      return (sameBase || cands[0]).id;
    };
    const season = (Array.isArray(raw.battleDataFolders) && raw.battleDataFolders[0]) || 'Current';
    const parseFormat = (fmtKey) => {
      const rows = [];
      const seenSpecies = new Set();
      const spreads = {};
      const partners = {};
      const meta = {};
      const baseToSpecies = {};

      // Pre-pass: map each baseId to its dominant ranked species (e.g. charizard -> charizardmegay)
      for (const p of raw.pokemon) {
        if (!p || !p.summary || !p.summary.battleSummary) continue;
        const bs = p.summary.battleSummary;
        const cur = bs.Current || bs[season];
        const obj = cur && cur[fmtKey];
        if (!obj || typeof obj.position !== 'number') continue;
        const baseId = normId(p.showdownId || p.name);
        if (!baseId) continue;
        const topItemName = (obj.top && obj.top.held_item && obj.top.held_item.name) || '';
        const topItemPct = Number((obj.top && obj.top.held_item && obj.top.held_item.percentage_value) || 0);
        const topItemId = normId(topItemName);
        const megaId = (topItemPct >= 45 && itemToMegas.has(topItemId)) ? resolveMegaIdForBase(baseId, topItemId) : null;
        const resolvedId = (megaId && dex[megaId]) ? megaId : (dex[baseId] ? baseId : '');
        if (resolvedId && !baseToSpecies[baseId]) {
          baseToSpecies[baseId] = resolvedId;
        }
      }

      for (const p of raw.pokemon) {
        if (!p || !p.summary || !p.summary.battleSummary) continue;
        const bs = p.summary.battleSummary;
        const cur = bs.Current || bs[season];
        const obj = cur && cur[fmtKey];
        if (!obj || typeof obj.position !== 'number') continue;

        const baseId = normId(p.showdownId || p.name);
        const topItemName = (obj.top && obj.top.held_item && obj.top.held_item.name) || '';
        const topItemPct = Number((obj.top && obj.top.held_item && obj.top.held_item.percentage_value) || 0);
        const topItemId = normId(topItemName);
        const megaId = (topItemPct >= 45 && itemToMegas.has(topItemId)) ? resolveMegaIdForBase(baseId, topItemId) : null;
        const speciesId = (megaId && dex[megaId]) ? megaId : (dex[baseId] ? baseId : null);
        if (!speciesId || !dex[speciesId]) continue;

        const sp = dex[speciesId];
        const rawMoves = (obj.values && Array.isArray(obj.values.move)) ? obj.values.move : [];
        const rawItems = (obj.values && Array.isArray(obj.values.held_item)) ? obj.values.held_item : [];
        const rawMates = (obj.values && Array.isArray(obj.values.teammate)) ? obj.values.teammate : [];
        const rawAbs = (obj.values && Array.isArray(obj.values.ability)) ? obj.values.ability : [];
        const rawNats = (obj.values && Array.isArray(obj.values.stat_alignment)) ? obj.values.stat_alignment : [];
        const topMoves = [];
        for (const m of rawMoves) {
          const mid = normId(m);
          if (mid && movesMap[mid] && !topMoves.includes(mid)) {
            topMoves.push(mid);
            if (topMoves.length >= LIVE_RANKED_MOVE_LIMIT) break;
          }
        }
        const topMovePct = Math.round(Number((obj.top && obj.top.move && obj.top.move.percentage_value) || 0) * 10) / 10;
        const topAbPct = Math.round(Number((obj.top && obj.top.ability && obj.top.ability.percentage_value) || 0) * 10) / 10;
        const topNaturePct = Math.round(Number((obj.top && obj.top.stat_alignment && obj.top.stat_alignment.percentage_value) || 0) * 10) / 10;
        const topNature = String((obj.top && obj.top.stat_alignment && obj.top.stat_alignment.name) || '').trim();
        const topAbId = normId((obj.top && obj.top.ability && obj.top.ability.name) || '');
        const topAbs = [];
        if (topAbId) topAbs.push(topAbId);
        for (const abName of rawAbs.slice(0, 4)) {
          const aid = normId(abName);
          if (aid && !topAbs.includes(aid)) {
            topAbs.push(aid);
            if (topAbs.length >= 4) break;
          }
        }
        const topNats = [];
        if (topNature) topNats.push(topNature);
        for (const nName of rawNats.slice(0, 4)) {
          const nm = String(nName || '').trim();
          if (nm && !topNats.includes(nm)) {
            topNats.push(nm);
            if (topNats.length >= 4) break;
          }
        }
        const topItems = [];
        if (topItemId && itemsMap[topItemId]) topItems.push(topItemId);
        for (const it of rawItems.slice(0, 8)) {
          const iid = normId(it);
          if (iid && itemsMap[iid] && !topItems.includes(iid)) {
            topItems.push(iid);
            if (topItems.length >= LIVE_RANKED_ITEM_LIMIT) break;
          }
        }
        const topPartners = [];
        for (const mt of rawMates) {
          const baseMt = normId(mt);
          if (!baseMt || !dex[baseMt]) continue;
          // Keep teammate species as reported by name (do not infer Mega form from teammate's top held item)
          const resolvedMt = getCanonicalMateKey(dex[baseMt], dex);
          if (resolvedMt && dex[resolvedMt] && !topPartners.includes(resolvedMt)) {
            topPartners.push(resolvedMt);
            if (topPartners.length >= LIVE_RANKED_PARTNER_LIMIT) break;
          }
        }
        if (topPartners.length) {
          if (!partners[speciesId]) partners[speciesId] = topPartners;
          if (baseId && baseId !== speciesId && dex[baseId] && !partners[baseId]) {
            partners[baseId] = topPartners;
          }
        }

        const spAbIds = (sp.ab || []).map(a => normId(a)).filter(Boolean);
        const effectiveAbForAtk = spAbIds.length === 1
          ? spAbIds[0]
          : (topAbId || spAbIds.find(a => NORMAL_SKIN_ABILITIES[a] || a === 'liquidvoice' || a === 'drought' || a === 'orichalcumpulse' || a === 'megasol' || a === 'drizzle' || a === 'sandstream' || a === 'snowwarning') || spAbIds[0] || '');

        const atkTypes = [];
        for (const mid of topMoves) {
          const mv = movesMap[mid];
          if (!mv || mv.cat === 'Status') continue;
          let tp = resolveMoveEffectiveType(mv, effectiveAbForAtk, null, true);
          if (mid === 'weatherball' && tp === 'Normal') {
            if (spAbIds.includes('drought') || spAbIds.includes('orichalcumpulse') || spAbIds.includes('megasol')) tp = 'Fire';
            else if (spAbIds.includes('drizzle')) tp = 'Water';
            else if (spAbIds.includes('sandstream')) tp = 'Rock';
            else if (spAbIds.includes('snowwarning')) tp = 'Ice';
          }
          if (!atkTypes.includes(tp)) atkTypes.push(tp);
          if (atkTypes.length >= 4) break;
        }
        for (const stp of (sp.types || ['Normal'])) {
          if (!atkTypes.includes(stp) && atkTypes.length < 4) atkTypes.push(stp);
        }

        const spObj = obj.top && obj.top.stat_points;
        const topSp = spObj ? [
          Number(spObj.hp_points || 0),
          Number(spObj.attack_points || 0),
          Number(spObj.defense_points || 0),
          Number(spObj.sp_atk_points || 0),
          Number(spObj.sp_def_points || 0),
          Number(spObj.speed_points || 0)
        ] : null;
        const spPct = Math.round(Number((spObj && spObj.percentage_value) || 0) * 10) / 10;
        const speTier = inferRankedSpeTier(topItemId, topNature, topSp);
        const rank = Number(obj.position) || 999;
        const roundedItemPct = Math.round(topItemPct * 10) / 10;

        if (topMoves.length || topAbs.length || topNats.length) {
          const metaEntry = [p.slug || baseId, topMoves, topMovePct, topAbs, topAbPct, topNats, topNaturePct];
          if (!meta[speciesId]) meta[speciesId] = metaEntry;
          if (baseId && baseId !== speciesId && dex[baseId] && !meta[baseId]) {
            meta[baseId] = metaEntry;
          }
        }

        if (topSp || topItems.length) {
          const spreadEntry = [rank, topNature, topSp || null, topItemId, roundedItemPct, topAbId, spPct, topItems];
          if (!spreads[speciesId] || rank < spreads[speciesId][0]) {
            spreads[speciesId] = spreadEntry;
          }
          if (baseId && baseId !== speciesId && dex[baseId] && (!spreads[baseId] || rank < spreads[baseId][0])) {
            spreads[baseId] = spreadEntry;
          }
        }

        rows.push({
          rank,
          speciesId,
          baseId,
          slug: p.slug || baseId,
          url: `https://championsbattledata.com/pokemon/${p.slug || baseId}/`,
          atkTypes: atkTypes.length ? atkTypes : [...(sp.types || ['Normal'])],
          speTier,
          topItemId,
          topItemPct: roundedItemPct,
          topAbId,
          topMoves: topMoves.slice(0, 4),
          topItems,
          topPartners,
          topNature,
          topSp,
          spPct,
          rankWeight: Math.max(55, Math.round(105 - (rank - 1) * 2))
        });
      }
      rows.sort((a, b) => a.rank - b.rank);
      const deduped = [];
      for (const r of rows) {
        if (seenSpecies.has(r.speciesId)) continue;
        seenSpecies.add(r.speciesId);
        deduped.push(r);
        if (deduped.length >= LIVE_RANKED_TOP_LIMIT) break;
      }
      return { rows: deduped, spreads, partners, meta, baseToSpecies };
    };

    const dbl = parseFormat('Doubles');
    const sgl = parseFormat('Singles');
    if (!dbl.rows.length && !sgl.rows.length) return null;
    return {
      version: LIVE_RANKED_CACHE_VERSION,
      fetchedAt: Date.now(),
      generatedAt: raw.generatedAt || '',
      dataVersion: raw.dataVersion || '',
      season,
      doubles: dbl.rows,
      singles: sgl.rows,
      doublesSpreads: dbl.spreads,
      singlesSpreads: sgl.spreads,
      doublesPartners: dbl.partners,
      singlesPartners: sgl.partners,
      doublesMeta: dbl.meta,
      singlesMeta: sgl.meta,
      doublesBaseToSpecies: dbl.baseToSpecies,
      singlesBaseToSpecies: sgl.baseToSpecies
    };
  }

  function loadLiveRankedMetaFromStorage(allowStale = false) {
    try {
      if (typeof localStorage === 'undefined') return null;
      const raw = localStorage.getItem(LIVE_RANKED_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== LIVE_RANKED_CACHE_VERSION || (!Array.isArray(parsed.doubles) && !Array.isArray(parsed.singles))) return null;
      const age = Date.now() - (Number(parsed.fetchedAt) || 0);
      if (!allowStale && age > LIVE_RANKED_TTL_MS) return null;
      return parsed;
    } catch (_) {
      return null;
    }
  }

  function saveLiveRankedMetaToStorage(data) {
    try {
      if (typeof localStorage !== 'undefined' && data) {
        localStorage.setItem(LIVE_RANKED_CACHE_KEY, JSON.stringify(data));
      }
    } catch (_) {}
  }

  function getCachedLiveRankedMeta() {
    if (!cachedLiveRankedMeta) {
      const fromCache = loadLiveRankedMetaFromStorage(true);
      if (fromCache) {
        cachedLiveRankedMeta = fromCache;
        liveRankedMetaStatus.source = 'cache';
      }
    }
    return cachedLiveRankedMeta;
  }

  function setLiveRankedMetaForTest(rawOrParsed) {
    if (!rawOrParsed) {
      cachedLiveRankedMeta = null;
      liveRankedMetaStatus = { loading: false, error: '', source: null };
      return null;
    }
    const normalized = Array.isArray(rawOrParsed.pokemon)
      ? parseLiveRankedPayload(rawOrParsed)
      : rawOrParsed;
    cachedLiveRankedMeta = normalized;
    liveRankedMetaStatus = { loading: false, error: '', source: 'test' };
    return cachedLiveRankedMeta;
  }

  function isLiveRankedActiveForMode(mode = 'doubles') {
    const battleMode = normalizeBattleMode(mode);
    const data = getCachedLiveRankedMeta();
    if (!data) return false;
    const list = battleMode === 'singles' ? data.singles : data.doubles;
    return Boolean(Array.isArray(list) && list.length);
  }

  function getLiveRankedMetaStatus() {
    const data = getCachedLiveRankedMeta();
    return {
      loaded: Boolean(data && ((data.doubles && data.doubles.length) || (data.singles && data.singles.length))),
      loading: Boolean(liveRankedMetaStatus.loading),
      error: liveRankedMetaStatus.error || '',
      source: liveRankedMetaStatus.source,
      season: (data && data.season) || '',
      generatedAt: (data && data.generatedAt) || '',
      fetchedAt: (data && data.fetchedAt) || 0,
      doublesCount: (data && data.doubles && data.doubles.length) || 0,
      singlesCount: (data && data.singles && data.singles.length) || 0
    };
  }

  async function ensureLiveRankedMeta(opts = {}) {
    const forceReload = Boolean(opts && opts.forceReload);
    if (!forceReload) {
      if (cachedLiveRankedMeta && (Date.now() - (cachedLiveRankedMeta.fetchedAt || 0)) < LIVE_RANKED_TTL_MS) {
        return { data: cachedLiveRankedMeta, cached: true, updated: false };
      }
      const freshStored = loadLiveRankedMetaFromStorage(false);
      if (freshStored) {
        const firstLoad = !cachedLiveRankedMeta;
        cachedLiveRankedMeta = freshStored;
        liveRankedMetaStatus = { loading: false, error: '', source: 'cache' };
        return { data: cachedLiveRankedMeta, cached: true, updated: false, firstLoad };
      }
    }
    if (liveRankedMetaPromise && !forceReload) return liveRankedMetaPromise;

    liveRankedMetaStatus.loading = true;
    liveRankedMetaStatus.error = '';
    const run = (async () => {
      try {
        if (typeof fetch !== 'function') throw new Error('fetch unavailable');
        const res = await fetchWithTimeout(LIVE_RANKED_API_URL, { headers: { Accept: 'application/json' } }, 10000);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const raw = await res.json();
        const parsed = parseLiveRankedPayload(raw);
        if (!parsed) throw new Error('Invalid ranked API payload');
        const prevVer = cachedLiveRankedMeta ? cachedLiveRankedMeta.dataVersion : '';
        const firstLoad = !cachedLiveRankedMeta;
        cachedLiveRankedMeta = parsed;
        saveLiveRankedMetaToStorage(parsed);
        liveRankedMetaStatus = { loading: false, error: '', source: 'live' };
        return { data: parsed, updated: firstLoad || prevVer !== parsed.dataVersion, firstLoad };
      } catch (err) {
        liveRankedMetaStatus.loading = false;
        liveRankedMetaStatus.error = err ? String(err.message || err) : 'fetch failed';
        const stale = cachedLiveRankedMeta || loadLiveRankedMetaFromStorage(true);
        if (stale && !cachedLiveRankedMeta) {
          cachedLiveRankedMeta = stale;
          liveRankedMetaStatus.source = 'stale';
        }
        return { data: cachedLiveRankedMeta, error: liveRankedMetaStatus.error, updated: false };
      } finally {
        liveRankedMetaPromise = null;
      }
    })();
    liveRankedMetaPromise = run;
    return run;
  }

  function getMetaThreatsPreset(mode = 'doubles', opts = {}) {
    const battleMode = normalizeBattleMode(mode);
    const metaSource = (opts && opts.metaSource) || 'ranked';
    const sim = (opts && opts.simStats) || getCachedSimMetaStats();
    if (metaSource === 'ranked') {
      const ranked = getCachedLiveRankedMeta();
      const list = ranked ? (battleMode === 'singles' ? ranked.singles : ranked.doubles) : null;
      if (Array.isArray(list) && list.length) {
        return list.map(item => ({
          speciesId: item.speciesId,
          atkTypes: [...(item.atkTypes || ['Normal'])],
          speTier: item.speTier || 'max0',
          fromRanked: true,
          rankedSeason: ranked.season || '',
          rankedRank: item.rank,
          rankedUrl: item.url || '',
          rankedTopItemPct: item.topItemPct || 0,
          topAbId: item.topAbId || '',
          rankedTopNature: item.topNature || '',
          rankedTopSp: item.topSp || null,
          rankedWeight: item.rankWeight || 80,
          simRank: item.rank,
          topMoves: [...(item.topMoves || [])],
          topItems: [...(item.topItems || [])],
          topPartners: [...(item.topPartners || [])]
        }));
      }
    }
    return getSimMetaThreatsPreset(battleMode, sim);
  }

  function getSimMetaThreatsPreset(mode = 'doubles', simStats = null) {
    const battleMode = normalizeBattleMode(mode);
    const sim = simStats || getCachedSimMetaStats();
    if (battleMode === 'doubles' && sim && Array.isArray(sim.metaThreatsDoubles) && sim.metaThreatsDoubles.length) {
      return sim.metaThreatsDoubles.map(item => ({
        speciesId: item.speciesId,
        atkTypes: [...(item.atkTypes || item.types || ['Normal'])],
        speTier: item.speTier || 'max+',
        fromSim: true,
        simRank: item.rank,
        simThreatScore: item.threatScore,
        simWinratePct: item.winratePct,
        simBringRatePct: item.bringRatePct,
        simKdRatio: item.kdRatio,
        simAppearances: item.appearances,
        simKos: item.kos,
        simTopMoves: Array.isArray(item.topMoves) ? [...item.topMoves] : [],
        simTopItems: Array.isArray(item.topItems) ? [...item.topItems] : []
      }));
    }
    if (battleMode === 'singles' && sim && Array.isArray(sim.metaThreatsSingles) && sim.metaThreatsSingles.length) {
      return sim.metaThreatsSingles.map(item => ({
        speciesId: item.speciesId,
        atkTypes: [...(item.atkTypes || item.types || ['Normal'])],
        speTier: item.speTier || 'max+',
        fromSim: true,
        simRank: item.rank
      }));
    }
    return (META_THREAT_PRESETS[battleMode] || []).map(x => ({
      ...x,
      atkTypes: [...(x.atkTypes || [])]
    }));
  }

  function getSimMetaStatus() {
    const sim = getCachedSimMetaStats();
    if (!sim) {
      return {
        loaded: false,
        source: null,
        signature: '',
        generatedAt: '',
        totalBattles: 0,
        avgTurns: 0,
        confidenceLevel: 'none',
        confidenceNoteKo: '',
        format: '',
        speciesCount: 0,
        threatCount: 0,
        hasSingles: false
      };
    }
    return {
      loaded: true,
      source: simStatsMeta.source,
      signature: sim.signature,
      generatedAt: sim.generatedAt || '',
      totalBattles: (sim.sampleSize && sim.sampleSize.totalBattles) || 0,
      avgTurns: (sim.sampleSize && sim.sampleSize.avgTurns) || 0,
      confidenceLevel: (sim.sampleSize && sim.sampleSize.confidenceLevel) || 'unknown',
      confidenceNoteKo: (sim.sampleSize && sim.sampleSize.confidenceNoteKo) || '',
      format: sim.format || '',
      speciesCount: Object.keys(sim.speciesMap || {}).length,
      threatCount: (sim.metaThreatsDoubles || []).length,
      hasSingles: Boolean(sim.metaThreatsSingles && sim.metaThreatsSingles.length),
      lastCheckedAt: simStatsMeta.lastCheckedAt || 0
    };
  }

  function getTypeEffectiveness(atkType, defTypes) {
    const row = TYPE_CHART[atkType] || {};
    let mult = 1;
    for (const dt of (defTypes || [])) {
      if (Object.prototype.hasOwnProperty.call(row, dt)) {
        mult *= row[dt];
      }
    }
    return mult;
  }

  const SELF_WEATHER_BALL_ABILITIES = new Set([
    'drought', 'orichalcumpulse', 'megasol', 'drizzle', 'sandstream', 'snowwarning'
  ]);

  function resolveMoveBaseContextType(mv, attackerAbilityId = '', teamContext = null) {
    if (!mv) return 'Normal';
    const mid = normId(mv.id || mv.name);
    const ab = normId(attackerAbilityId);
    if (mid === 'weatherball') {
      if (ab === 'drought' || ab === 'orichalcumpulse' || ab === 'megasol') return 'Fire';
      if (ab === 'drizzle') return 'Water';
      if (ab === 'sandstream') return 'Rock';
      if (ab === 'snowwarning') return 'Ice';
      const w = teamContext && Array.isArray(teamContext.activeWeathers) && teamContext.activeWeathers[0];
      if (w === 'sun') return 'Fire';
      if (w === 'rain') return 'Water';
      if (w === 'sand') return 'Rock';
      if (w === 'snow') return 'Ice';
    } else if (mid === 'terrainpulse') {
      const tr = teamContext && Array.isArray(teamContext.activeTerrains) && teamContext.activeTerrains[0];
      if (tr === 'electric') return 'Electric';
      if (tr === 'psychic') return 'Psychic';
      if (tr === 'grassy') return 'Grass';
      if (tr === 'misty') return 'Fairy';
    }
    return mv.type || 'Normal';
  }

  function isSkinBoostedMove(mv, attackerAbilityId = '', teamContext = null, includeModifiers = true) {
    if (!mv || mv.cat === 'Status' || includeModifiers === false) return false;
    const ab = normId(attackerAbilityId);
    const mid = normId(mv.id || mv.name);
    if (ab === 'normalize') return !NORMALIZE_SKIP_MOVES.has(mid);
    if (!NORMAL_SKIN_ABILITIES[ab]) return false;
    const baseType = resolveMoveBaseContextType(mv, ab, teamContext);
    return baseType === 'Normal';
  }

  function resolveMoveEffectiveType(mv, attackerAbilityId = '', teamContext = null, includeModifiers = true) {
    if (!mv) return 'Normal';
    if (mv.cat === 'Status') return mv.type || 'Normal';
    const mid = normId(mv.id || mv.name);
    const ab = normId(attackerAbilityId);
    const mvType = resolveMoveBaseContextType(mv, ab, teamContext);
    if (includeModifiers === false) return mvType;
    if (ab === 'normalize' && !NORMALIZE_SKIP_MOVES.has(mid)) {
      return 'Normal';
    }
    if (mvType === 'Normal' && NORMAL_SKIN_ABILITIES[ab]) {
      return NORMAL_SKIN_ABILITIES[ab];
    }
    if (ab === 'liquidvoice' && SP_ADV_SOUND_MOVES.has(mid)) {
      return 'Water';
    }
    return mvType;
  }

  function getMoveEffectiveness(move, defTypes, attackerAbilityId, teamContext, includeModifiers = true) {
    if (!move || move.cat === 'Status') return 0;
    const mvId = move.id || normId(move.name);
    const ab = normId(attackerAbilityId);
    const mvType = resolveMoveEffectiveType(move, ab, teamContext, includeModifiers);

    if (mvId === 'freezedry' && mvType === 'Ice' && defTypes.includes('Water')) {
      let mult = 2;
      for (const dt of defTypes) {
        if (dt !== 'Water') mult *= getTypeEffectiveness('Ice', [dt]);
      }
      return mult;
    }

    if (mvId === 'flyingpress' && mvType === 'Fighting') {
      return getTypeEffectiveness('Fighting', defTypes) * getTypeEffectiveness('Flying', defTypes);
    }

    let mult = getTypeEffectiveness(mvType, defTypes);

    if (mvId === 'thousandarrows' && mvType === 'Ground' && defTypes.includes('Flying') && mult === 0) {
      const nonFly = defTypes.filter(t => t !== 'Flying');
      mult = nonFly.length ? getTypeEffectiveness('Ground', nonFly) : 1;
    }

    if (includeModifiers !== false && (ab === 'scrappy' || ab === 'mindseye') && (mvType === 'Normal' || mvType === 'Fighting') && defTypes.includes('Ghost')) {
      const nonGhost = defTypes.filter(t => t !== 'Ghost');
      mult = nonGhost.length ? getTypeEffectiveness(mvType, nonGhost) : 1;
    }

    return mult;
  }

  function calcDefenseProfile(defTypes, abilityId, itemId, includeModifiers = true) {
    const abId = normId(abilityId);
    const itId = normId(itemId);
    const abMod = includeModifiers ? ABILITY_DEF_MODS[abId] : null;
    const isAirBalloon = includeModifiers && itId === 'airballoon';
    const isIronBall = includeModifiers && itId === 'ironball';

    const byType = {};
    for (const atkType of ALL_TYPES) {
      let baseMult = getTypeEffectiveness(atkType, defTypes);
      if (isIronBall && atkType === 'Ground' && defTypes.includes('Flying')) {
        const nonFly = defTypes.filter(t => t !== 'Flying');
        baseMult = nonFly.length ? getTypeEffectiveness('Ground', nonFly) : 1;
      }

      let mult = baseMult;
      let modifier = null;

      if (includeModifiers) {
        if (abMod && Object.prototype.hasOwnProperty.call(abMod, atkType) && !(isIronBall && atkType === 'Ground' && LEVITATING_ABILITIES.has(abId))) {
          const factor = abMod[atkType];
          if (factor === 0) {
            mult = 0;
            modifier = { kind: 'ability', id: abId, effect: 'immune' };
          } else {
            mult = mult * factor;
            modifier = { kind: 'ability', id: abId, effect: factor < 1 ? 'resist' : 'weak' };
          }
        }
        if (abId === 'wonderguard' && mult < 2 && mult > 0) {
          mult = 0;
          modifier = { kind: 'ability', id: abId, effect: 'immune' };
        }
        if (abId && SE_REDUCTION_ABILITIES.has(abId) && mult >= 2) {
          mult = mult * 0.75;
          modifier = { kind: 'ability', id: abId, effect: 'reduce' };
        }
        if (isAirBalloon && atkType === 'Ground' && mult > 0) {
          mult = 0;
          modifier = { kind: 'item', id: itId, effect: 'immune' };
        }
      }

      byType[atkType] = { mult, baseMult, modifier };
    }
    return byType;
  }

  function resolvePartySlots(party, opts = {}) {
    const dex = getDex();
    const items = getItems();
    const abilities = getAbilities();
    const movesMap = getMoves();

    return (party || []).map((slot, idx) => {
      if (!slot || !slot.speciesId || !dex[slot.speciesId] || (opts.pickedSlotSet && !opts.pickedSlotSet.has(idx))) {
        return { slotIndex: idx, empty: true, slot, pickedOut: Boolean(slot && slot.speciesId && opts.pickedSlotSet && !opts.pickedSlotSet.has(idx)) };
      }

      const evalSlot = opts.megaOverride === 'base'
        ? { ...slot, showMega: false }
        : (opts.megaOverride === 'mega' ? { ...slot, showMega: true } : slot);

      const resolved = typeof root.resolveSlotDisplay === 'function'
        ? root.resolveSlotDisplay(evalSlot)
        : {
          baseSp: dex[slot.speciesId],
          itemEntry: slot.itemId ? items[slot.itemId] : null,
          megaSp: null,
          activeSp: dex[slot.speciesId],
          baseAbil: abilities[slot.abilityId] || { id: slot.abilityId, name: slot.abilityId },
          shownAbil: abilities[slot.abilityId] || { id: slot.abilityId, name: slot.abilityId }
        };

      const activeSp = resolved.activeSp;
      const shownAbilId = normId(resolved.shownAbil && (resolved.shownAbil.id || resolved.shownAbil.name));
      const baseAbilId = normId(resolved.baseAbil && (resolved.baseAbil.id || resolved.baseAbil.name));
      const itemId = resolved.itemEntry ? resolved.itemEntry.id : normId(slot.itemId);
      const realStats = typeof root.calcChampionsStats === 'function'
        ? root.calcChampionsStats(activeSp.bs, slot.sp, slot.nature, activeSp.id)
        : { ...activeSp.bs };

      const moveObjs = (slot.moves || []).map(mvRaw => {
        if (!mvRaw) return null;
        const id = normId(mvRaw);
        return movesMap[mvRaw] || movesMap[id] || null;
      }).filter(Boolean);

      const includeModifiers = opts.includeModifiers !== false;
      const defense = calcDefenseProfile(activeSp.types || ['Normal'], shownAbilId, itemId, includeModifiers);

      // Compute opposite Mega/Base diff if slot has Mega Stone
      let megaDiff = null;
      if (resolved.megaSp) {
        const baseDef = calcDefenseProfile(resolved.baseSp.types || ['Normal'], baseAbilId, itemId, includeModifiers);
        const megaAbId = normId(resolved.megaSp.ab && resolved.megaSp.ab[0]);
        const megaDef = calcDefenseProfile(resolved.megaSp.types || ['Normal'], megaAbId, itemId, includeModifiers);
        const diffs = [];
        for (const tp of ALL_TYPES) {
          if (baseDef[tp].mult !== megaDef[tp].mult) {
            diffs.push({ type: tp, baseMult: baseDef[tp].mult, megaMult: megaDef[tp].mult });
          }
        }
        megaDiff = {
          baseSp: resolved.baseSp,
          megaSp: resolved.megaSp,
          isMegaActive: Boolean(evalSlot.showMega !== false),
          diffs
        };
      }

      return {
        slotIndex: idx,
        empty: false,
        slot,
        baseSp: resolved.baseSp,
        megaSp: resolved.megaSp,
        activeSp,
        itemEntry: resolved.itemEntry,
        itemId,
        baseAbil: resolved.baseAbil,
        baseAbilId,
        shownAbil: resolved.shownAbil,
        shownAbilId,
        includeModifiers,
        realStats,
        moves: moveObjs,
        defense,
        megaDiff
      };
    });
  }

  function analyzeTeamDefense(resolvedSlots, mode = 'doubles', simStats = null) {
    const battleMode = normalizeBattleMode(mode);
    const isDoubles = battleMode === 'doubles';
    const sim = simStats || getCachedSimMetaStats();
    const simActive = isSimStatsActiveForMode(battleMode, sim);
    const dex = getDex();
    const movesMap = getMoves();
    const active = resolvedSlots.filter(s => !s.empty);
    const rows = ALL_TYPES.map(atkType => {
      const cells = resolvedSlots.map(s => {
        if (s.empty) return { empty: true, slotIndex: s.slotIndex, mult: 1 };
        const d = s.defense[atkType];
        return {
          empty: false,
          slotIndex: s.slotIndex,
          mult: d.mult,
          baseMult: d.baseMult,
          modifier: d.modifier
        };
      });

      let weakCount = 0;
      let quadWeakCount = 0;
      let resistCount = 0;
      let immuneCount = 0;
      const weakPokemon = [];
      const safePokemon = [];

      for (const s of active) {
        const d = s.defense[atkType];
        if (d.mult >= 3) {
          weakCount++;
          quadWeakCount++;
          weakPokemon.push({ slot: s, mult: d.mult, modifier: d.modifier });
        } else if (d.mult >= 1.5) {
          weakCount++;
          weakPokemon.push({ slot: s, mult: d.mult, modifier: d.modifier });
        } else if (d.mult === 0) {
          immuneCount++;
          safePokemon.push({ slot: s, mult: 0, modifier: d.modifier });
        } else if (d.mult < 1) {
          resistCount++;
          safePokemon.push({ slot: s, mult: d.mult, modifier: d.modifier });
        }
      }

      weakPokemon.sort((a, b) => b.mult - a.mult);
      safePokemon.sort((a, b) => a.mult - b.mult);

      const safeCount = resistCount + immuneCount;
      let severity = 'neutral';
      if (active.length > 0) {
        if ((weakCount >= 3 && safeCount <= 1) || (weakCount >= 2 && safeCount === 0) || (quadWeakCount >= 2 && safeCount === 0)) {
          severity = 'critical';
        } else if (weakCount > safeCount || (quadWeakCount >= 1 && safeCount === 0)) {
          severity = 'warn';
        } else if (safeCount >= 2 && weakCount <= 1) {
          severity = 'solid';
        } else if (safeCount >= weakCount) {
          severity = 'good';
        }
      }

      let simKo = null;
      let simMetaRiskScore = (weakCount * 2) - safeCount;
      if (simActive && sim.koTypeMap) {
        const koInfo = sim.koTypeMap.get(atkType);
        if (koInfo) {
          const topMoves = (sim.koMovesByType.get(atkType) || []).slice(0, 4).map(m => ({
            ...m,
            moveEntry: movesMap[m.moveId] || { id: m.moveId, name: m.move, type: m.type }
          }));
          const topAttackers = (sim.speciesByAtkType.get(atkType) || []).slice(0, 5)
            .map(spStat => ({
              speciesId: spStat.speciesId,
              speciesEntry: dex[spStat.speciesId] || null,
              threatScore: spStat.threatScore,
              winratePct: spStat.winratePct,
              bringRatePct: spStat.bringRatePct,
              appearances: spStat.appearances,
              kdRatio: spStat.kdRatio
            }))
            .filter(x => x.speciesEntry);
          simKo = {
            kos: koInfo.kos,
            sharePct: koInfo.sharePct,
            rank: koInfo.rank,
            tier: koInfo.tier,
            topMoves,
            topAttackers
          };
          simMetaRiskScore = Number((((weakCount * 2) - safeCount) * (1 + (koInfo.sharePct / 10))).toFixed(2));
        }
      }

      return {
        type: atkType,
        isSpread: isDoubles && COMMON_SPREAD_TYPES.has(atkType),
        isMutualSelfSe: MUTUAL_SE_TYPES.has(atkType),
        isOverlap: weakCount >= 2,
        cells,
        weakCount,
        quadWeakCount,
        resistCount,
        immuneCount,
        safeCount,
        weakPokemon,
        safePokemon,
        netScore: safeCount - weakCount - quadWeakCount * 0.5,
        severity,
        simKo,
        simMetaRiskScore
      };
    });

    const criticalTypes = rows.filter(r => r.severity === 'critical');
    const warnTypes = rows.filter(r => r.severity === 'warn');
    const solidTypes = rows.filter(r => r.severity === 'solid');
    const overlapTypes = rows
      .filter(r => r.isOverlap)
      .sort((a, b) => (b.weakCount - a.weakCount) || (a.safeCount - b.safeCount) || (b.quadWeakCount - a.quadWeakCount));

    return {
      rows,
      criticalTypes,
      warnTypes,
      solidTypes,
      overlapTypes,
      activeCount: active.length,
      simKoEnabled: Boolean(simActive)
    };
  }

  function detectTeamContext(resolvedSlots) {
    const activeWeathers = [];
    const activeTerrains = [];
    for (const s of resolvedSlots) {
      if (s.empty) continue;
      const ab = s.shownAbilId;
      if (ab === 'drought' || ab === 'orichalcumpulse') activeWeathers.push('sun');
      else if (ab === 'drizzle') activeWeathers.push('rain');
      else if (ab === 'sandstream') activeWeathers.push('sand');
      else if (ab === 'snowwarning') activeWeathers.push('snow');

      if (ab === 'electricsurge' || ab === 'hadronengine') activeTerrains.push('electric');
      else if (ab === 'psychicsurge') activeTerrains.push('psychic');
      else if (ab === 'grassysurge') activeTerrains.push('grassy');
      else if (ab === 'mistysurge') activeTerrains.push('misty');
    }
    return { activeWeathers, activeTerrains };
  }

  function getSlotOffenseRealStats(s) {
    const rs = (s && s.realStats) || {};
    const spId = normId((s && s.activeSp && s.activeSp.id) || '');
    if (spId === 'aegislash' && s.activeSp && s.activeSp.bs && typeof root.calcChampionsStats === 'function') {
      return root.calcChampionsStats(
        { ...s.activeSp.bs, atk: 140, spa: 140 },
        s.slot && s.slot.sp,
        s.slot && s.slot.nature,
        spId
      );
    }
    return rs;
  }

  function applyStaticOffenseModifiers(baseVal, cat, abilId, itemId, speciesId = '', opts = {}) {
    let val = Number(baseVal || 0);
    if (val <= 0) return 0;
    const ab = normId(abilId);
    const it = normId(itemId);
    const spId = normId(speciesId);
    if (cat === 'Physical') {
      if (ab === 'hugepower' || ab === 'purepower') val *= 2;
      if (ab === 'hustle' || ab === 'gorillatactics') val = Math.floor(val * 1.5);
      if (ab === 'toxicboost' && it === 'toxicorb') val = Math.floor(val * 2.0);
      else if (ab === 'guts' && ORB_STATUS_ITEMS.has(it)) val = Math.floor(val * 1.5);
      else if (ab === 'slowstart' && !opts.hasNeutralizingGas) val = Math.floor(val * 0.5);
      if (ab === 'swordofruin') val = Math.floor(val * 1.3333);
      if (it === 'choiceband') val = Math.floor(val * 1.5);
      else if (it === 'lifeorb') val = Math.floor(val * 1.3);
      else if (it === 'muscleband') val = Math.floor(val * 1.1);
      else if (it === 'lightball' && (!spId || spId.startsWith('pikachu'))) val *= 2;
      else if (it === 'thickclub' && (!spId || spId === 'cubone' || spId.startsWith('marowak'))) val *= 2;
      else if ((it === 'wellspringmask' || it === 'hearthflamemask' || it === 'cornerstonemask') && (!spId || spId.startsWith('ogerpon'))) val = Math.floor(val * 1.2);
    } else if (cat === 'Special') {
      if (ab === 'flareboost' && it === 'flameorb') val = Math.floor(val * 1.5);
      if (ab === 'specialorder') val = Math.floor(val * 1.5);
      if (ab === 'beadsofruin') val = Math.floor(val * 1.3333);
      if (it === 'choicespecs') val = Math.floor(val * 1.5);
      else if (it === 'lifeorb') val = Math.floor(val * 1.3);
      else if (it === 'wiseglasses') val = Math.floor(val * 1.1);
      else if (it === 'lightball' && (!spId || spId.startsWith('pikachu'))) val *= 2;
      else if (it === 'deepseatooth' && (!spId || spId === 'clamperl')) val *= 2;
      else if ((it === 'wellspringmask' || it === 'hearthflamemask' || it === 'cornerstonemask') && (!spId || spId.startsWith('ogerpon'))) val = Math.floor(val * 1.2);
    }
    if (ab === 'parentalbond') val = Math.floor(val * 1.25);
    if (opts.commanderBoost) val *= 2;
    return val;
  }

  function classifySlotDamageRole(s) {
    let physScore = 0;
    let specScore = 0;
    const ab = normId(s && s.shownAbilId);
    const it = normId(s && s.itemId);
    const spId = normId((s && s.activeSp && s.activeSp.id) || '');
    for (const mv of (s && s.moves ? s.moves : [])) {
      if (!mv || mv.cat === 'Status') continue;
      const effBp = getEffectiveMoveBpForOffense(mv, ab, it, false);
      const rawBp = Number(mv.bp || 0);
      const techBp = (ab === 'technician' && rawBp > 0 && rawBp <= 60) ? Math.round(rawBp * 1.5) : 0;
      const bestBp = Math.max(effBp, techBp);
      if (bestBp < 55) continue;
      const weight = bestBp >= 75 ? 2 : 1;
      if (mv.cat === 'Physical') physScore += weight;
      else if (mv.cat === 'Special') specScore += weight;
    }
    const rs = getSlotOffenseRealStats(s);
    const atkEff = applyStaticOffenseModifiers(rs.atk || 0, 'Physical', ab, it, spId);
    const spaEff = applyStaticOffenseModifiers(rs.spa || 0, 'Special', ab, it, spId);
    const sp = (s && s.slot && s.slot.sp) || {};
    const isPhysDedicated = physScore >= 2 && (atkEff >= 135 || Number(sp.atk || 0) >= 16);
    const isSpecDedicated = specScore >= 2 && (spaEff >= 135 || Number(sp.spa || 0) >= 16);
    return { physScore, specScore, isPhysDedicated, isSpecDedicated };
  }

  function analyzeTeamOffense(resolvedSlots, mode = 'doubles') {
    const isSingles = normalizeBattleMode(mode) === 'singles';
    const active = resolvedSlots.filter(s => !s.empty);
    const teamContext = detectTeamContext(resolvedSlots);

    const rows = ALL_TYPES.map(defType => {
      const hits = [];
      let hasStab = false;
      let hasPhysical = false;
      let hasSpecial = false;

      for (const s of active) {
        const spTypes = s.activeSp.types || [];
        const incMod = s.includeModifiers !== false;
        for (const mv of s.moves) {
          if (mv.cat === 'Status') continue;
          const mult = getMoveEffectiveness(mv, [defType], s.shownAbilId, teamContext, incMod);
          if (mult >= 2) {
            const effType = resolveMoveEffectiveType(mv, s.shownAbilId, teamContext, incMod);
            const isStab = spTypes.includes(effType);
            const rawType = mv.type || 'Normal';
            const typeChangedByAbility = Boolean(
              incMod && effType !== rawType &&
              (NORMAL_SKIN_ABILITIES[s.shownAbilId] || s.shownAbilId === 'normalize' || s.shownAbilId === 'liquidvoice' ||
                (mv.id === 'weatherball' && SELF_WEATHER_BALL_ABILITIES.has(s.shownAbilId)))
            );
            const skinBoosted = isSkinBoostedMove(mv, s.shownAbilId, teamContext, incMod);
            const baseBp = (mv.id === 'weatherball' && effType !== 'Normal') ? 100 : (mv.bp || 0);
            const effBp = Math.round(baseBp * (skinBoosted ? 1.2 : 1));
            if (isStab) hasStab = true;
            if (mv.cat === 'Physical') hasPhysical = true;
            if (mv.cat === 'Special') hasSpecial = true;
            hits.push({
              slotIndex: s.slotIndex,
              slot: s,
              speciesId: s.activeSp.id,
              moveId: mv.id,
              move: mv,
              effectiveType: effType,
              typeChangedByAbility,
              changedByAbilityId: typeChangedByAbility ? s.shownAbilId : '',
              skinBoosted,
              effBp,
              isStab,
              mult
            });
          }
        }
      }

      hits.sort((a, b) => (Number(b.isStab) - Number(a.isStab)) || ((b.effBp || b.move.bp || 0) - (a.effBp || a.move.bp || 0)));

      return {
        type: defType,
        covered: hits.length > 0,
        hitCount: hits.length,
        isSingleHit: hits.length === 1,
        hasStab,
        hasPhysical,
        hasSpecial,
        hits
      };
    });

    const checkList = isSingles ? KEY_DUAL_CHECKS_SINGLES : KEY_DUAL_CHECKS_DOUBLES;
    const dualChecks = checkList.map(chk => {
      let bestMult = 0;
      const seHits = [];
      for (const s of active) {
        const spTypes = s.activeSp.types || [];
        const incMod = s.includeModifiers !== false;
        for (const mv of s.moves) {
          if (mv.cat === 'Status') continue;
          const mult = getMoveEffectiveness(mv, chk.types, s.shownAbilId, teamContext, incMod);
          if (mult > bestMult) bestMult = mult;
          if (mult >= 2) {
            const effType = resolveMoveEffectiveType(mv, s.shownAbilId, teamContext, incMod);
            const rawType = mv.type || 'Normal';
            const typeChangedByAbility = Boolean(
              incMod && effType !== rawType &&
              (NORMAL_SKIN_ABILITIES[s.shownAbilId] || s.shownAbilId === 'normalize' || s.shownAbilId === 'liquidvoice' ||
                (mv.id === 'weatherball' && SELF_WEATHER_BALL_ABILITIES.has(s.shownAbilId)))
            );
            seHits.push({
              slotIndex: s.slotIndex,
              slot: s,
              move: mv,
              mult,
              effectiveType: effType,
              typeChangedByAbility,
              changedByAbilityId: typeChangedByAbility ? s.shownAbilId : '',
              isStab: spTypes.includes(effType)
            });
          }
        }
      }
      return { ...chk, bestMult, seHits, covered: seHits.length > 0, isSingleHit: seHits.length === 1 };
    });

    const uncoveredTypes = rows.filter(r => !r.covered).map(r => r.type);
    const noStabTypes = rows.filter(r => r.covered && !r.hasStab).map(r => r.type);
    const singleHitTypes = rows.filter(r => r.isSingleHit).map(r => r.type);

    // Physical vs Special move & true attacker role balance
    let physAttackers = 0;
    let specAttackers = 0;
    let physMoves = 0;
    let specMoves = 0;
    for (const s of active) {
      for (const mv of s.moves) {
        if (mv.cat === 'Physical') physMoves++;
        else if (mv.cat === 'Special') specMoves++;
      }
      const dmgRole = classifySlotDamageRole(s);
      if (dmgRole.isPhysDedicated && dmgRole.physScore >= dmgRole.specScore) physAttackers++;
      else if (dmgRole.isSpecDedicated) specAttackers++;
      else if (dmgRole.isPhysDedicated) physAttackers++;
    }

    return {
      rows,
      coveredCount: rows.filter(r => r.covered).length,
      stabCount: rows.filter(r => r.hasStab).length,
      uncoveredTypes,
      noStabTypes,
      singleHitTypes,
      dualChecks,
      physAttackers,
      specAttackers,
      physMoves,
      specMoves
    };
  }

  const MOVE_ROLE_TABLE = [
    ['protect', ROLE_SETS.protect],
    ['fakeout', ROLE_SETS.fakeout],
    ['redirection', ROLE_SETS.redirection],
    ['wideguard', ROLE_SETS.wideguard],
    ['quickguard', ROLE_SETS.quickguard],
    ['tailwind', ROLE_SETS.tailwind],
    ['trickroom', ROLE_SETS.trickroom],
    ['speedDrop', ROLE_SETS.speedDrop],
    ['mitigation', ROLE_SETS.mitigation],
    ['pivot', ROLE_SETS.pivot],
    ['spread', ROLE_SETS.spread],
    ['setup', ROLE_SETS.setup],
    ['recovery', ROLE_SETS.recovery],
    ['hazards', ROLE_SETS.hazards],
    ['hazardRemoval', ROLE_SETS.hazardRemoval],
    ['statusMoves', ROLE_SETS.statusMoves],
    ['antiSetup', ROLE_SETS.antiSetup],
    ['itemControl', ROLE_SETS.itemControl],
    ['screens', ROLE_SETS.screens]
  ];

  function createRoleHoldersMap() {
    const holders = {
      priority: [],
      intimidate: [],
      weatherTerrain: [],
      sashScarf: []
    };
    for (const [key] of MOVE_ROLE_TABLE) holders[key] = [];
    return holders;
  }

  function analyzeTeamRoles(resolvedSlots, mode = 'doubles') {
    const battleMode = normalizeBattleMode(mode);
    const active = resolvedSlots.filter(s => !s.empty);
    const roleHolders = createRoleHoldersMap();

    const addHolder = (key, s, detail) => {
      if (!roleHolders[key].some(h => h.slotIndex === s.slotIndex && h.detail.kind === detail.kind && h.detail.id === detail.id)) {
        roleHolders[key].push({ slotIndex: s.slotIndex, activeSp: s.activeSp, detail });
      }
    };

    for (const s of active) {
      const abId = s.shownAbilId;
      if (abId === 'intimidate') addHolder('intimidate', s, { kind: 'ability', id: abId });
      if (ROLE_SETS.weatherAbilities.has(abId) || ROLE_SETS.terrainAbilities.has(abId)) {
        addHolder('weatherTerrain', s, { kind: 'ability', id: abId });
      }
      if (ROLE_SETS.priorityBlockAbilities.has(abId)) {
        addHolder('quickguard', s, { kind: 'ability', id: abId });
      }
      if (abId === 'friendguard') {
        addHolder('mitigation', s, { kind: 'ability', id: abId });
      }
      if (ROLE_SETS.recoveryAbilities.has(abId)) {
        addHolder('recovery', s, { kind: 'ability', id: abId });
      }
      if (ROLE_SETS.sashGuaranteeAbilities.has(abId)) {
        addHolder('sashScarf', s, { kind: 'ability', id: abId });
      }
      if (ROLE_SETS.sashScarfItems.has(s.itemId)) {
        addHolder('sashScarf', s, { kind: 'item', id: s.itemId, item: s.itemEntry });
      }

      for (const mv of s.moves) {
        const id = mv.id || normId(mv.name);
        for (const [key, moveSet] of MOVE_ROLE_TABLE) {
          if (moveSet.has(id)) addHolder(key, s, { kind: 'move', id, move: mv });
        }
        if (ROLE_SETS.priority.has(id) || (abId === 'prankster' && mv.cat === 'Status')) {
          addHolder('priority', s, { kind: 'move', id, move: mv });
        }
      }
    }

    const uniqueSlots = (keys) => new Set(keys.flatMap(k => (roleHolders[k] || []).map(x => x.slotIndex))).size;

    const speedControlCount = uniqueSlots(['tailwind', 'trickroom', 'speedDrop']);
    const protectCount = uniqueSlots(['protect']);
    const setupCount = uniqueSlots(['setup']);
    const pivotCount = uniqueSlots(['pivot']);
    const priorityCount = uniqueSlots(['priority']);
    const hazardCount = uniqueSlots(['hazards']);
    const singlesCoreUtilCount = uniqueSlots(['statusMoves', 'screens', 'antiSetup', 'hazards']);

    const speedLine = active.map(s => {
      const spe = s.realStats.spe || 0;
      const isScarf = s.itemId === 'choicescarf';
      const effSpe = isScarf ? Math.floor(spe * 1.5) : spe;
      const moveIds = s.moves.map(m => m.id || normId(m.name));
      const hasSpeedBoost = moveIds.some(id => ROLE_SETS.speedBoostMoves.has(id)) || ROLE_SETS.speedBoostAbilities.has(s.shownAbilId);
      const hasTrickRoom = moveIds.includes('trickroom');
      return {
        slotIndex: s.slotIndex,
        activeSp: s.activeSp,
        itemId: s.itemId,
        rawSpe: spe,
        effSpe,
        tailwindSpe: effSpe * 2,
        plusOneSpe: Math.floor(spe * 1.5),
        hasSpeedBoost,
        isScarf,
        isTrickRoomFit: battleMode === 'doubles' ? spe <= 70 : hasTrickRoom
      };
    }).sort((a, b) => b.effSpe - a.effSpe);

    return {
      battleMode,
      roleHolders,
      speedControlCount,
      speedLine,
      protectCount,
      setupCount,
      pivotCount,
      priorityCount,
      hazardCount,
      singlesCoreUtilCount
    };
  }

  function analyzeDoublesRoles(resolvedSlots) {
    return analyzeTeamRoles(resolvedSlots, 'doubles');
  }

  function appendWeatherTerrainSynergy(a, b, aMoves, bMoves, synergyTags) {
    const pairAbs = [a.shownAbilId, b.shownAbilId];
    const hasSunAb = pairAbs.includes('drought') || pairAbs.includes('orichalcumpulse');
    const hasRainAb = pairAbs.includes('drizzle');
    if (hasSunAb && (pairAbs.includes('chlorophyll') || pairAbs.includes('protosynthesis') || a.activeSp.types.includes('Fire') || b.activeSp.types.includes('Fire'))) {
      synergyTags.push({ key: 'sunSynergy', bonus: 11 });
    }
    if (hasRainAb && (pairAbs.includes('swiftswim') || a.activeSp.types.includes('Water') || b.activeSp.types.includes('Water'))) {
      synergyTags.push({ key: 'rainSynergy', bonus: 11 });
    }
    if (hasSunAb && !hasRainAb) {
      const aHasWaterStab = a.activeSp.types.includes('Water') && (a.moves || []).some(m => resolveMoveEffectiveType(m, a.shownAbilId, null, a.includeModifiers !== false) === 'Water' && m.cat !== 'Status' && (m.bp || 0) >= 50 && m.id !== 'hydrosteam');
      const bHasWaterStab = b.activeSp.types.includes('Water') && (b.moves || []).some(m => resolveMoveEffectiveType(m, b.shownAbilId, null, b.includeModifiers !== false) === 'Water' && m.cat !== 'Status' && (m.bp || 0) >= 50 && m.id !== 'hydrosteam');
      if (aHasWaterStab || bHasWaterStab) synergyTags.push({ key: 'sunWaterConflict', bonus: -14 });
    }
    if (hasRainAb && !hasSunAb) {
      const aHasFireStab = a.activeSp.types.includes('Fire') && (a.moves || []).some(m => resolveMoveEffectiveType(m, a.shownAbilId, null, a.includeModifiers !== false) === 'Fire' && m.cat !== 'Status' && (m.bp || 0) >= 50);
      const bHasFireStab = b.activeSp.types.includes('Fire') && (b.moves || []).some(m => resolveMoveEffectiveType(m, b.shownAbilId, null, b.includeModifiers !== false) === 'Fire' && m.cat !== 'Status' && (m.bp || 0) >= 50);
      if (aHasFireStab || bHasFireStab) synergyTags.push({ key: 'rainFireConflict', bonus: -14 });
    }
    if (pairAbs.includes('psychicsurge') && (aMoves.has('expandingforce') || bMoves.has('expandingforce'))) {
      synergyTags.push({ key: 'psyspamSynergy', bonus: 13 });
    }
    if (pairAbs.includes('psychicsurge') || aMoves.has('psychicterrain') || bMoves.has('psychicterrain')) {
      const aPrio = (a.moves || []).some(m => m && m.cat !== 'Status' && ROLE_SETS.priority.has(m.id));
      const bPrio = (b.moves || []).some(m => m && m.cat !== 'Status' && ROLE_SETS.priority.has(m.id));
      if (aPrio || bPrio) synergyTags.push({ key: 'psyPriorityConflict', bonus: -11 });
    }
    if (pairAbs.includes('grassysurge') || pairAbs.includes('seedsower') || aMoves.has('grassyterrain') || bMoves.has('grassyterrain')) {
      if (aMoves.has('earthquake') || aMoves.has('bulldoze') || bMoves.has('earthquake') || bMoves.has('bulldoze')) {
        synergyTags.push({ key: 'grassyEqConflict', bonus: -11 });
      }
    }
  }

  function evaluateDoublesPairSynergy(a, b, aMoves, bMoves) {
    const synergyTags = [];
    const hasMove = (set, list) => list.some(m => set.has(m));

    const aFake = aMoves.has('fakeout');
    const bFake = bMoves.has('fakeout');
    const aRedir = hasMove(aMoves, ['followme', 'ragepowder']);
    const bRedir = hasMove(bMoves, ['followme', 'ragepowder']);
    const aTR = aMoves.has('trickroom');
    const bTR = bMoves.has('trickroom');
    const aTW = aMoves.has('tailwind');
    const bTW = bMoves.has('tailwind');
    const aWG = aMoves.has('wideguard');
    const bWG = bMoves.has('wideguard');

    if ((aFake && bTR) || (bFake && aTR)) synergyTags.push({ key: 'fakeoutTr', bonus: 14 });
    if ((aRedir && bTR) || (bRedir && aTR)) synergyTags.push({ key: 'redirTr', bonus: 14 });
    if ((aFake && bTW) || (bFake && aTW)) synergyTags.push({ key: 'fakeoutTw', bonus: 12 });
    if ((aRedir && !bRedir) || (bRedir && !aRedir)) synergyTags.push({ key: 'redirSupport', bonus: 10 });
    if (a.shownAbilId === 'intimidate' || b.shownAbilId === 'intimidate') synergyTags.push({ key: 'intimidateLead', bonus: 8 });
    if (aWG || bWG) synergyTags.push({ key: 'wideGuardLead', bonus: 7 });

    if ((aMoves.has('earthquake') && (b.defense.Ground.mult === 0 || b.shownAbilId === 'telepathy')) ||
        (bMoves.has('earthquake') && (a.defense.Ground.mult === 0 || a.shownAbilId === 'telepathy'))) {
      synergyTags.push({ key: 'eqSafe', bonus: 12 });
    }
    if ((aMoves.has('discharge') && (b.defense.Electric.mult === 0 || b.shownAbilId === 'telepathy')) ||
        (bMoves.has('discharge') && (a.defense.Electric.mult === 0 || a.shownAbilId === 'telepathy'))) {
      synergyTags.push({ key: 'dischargeSafe', bonus: 10 });
    }
    if (((aMoves.has('surf') || aMoves.has('muddywater')) && (b.defense.Water.mult === 0 || b.shownAbilId === 'telepathy')) ||
        ((bMoves.has('surf') || bMoves.has('muddywater')) && (a.defense.Water.mult === 0 || a.shownAbilId === 'telepathy'))) {
      synergyTags.push({ key: 'waterSpreadSafe', bonus: 8 });
    }

    appendWeatherTerrainSynergy(a, b, aMoves, bMoves, synergyTags);
    return synergyTags;
  }

  function isSlotPhysicalLean(slot) {
    let phys = 0;
    let spec = 0;
    for (const mv of slot.moves) {
      if (mv.cat === 'Physical') phys++;
      else if (mv.cat === 'Special') spec++;
    }
    return phys > spec ? 'phys' : (spec > phys ? 'spec' : (phys > 0 ? 'mixed' : 'none'));
  }

  function evaluateSinglesCoreSynergy(a, b, aMoves, bMoves, mutualCovers) {
    const synergyTags = [];
    const aCoversB = mutualCovers.filter(c => c.coverSlot === a.slotIndex).length;
    const bCoversA = mutualCovers.filter(c => c.coverSlot === b.slotIndex).length;
    if (aCoversB >= 1 && bCoversA >= 1 && (aCoversB + bCoversA) >= 3) {
      synergyTags.push({ key: 'mutualDefenseCore', bonus: 12 });
    }

    const hasPivot = (set) => [...set].some(id => ROLE_SETS.pivot.has(id));
    if (hasPivot(aMoves) || hasPivot(bMoves)) {
      synergyTags.push({ key: 'voltTurnCore', bonus: 11 });
    }

    const leanA = isSlotPhysicalLean(a);
    const leanB = isSlotPhysicalLean(b);
    if ((leanA === 'phys' && leanB === 'spec') || (leanA === 'spec' && leanB === 'phys')) {
      synergyTags.push({ key: 'physSpecSplit', bonus: 9 });
    }

    const hasSupportSet = (set) => [...set].some(id => ROLE_SETS.hazards.has(id) || ROLE_SETS.screens.has(id) || id === 'yawn');
    const hasSetup = (set) => [...set].some(id => ROLE_SETS.setup.has(id));
    if ((hasSupportSet(aMoves) && hasSetup(bMoves)) || (hasSupportSet(bMoves) && hasSetup(aMoves))) {
      synergyTags.push({ key: 'hazardSetupCore', bonus: 11 });
    }

    const hasStatusCtrl = (set) => [...set].some(id => ROLE_SETS.statusMoves.has(id) || ROLE_SETS.antiSetup.has(id));
    if (hasStatusCtrl(aMoves) || hasStatusCtrl(bMoves)) {
      synergyTags.push({ key: 'statusControl', bonus: 7 });
    }

    appendWeatherTerrainSynergy(a, b, aMoves, bMoves, synergyTags);
    return synergyTags;
  }

  function analyzePairSynergy(resolvedSlots, mode = 'doubles') {
    const battleMode = normalizeBattleMode(mode);
    const isDoubles = battleMode === 'doubles';
    const active = resolvedSlots.filter(s => !s.empty);
    const pairs = [];

    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const a = active[i];
        const b = active[j];
        const sharedWeaknesses = [];
        const uncoveredWeaknesses = [];
        const mutualCovers = [];

        for (const tp of ALL_TYPES) {
          const ma = a.defense[tp].mult;
          const mb = b.defense[tp].mult;
          if (ma >= 1.5 && mb >= 1.5) {
            sharedWeaknesses.push({ type: tp, aMult: ma, bMult: mb, isSpread: isDoubles && COMMON_SPREAD_TYPES.has(tp) });
          } else if (ma >= 1.5 && mb <= 0.5) {
            mutualCovers.push({ type: tp, weakSlot: a.slotIndex, coverSlot: b.slotIndex, mult: mb });
          } else if (mb >= 1.5 && ma <= 0.5) {
            mutualCovers.push({ type: tp, weakSlot: b.slotIndex, coverSlot: a.slotIndex, mult: ma });
          } else if (ma >= 1.5 || mb >= 1.5) {
            uncoveredWeaknesses.push({ type: tp, aMult: ma, bMult: mb });
          }
        }

        const aMoves = new Set(a.moves.map(m => m.id));
        const bMoves = new Set(b.moves.map(m => m.id));
        const synergyTags = isDoubles
          ? evaluateDoublesPairSynergy(a, b, aMoves, bMoves)
          : evaluateSinglesCoreSynergy(a, b, aMoves, bMoves, mutualCovers);

        let score = 50;
        for (const sw of sharedWeaknesses) {
          score -= isDoubles ? (sw.isSpread ? 16 : 11) : 14;
          if (sw.aMult >= 3 || sw.bMult >= 3) score -= 6;
        }
        score -= uncoveredWeaknesses.length * (isDoubles ? 2.5 : 2);
        score += mutualCovers.length * (isDoubles ? 5.5 : 6.5);
        for (const st of synergyTags) score += st.bonus;
        score = Math.max(0, Math.min(100, Math.round(score)));

        let grade = 'B';
        if (score >= 76 && sharedWeaknesses.length <= 1) grade = 'S';
        else if (score >= 58 && sharedWeaknesses.length <= 2) grade = 'A';
        else if (score < 42 || sharedWeaknesses.length >= 3) grade = 'C';

        pairs.push({
          a,
          b,
          score,
          grade,
          sharedWeaknesses,
          uncoveredWeaknesses,
          mutualCovers,
          synergyTags
        });
      }
    }

    const bestPairs = [...pairs].sort((x, y) => y.score - x.score);
    const riskyPairs = [...pairs]
      .filter(p => p.sharedWeaknesses.length >= 2 || p.score < 45)
      .sort((x, y) => (y.sharedWeaknesses.length - x.sharedWeaknesses.length) || (x.score - y.score));

    return { battleMode, pairs: bestPairs, riskyPairs };
  }

  function analyzeLeadPairs(resolvedSlots) {
    return analyzePairSynergy(resolvedSlots, 'doubles');
  }

  function isChampionsSpecies(spEntry, db) {
    if (!spEntry) return false;
    if (!db || !db.species) return true;
    if (db.species[spEntry.id] && db.species[spEntry.id].champions) return true;
    if (isMegaForme(spEntry.forme)) {
      const reqId = normId(spEntry.reqItem);
      return Boolean(reqId && db.items && db.items[reqId] && db.items[reqId].champions);
    }
    if (spEntry.base && db.species[spEntry.base] && db.species[spEntry.base].champions) {
      const baseDex = getDex()[spEntry.base];
      if (baseDex && JSON.stringify(baseDex.types) === JSON.stringify(spEntry.types) &&
          JSON.stringify(baseDex.bs) === JSON.stringify(spEntry.bs)) {
        return true;
      }
    }
    return false;
  }

  function getSpeciesLearnset(spEntry, db) {
    if (!spEntry || !db || !db.species) return [];
    if (db.species[spEntry.id] && db.species[spEntry.id].learnset && db.species[spEntry.id].learnset.length) {
      return db.species[spEntry.id].learnset;
    }
    if (isMegaForme(spEntry.forme) && spEntry.reqItem) {
      const it = getItems()[normId(spEntry.reqItem)];
      if (it && it.mega) {
        for (const [baseName, megaName] of Object.entries(it.mega)) {
          if (normId(megaName) === spEntry.id) {
            const bId = normId(baseName);
            if (db.species[bId] && db.species[bId].learnset && db.species[bId].learnset.length) {
              return db.species[bId].learnset;
            }
          }
        }
      }
    }
    if (spEntry.base && db.species[spEntry.base] && db.species[spEntry.base].learnset) {
      return db.species[spEntry.base].learnset;
    }
    return [];
  }

  function analyzeChampionsRules(resolvedSlots, db, mode = 'doubles') {
    const battleMode = normalizeBattleMode(mode);
    const active = resolvedSlots.filter(s => !s.empty);
    const numCounts = new Map();
    const itemCounts = new Map();
    let megaStoneCount = 0;
    const megaSlots = [];
    const spWarnings = [];
    const nonChampions = [];

    for (const s of active) {
      const num = s.baseSp.num;
      if (num) numCounts.set(num, (numCounts.get(num) || 0) + 1);
      const isMegaHolder = Boolean((s.itemEntry && s.itemEntry.mega) || (s.baseSp && isMegaForme(s.baseSp.forme)));
      if (s.itemId) {
        itemCounts.set(s.itemId, (itemCounts.get(s.itemId) || 0) + 1);
      }
      if (isMegaHolder) {
        megaStoneCount++;
        megaSlots.push({
          slotIndex: s.slotIndex,
          baseSp: s.baseSp,
          activeSp: s.activeSp,
          megaSp: s.megaSp,
          itemEntry: s.itemEntry
        });
      }
      const spSum = STAT_KEYS.reduce((acc, k) => acc + Number((s.slot.sp && s.slot.sp[k]) || 0), 0);
      if (spSum > 66 || spSum < 66) {
        spWarnings.push({ slotIndex: s.slotIndex, activeSp: s.activeSp, spSum });
      }
      if (db && !isChampionsSpecies(s.activeSp, db)) {
        nonChampions.push({ slotIndex: s.slotIndex, activeSp: s.activeSp });
      }
    }

    const dupSpeciesNums = Array.from(numCounts.entries()).filter(([, c]) => c > 1).map(([n]) => n);
    const dupItems = Array.from(itemCounts.entries()).filter(([, c]) => c > 1).map(([id]) => id);

    return {
      battleMode,
      pickCount: battleMode === 'singles' ? 3 : 4,
      activeCount: active.length,
      megaStoneCount,
      megaSlots,
      dupSpeciesNums,
      dupItems,
      spWarnings,
      nonChampions
    };
  }

  function getCombinations(arr, k) {
    const out = [];
    const n = arr.length;
    if (k <= 0 || k > n) return out;
    const combo = new Array(k);
    function backtrack(start, depth) {
      if (depth === k) {
        out.push([...combo]);
        return;
      }
      for (let i = start; i <= n - (k - depth); i++) {
        combo[depth] = arr[i];
        backtrack(i + 1, depth + 1);
      }
    }
    backtrack(0, 0);
    return out;
  }

  /**
   * Audit all C(N, pickSize) limited-pick subsets (3 in Singles, 4 in Doubles) to expose
   * switch-in shortages, unresisted overlapping weaknesses, and offense coverage drops.
   */
  function analyzePickBottlenecks(resolvedSlots, mode = 'doubles') {
    const battleMode = normalizeBattleMode(mode);
    const pickSize = battleMode === 'singles' ? 3 : 4;
    const active = resolvedSlots.filter(s => !s.empty);
    if (active.length <= pickSize) {
      return {
        applicable: false,
        battleMode,
        pickSize,
        activeCount: active.length,
        totalCombos: 0,
        riskDefTypes: [],
        riskOffTypes: [],
        riskDuals: []
      };
    }

    const combos = getCombinations(active, pickSize);
    const totalCombos = combos.length;
    const teamContext = detectTeamContext(resolvedSlots);
    const fullOffense = analyzeTeamOffense(resolvedSlots, battleMode);
    const coveredFullTypes = fullOffense.rows.filter(r => r.covered).map(r => r.type);
    const coveredFullDuals = fullOffense.dualChecks.filter(d => d.covered);

    const riskDefTypes = [];
    for (const atkType of ALL_TYPES) {
      let exposedCombos = 0;
      let overlapExposedCombos = 0;
      let overlapAnyCombos = 0;
      let worstComboSlots = null;
      let worstScore = -1;

      for (const combo of combos) {
        let weak = 0;
        let safe = 0;
        for (const s of combo) {
          const m = s.defense[atkType].mult;
          if (m >= 1.5) weak++;
          else if (m < 1) safe++;
        }
        if (weak >= 2) overlapAnyCombos++;
        if (safe === 0 && weak >= 1) {
          exposedCombos++;
          if (weak >= 2) overlapExposedCombos++;
          const score = (weak >= 2 ? 100 : 0) + weak * 10;
          if (score > worstScore) {
            worstScore = score;
            worstComboSlots = combo.map(s => s.slotIndex);
          }
        }
      }

      if (exposedCombos > 0) {
        const resisters = active.filter(s => s.defense[atkType].mult < 1);
        const soleAnchor = resisters.length === 1 ? resisters[0] : null;
        riskDefTypes.push({
          type: atkType,
          exposedCombos,
          overlapExposedCombos,
          overlapAnyCombos,
          totalCombos,
          rate: Math.round((exposedCombos / totalCombos) * 100),
          soleAnchor,
          resisters,
          worstComboSlots,
          isSpread: battleMode === 'doubles' && COMMON_SPREAD_TYPES.has(atkType)
        });
      }
    }

    riskDefTypes.sort((a, b) =>
      (b.overlapExposedCombos - a.overlapExposedCombos) ||
      (b.exposedCombos - a.exposedCombos) ||
      (b.overlapAnyCombos - a.overlapAnyCombos)
    );

    // Precompute super-effective hit bitmasks per slot for fast subset offense lookup
    const slotHitTypes = new Map();
    const slotHitDuals = new Map();
    for (const s of active) {
      const hitSet = new Set();
      const dualSet = new Set();
      const incMod = s.includeModifiers !== false;
      for (const mv of s.moves) {
        if (mv.cat === 'Status') continue;
        for (const defType of coveredFullTypes) {
          if (getMoveEffectiveness(mv, [defType], s.shownAbilId, teamContext, incMod) >= 2) {
            hitSet.add(defType);
          }
        }
        for (const dc of coveredFullDuals) {
          if (getMoveEffectiveness(mv, dc.types, s.shownAbilId, teamContext, incMod) >= 2) {
            dualSet.add(dc.id);
          }
        }
      }
      slotHitTypes.set(s.slotIndex, hitSet);
      slotHitDuals.set(s.slotIndex, dualSet);
    }

    const riskOffTypes = [];
    for (const defType of coveredFullTypes) {
      let droppedCombos = 0;
      let worstComboSlots = null;
      for (const combo of combos) {
        const hit = combo.some(s => slotHitTypes.get(s.slotIndex).has(defType));
        if (!hit) {
          droppedCombos++;
          if (!worstComboSlots) worstComboSlots = combo.map(s => s.slotIndex);
        }
      }
      if (droppedCombos > 0) {
        const carriers = active.filter(s => slotHitTypes.get(s.slotIndex).has(defType));
        riskOffTypes.push({
          type: defType,
          droppedCombos,
          totalCombos,
          rate: Math.round((droppedCombos / totalCombos) * 100),
          soleCarrier: carriers.length === 1 ? carriers[0] : null,
          carriers,
          carrierCount: carriers.length,
          worstComboSlots
        });
      }
    }
    riskOffTypes.sort((a, b) => b.droppedCombos - a.droppedCombos);

    const riskDuals = [];
    for (const dc of coveredFullDuals) {
      let droppedCombos = 0;
      for (const combo of combos) {
        const hit = combo.some(s => slotHitDuals.get(s.slotIndex).has(dc.id));
        if (!hit) droppedCombos++;
      }
      if (droppedCombos > 0) {
        const carriers = active.filter(s => slotHitDuals.get(s.slotIndex).has(dc.id));
        riskDuals.push({
          ...dc,
          droppedCombos,
          totalCombos,
          rate: Math.round((droppedCombos / totalCombos) * 100),
          soleCarrier: carriers.length === 1 ? carriers[0] : null
        });
      }
    }
    riskDuals.sort((a, b) => b.droppedCombos - a.droppedCombos);

    return {
      applicable: true,
      battleMode,
      pickSize,
      activeCount: active.length,
      totalCombos,
      riskDefTypes,
      riskOffTypes,
      riskDuals
    };
  }

  function getMoveIdsForRole(roleKey) {
    if (roleKey === 'priority') return ROLE_SETS.priority;
    const found = MOVE_ROLE_TABLE.find(([k]) => k === roleKey);
    return found ? found[1] : null;
  }

  function pickBestAbilityForResists(spEntry, resistTypes, includeModifiers = true, mode = 'doubles', metaSource = 'ranked') {
    const abCandidates = Array.isArray(spEntry.ab) && spEntry.ab.length
      ? spEntry.ab.map(a => normId(a))
      : [''];
    let rankedTopAb = '';
    if (metaSource !== 'sim' && abCandidates.length > 1) {
      const rSpread = getRankedSpreadForSpecies(spEntry.id, mode);
      if (rSpread && rSpread.topAbId && abCandidates.includes(rSpread.topAbId)) {
        rankedTopAb = rSpread.topAbId;
      } else {
        const rProf = getRankedProfileForSpecies(spEntry.id, mode);
        if (rProf && Array.isArray(rProf.topAbilities) && rProf.topAbilities.length) {
          const hitAb = rProf.topAbilities.find(x => abCandidates.includes(x.abilityId));
          if (hitAb) rankedTopAb = hitAb.abilityId;
        }
      }
    }
    let bestAb = abCandidates[0];
    let bestProfile = calcDefenseProfile(spEntry.types || ['Normal'], bestAb, spEntry.reqItem || '', includeModifiers);
    let bestResistRank = -Infinity;

    for (const abId of abCandidates) {
      const prof = calcDefenseProfile(spEntry.types || ['Normal'], abId, spEntry.reqItem || '', includeModifiers);
      let rank = 0;
      let passesAll = true;
      for (const rt of resistTypes) {
        const m = prof[rt].mult;
        if (m === 0) rank += 30;
        else if (m <= 0.25) rank += 20;
        else if (m <= 0.5) rank += 12;
        else passesAll = false;
      }
      if (passesAll && resistTypes.length) rank += 100;
      if (rankedTopAb && abId === rankedTopAb) rank += 4;
      if (includeModifiers) {
        if (NORMAL_SKIN_ABILITIES[abId]) rank += 2;
        else if (abId === 'liquidvoice') rank += 1;
      }
      if (rank > bestResistRank) {
        bestResistRank = rank;
        bestAb = abId;
        bestProfile = prof;
      }
    }
    return { abCandidates, bestAb, bestProfile };
  }

  const UNRELIABLE_ATTACK_MOVES = new Set([
    'hyperbeam', 'gigaimpact', 'hydrocannon', 'frenzyplant', 'blastburn', 'rockwrecker',
    'roaroftime', 'eternabeam', 'meteorassault', 'explosion', 'selfdestruct', 'mistyexplosion',
    'focuspunch', 'skullbash', 'skyattack', 'bounce', 'dig', 'fly', 'dive', 'phantomforce',
    'shadowforce', 'razorwind', 'freezeshock', 'iceburn', 'solarbeam', 'solarblade',
    'lastresort', 'dreameater', 'belch', 'burnup', 'steelbeam', 'mindblown', 'chloroblast'
  ]);

  function isSolarChargeMove(mid) {
    return mid === 'solarbeam' || mid === 'solarblade';
  }

  function isUnreliableAttackMove(mid, abilityId = '') {
    if (!mid || !UNRELIABLE_ATTACK_MOVES.has(mid)) return false;
    if (normId(abilityId) === 'megasol' && isSolarChargeMove(mid)) return false;
    return true;
  }

  /**
   * Compute effective move accuracy (%) accounting for ability, item, and weather.
   */
  function getEffectiveMoveAccuracy(mv, opts = {}) {
    if (!mv) return 100;
    if (mv.acc === true || mv.acc == null) return 100;
    const rawAcc = Number(mv.acc);
    if (!Number.isFinite(rawAcc) || rawAcc <= 0) return 100;

    const ab = normId(opts.abilityId);
    if (ab === 'noguard') return 100;
    const isMegaSol = ab === 'megasol';
    if (!isMegaSol && (mv.id === 'hurricane' || mv.id === 'thunder') && opts.rainSetter) return 100;
    if (!isMegaSol && mv.id === 'blizzard' && opts.snowSetter) return 100;

    let acc = (isMegaSol && (mv.id === 'hurricane' || mv.id === 'thunder')) ? 50 : rawAcc;
    if (ab === 'compoundeyes') acc *= 1.3;
    else if (ab === 'hustle' && mv.cat === 'Physical') acc *= 0.8;

    if (ab === 'victorystar' || opts.hasVictoryStarAlly) acc *= 1.1;
    if (normId(opts.itemId) === 'widelens') acc *= 1.1;

    return Math.min(100, Math.round(acc));
  }

  function calcCompetitiveMovePower(mv, accOpts = {}) {
    if (!mv || mv.cat === 'Status') return 0;
    const effOpts = typeof accOpts === 'string' ? { abilityId: accOpts } : (accOpts || {});
    const ab = normId(effOpts.abilityId);
    const accFactor = getEffectiveMoveAccuracy(mv, effOpts) / 100;
    const skinMult = isSkinBoostedMove(mv, effOpts.abilityId, effOpts.teamContext || null, effOpts.includeModifiers !== false) ? 1.2 : 1;
    let baseBp = Number(mv.bp) || 0;
    if (mv.id === 'weatherball') {
      const hasWeather = SELF_WEATHER_BALL_ABILITIES.has(ab) ||
        Boolean(effOpts.teamContext && Array.isArray(effOpts.teamContext.activeWeathers) && effOpts.teamContext.activeWeathers.length);
      if (hasWeather) baseBp = 100;
    }
    let power = baseBp * skinMult * accFactor;
    if (isUnreliableAttackMove(mv.id, ab)) power -= 90;
    return power;
  }

  function findSimPartnerMatchesForCandidate(candidateId, activeSpeciesIds, sim) {
    if (!sim || !sim.speciesMap || !candidateId || !Array.isArray(activeSpeciesIds) || !activeSpeciesIds.length) return [];
    const dex = getDex();
    const candId = normId(candidateId);
    const candNum = getSpeciesDexNum(candId, dex);
    const candStat = sim.speciesMap[candId];
    const bestByPartner = new Map();

    const record = (partnerId, games, winratePct) => {
      const pid = normId(partnerId);
      if (!pid || pid === candId || !dex[pid]) return;
      if (candNum > 0 && getSpeciesDexNum(pid, dex) === candNum) return;
      const g = Number(games) || 0;
      const wr = Number(winratePct) || 0;
      if (g < 8) return;
      const prev = bestByPartner.get(pid);
      if (!prev || g > prev.games || (g === prev.games && wr > prev.winratePct)) {
        bestByPartner.set(pid, {
          speciesId: pid,
          speciesEntry: dex[pid],
          games: g,
          winratePct: wr
        });
      }
    };

    const activeSet = new Set(activeSpeciesIds.map(id => normId(id)).filter(Boolean));
    if (candStat && Array.isArray(candStat.topPartners)) {
      for (const p of candStat.topPartners) {
        const pid = normId(p.speciesId);
        if (activeSet.has(pid)) record(pid, p.games, p.winratePct);
      }
    }
    for (const pid of activeSet) {
      const pStat = sim.speciesMap[pid];
      if (!pStat || !Array.isArray(pStat.topPartners)) continue;
      for (const tp of pStat.topPartners) {
        if (normId(tp.speciesId) === candId) record(pid, tp.games, tp.winratePct);
      }
    }

    return Array.from(bestByPartner.values())
      .sort((a, b) => (b.winratePct - a.winratePct) || (b.games - a.games));
  }

  function evaluateSpeciesForCandidate(spEntry, db, opts = {}) {
    const learnset = getSpeciesLearnset(spEntry, db);
    const learnSet = new Set(learnset);
    const movesMap = getMoves();
    const dex = getDex();
    const resistTypes = (opts.resistTypes || []).filter(Boolean);
    const avoidWeakTypes = (opts.avoidWeakTypes || []).filter(Boolean);

    const threatTarget = opts.threatTarget || null;
    const threatResistHints = threatTarget && Array.isArray(threatTarget.atkTypes)
      ? [...new Set([...resistTypes, ...threatTarget.atkTypes])]
      : resistTypes;

    const includeModifiers = opts.includeModifiers !== false;
    const candMode = normalizeBattleMode(opts.battleMode);
    const candMetaSource = opts.metaSource || 'ranked';
    const pickedAb = pickBestAbilityForResists(spEntry, threatResistHints, includeModifiers, candMode, candMetaSource);
    const abCandidates = pickedAb.abCandidates;
    let bestAb = pickedAb.bestAb;
    let bestProfile = pickedAb.bestProfile;

    for (const rt of resistTypes) {
      if (bestProfile[rt].mult > 0.5) return null;
    }
    for (const wt of avoidWeakTypes) {
      if (bestProfile[wt].mult >= 1.5) return null;
    }

    let threatCounterInfo = null;
    if (threatTarget && threatTarget.speciesEntry) {
      const tAtkTypes = (threatTarget.atkTypes && threatTarget.atkTypes.length)
        ? threatTarget.atkTypes
        : (threatTarget.speciesEntry.types || ['Normal']);
      const tPrimary = new Set(threatTarget.speciesEntry.types || ['Normal']);
      let maxTaken = 0;
      let primaryResists = 0;
      for (const tp of tAtkTypes) {
        const m = bestProfile[tp] ? bestProfile[tp].mult : 1;
        if (m > maxTaken) maxTaken = m;
        if (m < 1 && tPrimary.has(tp)) primaryResists++;
      }
      if (maxTaken > 1 || primaryResists < 1) return null;

      let bestSeMove = null;
      let bestSeMult = 0;
      let bestSeScore = -1;
      const tDefTypes = threatTarget.speciesEntry.types || ['Normal'];
      const bs = spEntry.bs || { atk: 70, spa: 70 };
      const prefersPhys = bs.atk >= bs.spa;
      const candRankedForMove = (opts.metaSource !== 'sim') ? getRankedProfileForSpecies(spEntry.id, battleMode) : null;
      const candSimForMove = getSimSpeciesStat(spEntry.id, opts.simStats || getCachedSimMetaStats());
      const preferredTopMoveSet = (candRankedForMove && Array.isArray(candRankedForMove.topMoves) && candRankedForMove.topMoves.length)
        ? new Set(candRankedForMove.topMoves.map(tm => normId(tm.moveId)))
        : new Set(((candSimForMove && candSimForMove.topMoves) || []).map(tm => normId(typeof tm === 'string' ? tm : tm.move)));
      const skipRecharge = new Set(['blastburn', 'frenzyplant', 'hydrocannon', 'rockwrecker', 'roaroftime']);
      for (const mid of learnset) {
        if (HIGH_POWER_COV_SKIP.has(mid) || skipRecharge.has(mid)) continue;
        const mv = movesMap[mid];
        if (!mv || mv.cat === 'Status' || (mv.bp || 0) < 55) continue;
        if (Math.abs(bs.atk - bs.spa) > 25 && (mv.cat === 'Physical') !== prefersPhys) continue;
        const m = getMoveEffectiveness(mv, tDefTypes, bestAb, { activeWeathers: [], activeTerrains: [] });
        if (m < 2) continue;
        const isMetaMove = preferredTopMoveSet.has(mid) ? 1 : 0;
        const scoreMv = (isMetaMove * 1000) + (m * 100) + calcCompetitiveMovePower(mv, { abilityId: bestAb });
        if (scoreMv > bestSeScore) {
          bestSeScore = scoreMv;
          bestSeMult = m;
          bestSeMove = mv;
        }
      }
      threatCounterInfo = {
        speciesId: threatTarget.speciesEntry.id,
        speciesEntry: threatTarget.speciesEntry,
        maxTaken,
        primaryResists,
        bestSeMult,
        bestSeMove
      };
    }

    // Role filter match
    const matchedRoleMoves = [];
    let matchedRoleByAbility = false;
    if (opts.roleKey) {
      const rk = opts.roleKey;
      let hasRole = false;
      if (rk === 'intimidate' && abCandidates.includes('intimidate')) {
        hasRole = true;
        matchedRoleByAbility = true;
        bestAb = 'intimidate';
      } else if (rk === 'weatherTerrain' && abCandidates.some(a => ROLE_SETS.weatherAbilities.has(a) || ROLE_SETS.terrainAbilities.has(a))) {
        hasRole = true;
        matchedRoleByAbility = true;
        bestAb = abCandidates.find(a => ROLE_SETS.weatherAbilities.has(a) || ROLE_SETS.terrainAbilities.has(a));
      } else if (rk === 'recovery' && abCandidates.some(a => ROLE_SETS.recoveryAbilities.has(a))) {
        hasRole = true;
        matchedRoleByAbility = true;
        bestAb = abCandidates.find(a => ROLE_SETS.recoveryAbilities.has(a));
      } else if (rk === 'sashScarf' && abCandidates.some(a => ROLE_SETS.sashGuaranteeAbilities.has(a))) {
        hasRole = true;
        matchedRoleByAbility = true;
        bestAb = abCandidates.find(a => ROLE_SETS.sashGuaranteeAbilities.has(a));
      }

      const roleMoves = getMoveIdsForRole(rk);
      if (roleMoves) {
        for (const mid of roleMoves) {
          if (learnSet.has(mid) && movesMap[mid]) {
            hasRole = true;
            if (!matchedRoleMoves.some(x => x.id === mid)) matchedRoleMoves.push(movesMap[mid]);
          }
        }
      }
      if (rk === 'quickguard' && abCandidates.some(a => ROLE_SETS.priorityBlockAbilities.has(a))) {
        hasRole = true;
        matchedRoleByAbility = true;
      }
      if (rk === 'priority' && abCandidates.includes('prankster')) {
        hasRole = true;
        matchedRoleByAbility = true;
      }
      if (!hasRole) return null;
    }

    // Offensive 2x STAB filter
    const matchedOffenseMoves = [];
    if (opts.offenseType) {
      const targetDef = opts.offenseType;
      const emptyCtx = { activeWeathers: [], activeTerrains: [] };
      const collectStabSeMoves = (abId) => {
        const list = [];
        for (const mid of learnset) {
          const mv = movesMap[mid];
          if (!mv || mv.cat === 'Status') continue;
          if ((mv.bp || 0) < 55) continue;
          const effType = resolveMoveEffectiveType(mv, abId, emptyCtx, includeModifiers);
          if (getMoveEffectiveness(mv, [targetDef], abId, emptyCtx, includeModifiers) >= 2 &&
              (spEntry.types || []).includes(effType)) {
            list.push(mv);
          }
        }
        return list;
      };
      let seMoves = collectStabSeMoves(bestAb);
      if (!seMoves.length && includeModifiers) {
        for (const altAb of abCandidates) {
          if (altAb === bestAb || (!NORMAL_SKIN_ABILITIES[altAb] && altAb !== 'liquidvoice')) continue;
          const altProf = calcDefenseProfile(spEntry.types || ['Normal'], altAb, spEntry.reqItem || '', includeModifiers);
          const defOk = resistTypes.every(rt => altProf[rt].mult <= 0.5) && avoidWeakTypes.every(wt => altProf[wt].mult < 1.5);
          if (!defOk) continue;
          if (threatTarget && threatTarget.speciesEntry) {
            const tAtkTypes = (threatTarget.atkTypes && threatTarget.atkTypes.length) ? threatTarget.atkTypes : (threatTarget.speciesEntry.types || ['Normal']);
            const tPrimary = new Set(threatTarget.speciesEntry.types || ['Normal']);
            let maxT = 0;
            let pRes = 0;
            for (const tp of tAtkTypes) {
              const m = altProf[tp] ? altProf[tp].mult : 1;
              if (m > maxT) maxT = m;
              if (m < 1 && tPrimary.has(tp)) pRes++;
            }
            if (maxT > 1 || pRes < 1) continue;
          }
          const altMoves = collectStabSeMoves(altAb);
          if (altMoves.length) {
            bestAb = altAb;
            bestProfile = altProf;
            seMoves = altMoves;
            break;
          }
        }
      }
      if (!seMoves.length) return null;
      seMoves.sort((a, b) => calcCompetitiveMovePower(b, { abilityId: bestAb, includeModifiers }) - calcCompetitiveMovePower(a, { abilityId: bestAb, includeModifiers }) || (b.bp || 0) - (a.bp || 0));
      for (const m of seMoves.slice(0, 2)) {
        if (!matchedOffenseMoves.some(x => x.id === m.id)) matchedOffenseMoves.push(m);
      }
    }

    const matchedMoves = [...matchedRoleMoves];
    for (const m of matchedOffenseMoves) {
      if (!matchedMoves.some(x => x.id === m.id)) matchedMoves.push(m);
    }
    if (threatCounterInfo && threatCounterInfo.bestSeMove && !matchedMoves.some(x => x.id === threatCounterInfo.bestSeMove.id)) {
      matchedMoves.push(threatCounterInfo.bestSeMove);
    }

    const bs = spEntry.bs || { hp: 70, atk: 70, def: 70, spa: 70, spd: 70, spe: 70 };
    const bst = STAT_KEYS.reduce((acc, k) => acc + (bs[k] || 0), 0);
    const defMults = {};
    for (const rt of resistTypes) {
      defMults[rt] = { mult: bestProfile[rt].mult, modifier: bestProfile[rt].modifier };
    }

    const battleMode = normalizeBattleMode(opts.battleMode);
    const useRanked = opts.metaSource !== 'sim';
    const rankedData = useRanked ? getCachedLiveRankedMeta() : null;
    const rankedProfile = (useRanked && rankedData)
      ? getRankedProfileForSpecies(spEntry.id, battleMode)
      : null;
    const rankedSpreadsMap = rankedData ? (battleMode === 'singles' ? rankedData.singlesSpreads : rankedData.doublesSpreads) : null;
    const rankedBaseToSp = rankedData ? (battleMode === 'singles' ? rankedData.singlesBaseToSpecies : rankedData.doublesBaseToSpecies) : null;
    const isMegaSp = Boolean(isMegaForme(spEntry.forme));
    const spBaseId = (isMegaSp && spEntry.base && dex[spEntry.base]) ? normId(spEntry.base) : spEntry.id;
    const dominantRankedSid = (rankedBaseToSp && rankedBaseToSp[spBaseId]) || '';
    const isExactRankedForm = dominantRankedSid
      ? (spEntry.id === dominantRankedSid)
      : Boolean(rankedSpreadsMap && rankedSpreadsMap[spEntry.id]);
    const includeMegaOpt = opts.includeMega !== false;
    const rankedRank = (rankedProfile && rankedProfile.rank && (isExactRankedForm || (!includeMegaOpt && spEntry.id === spBaseId)))
      ? rankedProfile.rank
      : null;
    const rankedUrl = (rankedProfile && rankedProfile.url) || '';
    const rankedPartnerMatches = (opts._entryRankedPartnerMap && (opts._entryRankedPartnerMap.get(spEntry.id) || opts._entryRankedPartnerMap.get(spBaseId))) || [];

    const sim = opts.simStats || getCachedSimMetaStats();
    const simActive = isSimStatsActiveForMode(battleMode, sim);
    const simStat = simActive ? getSimSpeciesStat(spEntry.id, sim) : null;
    const simThreatEntry = (simActive && sim.threatRankMapDoubles) ? sim.threatRankMapDoubles.get(spEntry.id) : null;
    const simPartnerMatches = simActive
      ? findSimPartnerMatchesForCandidate(spEntry.id, opts.activeSpeciesIds, sim)
      : [];

    const simCounteredThreats = [];
    if (simActive && Array.isArray(opts.vulnerableThreats) && opts.vulnerableThreats.length) {
      for (const vt of opts.vulnerableThreats.slice(0, 10)) {
        const tSp = vt.speciesEntry || dex[vt.speciesId];
        if (!tSp) continue;
        const tAtkTypes = (vt.atkTypes && vt.atkTypes.length) ? vt.atkTypes : (tSp.types || ['Normal']);
        const tPrimary = new Set(tSp.types || ['Normal']);
        let maxM = 0;
        let pRes = 0;
        for (const tp of tAtkTypes) {
          const m = bestProfile[tp] ? bestProfile[tp].mult : 1;
          if (m > maxM) maxM = m;
          if (m < 1 && tPrimary.has(tp)) pRes++;
        }
        if (maxM <= 1 && pRes >= 1) {
          simCounteredThreats.push({
            speciesId: tSp.id,
            speciesEntry: tSp,
            simThreatScore: vt.simThreatScore || 0
          });
        }
      }
    }

    const coreMetaTargets = Array.isArray(opts._coreMetaTargets)
      ? opts._coreMetaTargets
      : buildCoreMetaTargetsForCandidate(opts.metaThreatRows, battleMode, sim, { metaSource: opts.metaSource });
    const metaOffense = coreMetaTargets.length
      ? evalCandidateStrongVsMetaThreats(
          spEntry,
          bestAb,
          bestProfile,
          extractCandidateAttackMoves(spEntry, bestAb, learnset, movesMap, null, useRanked ? null : simStat, rankedProfile),
          coreMetaTargets,
          {
            slotThreshold: opts._metaSlotThreshold || Math.max(3, Math.ceil(coreMetaTargets.length * 0.25)),
            battleMode,
            candRankedProfile: rankedProfile
          }
        )
      : { targets: [], totalCount: 0, gapCount: 0, isMetaStrongCand: false };

    const rankedHeldItems = useRanked
      ? getRankedHeldItemsForSpecies(spEntry.id, battleMode, {
          party: opts.excludeParty || opts.party,
          excludeSlotIndex: opts.replaceSlotIndex,
          limit: 5
        })
      : null;
    const rankedTopNatures = (rankedProfile && Array.isArray(rankedProfile.topNatures)) ? rankedProfile.topNatures : [];
    const rankedTopNature = (rankedTopNatures[0] && rankedTopNatures[0].nature) || '';
    const rankedTopNaturePct = (rankedTopNatures[0] && rankedTopNatures[0].pct) || 0;
    const metaRisk = computeRankedMetaRisk(spEntry.id, battleMode, {
      speciesEntry: spEntry,
      profile: rankedProfile,
      rankOverride: rankedRank,
      isExactForm: isExactRankedForm
    });

    return {
      speciesEntry: spEntry,
      bestAbilityId: bestAb,
      bestAbility: getAbilities()[bestAb] || { id: bestAb, name: bestAb },
      defMults,
      matchedRoleKey: opts.roleKey || '',
      matchedRoleByAbility,
      matchedRoleMoves: matchedRoleMoves.slice(0, 4),
      matchedOffenseMoves: matchedOffenseMoves.slice(0, 2),
      matchedMoves: matchedMoves.slice(0, 4),
      bst,
      isMega: isMegaSp,
      threatCounterInfo,
      fromRankedMeta: Boolean(useRanked && rankedData),
      rankedRank,
      isExactRankedForm,
      rankedUrl,
      rankedPartnerMatches: rankedPartnerMatches.slice(0, 4),
      rankedHeldItems,
      rankedTopNature,
      rankedTopNaturePct,
      rankedTopNatures,
      metaRisk,
      simStat: null,
      simRank: rankedRank,
      simThreatScore: metaRisk.score,
      simWinratePct: 0,
      simBringRatePct: 0,
      simAppearances: 0,
      simKdRatio: 0,
      simPartnerMatches: [],
      simCounteredThreats: simCounteredThreats.slice(0, 4),
      strongMetaTargets: metaOffense.targets,
      strongMetaCount: metaOffense.totalCount,
      strongMetaGapCount: metaOffense.gapCount,
      isMetaStrongCand: metaOffense.isMetaStrongCand
    };
  }

  /**
   * Condition-based candidate DB search (non-prescriptive filter by resistance, role, offense, and stats).
   */
  function searchSwapCandidates(opts = {}) {
    const db = opts.db || getCachedDb();
    const dex = getDex();
    const battleMode = normalizeBattleMode(opts.battleMode);
    const useRanked = opts.metaSource !== 'sim';
    const rankedData = useRanked ? getCachedLiveRankedMeta() : null;
    const rankedList = rankedData ? (battleMode === 'singles' ? rankedData.singles : rankedData.doubles) : null;
    const rankedActive = Boolean(useRanked && Array.isArray(rankedList) && rankedList.length > 0);
    const sim = opts.simStats || getCachedSimMetaStats();
    const simActive = isSimStatsActiveForMode(battleMode, sim);
    const champOnly = opts.champOnly !== false;
    const includeMega = opts.includeMega !== false;
    const sortBy = opts.sortBy || ((rankedActive || simActive) ? 'simThreat' : 'spe');
    const limit = Math.max(1, Math.min(60, Number(opts.limit) || 24));
    const coreMetaTargets = buildCoreMetaTargetsForCandidate(opts.metaThreatRows, battleMode, sim, { metaSource: opts.metaSource });
    const metaSlotThreshold = Math.max(3, Math.ceil(coreMetaTargets.length * 0.25));
    const needMetaPressure = opts.metaPressureLevel === 'none' || opts.metaPressureLevel === 'few';

    const entryRankedPartnerMap = new Map();
    if (rankedActive && Array.isArray(opts.activeSpeciesIds) && opts.activeSpeciesIds.length) {
      const seenEntry = new Set();
      for (const rawEntryId of opts.activeSpeciesIds) {
        const eid = normId(rawEntryId);
        if (!eid || seenEntry.has(eid) || !dex[eid]) continue;
        seenEntry.add(eid);
        const mates = getRankedPartnersForSpecies(eid, battleMode, LIVE_RANKED_PARTNER_LIMIT);
        for (const p of mates) {
          const key = (p && (p.baseId || p.speciesId)) ? normId(p.baseId || p.speciesId) : '';
          if (!key) continue;
          if (!entryRankedPartnerMap.has(key)) entryRankedPartnerMap.set(key, []);
          entryRankedPartnerMap.get(key).push({
            entrySpeciesId: eid,
            speciesEntry: dex[eid],
            rank: p.rank
          });
        }
      }
      for (const arr of entryRankedPartnerMap.values()) {
        arr.sort((a, b) => (a.rank || 99) - (b.rank || 99));
      }
    }

    let threatTarget = opts.threatTarget || null;
    if (!threatTarget && opts.threatTargetId && dex[opts.threatTargetId]) {
      const tSp = dex[opts.threatTargetId];
      const tRanked = Array.isArray(rankedList) ? rankedList.find(x => x.speciesId === tSp.id) : null;
      const tRankedProf = (rankedActive && !tRanked) ? getRankedProfileForSpecies(tSp.id, battleMode) : null;
      const tRankedAtkTypes = (tRanked && Array.isArray(tRanked.atkTypes) && tRanked.atkTypes.length)
        ? tRanked.atkTypes
        : (tRankedProf ? deriveRankedAtkTypesForSpecies(tSp, tRankedProf) : []);
      const tSim = simActive ? getSimSpeciesStat(tSp.id, sim) : null;
      const tPreset = (simActive && sim.threatRankMapDoubles) ? sim.threatRankMapDoubles.get(tSp.id) : null;
      threatTarget = {
        speciesEntry: tSp,
        atkTypes: (opts.threatAtkTypes && opts.threatAtkTypes.length)
          ? opts.threatAtkTypes
          : (tRankedAtkTypes.length
            ? tRankedAtkTypes
            : ((tPreset && tPreset.atkTypes && tPreset.atkTypes.length) ? tPreset.atkTypes : ((tSim && tSim.atkTypes && tSim.atkTypes.length) ? tSim.atkTypes : (tSp.types || ['Normal']))))
      };
    }

    const evalOpts = {
      ...opts,
      battleMode,
      simStats: sim,
      threatTarget,
      _coreMetaTargets: coreMetaTargets,
      _metaSlotThreshold: metaSlotThreshold,
      _entryRankedPartnerMap: rankedActive ? entryRankedPartnerMap : null
    };
    const excludedMatcher = opts.allowPartyDuplicates
      ? null
      : buildExcludedSpeciesMatcher(opts, dex);

    const results = [];
    const seenCosmeticSig = new Set();
    for (const sp of Object.values(dex)) {
      if (!sp || !sp.id) continue;
      if (excludedMatcher && excludedMatcher.isExcluded(sp)) continue;
      if (sp.forme && !/(?:^|-)Mega|^Alola|^Galar|^Hisui|^Paldea|^Therian|^Wash|^Heat|^Mow|^Frost|^Fan|^Origin/i.test(sp.forme)) {
        if (['Gmax', 'Totem', 'Busted', 'School', 'Bond'].some(tag => sp.forme.includes(tag))) continue;
      }
      const isMega = Boolean(isMegaForme(sp.forme));
      if (!includeMega && isMega) continue;
      if (champOnly && db && !isChampionsSpecies(sp, db)) continue;

      const sig = `${getSpeciesDexNum(sp, dex)}|${(sp.types || []).join(',')}|${sp.bs.hp}/${sp.bs.atk}/${sp.bs.def}/${sp.bs.spa}/${sp.bs.spd}/${sp.bs.spe}|${(sp.ab || []).join(',')}`;
      if (seenCosmeticSig.has(sig)) continue;
      seenCosmeticSig.add(sig);

      const evaluated = evaluateSpeciesForCandidate(sp, db, evalOpts);
      if (evaluated) results.push(evaluated);
    }

    const calcMetaPressureBoost = (it) => {
      if (!needMetaPressure) return Math.min(4, (it.strongMetaGapCount || 0) * 1.2);
      const urg = opts.metaPressureLevel === 'none' ? 1.35 : 1.0;
      const raw = (it.strongMetaGapCount || 0) * 3.2 + (it.isMetaStrongCand ? 5 : 0) + Math.min(4, (it.strongMetaCount || 0) * 0.6);
      return Math.min(18, raw * urg);
    };

    const sortFns = {
      metaPressure: (a, b) => {
        const gapDiff = (b.strongMetaGapCount || 0) - (a.strongMetaGapCount || 0);
        if (gapDiff !== 0) return gapDiff;
        const cntDiff = (b.strongMetaCount || 0) - (a.strongMetaCount || 0);
        if (cntDiff !== 0) return cntDiff;
        const riskA = (a.metaRisk && a.metaRisk.score) || 0;
        const riskB = (b.metaRisk && b.metaRisk.score) || 0;
        if (riskB !== riskA) return riskB - riskA;
        const rkA = a.rankedRank || 9999;
        const rkB = b.rankedRank || 9999;
        if (rkA !== rkB) return rkA - rkB;
        return b.bst - a.bst;
      },
      simThreat: (a, b) => {
        const seDiff = threatTarget
          ? (Number(Boolean(b.threatCounterInfo && b.threatCounterInfo.bestSeMove)) - Number(Boolean(a.threatCounterInfo && a.threatCounterInfo.bestSeMove)))
          : 0;
        if (seDiff !== 0) return seDiff;
        if (rankedActive) {
          const scoreA = (a.metaRisk && a.metaRisk.score) || 0;
          const scoreB = (b.metaRisk && b.metaRisk.score) || 0;
          if (scoreB !== scoreA) return scoreB - scoreA;
          const rkA = a.rankedRank || 9999;
          const rkB = b.rankedRank || 9999;
          if (rkA !== rkB) return rkA - rkB;
          const gapDiff = (b.strongMetaGapCount || 0) - (a.strongMetaGapCount || 0);
          if (gapDiff !== 0) return gapDiff;
          const cntDiff = (b.strongMetaCount || 0) - (a.strongMetaCount || 0);
          if (cntDiff !== 0) return cntDiff;
          return b.bst - a.bst;
        }
        const mpBoostA = threatTarget ? 0 : calcMetaPressureBoost(a);
        const mpBoostB = threatTarget ? 0 : calcMetaPressureBoost(b);
        return (((b.bst || 0) + mpBoostB * 6) - ((a.bst || 0) + mpBoostA * 6)) || (b.bst - a.bst);
      },
      spe: (a, b) => b.speciesEntry.bs.spe - a.speciesEntry.bs.spe || b.bst - a.bst,
      speAsc: (a, b) => a.speciesEntry.bs.spe - b.speciesEntry.bs.spe || b.bst - a.bst,
      bst: (a, b) => {
        if (needMetaPressure && !threatTarget) {
          const scoreA = a.bst + calcMetaPressureBoost(a) * 6;
          const scoreB = b.bst + calcMetaPressureBoost(b) * 6;
          if (scoreB !== scoreA) return scoreB - scoreA;
        }
        return b.bst - a.bst;
      },
      hp: (a, b) => b.speciesEntry.bs.hp - a.speciesEntry.bs.hp || b.bst - a.bst,
      atk: (a, b) => b.speciesEntry.bs.atk - a.speciesEntry.bs.atk || b.bst - a.bst,
      def: (a, b) => b.speciesEntry.bs.def - a.speciesEntry.bs.def || b.bst - a.bst,
      spa: (a, b) => b.speciesEntry.bs.spa - a.speciesEntry.bs.spa || b.bst - a.bst,
      spd: (a, b) => b.speciesEntry.bs.spd - a.speciesEntry.bs.spd || b.bst - a.bst
    };
    sortFns.rankedTop = sortFns.simThreat;
    sortFns.rankedTier = sortFns.simThreat;
    results.sort(sortFns[sortBy] || sortFns.spe);

    return {
      totalMatches: results.length,
      items: results.slice(0, limit),
      rankedActive: Boolean(rankedActive),
      simActive: Boolean(simActive),
      threatTarget,
      metaCoreCount: coreMetaTargets.length
    };
  }

  /**
   * Build a valid Lv.50 / 66-SP slot template from a DB species for Sandbox swaps.
   */
  function buildCandidateSlotTemplate(speciesId, opts = {}) {
    const dex = getDex();
    const spEntry = dex[speciesId];
    if (!spEntry) return null;

    const db = (opts.db && opts.db.species) ? opts.db : getCachedDb();
    const mode = normalizeBattleMode(opts.battleMode);
    const metaSource = opts.metaSource || 'ranked';
    const sim = opts.simStats || getCachedSimMetaStats();
    const simStat = isSimStatsActiveForMode(mode, sim) ? getSimSpeciesStat(spEntry.id, sim) : null;
    const itemsMap = getItems();
    const isMega = Boolean(isMegaForme(spEntry.forme));
    const baseId = (isMega && spEntry.base && dex[spEntry.base]) ? spEntry.base : spEntry.id;
    const baseEntry = dex[baseId] || spEntry;
    const rankedHeldItems = (metaSource !== 'sim')
      ? getRankedHeldItemsForSpecies(spEntry.id, mode, {
          party: opts.party,
          excludeSlotIndex: opts.replaceSlotIndex,
          usedItemIds: opts.usedItemIds,
          activeTerrains: opts.activeTerrains,
          limit: 6
        })
      : null;

    const usedItemSet = new Set();
    if (Array.isArray(opts.usedItemIds)) {
      for (const rawId of opts.usedItemIds) {
        const iid = normId(rawId);
        if (iid) usedItemSet.add(iid);
      }
    }
    if (Array.isArray(opts.party)) {
      const replIdx = (opts.replaceSlotIndex != null && opts.replaceSlotIndex >= 0) ? Number(opts.replaceSlotIndex) : -1;
      opts.party.forEach((slot, idx) => {
        if (!slot || slot.empty) return;
        const slotIdx = typeof slot.slotIndex === 'number' ? slot.slotIndex : idx;
        if (replIdx >= 0 && slotIdx === replIdx) return;
        const iid = normId(slot.itemId || (slot.slot && slot.slot.itemId) || (slot.itemEntry && slot.itemEntry.id));
        if (iid) usedItemSet.add(iid);
      });
    }

    let reqItemId = (isMega && spEntry.reqItem) ? normId(spEntry.reqItem) : (opts.itemId ? normId(opts.itemId) : '');
    let rankedItemRank = null;
    let rankedItemPct = 0;
    let rankedItemFallbackReason = '';
    let fromRankedItem = false;

    if (reqItemId && rankedHeldItems && Array.isArray(rankedHeldItems.items)) {
      const hit = rankedHeldItems.items.find(x => x.itemId === reqItemId);
      if (hit) {
        rankedItemRank = hit.rank;
        rankedItemPct = hit.pct || 0;
        fromRankedItem = true;
      }
    }
    if (!reqItemId && rankedHeldItems && rankedHeldItems.recommended) {
      reqItemId = rankedHeldItems.recommended.itemId;
      rankedItemRank = rankedHeldItems.recommended.rank;
      rankedItemPct = rankedHeldItems.recommended.pct || 0;
      rankedItemFallbackReason = rankedHeldItems.fallbackReason || '';
      fromRankedItem = true;
    }
    if (!reqItemId && simStat && Array.isArray(simStat.topItems) && simStat.topItems.length) {
      let fallbackSimItem = '';
      for (const ti of simStat.topItems) {
        const iid = normId(typeof ti === 'string' ? ti : ti.item);
        const itObj = iid ? itemsMap[iid] : null;
        if (!itObj) continue;
        if (!isMega && itObj.mega) continue;
        if (!fallbackSimItem) fallbackSimItem = iid;
        if (!usedItemSet.has(iid)) {
          reqItemId = iid;
          break;
        }
      }
      if (!reqItemId && fallbackSimItem) reqItemId = fallbackSimItem;
    }
    const rankedProf = (metaSource !== 'sim') ? getRankedProfileForSpecies(spEntry.id, mode) : null;
    const spAbList = (spEntry.ab || []).map(a => normId(a)).filter(Boolean);
    const baseAbList = (baseEntry.ab || []).map(a => normId(a)).filter(Boolean);
    const rankedSpAb = (rankedProf && Array.isArray(rankedProf.topAbilities))
      ? ((rankedProf.topAbilities.find(x => spAbList.includes(x.abilityId)) || {}).abilityId || '')
      : '';
    const rankedBaseAb = (rankedProf && Array.isArray(rankedProf.topAbilities))
      ? ((rankedProf.topAbilities.find(x => baseAbList.includes(x.abilityId)) || {}).abilityId || '')
      : '';
    const preferredSkinAb = spAbList.find(a => NORMAL_SKIN_ABILITIES[a]) || spAbList.find(a => a === 'liquidvoice') || '';
    const bestAbId = normId(opts.abilityId) || rankedSpAb || preferredSkinAb || spAbList[0] || baseAbList[0] || '';

    const bs = spEntry.bs || { hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe: 80 };
    const isPhys = bs.atk >= bs.spa;
    const sp = { hp: 2, atk: 0, def: 0, spa: 0, spd: 0, spe: 32 };
    if (isPhys) sp.atk = 32;
    else sp.spa = 32;
    const simMinSpe = Boolean(simStat && simStat.speTier === 'min0');
    let nature = bs.spe >= 75 ? (isPhys ? 'Jolly' : 'Timid') : (isPhys ? 'Adamant' : 'Modest');
    if (simMinSpe || bs.spe < 75) {
      sp.hp = 32;
      sp.spe = 0;
      if (isPhys) sp.atk = 32;
      else sp.spa = 32;
      sp.spd = 2;
      if (simMinSpe && bs.spe <= 70) {
        nature = isPhys ? 'Brave' : 'Quiet';
      } else {
        nature = isPhys ? 'Adamant' : 'Modest';
      }
    }
    const naturesMap = (typeof NATURES !== 'undefined' && NATURES) || root.NATURES || {};
    let fromRankedNature = false;
    let rankedNaturePct = 0;
    if (rankedProf) {
      if (rankedProf.topNatures && rankedProf.topNatures[0] && naturesMap[rankedProf.topNatures[0].nature]) {
        nature = rankedProf.topNatures[0].nature;
        fromRankedNature = true;
        rankedNaturePct = Number(rankedProf.topNatures[0].pct) || 0;
      }
      if (Array.isArray(rankedProf.topSp) && rankedProf.topSp.length >= 6) {
        const spSum = rankedProf.topSp.slice(0, 6).reduce((acc, v) => acc + (Number(v) || 0), 0);
        if (spSum > 0 && spSum <= 66) {
          sp.hp = Number(rankedProf.topSp[0]) || 0;
          sp.atk = Number(rankedProf.topSp[1]) || 0;
          sp.def = Number(rankedProf.topSp[2]) || 0;
          sp.spa = Number(rankedProf.topSp[3]) || 0;
          sp.spd = Number(rankedProf.topSp[4]) || 0;
          sp.spe = Number(rankedProf.topSp[5]) || 0;
        }
      }
    }

    const learnset = getSpeciesLearnset(spEntry, db);
    const learnSet = new Set(learnset);
    const movesMap = getMoves();
    const chosen = [];
    const addMove = (mid) => {
      if (chosen.length < 4 && mid && movesMap[mid] && !chosen.includes(mid)) chosen.push(mid);
    };

    if (Array.isArray(opts.preferredMoves)) {
      for (const mv of opts.preferredMoves) addMove(mv);
    }

    // Prioritize live championsbattledata.com top moves when metaSource !== 'sim'
    if (rankedProf && Array.isArray(rankedProf.topMoves) && rankedProf.topMoves.length) {
      for (const tm of rankedProf.topMoves) {
        const mid = normId(tm.moveId);
        if (mid && movesMap[mid] && (!learnset.length || learnSet.has(mid))) {
          addMove(mid);
        }
      }
    }

    // Prioritize real simulation topMoves first when available in doubles
    if (simStat && Array.isArray(simStat.topMoves) && simStat.topMoves.length) {
      for (const tm of simStat.topMoves) {
        const mid = normId(typeof tm === 'string' ? tm : tm.move);
        if (mid && movesMap[mid] && (!learnset.length || learnSet.has(mid))) {
          addMove(mid);
        }
      }
    }

    const stabAttackPool = learnset
      .map(id => movesMap[id])
      .filter(mv => mv && mv.cat !== 'Status' && (mv.bp || 0) >= 60 && (spEntry.types || []).includes(resolveMoveEffectiveType(mv, bestAbId, null, true)))
      .sort((a, b) => {
        const prefCat = isPhys ? 'Physical' : 'Special';
        const catDiff = Number(b.cat === prefCat) - Number(a.cat === prefCat);
        return catDiff || (calcCompetitiveMovePower(b, { abilityId: bestAbId }) - calcCompetitiveMovePower(a, { abilityId: bestAbId }));
      });
    for (const tp of (spEntry.types || [])) {
      const topTypeMv = stabAttackPool.find(mv => resolveMoveEffectiveType(mv, bestAbId, null, true) === tp);
      if (topTypeMv) addMove(topTypeMv.id);
    }

    if (mode === 'doubles' && learnset.includes('protect')) addMove('protect');

    const covAttackPool = learnset
      .map(id => movesMap[id])
      .filter(mv => mv && mv.cat !== 'Status' && (mv.bp || 0) >= 65 && mv.cat === (isPhys ? 'Physical' : 'Special'))
      .sort((a, b) => calcCompetitiveMovePower(b, { abilityId: bestAbId }) - calcCompetitiveMovePower(a, { abilityId: bestAbId }));
    for (const mv of covAttackPool) addMove(mv.id);

    while (chosen.length < 4) chosen.push('');

    return {
      speciesId: baseId,
      gender: spEntry.gender || '',
      itemId: reqItemId,
      abilityId: isMega ? (rankedBaseAb || baseAbList[0] || bestAbId) : bestAbId,
      nature,
      sp,
      moves: chosen,
      showMega: true,
      fromSimTemplate: Boolean(simStat),
      fromRankedItem,
      rankedItemRank,
      rankedItemPct,
      rankedItemFallbackReason,
      fromRankedNature,
      rankedNaturePct
    };
  }

  /**
   * Compute Before <-> After delta diagnostics when temporarily swapping slotIndex.
   */
  function compareSwapDiff(party, slotIndex, replacementSlot, opts = {}) {
    const beforeParty = Array.isArray(party) ? [...party] : [];
    const afterParty = [...beforeParty];
    while (afterParty.length <= slotIndex) afterParty.push(null);
    afterParty[slotIndex] = replacementSlot;

    const diffOpts = { ...opts, skipSpNature: true, skipUncoveredPool: true };
    const before = analyzeParty(beforeParty, diffOpts);
    const after = analyzeParty(afterParty, diffOpts);

    const beforeCritSet = new Set(before.defense.criticalTypes.map(r => r.type));
    const afterCritSet = new Set(after.defense.criticalTypes.map(r => r.type));
    const beforeOvSet = new Set(before.defense.overlapTypes.map(r => r.type));
    const afterOvSet = new Set(after.defense.overlapTypes.map(r => r.type));
    const beforeOffSet = new Set(before.offense.rows.filter(r => r.covered).map(r => r.type));
    const afterOffSet = new Set(after.offense.rows.filter(r => r.covered).map(r => r.type));

    const diffSets = (aSet, bSet) => ({
      resolved: [...aSet].filter(x => !bSet.has(x)),
      added: [...bSet].filter(x => !aSet.has(x))
    });

    const critDiff = diffSets(beforeCritSet, afterCritSet);
    const overlapDiff = diffSets(beforeOvSet, afterOvSet);
    const offDiff = diffSets(afterOffSet, beforeOffSet); // resolved = gained offense types, added = lost offense types

    const beforeRiskExposed = before.pickBottlenecks ? before.pickBottlenecks.riskDefTypes.filter(r => r.overlapExposedCombos > 0).length : 0;
    const afterRiskExposed = after.pickBottlenecks ? after.pickBottlenecks.riskDefTypes.filter(r => r.overlapExposedCombos > 0).length : 0;

    const beforeMetaVuln = (before.metaThreats && before.metaThreats.rows)
      ? before.metaThreats.rows.filter(r => r.verdict === 'vulnerable').length
      : null;
    const afterMetaVuln = (after.metaThreats && after.metaThreats.rows)
      ? after.metaThreats.rows.filter(r => r.verdict === 'vulnerable').length
      : null;
    const beforeMetaMp = before.metaThreats && before.metaThreats.metaPressure;
    const afterMetaMp = after.metaThreats && after.metaThreats.metaPressure;
    const metaStrongBefore = beforeMetaMp ? beforeMetaMp.strongSlotCount : null;
    const metaStrongAfter = afterMetaMp ? afterMetaMp.strongSlotCount : null;
    const metaPressuredBefore = beforeMetaMp ? beforeMetaMp.pressuredCount : null;
    const metaPressuredAfter = afterMetaMp ? afterMetaMp.pressuredCount : null;

    return {
      slotIndex,
      before,
      after,
      critDelta: after.defense.criticalTypes.length - before.defense.criticalTypes.length,
      overlapDelta: after.defense.overlapTypes.length - before.defense.overlapTypes.length,
      offenseDelta: after.offense.coveredCount - before.offense.coveredCount,
      pickRiskDelta: afterRiskExposed - beforeRiskExposed,
      metaVulnBefore: beforeMetaVuln,
      metaVulnAfter: afterMetaVuln,
      metaVulnDelta: (beforeMetaVuln != null && afterMetaVuln != null) ? (afterMetaVuln - beforeMetaVuln) : null,
      metaStrongBefore,
      metaStrongAfter,
      metaStrongDelta: (metaStrongBefore != null && metaStrongAfter != null) ? (metaStrongAfter - metaStrongBefore) : null,
      metaPressuredBefore,
      metaPressuredAfter,
      metaPressuredDelta: (metaPressuredBefore != null && metaPressuredAfter != null) ? (metaPressuredAfter - metaPressuredBefore) : null,
      metaCoreCount: afterMetaMp ? afterMetaMp.coreThreatCount : (beforeMetaMp ? beforeMetaMp.coreThreatCount : 0),
      resolvedCritTypes: critDiff.resolved,
      newCritTypes: critDiff.added,
      resolvedOverlapTypes: overlapDiff.resolved,
      newOverlapTypes: overlapDiff.added,
      gainedOffenseTypes: offDiff.resolved,
      lostOffenseTypes: offDiff.added
    };
  }

  const META_THREAT_PRESETS = {
    doubles: [
      { speciesId: 'incineroar', atkTypes: ['Fire', 'Dark'], speTier: 'max0' },
      { speciesId: 'charizardmegay', atkTypes: ['Fire', 'Grass', 'Flying'], speTier: 'max+' },
      { speciesId: 'kangaskhanmega', atkTypes: ['Normal', 'Fighting', 'Dark'], speTier: 'max+' },
      { speciesId: 'gardevoirmega', atkTypes: ['Fairy', 'Psychic'], speTier: 'max0' },
      { speciesId: 'sneasler', atkTypes: ['Fighting', 'Poison', 'Rock'], speTier: 'max+' },
      { speciesId: 'garchomp', atkTypes: ['Ground', 'Dragon', 'Rock'], speTier: 'max+' },
      { speciesId: 'gholdengo', atkTypes: ['Steel', 'Ghost'], speTier: 'max0' },
      { speciesId: 'primarina', atkTypes: ['Water', 'Fairy', 'Ice'], speTier: 'max0' },
      { speciesId: 'kingambit', atkTypes: ['Dark', 'Steel'], speTier: 'max0' },
      { speciesId: 'torkoal', atkTypes: ['Fire', 'Ground'], speTier: 'min0' }
    ],
    singles: [
      { speciesId: 'dragapult', atkTypes: ['Dragon', 'Ghost', 'Fire'], speTier: 'max+' },
      { speciesId: 'dragonite', atkTypes: ['Normal', 'Dragon', 'Ground'], speTier: 'max0' },
      { speciesId: 'scizormega', atkTypes: ['Steel', 'Bug', 'Fighting'], speTier: 'max0' },
      { speciesId: 'mimikyu', atkTypes: ['Fairy', 'Ghost'], speTier: 'max+' },
      { speciesId: 'garchomp', atkTypes: ['Ground', 'Dragon', 'Rock'], speTier: 'max+' },
      { speciesId: 'volcarona', atkTypes: ['Fire', 'Bug', 'Grass'], speTier: 'max+' },
      { speciesId: 'gholdengo', atkTypes: ['Steel', 'Ghost'], speTier: 'scarf' },
      { speciesId: 'kingambit', atkTypes: ['Dark', 'Steel'], speTier: 'max0' },
      { speciesId: 'corviknight', atkTypes: ['Flying', 'Fighting'], speTier: 'max0' },
      { speciesId: 'rotomwash', atkTypes: ['Water', 'Electric'], speTier: 'max0' }
    ]
  };

  function calcThreatLv50Speed(baseSpe, speTier = 'max+') {
    const raw0 = (Number(baseSpe) || 50) + 20;
    if (speTier === 'min0') return Math.trunc(raw0 * 0.9);
    const max32 = (Number(baseSpe) || 50) + 32 + 20;
    if (speTier === 'max0') return max32;
    if (speTier === 'scarf0') return Math.floor(max32 * 1.5);
    const maxPlus = Math.trunc(max32 * 1.1);
    if (speTier === 'scarf') return Math.floor(maxPlus * 1.5);
    return maxPlus;
  }

  const META_PRESSURE_CHIP_SKIP = new Set([
    'fakeout', 'feint', 'nuzzle', 'rapidspin', 'upperhand', 'finalgambit',
    'seismictoss', 'nightshade', 'endeavor', 'counter', 'mirrorcoat',
    'metalburst', 'superfang', 'naturesmadness', 'ruination', 'bide'
  ]);

  function calcMetaPressureMoveBp(mv, abilityId = '', teamContext = null) {
    if (!mv || mv.cat === 'Status') return { rawBp: 0, effBp: 0 };
    const mid = normId(mv.id || mv.name);
    const ab = normId(abilityId);
    if (!mid || META_PRESSURE_CHIP_SKIP.has(mid) || isUnreliableAttackMove(mid, ab)) {
      return { rawBp: 0, effBp: 0 };
    }
    let bp = Number(mv.bp) || 0;
    if ((mid === 'lowkick' || mid === 'grassknot') && bp === 0) bp = 80;
    else if ((mid === 'heavyslam' || mid === 'heatcrash') && bp === 0) bp = 100;
    else if (mid === 'eruption' || mid === 'waterspout') bp = 150;
    else if (mid === 'tripleaxel') bp = 120;
    else if (mid === 'surgingstrikes') bp = 112;
    else if (mid === 'dualwingbeat') bp = 80;
    else if (mid === 'doubleironbash') bp = 120;
    else if (mid === 'lastrespects') bp = 100;
    else if (mid === 'foulplay') bp = 95;
    else if (mid === 'bodypress') bp = 80;
    else if (mid === 'gyroball' || mid === 'electroball') bp = 80;
    else if (mid === 'scaleshot') bp = 75;
    else if (['iciclespear', 'rockblast', 'bulletseed', 'bonerush', 'pinmissile', 'watershuriken'].includes(mid)) {
      bp = ab === 'skilllink' ? 100 : 75;
    } else if (mid === 'weatherball') {
      const hasWeather = SELF_WEATHER_BALL_ABILITIES.has(ab) ||
        Boolean(teamContext && Array.isArray(teamContext.activeWeathers) && teamContext.activeWeathers.length);
      bp = hasWeather ? 100 : 50;
    }
    if (bp <= 0) return { rawBp: 0, effBp: 0 };
    const effType = resolveMoveEffectiveType(mv, ab, teamContext, true);
    let effBp = bp;
    if (isSkinBoostedMove(mv, ab, teamContext, true)) effBp *= 1.2;
    if (ab === 'technician' && bp <= 60) effBp *= 1.5;
    if (ab === 'parentalbond') effBp *= 1.25;
    if (ab === 'waterbubble' && effType === 'Water') effBp *= 2.0;
    if (ab === 'sheerforce' && typeof SP_ADV_SHEER_FORCE_MOVES !== 'undefined' && SP_ADV_SHEER_FORCE_MOVES.has(mid)) effBp *= 1.3;
    if (ab === 'toughclaws' && mv.cat === 'Physical' && typeof SP_ADV_NON_CONTACT_PHYS !== 'undefined' && !SP_ADV_NON_CONTACT_PHYS.has(mid)) effBp *= 1.3;
    if (ab === 'megalauncher' && typeof SP_ADV_PULSE_MOVES !== 'undefined' && SP_ADV_PULSE_MOVES.has(mid)) effBp *= 1.5;
    if (ab === 'strongjaw' && typeof SP_ADV_BITING_MOVES !== 'undefined' && SP_ADV_BITING_MOVES.has(mid)) effBp *= 1.5;
    if (ab === 'sharpness' && typeof SP_ADV_SLICING_MOVES !== 'undefined' && SP_ADV_SLICING_MOVES.has(mid)) effBp *= 1.5;
    return { rawBp: bp, effBp };
  }

  const TRIAGE_DRAIN_MOVES = new Set([
    'drainingkiss', 'gigadrain', 'drainpunch', 'hornleech', 'leechlife',
    'paraboliccharge', 'oblivionwing', 'matchagotcha', 'bitterblade', 'absorb', 'megadrain'
  ]);

  function getAbilityTerrain(abId) {
    const ab = normId(abId);
    if (ab === 'psychicsurge') return 'psychic';
    if (ab === 'grassysurge' || ab === 'seedsower') return 'grassy';
    if (ab === 'electricsurge' || ab === 'hadronengine') return 'electric';
    if (ab === 'mistysurge') return 'misty';
    return '';
  }

  function getAbilityWeather(abId) {
    const ab = normId(abId);
    if (ab === 'drought' || ab === 'orichalcumpulse') return 'sun';
    if (ab === 'drizzle') return 'rain';
    if (ab === 'sandstream') return 'sand';
    if (ab === 'snowwarning') return 'snow';
    return '';
  }

  function resolveTargetEffectiveAbility(sp, rankedTopAbId = '') {
    const rawAbIds = (Array.isArray(sp && sp.ab) ? sp.ab : []).map(a => normId(a)).filter(Boolean);
    const pref = normId(rankedTopAbId);
    if (!rawAbIds.length) return pref;
    if (rawAbIds.length === 1) return rawAbIds[0];
    if (pref && rawAbIds.includes(pref)) return pref;
    const sigFieldOrBlock = rawAbIds.find(a =>
      ROLE_SETS.terrainAbilities.has(a) || ROLE_SETS.priorityBlockAbilities.has(a)
    );
    return sigFieldOrBlock || rawAbIds[0];
  }

  function resolveMatchupField(attackerAb, attackerSpe, targetAb, targetSpe, teamContext = null) {
    const aTerrain = getAbilityTerrain(attackerAb);
    const tTerrain = getAbilityTerrain(targetAb);
    let activeTerrain = '';
    let terrainStrict = false;
    if (tTerrain) {
      if (aTerrain && aTerrain !== tTerrain) {
        activeTerrain = (Number(attackerSpe || 0) < Number(targetSpe || 0)) ? aTerrain : tTerrain;
      } else {
        activeTerrain = tTerrain;
      }
      terrainStrict = true;
    } else if (aTerrain) {
      activeTerrain = aTerrain;
      terrainStrict = true;
    }
    const baseTerrains = (teamContext && Array.isArray(teamContext.activeTerrains)) ? teamContext.activeTerrains : [];
    const effectiveTerrains = terrainStrict ? (activeTerrain ? [activeTerrain] : []) : [...baseTerrains];

    const aWeather = getAbilityWeather(attackerAb);
    const tWeather = getAbilityWeather(targetAb);
    let activeWeather = '';
    let weatherStrict = false;
    if (tWeather) {
      if (aWeather && aWeather !== tWeather) {
        activeWeather = (Number(attackerSpe || 0) < Number(targetSpe || 0)) ? aWeather : tWeather;
      } else {
        activeWeather = tWeather;
      }
      weatherStrict = true;
    } else if (aWeather) {
      activeWeather = aWeather;
      weatherStrict = true;
    }
    const baseWeathers = (teamContext && Array.isArray(teamContext.activeWeathers)) ? teamContext.activeWeathers : [];
    const effectiveWeathers = weatherStrict ? (activeWeather ? [activeWeather] : []) : [...baseWeathers];

    return {
      activeTerrain,
      terrainStrict,
      effectiveTerrains,
      activeWeather,
      weatherStrict,
      effectiveWeathers
    };
  }

  function isPriorityMoveInMatchup(mv, attackerAb = '', matchupField = null) {
    if (!mv || mv.cat === 'Status') return false;
    const mid = normId(mv.id || mv.name);
    if (!mid) return false;
    const ab = normId(attackerAb);
    const terrains = (matchupField && Array.isArray(matchupField.effectiveTerrains)) ? matchupField.effectiveTerrains : [];
    if (mid === 'grassyglide') return terrains.includes('grassy');
    if (ROLE_SETS.priority.has(mid)) return true;
    if (ab === 'galewings' && mv.type === 'Flying') return true;
    if (ab === 'triage' && TRIAGE_DRAIN_MOVES.has(mid)) return true;
    return false;
  }

  function isMoveBlockedByTargetInMatchup(mv, attackerAb, targetSp, targetAb, targetItemId, matchupField, teamContext = null) {
    if (!mv || mv.cat === 'Status' || !targetSp) return false;
    const ab = normId(attackerAb);
    const tAb = normId(targetAb);
    const tItem = normId(targetItemId);
    const hasMoldBreaker = ab === 'moldbreaker' || ab === 'teravolt' || ab === 'turboblaze';
    const isPrio = isPriorityMoveInMatchup(mv, ab, matchupField);

    const targetGrounded = isSlotGrounded(targetSp.types || ['Normal'], tAb, tItem);
    if (isPrio && matchupField && matchupField.terrainStrict && matchupField.activeTerrain === 'psychic' && targetGrounded) {
      return true;
    }
    if (isPrio && !hasMoldBreaker && ROLE_SETS.priorityBlockAbilities.has(tAb)) {
      return true;
    }

    const ctx = matchupField
      ? { activeWeathers: matchupField.effectiveWeathers, activeTerrains: matchupField.effectiveTerrains }
      : teamContext;
    const effType = resolveMoveEffectiveType(mv, ab, ctx, true);
    if (!hasMoldBreaker) {
      if ((LEVITATING_ABILITIES.has(tAb) || tAb === 'eartheater') && tItem !== 'ironball' && effType === 'Ground') return true;
      if ((tAb === 'waterabsorb' || tAb === 'stormdrain' || tAb === 'dryskin') && effType === 'Water') return true;
      if ((tAb === 'voltabsorb' || tAb === 'lightningrod' || tAb === 'motordrive') && effType === 'Electric') return true;
      if ((tAb === 'flashfire' || tAb === 'wellbakedbody') && effType === 'Fire') return true;
      if (tAb === 'sapsipper' && effType === 'Grass') return true;
    }
    return false;
  }

  function buildThreatDefenseProfile(sp, threatMeta = {}) {
    if (!sp) return null;
    const bs = sp.bs || { hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe: 80 };
    const effectiveAbId = resolveTargetEffectiveAbility(sp, threatMeta.rankedTopAbId || '');
    const topItemId = normId(threatMeta.topItemId || '');
    const topItemPct = Number(threatMeta.rankedTopItemPct || 0);
    const hasRankedSp = Array.isArray(threatMeta.rankedTopSp) && threatMeta.rankedTopSp.length >= 6;
    const rankedSpread = hasRankedSp
      ? {
          sp: {
            hp: Number(threatMeta.rankedTopSp[0] || 0),
            atk: Number(threatMeta.rankedTopSp[1] || 0),
            def: Number(threatMeta.rankedTopSp[2] || 0),
            spa: Number(threatMeta.rankedTopSp[3] || 0),
            spd: Number(threatMeta.rankedTopSp[4] || 0),
            spe: Number(threatMeta.rankedTopSp[5] || 0)
          },
          nature: threatMeta.rankedTopNature || 'Hardy',
          topItemId,
          topItemPct,
          topAbId: effectiveAbId
        }
      : null;
    const fallbackBulk = (bs.spe || 0) >= 95 ? 'h2' : 'h32';
    const tgt = spAdvSynthesizeDefenseTarget(sp.id, sp, rankedSpread ? 'meta' : fallbackBulk, rankedSpread);
    const tgtHp = spAdvCalcStat('hp', tgt.bs.hp, tgt.sp.hp, tgt.nat, tgt.id);
    const tgtDef = spAdvCalcStat('def', tgt.bs.def, tgt.sp.def, tgt.nat, tgt.id);
    const tgtSpd = spAdvCalcStat('spd', tgt.bs.spd, tgt.sp.spd, tgt.nat, tgt.id);
    const tgtAtkSp = rankedSpread ? Number(rankedSpread.sp.atk || 0) : ((bs.atk || 0) >= (bs.spa || 0) ? 32 : 0);
    const tgtAtk = spAdvCalcStat('atk', Number(bs.atk || 80), tgtAtkSp, tgt.nat, tgt.id);
    const itemsMap = getItems();
    const topItemObj = topItemId ? itemsMap[topItemId] : null;
    const hasRemovableItem = Boolean(topItemId && !(topItemObj && topItemObj.mega)) || !(isMegaForme(sp.forme));
    return {
      ...tgt,
      effectiveAbId,
      topItemId,
      topItemPct,
      hasRemovableItem,
      hp: tgtHp,
      def: tgtDef,
      spd: tgtSpd,
      atk: tgtAtk
    };
  }

  function evalAttackerMoveDamageVsTarget(attackerInfo, mv, targetDef, matchupField, battleMode = 'doubles', opts = {}) {
    if (!attackerInfo || !mv || mv.cat === 'Status' || !targetDef) return null;
    const mid = normId(mv.id || mv.name);
    const incMod = attackerInfo.includeModifiers !== false;
    const ab = incMod ? normId(attackerInfo.abId || '') : '';
    if (!mid || META_PRESSURE_CHIP_SKIP.has(mid) || isUnreliableAttackMove(mid, ab)) return null;
    const isDoubles = battleMode === 'doubles';
    const spEntry = attackerInfo.spEntry;
    const it = incMod ? normId(attackerInfo.itemId || '') : '';
    const types = (spEntry && spEntry.types) || ['Normal'];
    const realStats = attackerInfo.realStats || {};
    const terrains = (matchupField && Array.isArray(matchupField.effectiveTerrains)) ? matchupField.effectiveTerrains : [];
    const weathers = (matchupField && Array.isArray(matchupField.effectiveWeathers)) ? matchupField.effectiveWeathers : [];
    const isMegaSol = ab === 'megasol';
    const hasSun = isMegaSol || weathers.includes('sun');
    const hasRain = !isMegaSol && weathers.includes('rain');
    const hasSand = !isMegaSol && weathers.includes('sand');
    const hasSnow = !isMegaSol && weathers.includes('snow');
    const hasGrassy = terrains.includes('grassy');
    const hasPsychic = terrains.includes('psychic');
    const hasElectric = terrains.includes('electric');
    const hasMisty = terrains.includes('misty');
    const attackerGrounded = isSlotGrounded(types, ab, it);
    const targetGrounded = isSlotGrounded(targetDef.types || ['Normal'], targetDef.effectiveAbId || '', targetDef.topItemId || '');
    const hasMoldBreaker = ab === 'moldbreaker' || ab === 'teravolt' || ab === 'turboblaze';
    const targetIsCommander = Boolean(opts.targetIsCommander || targetDef.isCommanderTarget);

    let mtype = mv.type || 'Normal';
    const cat = mv.cat;
    let bp = Number(mv.bp || 0);
    let extra = 1.0;
    let isSpread = isDoubles && SP_ADV_SPREAD_MOVES.has(mid);
    const usesDef = mid === 'bodypress';
    const isFoulPlay = mid === 'foulplay';
    const isCrit = CRIT_GUARANTEED_MOVES.has(mid);
    const ignoreDefStages = IGNORE_DEF_STAGE_MOVES.has(mid) || ab === 'unaware';
    const hasStatusOrb = ORB_STATUS_ITEMS.has(it);

    if ((mid === 'heavyslam' || mid === 'heatcrash') && bp === 0) bp = 100;
    else if ((mid === 'lowkick' || mid === 'grassknot') && bp === 0) bp = 80;
    else if (mid === 'eruption' || mid === 'waterspout' || mid === 'dragonenergy') bp = 150;
    else if (mid === 'facade' && hasStatusOrb) bp = 140;
    else if (mid === 'weatherball') {
      if (hasSun) { mtype = 'Fire'; bp = 100; }
      else if (hasRain) { mtype = 'Water'; bp = 100; }
      else if (hasSand) { mtype = 'Rock'; bp = 100; }
      else if (hasSnow) { mtype = 'Ice'; bp = 100; }
      else bp = 50;
    } else if (mid === 'expandingforce' && hasPsychic && attackerGrounded) {
      bp = 120;
      isSpread = isDoubles;
    } else if (mid === 'risingvoltage' && hasElectric && targetGrounded) {
      bp = 140;
    } else if (mid === 'dualwingbeat') bp = 80;
    else if (mid === 'dragondarts') bp = isDoubles ? 50 : 100;
    else if (mid === 'tripleaxel') bp = 120;
    else if (mid === 'surgingstrikes') bp = 75;
    else if (['iciclespear', 'rockblast', 'bulletseed', 'scaleshot', 'pinmissile', 'watershuriken'].includes(mid)) {
      bp = (it === 'loadeddice' || ab === 'skilllink') ? 100 : 75;
    } else if (mid === 'populationbomb') bp = it === 'widelens' ? 180 : 140;
    else if (mid === 'bonemerang') bp = 100;
    else if (mid === 'doubleironbash') bp = 120;
    else if (mid === 'lastrespects') bp = 100;
    else if (mid === 'gyroball' || mid === 'electroball') bp = 80;
    else if (mid === 'knockoff' && targetDef.hasRemovableItem) extra *= 1.5;
    if (bp <= 0) return null;

    // Pokémon Champions Reg M-D: Commander Dondozo is sole on-field target for foe-only spread moves (1.0x)
    if (targetIsCommander && isCommanderSingleTargetSpread(mid, isSpread)) {
      isSpread = false;
    }

    if (ab === 'normalize' && !NORMALIZE_SKIP_MOVES.has(mid)) {
      mtype = 'Normal'; extra *= 1.2;
    } else if (mtype === 'Normal') {
      if (ab === 'pixilate') { mtype = 'Fairy'; extra *= 1.2; }
      else if (ab === 'aerilate') { mtype = 'Flying'; extra *= 1.2; }
      else if (ab === 'refrigerate') { mtype = 'Ice'; extra *= 1.2; }
      else if (ab === 'galvanize') { mtype = 'Electric'; extra *= 1.2; }
      else if (ab === 'dragonize') { mtype = 'Dragon'; extra *= 1.2; }
    }
    if (ab === 'liquidvoice' && SP_ADV_SOUND_MOVES.has(mid)) mtype = 'Water';

    const tAb = hasMoldBreaker ? '' : (targetDef.ab || '');
    const tEffAb = hasMoldBreaker ? '' : (targetDef.effectiveAbId || '');
    if ((LEVITATING_ABILITIES.has(tEffAb) || tEffAb === 'eartheater') && targetDef.topItemId !== 'ironball' && mtype === 'Ground') return null;
    if ((tEffAb === 'waterabsorb' || tEffAb === 'stormdrain' || tEffAb === 'dryskin') && mtype === 'Water') return null;
    if ((tEffAb === 'voltabsorb' || tEffAb === 'lightningrod' || tEffAb === 'motordrive') && mtype === 'Electric') return null;
    if ((tEffAb === 'flashfire' || tEffAb === 'wellbakedbody') && mtype === 'Fire') return null;
    if (tEffAb === 'sapsipper' && mtype === 'Grass') return null;

    let rawTypeMult = getTypeEffectiveness(mtype, targetDef.types || ['Normal']);
    if (rawTypeMult <= 0 && (ab === 'scrappy' || ab === 'mindseye') && (mtype === 'Normal' || mtype === 'Fighting') && (targetDef.types || []).includes('Ghost')) {
      const otherTypes = (targetDef.types || []).filter(t => t !== 'Ghost');
      rawTypeMult = otherTypes.length ? getTypeEffectiveness(mtype, otherTypes) : 1.0;
    }
    if (rawTypeMult <= 0) return null;

    let mult = rawTypeMult;
    if (tAb === 'thickfat' && (mtype === 'Fire' || mtype === 'Ice')) mult *= 0.5;
    if ((tAb === 'filter' || tAb === 'solidrock' || tAb === 'prismarmor') && mult >= 2) mult *= 0.75;
    if ((tAb === 'heatproof' || tAb === 'waterbubble') && mtype === 'Fire') mult *= 0.5;
    if (tAb === 'purifyingsalt' && mtype === 'Ghost') mult *= 0.5;
    if (tAb === 'dryskin' && mtype === 'Fire') mult *= 1.25;
    const isContact = cat === 'Physical' && !SP_ADV_NON_CONTACT_PHYS.has(mid) && !isSpread;
    if (tAb === 'fluffy') {
      if (mtype === 'Fire') mult *= 2.0;
      if (isContact) mult *= 0.5;
    }

    const isStab = types.includes(mtype);
    const stab = isStab ? (ab === 'adaptability' ? 2.0 : 1.5) : 1.0;

    const atkSpeciesId = normId((spEntry && spEntry.id) || '');
    if ((ab === 'hugepower' || ab === 'purepower') && cat === 'Physical' && !usesDef && !isFoulPlay) extra *= 2.0;
    else if ((ab === 'hustle' || ab === 'gorillatactics') && cat === 'Physical' && !usesDef && !isFoulPlay) extra *= 1.5;
    else if (ab === 'toxicboost' && it === 'toxicorb' && cat === 'Physical' && !usesDef && !isFoulPlay) extra *= 2.0;
    else if (ab === 'guts' && hasStatusOrb && cat === 'Physical' && !usesDef && !isFoulPlay) extra *= 1.5;
    else if (ab === 'flareboost' && it === 'flameorb' && cat === 'Special') extra *= 1.5;
    else if (ab === 'orichalcumpulse' && hasSun && cat === 'Physical' && !usesDef && !isFoulPlay) extra *= 1.3333;
    else if (ab === 'hadronengine' && hasElectric && cat === 'Special') extra *= 1.3333;
    else if (ab === 'solarpower' && hasSun && cat === 'Special') extra *= 1.5;
    else if (ab === 'slowstart' && !opts.hasNeutralizingGas && cat === 'Physical' && !usesDef && !isFoulPlay) extra *= 0.5;
    if (ab === 'swordofruin' && cat === 'Physical' && !usesDef && !isFoulPlay) extra *= 1.3333;
    if (ab === 'beadsofruin' && cat === 'Special') extra *= 1.3333;
    if (it === 'flameorb' && cat === 'Physical' && ab !== 'guts' && mid !== 'facade' && !isFoulPlay) extra *= 0.5;

    if (ab === 'sheerforce' && SP_ADV_SHEER_FORCE_MOVES.has(mid)) extra *= 1.3;
    if (ab === 'technician' && bp <= 60) extra *= 1.5;
    if (ab === 'toughclaws' && isContact) extra *= 1.3;
    if (ab === 'strongjaw' && SP_ADV_BITING_MOVES.has(mid)) extra *= 1.5;
    if (ab === 'ironfist' && SP_ADV_PUNCH_MOVES.has(mid)) extra *= 1.2;
    if (ab === 'megalauncher' && SP_ADV_PULSE_MOVES.has(mid)) extra *= 1.5;
    if (ab === 'sharpness' && SP_ADV_SLICING_MOVES.has(mid)) extra *= 1.5;
    if (ab === 'punkrock' && SP_ADV_SOUND_MOVES.has(mid)) extra *= 1.3;
    if (ab === 'transistor' && mtype === 'Electric') extra *= 1.3;
    if (ab === 'dragonsmaw' && mtype === 'Dragon') extra *= 1.5;
    if ((ab === 'steelworker' || ab === 'steelyspirit') && mtype === 'Steel') extra *= 1.5;
    if (ab === 'rockypayload' && mtype === 'Rock') extra *= 1.5;
    if (ab === 'waterbubble' && mtype === 'Water') extra *= 2.0;
    if (ab === 'sandforce' && hasSand && ['Ground', 'Rock', 'Steel'].includes(mtype)) extra *= 1.3;
    if (ab === 'parentalbond') extra *= 1.25;

    if (it === 'choiceband' && cat === 'Physical' && !usesDef && !isFoulPlay) extra *= 1.5;
    else if (it === 'choicespecs' && cat === 'Special') extra *= 1.5;
    else if (it === 'lifeorb') extra *= 1.3;
    else if (it === 'muscleband' && cat === 'Physical') extra *= 1.1;
    else if (it === 'wiseglasses' && cat === 'Special') extra *= 1.1;
    else if (it === 'punchingglove' && SP_ADV_PUNCH_MOVES.has(mid)) extra *= 1.1;
    else if (it === 'lightball' && atkSpeciesId.startsWith('pikachu') && !usesDef && !isFoulPlay) extra *= 2.0;
    else if (it === 'thickclub' && (atkSpeciesId === 'cubone' || atkSpeciesId.startsWith('marowak')) && cat === 'Physical' && !usesDef && !isFoulPlay) extra *= 2.0;
    else if (it === 'deepseatooth' && atkSpeciesId === 'clamperl' && cat === 'Special') extra *= 2.0;
    else if (it === 'souldew' && (atkSpeciesId === 'latias' || atkSpeciesId === 'latios') && (mtype === 'Psychic' || mtype === 'Dragon')) extra *= 1.2;
    else if ((it === 'adamantorb' || it === 'adamantcrystal') && atkSpeciesId.startsWith('dialga') && (mtype === 'Steel' || mtype === 'Dragon')) extra *= 1.2;
    else if ((it === 'lustrousorb' || it === 'lustrousglobe') && atkSpeciesId.startsWith('palkia') && (mtype === 'Water' || mtype === 'Dragon')) extra *= 1.2;
    else if ((it === 'griseousorb' || it === 'griseouscore') && atkSpeciesId.startsWith('giratina') && (mtype === 'Ghost' || mtype === 'Dragon')) extra *= 1.2;
    else if ((it === 'wellspringmask' || it === 'hearthflamemask' || it === 'cornerstonemask') && atkSpeciesId.startsWith('ogerpon')) extra *= 1.2;
    if (SP_ADV_TYPE_BOOST_ITEMS[it] === mtype) extra *= 1.2;
    if (it === 'expertbelt' && mult >= 2) extra *= 1.2;
    if (ab === 'tintedlens' && mult < 1) extra *= 2.0;

    if (hasSun) {
      if (mtype === 'Fire' || mid === 'hydrosteam') extra *= 1.5;
      else if (mtype === 'Water') extra *= 0.5;
    } else if (hasRain) {
      if (mtype === 'Water') extra *= 1.5;
      else if (mtype === 'Fire') extra *= 0.5;
    }
    if (attackerGrounded) {
      if (hasGrassy && mtype === 'Grass') extra *= 1.3;
      if (hasPsychic && mtype === 'Psychic') extra *= 1.3;
      if (hasElectric && mtype === 'Electric') extra *= 1.3;
    }
    if (targetGrounded && hasGrassy && (mid === 'earthquake' || mid === 'bulldoze')) extra *= 0.5;
    if (targetGrounded && hasMisty && mtype === 'Dragon') extra *= 0.5;
    const isKnockOffRemove = Boolean(mid === 'knockoff' && targetDef.hasRemovableItem);
    const hasTargetFirstHalve = tAb === 'multiscale' || tAb === 'shadowshield';
    const extraHit1 = hasTargetFirstHalve ? (extra * 0.5) : extra;
    const extraHit2 = isKnockOffRemove ? (extra / 1.5) : extra;

    const atkVal = isFoulPlay
      ? (targetDef.atk || 100)
      : (usesDef ? (realStats.def || 80) : (cat === 'Physical' ? (realStats.atk || 80) : (realStats.spa || 80)));
    let defVal = cat === 'Physical' ? targetDef.def : targetDef.spd;
    const tItem = normId(targetDef.item || targetDef.topItemId || '');
    const allowTItem = Boolean(targetDef.item || (tItem && (!targetDef.topItemPct || targetDef.topItemPct >= 20)));
    if (allowTItem && tItem === 'assaultvest' && cat === 'Special') defVal = Math.floor(defVal * 1.5);
    else if (allowTItem && tItem === 'eviolite') defVal = Math.floor(defVal * 1.5);
    if (tEffAb === 'marvelscale' && allowTItem && ORB_STATUS_ITEMS.has(tItem) && cat === 'Physical') defVal = Math.floor(defVal * 1.5);
    if (hasSand && cat === 'Special' && (targetDef.types || []).includes('Rock')) defVal = Math.floor(defVal * 1.5);
    if (hasSnow && cat === 'Physical' && (targetDef.types || []).includes('Ice')) defVal = Math.floor(defVal * 1.5);
    if (tAb === 'furcoat' && cat === 'Physical') defVal *= 2;
    if (tAb === 'icescales' && cat === 'Special') defVal *= 2;

    let atkStage = Number(opts.atkStageBonus || 0);
    if (ab === 'specialorder' && cat === 'Special') atkStage += 1;
    if (targetDef.effectiveAbId === 'intimidate' && cat === 'Physical' && !usesDef && !isFoulPlay) {
      if (ab === 'defiant') atkStage += 1;
      else if (it !== 'clearamulet' && !THREAT_INTIMIDATE_IMMUNE_ABS.has(ab)) atkStage -= 1;
    }
    if (tEffAb === 'unaware') atkStage = 0;

    let defStage = Number(opts.defStageBonus != null ? opts.defStageBonus : (targetDef.defStage || (targetIsCommander ? 2 : 0)));
    if (ignoreDefStages) defStage = 0;

    let hit2AtkStage = atkStage;
    if (tEffAb !== 'unaware' && ab !== 'contrary' && it !== 'whiteherb') {
      if (mid === 'dracometeor' || mid === 'leafstorm' || mid === 'overheat' || mid === 'fleurcannon' || mid === 'psychoboost') {
        hit2AtkStage = Math.max(-6, atkStage - 2);
      } else if (mid === 'makeitrain' || mid === 'superpower') {
        hit2AtkStage = Math.max(-6, atkStage - 1);
      }
    }

    const tgtBerryType = (allowTItem && tItem && SP_ADV_RESIST_BERRIES[tItem]) ? SP_ADV_RESIST_BERRIES[tItem] : '';
    const tgtBerryHalve = Boolean(tgtBerryType && tgtBerryType === mtype && mult >= 2);
    const tgtHp = Math.max(1, targetDef.hp || 100);
    const rolls = spAdvExact16Rolls(atkVal, defVal, bp, isSpread, stab, mult, extraHit1, tgtBerryHalve, atkStage, defStage, isCrit);
    const rollsHit2 = (tgtBerryHalve || hasTargetFirstHalve || isKnockOffRemove || hit2AtkStage !== atkStage)
      ? spAdvExact16Rolls(atkVal, defVal, bp, isSpread, stab, mult, extraHit2, false, hit2AtkStage, defStage, isCrit)
      : rolls;
    const ohkoRolls = rolls.filter(d => d >= tgtHp).length;
    const canOhko = ohkoRolls >= 8;
    const guaranteedOhko = ohkoRolls === 16;
    let tgtEff2HitHp = tgtHp;
    if (!isKnockOffRemove && allowTItem && tItem === 'sitrusberry') tgtEff2HitHp = tgtHp + Math.floor(tgtHp / 4);
    else if (!isKnockOffRemove && allowTItem && tItem === 'leftovers') tgtEff2HitHp = tgtHp + Math.floor(tgtHp / 16);
    const is2Hko = canOhko || ((rolls[7] + rollsHit2[8]) >= tgtEff2HitHp);
    const guaranteed2Hko = guaranteedOhko || ((rolls[0] + rollsHit2[0]) >= tgtEff2HitHp);
    const hitsToKo = canOhko ? 1 : (is2Hko ? 2 : 3);
    const isPrio = isMetaPressurePriorityMove(mv, ab, { activeTerrains: terrains, activeWeathers: weathers });
    return {
      mv,
      mid,
      mtype,
      mult,
      rawTypeMult,
      isStab,
      isPrio,
      rolls,
      minPct: Math.round((rolls[0] / tgtHp) * 1000) / 10,
      maxPct: Math.round((rolls[15] / tgtHp) * 1000) / 10,
      ohkoRolls,
      canOhko,
      guaranteedOhko,
      is2Hko,
      guaranteed2Hko,
      hitsToKo
    };
  }

  function evalThreatMoveVsDefender(defInfo, atk, targetMeta, matchupField, opts = {}) {
    if (!defInfo || !atk) return null;
    const sp = defInfo.spEntry;
    if (!sp) return null;
    const abId = normId(defInfo.abId || '');
    const itemId = normId(defInfo.itemId || '');
    const defTypes = sp.types || ['Normal'];
    const tAb = normId((targetMeta && targetMeta.effectiveAbId) || '');
    const tHasMoldBreaker = tAb === 'moldbreaker' || tAb === 'teravolt' || tAb === 'turboblaze';
    const defAbEff = tHasMoldBreaker ? '' : abId;
    const terrains = (matchupField && Array.isArray(matchupField.effectiveTerrains)) ? matchupField.effectiveTerrains : [];
    const weathers = (matchupField && Array.isArray(matchupField.effectiveWeathers)) ? matchupField.effectiveWeathers : [];
    const hasSand = weathers.includes('sand');
    const hasSnow = weathers.includes('snow');
    const hasGrassy = terrains.includes('grassy');
    const hasPsychic = terrains.includes('psychic');
    const hasElectric = terrains.includes('electric');
    const hasMisty = terrains.includes('misty');
    const defGrounded = isSlotGrounded(defTypes, abId, itemId);
    const tgtGrounded = isSlotGrounded((targetMeta && targetMeta.types) || ['Normal'], tAb, normId((targetMeta && targetMeta.topItemId) || ''));

    // Priority move from threat blocked by defender's Armor Tail / Queenly Majesty / Dazzling or Psychic Terrain
    const atkIsPrio = isPriorityMoveInMatchup(atk.moveEntry || { id: atk.moveId, cat: atk.cat, type: atk.type }, tAb, matchupField);
    if (atkIsPrio && matchupField && matchupField.terrainStrict && matchupField.activeTerrain === 'psychic' && defGrounded) {
      return null;
    }
    if (atkIsPrio && !tHasMoldBreaker && ROLE_SETS.priorityBlockAbilities.has(abId)) {
      return null;
    }

    if ((defAbEff === 'eartheater' || (LEVITATING_ABILITIES.has(defAbEff) && itemId !== 'ironball')) && atk.type === 'Ground') return null;
    if ((defAbEff === 'waterabsorb' || defAbEff === 'stormdrain' || defAbEff === 'dryskin') && atk.type === 'Water') return null;
    if ((defAbEff === 'voltabsorb' || defAbEff === 'lightningrod' || defAbEff === 'motordrive') && atk.type === 'Electric') return null;
    if ((defAbEff === 'flashfire' || defAbEff === 'wellbakedbody') && atk.type === 'Fire') return null;
    if (defAbEff === 'sapsipper' && atk.type === 'Grass') return null;

    const rawTypeMult = getTypeEffectiveness(atk.type, defTypes);
    if (rawTypeMult <= 0) return null;
    let mult = rawTypeMult;
    if (defAbEff === 'thickfat' && (atk.type === 'Fire' || atk.type === 'Ice')) mult *= 0.5;
    if ((defAbEff === 'filter' || defAbEff === 'solidrock' || defAbEff === 'prismarmor') && mult >= 2) mult *= 0.75;
    if ((defAbEff === 'heatproof' || defAbEff === 'waterbubble') && atk.type === 'Fire') mult *= 0.5;
    if (defAbEff === 'purifyingsalt' && atk.type === 'Ghost') mult *= 0.5;
    if (defAbEff === 'dryskin' && atk.type === 'Fire') mult *= 1.25;
    if (defAbEff === 'fluffy') {
      if (atk.type === 'Fire') mult *= 2.0;
      if (atk.contact) mult *= 0.5;
    }

    // Reconcile terrain modifiers cleanly without double-counting baked-in terrain from synthesizeRankedMoveAttack
    let bp = atk.bp;
    let isSpread = atk.spread;
    let extra = atk.extra;
    const baked = atk.terrainBoosted || (atk.tag === 'pterrain' ? 'psychic' : ((atk.tag === 'gterrain' || atk.tag === 'gterrainSeed') ? 'grassy' : (atk.tag === 'eterrain' ? 'electric' : '')));
    if (baked === 'psychic' && (!hasPsychic || !tgtGrounded)) {
      extra /= 1.3;
      if (atk.moveId === 'expandingforce' && bp === 120) { bp = 80; isSpread = false; }
    } else if (baked === 'grassy' && (!hasGrassy || !tgtGrounded)) {
      extra /= 1.3;
    } else if (baked === 'electric' && (!hasElectric || !tgtGrounded)) {
      extra /= 1.3;
      if (atk.moveId === 'risingvoltage' && bp === 140) bp = 70;
    }
    if (!baked && matchupField && matchupField.terrainStrict && tgtGrounded) {
      if (hasPsychic && atk.type === 'Psychic') {
        extra *= 1.3;
        if (atk.moveId === 'expandingforce' && bp === 80) { bp = 120; isSpread = Boolean(opts.isDoubles); }
      } else if (hasGrassy && atk.type === 'Grass') {
        extra *= 1.3;
      } else if (hasElectric && atk.type === 'Electric') {
        extra *= 1.3;
        if (atk.moveId === 'risingvoltage' && bp === 70 && defGrounded) bp = 140;
      }
    }
    if (hasGrassy && defGrounded && (atk.moveId === 'earthquake' || atk.moveId === 'bulldoze')) extra *= 0.5;
    if (hasMisty && defGrounded && atk.type === 'Dragon') extra *= 0.5;

    const hasFirstHitHalveAb = defAbEff === 'multiscale' || defAbEff === 'shadowshield';
    const extraFirst = hasFirstHitHalveAb ? (extra * 0.5) : extra;
    const defTeamCtx = { hasSand, hasSnow, hasGrassy, hasElectric, hasPsychic, hasMisty };
    const { defM, spdM } = spAdvGetDefMultipliers(sp.id, defTypes, itemId, defAbEff, defTeamCtx);
    const seedBoost = opts.seedBoost || null;
    const seedApplies = Boolean(
      seedBoost && (
        (seedBoost.boostStat === 'def' && atk.cat === 'Physical') ||
        (seedBoost.boostStat === 'spd' && atk.cat === 'Special')
      )
    );
    const commanderBoost = Boolean(opts.commanderBoost);
    // Pokémon Champions Reg M-D: foe-only spread moves hit Commander Dondozo at 1.0x single-target damage
    if (commanderBoost && isCommanderSingleTargetSpread(atk.moveId, isSpread)) {
      isSpread = false;
    }
    const realStats = defInfo.realStats || {};
    const defStat = atk.cat === 'Physical'
      ? Math.floor((realStats.def || 80) * defM)
      : Math.floor((realStats.spd || 80) * spdM);
    const hp = Math.max(1, realStats.hp || 100);
    let atkStage = Number(atk.atkStage || 0) + ((opts.useIntim && atk.cat === 'Physical' && !atk.usesDef) ? -1 : 0);
    if (defAbEff === 'unaware') atkStage = 0;
    let defStage = (seedApplies ? 1 : 0) + (commanderBoost ? 2 : 0);
    if (atk.ignoreDefStages || IGNORE_DEF_STAGE_MOVES.has(normId(atk.moveId)) || tAb === 'unaware') defStage = 0;
    const isCrit = Boolean(atk.isCrit || CRIT_GUARANTEED_MOVES.has(normId(atk.moveId)));
    const berryType = SP_ADV_RESIST_BERRIES[itemId] || '';
    const berryHalve = Boolean(berryType === atk.type && mult >= 2);
    const rolls = spAdvExact16Rolls(atk.offStat, defStat, bp, isSpread, atk.stab, mult, extraFirst, berryHalve, atkStage, defStage, isCrit);
    const rollsHit2 = (berryHalve || hasFirstHitHalveAb)
      ? spAdvExact16Rolls(atk.offStat, defStat, bp, isSpread, atk.stab, mult, extra, false, atkStage, defStage, isCrit)
      : rolls;
    const ohkoRolls = rolls.filter(d => d >= hp).length;
    const isOhko = ohkoRolls >= 8;
    let eff2HitHp = hp;
    if (itemId === 'sitrusberry') eff2HitHp = hp + Math.floor(hp / 4);
    else if (itemId === 'leftovers') eff2HitHp = hp + Math.floor(hp / 16);
    const is2Hko = isOhko || ((rolls[7] + rollsHit2[8]) >= eff2HitHp);

    return {
      moveId: atk.moveId,
      moveEntry: atk.moveEntry,
      cat: atk.cat,
      type: atk.type,
      tag: atk.tag,
      atkSpreadTag: atk.atkSpreadTag || '',
      rawTypeMult,
      mult,
      minPct: Math.round((rolls[0] / hp) * 1000) / 10,
      maxPct: Math.round((rolls[15] / hp) * 1000) / 10,
      ohkoRolls,
      ohkoPct: Math.round((ohkoRolls / 16) * 1000) / 10,
      isOhko,
      is2Hko,
      intimidateApplied: Boolean(opts.useIntim && atk.cat === 'Physical' && defAbEff !== 'unaware'),
      seedApplied: seedApplies,
      commanderApplied: commanderBoost,
      spreadSingleApplied: Boolean(commanderBoost && atk.spread && !isSpread)
    };
  }

  function evalThreatKitVsDefender(defInfo, threatKit, targetMeta, matchupField, opts = {}) {
    const kit = Array.isArray(threatKit) ? threatKit : [];
    const pickWorst = (list) => {
      let best = null;
      for (const r of list) {
        if (!r) continue;
        if (!best || r.ohkoRolls > best.ohkoRolls || (r.ohkoRolls === best.ohkoRolls && r.maxPct > best.maxPct)) {
          best = r;
        }
      }
      return best;
    };
    const allHits = kit.map(atk => evalThreatMoveVsDefender(defInfo, atk, targetMeta, matchupField, opts)).filter(Boolean);
    const seHits = allHits.filter(r => r.rawTypeMult >= 2);
    const worstOverall = pickWorst(allHits);
    const worstSe = pickWorst(seHits);
    return {
      worstOverall,
      worstSe,
      any2HkoByTarget: Boolean(worstOverall && worstOverall.is2Hko),
      se2HkoByTarget: Boolean(worstSe && worstSe.is2Hko),
      seOhkoByTarget: Boolean(worstSe && worstSe.isOhko),
      survivesClean: !worstOverall || worstOverall.ohkoRolls === 0,
      effOhkoRolls: worstOverall ? (worstOverall.ohkoRolls || 0) : 0,
      effMaxPct: worstOverall ? (worstOverall.maxPct || 0) : 0
    };
  }

  function isMetaPressurePriorityMove(mv, abilityId = '', teamContext = null) {
    if (!mv || mv.cat === 'Status') return false;
    const mid = normId(mv.id || mv.name);
    if (!mid || META_PRESSURE_CHIP_SKIP.has(mid)) return false;
    const ab = normId(abilityId);
    if (mid === 'grassyglide') {
      const hasGrassy = ab === 'grassysurge' || ab === 'seedsower' ||
        Boolean(teamContext && Array.isArray(teamContext.activeTerrains) && teamContext.activeTerrains.includes('grassy'));
      return hasGrassy;
    }
    if (ab === 'galewings' && mv.type === 'Flying') return true;
    if (ab === 'triage' && TRIAGE_DRAIN_MOVES.has(mid)) return true;
    return ROLE_SETS.priority.has(mid);
  }

  function buildCoreMetaTargetsForCandidate(metaThreatRows, battleMode = 'doubles', simStats = null, metaOpts = {}) {
    const dex = getDex();
    const movesMap = getMoves();
    const itemsMap = getItems();
    const sim = simStats || getCachedSimMetaStats();
    const simActive = isSimStatsActiveForMode(battleMode, sim);
    if (Array.isArray(metaThreatRows) && metaThreatRows.length) {
      const nonCustom = metaThreatRows.filter(r => r && !r.isCustomAdded && r.speciesEntry);
      const picked = (nonCustom.length >= 10 ? nonCustom : metaThreatRows.filter(r => r && r.speciesEntry)).slice(0, 15);
      return picked.map((r, i) => {
        const sp = r.speciesEntry;
        const targetAbId = resolveTargetEffectiveAbility(sp, r.rankedTopAbId || '');
        const topItemId = (Array.isArray(r.simTopItems) && r.simTopItems[0])
          ? normId(r.simTopItems[0].id || r.simTopItems[0].name)
          : '';
        const targetDef = buildThreatDefenseProfile(sp, {
          rankedTopSp: r.rankedTopSp || null,
          rankedTopNature: r.rankedTopNature || '',
          topItemId,
          rankedTopItemPct: r.rankedTopItemPct || 0,
          rankedTopAbId: targetAbId
        });
        const threatKit = (r.partyDamage && Array.isArray(r.partyDamage.kitMoves) && r.partyDamage.kitMoves.length)
          ? r.partyDamage.kitMoves
          : buildThreatAttackKit(sp, {
              speTier: r.speTier || 'max+',
              simTopMoves: r.simTopMoves || [],
              simTopItems: r.simTopItems || [],
              fromRanked: Boolean(r.fromRanked),
              rankedTopSp: r.rankedTopSp || null,
              rankedTopNature: r.rankedTopNature || '',
              rankedTopItemPct: r.rankedTopItemPct || 0,
              rankedTopAbId: targetAbId
            }, battleMode, movesMap);
        const abIds = (sp.ab || []).map(a => normId(a));
        const blocksIntimidate = abIds.length > 0 && abIds.every(a => THREAT_INTIMIDATE_IMMUNE_ABS.has(a));
        const baseThreatSpe = r.threatSpe || calcThreatLv50Speed((sp.bs && sp.bs.spe) || 50, r.speTier || 'max+');
        const isCommanderThreat = battleMode === 'doubles' && sp.id === 'dondozo';
        const commanderTargetDef = (isCommanderThreat && targetDef)
          ? { ...targetDef, defStage: 2, isCommanderTarget: true }
          : null;
        const commanderThreatKit = isCommanderThreat
          ? ((r.commanderScenario && r.commanderScenario.partyDamage && Array.isArray(r.commanderScenario.partyDamage.kitMoves) && r.commanderScenario.partyDamage.kitMoves.length)
              ? r.commanderScenario.partyDamage.kitMoves
              : buildThreatAttackKit(sp, {
                  speTier: r.speTier || 'max+',
                  simTopMoves: r.simTopMoves || [],
                  simTopItems: r.simTopItems || [],
                  fromRanked: Boolean(r.fromRanked),
                  rankedTopSp: r.rankedTopSp || null,
                  rankedTopNature: r.rankedTopNature || '',
                  rankedTopItemPct: r.rankedTopItemPct || 0,
                  rankedTopAbId: targetAbId
                }, battleMode, movesMap, { commanderStage: 2 }))
          : null;
        const commanderThreatSpe = isCommanderThreat
          ? ((r.commanderScenario && r.commanderScenario.threatSpe) || (baseThreatSpe * 2))
          : null;
        return {
          speciesId: r.speciesId || sp.id,
          speciesEntry: sp,
          types: sp.types || ['Normal'],
          atkTypes: (Array.isArray(r.atkTypes) && r.atkTypes.length) ? r.atkTypes : (sp.types || ['Normal']),
          threatSpe: baseThreatSpe,
          speTier: r.speTier || 'max+',
          targetAbId,
          topItemId,
          blocksIntimidate,
          targetDef,
          threatKit,
          isCommanderThreat,
          commanderTargetDef,
          commanderThreatKit,
          commanderThreatSpe,
          battleMode,
          fromRanked: Boolean(r.fromRanked),
          rankedRank: r.rankedRank || null,
          simRank: r.rankedRank || r.simRank || (i + 1),
          simThreatScore: Number(r.fromRanked ? (r.rankedWeight || 80) : r.simThreatScore) || 0,
          isUnpressured: !(Array.isArray(r.strongSlots) && r.strongSlots.length > 0)
        };
      });
    }
    const preset = getMetaThreatsPreset(battleMode, { simStats: sim, metaSource: metaOpts && metaOpts.metaSource }).slice(0, 15);
    const out = [];
    for (let i = 0; i < preset.length; i++) {
      const cfg = preset[i];
      const sp = dex[cfg.speciesId];
      if (!sp) continue;
      const simStat = simActive ? getSimSpeciesStat(sp.id, sim) : null;
      const simPreset = (simActive && sim.threatRankMapDoubles) ? sim.threatRankMapDoubles.get(sp.id) : null;
      const atkTypes = (Array.isArray(cfg.atkTypes) && cfg.atkTypes.length)
        ? cfg.atkTypes
        : ((simPreset && simPreset.atkTypes && simPreset.atkTypes.length) ? simPreset.atkTypes : ((simStat && simStat.atkTypes && simStat.atkTypes.length) ? simStat.atkTypes : (sp.types || ['Normal'])));
      const speTier = cfg.speTier || (simPreset && simPreset.speTier) || (simStat && simStat.speTier) || 'max+';
      const targetAbId = resolveTargetEffectiveAbility(sp, cfg.topAbId || '');
      const simTopMoves = (Array.isArray(cfg.topMoves) && cfg.topMoves.length)
        ? resolveSimMovesList(cfg.topMoves.slice(0, 4), movesMap)
        : (simStat ? resolveSimMovesList((simStat.topMoves || []).slice(0, 4), movesMap) : []);
      const simTopItems = (Array.isArray(cfg.topItems) && cfg.topItems.length)
        ? resolveSimItemsList(cfg.topItems.slice(0, 3), itemsMap)
        : (simStat ? resolveSimItemsList((simStat.topItems || []).slice(0, 3), itemsMap) : []);
      const topItemId = (simTopItems[0] && normId(simTopItems[0].id || simTopItems[0].name)) || '';
      const targetDef = buildThreatDefenseProfile(sp, {
        rankedTopSp: cfg.rankedTopSp || null,
        rankedTopNature: cfg.rankedTopNature || '',
        topItemId,
        rankedTopItemPct: cfg.rankedTopItemPct || 0,
        rankedTopAbId: targetAbId
      });
      const threatKit = buildThreatAttackKit(sp, {
        speTier,
        simTopMoves,
        simTopItems,
        fromRanked: Boolean(cfg.fromRanked),
        rankedTopSp: cfg.rankedTopSp || null,
        rankedTopNature: cfg.rankedTopNature || '',
        rankedTopItemPct: cfg.rankedTopItemPct || 0,
        rankedTopAbId: targetAbId
      }, battleMode, movesMap);
      const abIds = (sp.ab || []).map(a => normId(a));
      const blocksIntimidate = abIds.length > 0 && abIds.every(a => THREAT_INTIMIDATE_IMMUNE_ABS.has(a));
      const baseThreatSpe = calcThreatLv50Speed((sp.bs && sp.bs.spe) || 50, speTier);
      const isCommanderThreat = battleMode === 'doubles' && sp.id === 'dondozo';
      const commanderTargetDef = (isCommanderThreat && targetDef)
        ? { ...targetDef, defStage: 2, isCommanderTarget: true }
        : null;
      const commanderThreatKit = isCommanderThreat
        ? buildThreatAttackKit(sp, {
            speTier,
            simTopMoves,
            simTopItems,
            fromRanked: Boolean(cfg.fromRanked),
            rankedTopSp: cfg.rankedTopSp || null,
            rankedTopNature: cfg.rankedTopNature || '',
            rankedTopItemPct: cfg.rankedTopItemPct || 0,
            rankedTopAbId: targetAbId
          }, battleMode, movesMap, { commanderStage: 2 })
        : null;
      const commanderThreatSpe = isCommanderThreat ? (baseThreatSpe * 2) : null;
      out.push({
        speciesId: sp.id,
        speciesEntry: sp,
        types: sp.types || ['Normal'],
        atkTypes,
        threatSpe: baseThreatSpe,
        speTier,
        targetAbId,
        topItemId,
        blocksIntimidate,
        targetDef,
        threatKit,
        isCommanderThreat,
        commanderTargetDef,
        commanderThreatKit,
        commanderThreatSpe,
        battleMode,
        fromRanked: Boolean(cfg.fromRanked),
        rankedRank: cfg.rankedRank || null,
        simRank: cfg.rankedRank || (simPreset && simPreset.rank) || cfg.simRank || (i + 1),
        simThreatScore: cfg.fromRanked ? (cfg.rankedWeight || 80) : ((simPreset && simPreset.threatScore) || (simStat && simStat.threatScore) || 0),
        isUnpressured: false
      });
    }
    return out;
  }

  function extractCandidateAttackMoves(spEntry, abilityId, learnset, movesMap, teamContext = null, simStat = null, rankedProfile = null) {
    const bs = (spEntry && spEntry.bs) || { atk: 70, def: 70, spa: 70 };
    const ab = normId(abilityId);
    const spTypes = (spEntry && spEntry.types) || ['Normal'];
    const effAtkBase = bs.atk * ((ab === 'hugepower' || ab === 'purepower') ? 2 : 1);
    const learnSetLookup = new Set(learnset || []);

    const picked = [];
    const pickedIds = new Set();
    const pickedTypes = new Set();
    const isUsableMove = (mv, mid) => {
      if (!mv || mv.cat === 'Status') return false;
      const bpInfo = calcMetaPressureMoveBp(mv, ab, teamContext);
      if (bpInfo.rawBp <= 0) return false;
      const isPrio = isMetaPressurePriorityMove(mv, ab, teamContext);
      if (bpInfo.effBp < (isPrio ? 40 : 55)) return false;
      const isBodyPress = mid === 'bodypress';
      const isFoulPlay = mid === 'foulplay';
      if (isBodyPress && bs.def < 95) return false;
      if (!isBodyPress && !isFoulPlay) {
        if (mv.cat === 'Physical' && (effAtkBase < 75 || effAtkBase < bs.spa - 30)) return false;
        if (mv.cat === 'Special' && (bs.spa < 75 || bs.spa < effAtkBase - 30)) return false;
      }
      return true;
    };

    // 1. Prefer live championsbattledata.com top damaging moves when ranked profile is active
    if (rankedProfile && Array.isArray(rankedProfile.topMoves) && rankedProfile.topMoves.length) {
      for (const tm of rankedProfile.topMoves.slice(0, 8)) {
        if (picked.length >= 4) break;
        const mid = normId(tm && (tm.moveId || tm.id));
        if (!mid || pickedIds.has(mid)) continue;
        if (learnSetLookup.size && !learnSetLookup.has(mid)) continue;
        const mv = movesMap[mid];
        if (!isUsableMove(mv, mid)) continue;
        const resType = resolveMoveEffectiveType(mv, ab, teamContext);
        picked.push(mv);
        pickedIds.add(mid);
        pickedTypes.add(resType);
      }
      if (picked.length >= 3) return picked;
    }

    // 2. Otherwise prefer top real-sim damaging moves (up to 4) when simulation data exists for this species
    if (simStat && Array.isArray(simStat.topMoves) && simStat.topMoves.length) {
      for (const tm of simStat.topMoves.slice(0, 6)) {
        if (picked.length >= 4) break;
        const mid = normId(typeof tm === 'string' ? tm : (tm && (tm.id || tm.move)));
        if (!mid || pickedIds.has(mid)) continue;
        if (learnSetLookup.size && !learnSetLookup.has(mid)) continue;
        const mv = movesMap[mid];
        if (!isUsableMove(mv, mid)) continue;
        const resType = resolveMoveEffectiveType(mv, ab, teamContext);
        picked.push(mv);
        pickedIds.add(mid);
        pickedTypes.add(resType);
      }
      if (picked.length >= 3) return picked;
    }

    // 2. Fill remaining slots up to a realistic 4-move attacking kit (best per type, STAB prioritized)
    const bestByType = new Map();
    for (const mid of (learnset || [])) {
      if (pickedIds.has(mid)) continue;
      const mv = movesMap[mid];
      if (!isUsableMove(mv, mid)) continue;
      const bpInfo = calcMetaPressureMoveBp(mv, ab, teamContext);
      const isBodyPress = mid === 'bodypress';
      const isFoulPlay = mid === 'foulplay';
      const resType = resolveMoveEffectiveType(mv, ab, teamContext);
      const isStab = spTypes.includes(resType);
      const statScale = isFoulPlay ? 100 : (isBodyPress ? bs.def : (mv.cat === 'Physical' ? effAtkBase : bs.spa));
      const accScale = getEffectiveMoveAccuracy(mv, { abilityId: ab }) / 100;
      const score = bpInfo.effBp * accScale * (isStab ? 1.85 : 1.0) * (statScale / 100);
      const prev = bestByType.get(resType);
      if (!prev || score > prev.score) {
        bestByType.set(resType, { mv, mid, resType, isStab, score });
      }
    }
    const ranked = [...bestByType.values()].sort((a, b) => (Number(b.isStab) - Number(a.isStab)) || (b.score - a.score));
    for (const entry of ranked) {
      if (picked.length >= 4) break;
      if (pickedTypes.has(entry.resType)) continue;
      picked.push(entry.mv);
      pickedIds.add(entry.mid);
      pickedTypes.add(entry.resType);
    }
    return picked;
  }

  function evalCandidateStrongVsMetaThreats(spEntry, abilityId, evalProfile, moveList, coreTargets, opts = {}) {
    if (!spEntry || !Array.isArray(coreTargets) || !coreTargets.length || !Array.isArray(moveList) || !moveList.length) {
      return { targets: [], totalCount: 0, gapCount: 0, isMetaStrongCand: false };
    }
    const bs = spEntry.bs || { hp: 70, atk: 70, def: 70, spa: 70, spd: 70, spe: 70 };
    const ab = normId(abilityId);
    const spTypes = spEntry.types || ['Normal'];
    const effAtkBase = bs.atk * ((ab === 'hugepower' || ab === 'purepower') ? 2 : 1);
    const teamContext = opts.teamContext || { activeWeathers: [], activeTerrains: [] };
    const slotThreshold = opts.slotThreshold || Math.max(3, Math.ceil(coreTargets.length * 0.25));
    const battleMode = normalizeBattleMode(opts.battleMode || (coreTargets[0] && coreTargets[0].battleMode) || 'doubles');
    const candProf = opts.candRankedProfile || null;
    const isMegaCand = Boolean(isMegaForme(spEntry.forme));
    const candItemId = normId(opts.candItemId || (isMegaCand && spEntry.reqItem) || (candProf && candProf.topItemId) || '');

    let candStats = opts.candStats || null;
    if (!candStats) {
      let spMap = null;
      let natName = 'Hardy';
      if (candProf && Array.isArray(candProf.topSp) && candProf.topSp.length >= 6) {
        spMap = {
          hp: Number(candProf.topSp[0] || 0),
          atk: Number(candProf.topSp[1] || 0),
          def: Number(candProf.topSp[2] || 0),
          spa: Number(candProf.topSp[3] || 0),
          spd: Number(candProf.topSp[4] || 0),
          spe: Number(candProf.topSp[5] || 0)
        };
        natName = (candProf.topNatures && candProf.topNatures[0] && candProf.topNatures[0].nature) || 'Hardy';
      } else {
        const isPhys = (bs.atk || 0) >= (bs.spa || 0);
        const fast = (bs.spe || 0) >= 75;
        spMap = fast
          ? { hp: 2, atk: isPhys ? 32 : 0, def: 0, spa: isPhys ? 0 : 32, spd: 0, spe: 32 }
          : { hp: 32, atk: isPhys ? 32 : 0, def: 0, spa: isPhys ? 0 : 32, spd: 2, spe: 0 };
        natName = fast ? (isPhys ? 'Jolly' : 'Timid') : (isPhys ? 'Adamant' : 'Modest');
      }
      candStats = spAdvCalcAll(bs, spMap, natName, spEntry.id);
    }
    const candEffSpe = candItemId === 'choicescarf'
      ? Math.floor((candStats.spe || 0) * 1.5)
      : (candStats.spe || calcThreatLv50Speed(bs.spe, 'max+'));
    const attackerInfo = {
      spEntry,
      abId: ab,
      itemId: candItemId,
      realStats: candStats,
      includeModifiers: true
    };
    const targets = [];

    for (const t of coreTargets) {
      if (!t || !t.speciesEntry || t.speciesId === spEntry.id) continue;
      const targetAbId = t.targetAbId || resolveTargetEffectiveAbility(t.speciesEntry, '');
      const targetItemId = normId(t.topItemId || '');
      const useCommanderTarget = Boolean(t.isCommanderThreat && ab !== 'neutralizinggas');
      const effThreatSpe = useCommanderTarget ? (t.commanderThreatSpe || ((t.threatSpe || 0) * 2)) : (t.threatSpe || 0);
      const matchupField = resolveMatchupField(ab, candEffSpe, targetAbId, effThreatSpe, teamContext);
      const matchupCtx = { activeWeathers: matchupField.effectiveWeathers, activeTerrains: matchupField.effectiveTerrains };
      const baseTargetDef = t.targetDef || buildThreatDefenseProfile(t.speciesEntry, { rankedTopAbId: targetAbId, topItemId: targetItemId });
      const targetDef = useCommanderTarget
        ? (t.commanderTargetDef || (baseTargetDef ? { ...baseTargetDef, defStage: 2, isCommanderTarget: true } : null))
        : baseTargetDef;
      const effThreatKit = useCommanderTarget
        ? (Array.isArray(t.commanderThreatKit) && t.commanderThreatKit.length ? t.commanderThreatKit : t.threatKit)
        : t.threatKit;

      let best = null;
      for (const mv of moveList) {
        if (!mv || mv.cat === 'Status') continue;
        if (isMoveBlockedByTargetInMatchup(mv, ab, t.speciesEntry, targetAbId, targetItemId, matchupField, matchupCtx)) continue;
        const mid = normId(mv.id || mv.name);
        const bpInfo = calcMetaPressureMoveBp(mv, ab, matchupCtx);
        if (bpInfo.rawBp <= 0) continue;
        const mult = getMoveEffectiveness(mv, t.types || ['Normal'], ab, matchupCtx);
        if (mult < 2) continue;
        const isPrio = isMetaPressurePriorityMove(mv, ab, matchupCtx);
        if (bpInfo.effBp < (mult >= 4 || isPrio ? 40 : 55)) continue;

        const isBodyPress = mid === 'bodypress';
        const isFoulPlay = mid === 'foulplay';
        const offBase = isFoulPlay ? 105 : (isBodyPress ? bs.def : (mv.cat === 'Physical' ? effAtkBase : bs.spa));
        if (isBodyPress && bs.def < 95) continue;
        if (!isBodyPress && !isFoulPlay) {
          if (offBase < (mult >= 4 ? 70 : 80)) continue;
          if (mv.cat === 'Physical' && effAtkBase < bs.spa - 30 && mult < 4) continue;
          if (mv.cat === 'Special' && bs.spa < effAtkBase - 30 && mult < 4) continue;
        }
        const resType = resolveMoveEffectiveType(mv, ab, matchupCtx);
        const isStab = spTypes.includes(resType);
        const dmgEval = targetDef
          ? evalAttackerMoveDamageVsTarget(attackerInfo, mv, targetDef, matchupField, battleMode, { targetIsCommander: useCommanderTarget })
          : null;
        if (targetDef && !dmgEval) continue;
        const canOhko = dmgEval ? Boolean(dmgEval.canOhko) : false;
        const is2Hko = dmgEval ? Boolean(dmgEval.is2Hko) : true;
        const guaranteed2Hko = dmgEval ? Boolean(dmgEval.guaranteed2Hko) : true;
        const hitsToKo = dmgEval ? (dmgEval.hitsToKo || 2) : 2;
        const ohkoRolls = dmgEval ? (dmgEval.ohkoRolls || 0) : 0;
        const maxPct = dmgEval ? (dmgEval.maxPct || 0) : 0;
        const prioOhkoBonus = (canOhko && isPrio && !(candEffSpe > effThreatSpe)) ? 50000 : 0;
        const powerRank = (canOhko ? 100000 : (is2Hko ? 35000 : 0)) + (guaranteed2Hko ? 8000 : 0) + prioOhkoBonus + (ohkoRolls * 2000) + (maxPct * 10) + (mult * bpInfo.effBp * (isStab ? 1.5 : 1.0) * (offBase / 100));
        if (!best || powerRank > best.powerRank) {
          best = { mv, mult, isStab, isPrio, offBase, powerRank, canOhko, is2Hko, guaranteed2Hko, hitsToKo, ohkoRolls, maxPct };
        }
      }
      if (!best) continue;
      // Exclude weak SE moves that require 3+ hits to KO
      if (!best.is2Hko) continue;

      const tPrimary = new Set(t.types || ['Normal']);
      let maxThreatMult = 0;
      let primaryResists = 0;
      for (const tp of (t.atkTypes || t.types || ['Normal'])) {
        const m = (evalProfile && evalProfile[tp]) ? evalProfile[tp].mult : 1;
        if (m > maxThreatMult) maxThreatMult = m;
        if (m < 1 && tPrimary.has(tp)) primaryResists++;
      }

      const targetMeta = {
        effectiveAbId: targetAbId,
        types: t.types || (t.speciesEntry && t.speciesEntry.types) || ['Normal'],
        topItemId: targetItemId,
        blocksIntimidate: Boolean(t.blocksIntimidate)
      };
      const seedBoost = getActiveSeedBoost(candItemId, new Set(matchupField.effectiveTerrains));
      const defEval = (Array.isArray(effThreatKit) && effThreatKit.length)
        ? evalThreatKitVsDefender(attackerInfo, effThreatKit, targetMeta, matchupField, {
            useIntim: ab === 'intimidate' && !targetMeta.blocksIntimidate,
            seedBoost,
            isDoubles: battleMode === 'doubles'
          })
        : null;

      const survivesClean = defEval ? defEval.survivesClean : (maxThreatMult <= 1);
      const effOhkoRolls = defEval ? defEval.effOhkoRolls : 0;
      const effMaxPct = defEval ? defEval.effMaxPct : 0;
      const any2HkoByTarget = defEval ? Boolean(defEval.any2HkoByTarget) : false;
      const se2HkoByTarget = defEval ? Boolean(defEval.se2HkoByTarget) : false;
      const isFocusSash = candItemId === 'focussash';
      const isSafeCheck = maxThreatMult <= 1 && primaryResists >= 1 && survivesClean && !any2HkoByTarget;
      const isNeutralBulk = maxThreatMult <= 1 && survivesClean && !any2HkoByTarget;
      const outspeeds = candEffSpe > effThreatSpe || best.isPrio;

      let reason = '';
      if (best.canOhko) {
        if (se2HkoByTarget || effOhkoRolls > 0) {
          if (outspeeds) reason = 'outspeedSe';
          else if (survivesClean) reason = 'bulkySe';
        } else if (isSafeCheck) {
          reason = 'checkSe';
        } else if (survivesClean && (maxThreatMult <= 1 || effMaxPct < 85)) {
          reason = 'bulkySe';
        } else if (outspeeds) {
          reason = 'outspeedSe';
        }
      } else {
        // Requires 2 hits (cannot OHKO): must survive target's hit cleanly and win the 2-hit exchange
        if (effOhkoRolls > 0) {
          // Cannot be strong when target threatens an OHKO and we still need 2 hits
        } else if (any2HkoByTarget || se2HkoByTarget) {
          if (outspeeds && best.guaranteed2Hko && survivesClean) reason = 'outspeedSe';
        } else if (isSafeCheck) {
          reason = 'checkSe';
        } else if (isNeutralBulk || (survivesClean && effMaxPct < 55)) {
          reason = 'bulkySe';
        }
      }
      if (!reason) continue;

      targets.push({
        speciesId: t.speciesId,
        speciesEntry: t.speciesEntry,
        simRank: t.simRank || null,
        simThreatScore: t.simThreatScore || 0,
        mult: best.mult,
        move: best.mv,
        isStab: best.isStab,
        canOhko: best.canOhko,
        hitsToKo: best.hitsToKo,
        reason,
        fillsGap: Boolean(t.isUnpressured)
      });
    }

    targets.sort((a, b) =>
      (Number(b.fillsGap) - Number(a.fillsGap)) ||
      (b.simThreatScore - a.simThreatScore) ||
      ((a.simRank || 99) - (b.simRank || 99)) ||
      (b.mult - a.mult)
    );
    const gapCount = targets.filter(x => x.fillsGap).length;
    return {
      targets,
      totalCount: targets.length,
      gapCount,
      isMetaStrongCand: targets.length >= slotThreshold
    };
  }

  function calcThreatMatchupForParty(active, sp, atkTypes, speTier, teamContext, threatMeta = null) {
    const threatSpe = calcThreatLv50Speed(sp.bs.spe, speTier);
    const primaryTypes = new Set(sp.types || ['Normal']);
    const targetEffAb = (threatMeta && threatMeta.targetAbId)
      ? normId(threatMeta.targetAbId)
      : resolveTargetEffectiveAbility(sp, '');
    const targetItemId = normId((threatMeta && threatMeta.targetItemId) || '');

    const partyHasGas = active.some(s => s.shownAbilId === 'neutralizinggas');
    const outspeedSlots = active.filter(s => {
      const effSpe = getEffectiveSlotSpeed(s.realStats && s.realStats.spe, s.itemId, s.shownAbilId, { hasNeutralizingGas: partyHasGas });
      return effSpe > threatSpe;
    });
    const speedTieSlots = active.filter(s => {
      const effSpe = getEffectiveSlotSpeed(s.realStats && s.realStats.spe, s.itemId, s.shownAbilId, { hasNeutralizingGas: partyHasGas });
      return effSpe === threatSpe;
    });

    const slotMaxThreatMult = new Map();
    const safeCheckIns = [];
    const weakMembers = [];
    for (const s of active) {
      let maxThreatMult = 0;
      let primaryResists = 0;
      for (const tp of atkTypes) {
        const m = s.defense[tp].mult;
        if (m > maxThreatMult) maxThreatMult = m;
        if (m < 1 && primaryTypes.has(tp)) primaryResists++;
      }
      slotMaxThreatMult.set(s.slotIndex, maxThreatMult);
      // Must take zero SE from threat kit AND resist/immune at least one primary STAB type
      if (maxThreatMult <= 1 && primaryResists >= 1) {
        safeCheckIns.push({ slot: s, maxMult: maxThreatMult, primaryResists });
      } else if (maxThreatMult >= 1.5) {
        weakMembers.push({ slot: s, maxMult: maxThreatMult });
      }
    }

    const seHits = [];
    for (const s of active) {
      let bestMult = 0;
      let bestMv = null;
      let bestRank = -1;
      let bestRawBp = 0;
      let bestEffBp = 0;
      let bestIsStab = false;
      let bestIsPrio = false;
      const slotTypes = (s.activeSp && s.activeSp.types) || ['Normal'];
      const incMod = s.includeModifiers !== false;
      const slotEffSpe = s.itemId === 'choicescarf' ? Math.floor((s.realStats.spe || 0) * 1.5) : (s.realStats.spe || 0);
      const matchupField = resolveMatchupField(incMod ? s.shownAbilId : '', slotEffSpe, targetEffAb, threatSpe, teamContext);
      const matchupCtx = { activeWeathers: matchupField.effectiveWeathers, activeTerrains: matchupField.effectiveTerrains };
      for (const mv of s.moves) {
        if (mv.cat === 'Status') continue;
        if (isMoveBlockedByTargetInMatchup(mv, incMod ? s.shownAbilId : '', sp, targetEffAb, targetItemId, matchupField, matchupCtx)) continue;
        const m = getMoveEffectiveness(mv, sp.types || ['Normal'], s.shownAbilId, matchupCtx, incMod);
        if (m < 2) continue;
        const bpInfo = calcMetaPressureMoveBp(mv, incMod ? s.shownAbilId : '', matchupCtx);
        const effType = resolveMoveEffectiveType(mv, s.shownAbilId, matchupCtx, incMod);
        const isStab = slotTypes.includes(effType);
        const isPrio = isMetaPressurePriorityMove(mv, incMod ? s.shownAbilId : '', matchupCtx);
        const rank = (m * 1000) + (bpInfo.effBp * (isStab ? 1.5 : 1.0)) + (Number(mv.bp) || 0) * 0.01;
        if (rank > bestRank) {
          bestRank = rank;
          bestMult = m;
          bestMv = mv;
          bestRawBp = bpInfo.rawBp;
          bestEffBp = bpInfo.effBp;
          bestIsStab = isStab;
          bestIsPrio = isPrio;
        }
      }
      if (bestMult >= 2) {
        const isMutualWeak = (slotMaxThreatMult.get(s.slotIndex) || 1) >= 2;
        seHits.push({
          slot: s,
          mult: bestMult,
          move: bestMv,
          isMutualWeak,
          rawBp: bestRawBp,
          effBp: bestEffBp,
          isStab: bestIsStab,
          isPriority: bestIsPrio
        });
      }
    }
    seHits.sort((a, b) => (Number(a.isMutualWeak) - Number(b.isMutualWeak)) || (b.mult - a.mult) || (b.effBp - a.effBp));

    const hasMutualOnly = seHits.length > 0 && seHits.every(h => h.isMutualWeak);
    let verdict = 'even';
    let verdictDetail = 'standard';
    if (safeCheckIns.length >= 1 && seHits.length >= 1) {
      verdict = 'favorable';
    } else if (safeCheckIns.length === 0 && seHits.length >= 1 && outspeedSlots.length >= 1) {
      verdict = 'even';
      verdictDetail = hasMutualOnly ? 'mutualSpeed' : 'noSwitchOutspeed';
    } else if (safeCheckIns.length === 0 && (outspeedSlots.length === 0 || seHits.length === 0)) {
      verdict = 'vulnerable';
      verdictDetail = hasMutualOnly ? 'mutualSpeed' : 'exposed';
    }

    return {
      threatSpe,
      outspeedSlots,
      speedTieSlots,
      safeCheckIns,
      weakMembers,
      seHits,
      hasMutualOnly,
      verdict,
      verdictDetail
    };
  }

  function resolveSimMovesList(rawMoves, movesMap) {
    if (!Array.isArray(rawMoves)) return [];
    const out = [];
    for (const entry of rawMoves) {
      const name = typeof entry === 'string' ? entry : (entry && entry.move);
      if (!name) continue;
      const id = normId(name);
      const count = typeof entry === 'object' && entry ? (Number(entry.count) || 0) : 0;
      out.push({
        id,
        name,
        count,
        moveEntry: movesMap[id] || { id, name, type: 'Normal' }
      });
    }
    return out;
  }

  function resolveSimItemsList(rawItems, itemsMap) {
    if (!Array.isArray(rawItems)) return [];
    const out = [];
    for (const entry of rawItems) {
      const name = typeof entry === 'string' ? entry : (entry && entry.item);
      if (!name) continue;
      const id = normId(name);
      const count = typeof entry === 'object' && entry ? (Number(entry.count) || 0) : 0;
      out.push({
        id,
        name,
        count,
        itemEntry: itemsMap[id] || { id, name }
      });
    }
    return out;
  }

  const THREAT_INTIMIDATE_IMMUNE_ABS = new Set([
    'clearbody', 'whitesmoke', 'fullmetalbody', 'hypercutter', 'innerfocus',
    'oblivious', 'owntempo', 'scrappy', 'guarddog', 'defiant', 'competitive'
  ]);

  function synthesizeRankedMoveAttack(threatSp, mid, mv, opts = {}) {
    if (!threatSp || !mid || !mv || mv.cat === 'Status' || SP_ADV_NON_SCALING_MOVES.has(mid)) return null;
    const isDoubles = opts.battleMode === 'doubles';
    const bs = threatSp.bs || { hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe: 80 };
    const spTypes = threatSp.types || ['Normal'];
    const rawAbIds = (Array.isArray(threatSp.ab) ? threatSp.ab : []).map(a => normId(a));
    const isMegaSingleAb = rawAbIds.length === 1;
    const prefAb = normId(opts.topAbId || '');
    const abIds = isMegaSingleAb
      ? rawAbIds
      : ((prefAb && rawAbIds.includes(prefAb)) ? [prefAb] : rawAbIds);
    const hasAb = (aid) => abIds.includes(aid);
    const topItemId = normId(opts.topItemId || '');
    const itemPct = Number(opts.topItemPct || 0);
    const allowItemBoost = Boolean(topItemId && (!itemPct || itemPct >= 20));

    let mtype = mv.type || 'Normal';
    const cat = mv.cat;
    let bp = Number(mv.bp || 0);
    let extra = 1.0;
    let tag = '';
    const usesDef = mid === 'bodypress';
    let isSpread = isDoubles && SP_ADV_SPREAD_MOVES.has(mid);

    if ((mid === 'heavyslam' || mid === 'heatcrash') && bp === 0) bp = 100;
    else if ((mid === 'lowkick' || mid === 'grassknot') && bp === 0) bp = 80;
    else if (mid === 'eruption' || mid === 'waterspout' || mid === 'dragonenergy') bp = 150;
    else if (mid === 'facade' && ORB_STATUS_ITEMS.has(topItemId)) bp = 140;
    else if (mid === 'weatherball') {
      if (hasAb('drought') || hasAb('orichalcumpulse') || hasAb('megasol')) { mtype = 'Fire'; bp = 100; }
      else if (hasAb('drizzle')) { mtype = 'Water'; bp = 100; }
      else if (hasAb('sandstream')) { mtype = 'Rock'; bp = 100; }
      else if (hasAb('snowwarning')) { mtype = 'Ice'; bp = 100; }
      else bp = 50;
    } else if (mid === 'expandingforce' && hasAb('psychicsurge')) {
      bp = 120;
      isSpread = isDoubles;
    } else if (mid === 'dualwingbeat') bp = 80;
    else if (mid === 'dragondarts') bp = isDoubles ? 50 : 100;
    else if (mid === 'tripleaxel') bp = 120;
    else if (mid === 'doubleironbash') bp = 120;
    else if (mid === 'bonemerang') bp = 100;
    else if (mid === 'surgingstrikes') bp = 75;
    else if (['iciclespear', 'rockblast', 'bulletseed', 'scaleshot', 'pinmissile'].includes(mid)) {
      bp = topItemId === 'loadeddice' ? 100 : 75;
    } else if (mid === 'populationbomb') bp = topItemId === 'widelens' ? 180 : 140;
    else if (mid === 'lastrespects') bp = 100;
    if (bp <= 0) return null;

    const isCrit = CRIT_GUARANTEED_MOVES.has(mid);
    const ignoreDefStages = IGNORE_DEF_STAGE_MOVES.has(mid);

    if (hasAb('normalize') && !NORMALIZE_SKIP_MOVES.has(mid)) {
      mtype = 'Normal'; extra *= 1.2; tag = 'normalize';
    } else if (mtype === 'Normal') {
      if (hasAb('pixilate')) { mtype = 'Fairy'; extra *= 1.2; tag = 'pixilate'; }
      else if (hasAb('aerilate')) { mtype = 'Flying'; extra *= 1.2; tag = 'aerilate'; }
      else if (hasAb('refrigerate')) { mtype = 'Ice'; extra *= 1.2; tag = 'refrigerate'; }
      else if (hasAb('galvanize')) { mtype = 'Electric'; extra *= 1.2; tag = 'galvanize'; }
      else if (hasAb('dragonize')) { mtype = 'Dragon'; extra *= 1.2; tag = 'dragonize'; }
    }
    if (hasAb('liquidvoice') && SP_ADV_SOUND_MOVES.has(mid)) { mtype = 'Water'; tag = tag || 'liquidvoice'; }

    const isAdaptStab = spTypes.includes(mtype) && hasAb('adaptability');
    const stab = spTypes.includes(mtype) ? (isAdaptStab ? 2.0 : 1.5) : 1.0;
    if (isAdaptStab && !tag) tag = 'adaptability';

    if ((hasAb('hugepower') || hasAb('purepower')) && cat === 'Physical' && !usesDef) { extra *= 2.0; tag = 'hugepower'; }
    if (hasAb('toxicboost') && topItemId === 'toxicorb' && cat === 'Physical' && !usesDef) { extra *= 2.0; tag = 'toxicboost'; }
    else if (hasAb('guts') && ORB_STATUS_ITEMS.has(topItemId) && cat === 'Physical' && !usesDef) { extra *= 1.5; tag = 'guts'; }
    else if (hasAb('flareboost') && topItemId === 'flameorb' && cat === 'Special') { extra *= 1.5; tag = 'flareboost'; }
    if (topItemId === 'flameorb' && cat === 'Physical' && !hasAb('guts') && mid !== 'facade') extra *= 0.5;
    if (hasAb('slowstart') && cat === 'Physical' && !usesDef) { extra *= 0.5; tag = tag || 'slowstart'; }
    if (hasAb('sheerforce') && SP_ADV_SHEER_FORCE_MOVES.has(mid)) { extra *= 1.3; tag = 'sheerforce'; }
    if (hasAb('toughclaws') && cat === 'Physical' && !SP_ADV_NON_CONTACT_PHYS.has(mid) && !isSpread) { extra *= 1.3; tag = 'toughclaws'; }
    if (hasAb('megalauncher') && SP_ADV_PULSE_MOVES.has(mid)) extra *= 1.5;
    if (hasAb('strongjaw') && SP_ADV_BITING_MOVES.has(mid)) extra *= 1.5;
    if (hasAb('sharpness') && SP_ADV_SLICING_MOVES.has(mid)) extra *= 1.5;
    if (hasAb('technician') && bp <= 60) extra *= 1.5;
    if (hasAb('punkrock') && SP_ADV_SOUND_MOVES.has(mid)) extra *= 1.3;
    if (hasAb('transistor') && mtype === 'Electric') { extra *= 1.3; tag = tag || 'transistor'; }
    if (hasAb('dragonsmaw') && mtype === 'Dragon') { extra *= 1.5; tag = tag || 'dragonsmaw'; }
    if (hasAb('waterbubble') && mtype === 'Water') extra *= 2.0;
    let terrainBoosted = '';
    if ((hasAb('drought') || hasAb('orichalcumpulse') || hasAb('megasol')) && (mtype === 'Fire' || mid === 'hydrosteam')) { extra *= 1.5; tag = tag || 'sun'; }
    if ((hasAb('drought') || hasAb('orichalcumpulse') || hasAb('megasol')) && mtype === 'Water' && mid !== 'hydrosteam') { extra *= 0.5; }
    if (hasAb('orichalcumpulse') && cat === 'Physical' && !usesDef) { extra *= 1.3333; }
    if (hasAb('drizzle') && mtype === 'Water') { extra *= 1.5; tag = tag || 'rain'; }
    if (hasAb('psychicsurge') && mtype === 'Psychic') { extra *= 1.3; tag = tag || 'pterrain'; terrainBoosted = 'psychic'; }
    if ((hasAb('grassysurge') || hasAb('seedsower')) && mtype === 'Grass') { extra *= 1.3; tag = tag || 'gterrain'; terrainBoosted = 'grassy'; }
    if ((hasAb('electricsurge') || hasAb('hadronengine')) && mtype === 'Electric') { extra *= 1.3; tag = tag || 'eterrain'; terrainBoosted = 'electric'; }
    if (hasAb('hadronengine') && cat === 'Special') { extra *= 1.3333; }
    if (mid === 'risingvoltage' && (hasAb('electricsurge') || hasAb('hadronengine'))) { bp = 140; }

    let atkStage = Number(opts.commanderStage || 0);
    if (hasAb('specialorder') && cat === 'Special') {
      atkStage += 1;
      if (!tag) tag = 'specialorder';
    }
    if (opts.commanderStage > 0) {
      tag = 'commander';
    }

    if (allowItemBoost) {
      if (topItemId === 'lifeorb') {
        extra *= 1.3;
        if (tag === 'sun') tag = 'sunItem';
        else if (tag === 'rain') tag = 'rainItem';
        else if (!tag) tag = 'lifeorb';
      } else if (topItemId === 'choiceband' && cat === 'Physical' && !usesDef) {
        extra *= 1.5;
        if (!tag) tag = 'choiceband';
      } else if (topItemId === 'choicespecs' && cat === 'Special') {
        extra *= 1.5;
        if (!tag) tag = 'choicespecs';
      } else if (SP_ADV_TYPE_BOOST_ITEMS[topItemId] === mtype) {
        extra *= 1.2;
        if (tag === 'sun') tag = 'sunCharcoal';
        else if (tag === 'gterrain') tag = 'gterrainSeed';
        else if (tag === 'rain') tag = 'rainItem';
        else if (!tag) tag = 'typeboost';
      } else if (topItemId === 'muscleband' && cat === 'Physical') {
        extra *= 1.1;
      } else if (topItemId === 'wiseglasses' && cat === 'Special') {
        extra *= 1.1;
      } else if (topItemId === 'punchingglove' && SP_ADV_PUNCH_MOVES.has(mid)) {
        extra *= 1.1;
      }
    }

    const statKey = usesDef ? 'def' : (cat === 'Physical' ? 'atk' : 'spa');
    const baseOff = Number(bs[statKey] || 80);
    let spOff = 32;
    let natMult = (opts.speTier === 'max+' || opts.speTier === 'scarf') ? 1.0 : 1.1;
    let atkSpreadTag = `${statKey === 'def' ? 'B' : (statKey === 'spa' ? 'C' : 'A')}32${natMult > 1 ? '+' : ''}`;
    if (Array.isArray(opts.rankedTopSp) && opts.rankedTopSp.length >= 6) {
      const spIdx = statKey === 'atk' ? 1 : (statKey === 'def' ? 2 : 3);
      spOff = Number(opts.rankedTopSp[spIdx] || 0);
      const natName = opts.rankedTopNature || 'Hardy';
      const natInfo = (typeof SP_ADV_NATURES !== 'undefined' && SP_ADV_NATURES[natName]) || { plus: null, minus: null };
      natMult = natInfo.plus === statKey ? 1.1 : (natInfo.minus === statKey ? 0.9 : 1.0);
      atkSpreadTag = formatCompactAtkSpreadTag(statKey, spOff, natName);
    }
    const offStat = Math.floor((baseOff + spOff + 20) * natMult);
    return {
      moveId: mid,
      moveEntry: mv,
      cat,
      type: mtype,
      bp,
      spread: isSpread,
      stab,
      extra,
      atkStage,
      isCrit,
      ignoreDefStages,
      usesDef,
      contact: cat === 'Physical' && !SP_ADV_NON_CONTACT_PHYS.has(mid) && !isSpread,
      baseOff,
      spOff,
      nat: natMult,
      offStat,
      atkSpreadTag,
      tag,
      terrainBoosted
    };
  }

  function buildThreatAttackKit(threatSp, threatInfo, battleMode, movesMap, kitOpts = {}) {
    const isDoubles = battleMode === 'doubles';
    const bs = (threatSp && threatSp.bs) || { hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe: 80 };
    const spTypes = (threatSp && threatSp.types) || ['Normal'];
    const topItemId = (threatInfo && Array.isArray(threatInfo.simTopItems) && threatInfo.simTopItems[0])
      ? normId(threatInfo.simTopItems[0].id || threatInfo.simTopItems[0].name)
      : '';
    const simMoves = (threatInfo && Array.isArray(threatInfo.simTopMoves)) ? threatInfo.simTopMoves : [];
    const useRankedSpread = Boolean(threatInfo && Array.isArray(threatInfo.rankedTopSp) && threatInfo.rankedTopSp.length >= 6);
    const commanderStage = Number(kitOpts && kitOpts.commanderStage) || 0;
    const kit = [];
    const seenMoveIds = new Set();

    // 1. When official ranked topMoves & SP spread are active, synthesize directly from live ranked data first
    if (useRankedSpread && simMoves.length) {
      for (const tm of simMoves) {
        const mid = normId(tm && (tm.id || tm.name));
        if (!mid || seenMoveIds.has(mid)) continue;
        const mv = movesMap[mid];
        const entry = synthesizeRankedMoveAttack(threatSp, mid, mv, {
          battleMode,
          topItemId,
          topItemPct: threatInfo.rankedTopItemPct || 0,
          topAbId: threatInfo.rankedTopAbId || '',
          speTier: threatInfo.speTier,
          rankedTopSp: threatInfo.rankedTopSp,
          rankedTopNature: threatInfo.rankedTopNature,
          commanderStage
        });
        if (!entry) continue;
        seenMoveIds.add(mid);
        kit.push(entry);
        if (kit.length >= 4) break;
      }
    }

    // 2. Curated SP_ADV_ATTACK_BENCHMARKS entries (used when non-ranked, or as fallback if ranked kit is empty)
    if (!useRankedSpread || !kit.length) {
      for (const b of SP_ADV_ATTACK_BENCHMARKS) {
        if (b.speciesId === threatSp.id && !seenMoveIds.has(b.moveId)) {
          if (commanderStage === 0 && b.atkStage && b.tag === 'commander') continue;
          seenMoveIds.add(b.moveId);
          const mvEntry = movesMap[b.moveId] || { id: b.moveId, name: b.moveId, type: b.type };
          const statK = b.cat === 'Physical' ? 'atk' : 'spa';
          let spOff = b.spOff;
          let nat = b.nat;
          let atkSpreadTag = `${statK === 'spa' ? 'C' : 'A'}${spOff}${nat > 1 ? '+' : ''}`;
          if (useRankedSpread) {
            const spIdx = statK === 'atk' ? 1 : 3;
            spOff = Number(threatInfo.rankedTopSp[spIdx] || 0);
            const natName = threatInfo.rankedTopNature || 'Hardy';
            const natInfo = SP_ADV_NATURES[natName] || { plus: null, minus: null };
            nat = natInfo.plus === statK ? 1.1 : (natInfo.minus === statK ? 0.9 : 1.0);
            atkSpreadTag = formatCompactAtkSpreadTag(statK, spOff, natName);
          }
          kit.push({
            moveId: b.moveId,
            moveEntry: mvEntry,
            cat: b.cat,
            type: b.type,
            bp: b.bp,
            spread: Boolean(isDoubles && b.spread),
            stab: b.stab,
            extra: b.extra,
            atkStage: commanderStage || Number(b.atkStage || 0),
            isCrit: Boolean(b.isCrit || CRIT_GUARANTEED_MOVES.has(b.moveId)),
            ignoreDefStages: Boolean(b.ignoreDefStages || IGNORE_DEF_STAGE_MOVES.has(b.moveId)),
            contact: Boolean(b.contact),
            offStat: Math.floor((b.baseOff + spOff + 20) * nat),
            atkSpreadTag,
            tag: commanderStage > 0 ? 'commander' : (b.tag || '')
          });
        }
      }
    }

    // 3. Synthesize remaining Lv.50 moves from simulation topMoves (for non-ranked sources)
    if (!useRankedSpread && kit.length < 4) {
      for (const tm of simMoves) {
        const mid = normId(tm && (tm.id || tm.name));
        if (!mid || seenMoveIds.has(mid)) continue;
        const mv = movesMap[mid];
        const entry = synthesizeRankedMoveAttack(threatSp, mid, mv, {
          battleMode,
          topItemId,
          speTier: threatInfo && threatInfo.speTier,
          commanderStage
        });
        if (!entry) continue;
        seenMoveIds.add(mid);
        kit.push(entry);
        if (kit.length >= 4) break;
      }
    }

    // 4. Fallback synthetic STAB moves if neither benchmarks nor simTopMoves exist
    if (!kit.length) {
      const isPhys = (bs.atk || 0) >= (bs.spa || 0);
      const statK = isPhys ? 'atk' : 'spa';
      const baseOff = isPhys ? (bs.atk || 80) : (bs.spa || 80);
      const natMult = (threatInfo && (threatInfo.speTier === 'max+' || threatInfo.speTier === 'scarf')) ? 1.0 : 1.1;
      let spOff = 32;
      let nat = natMult;
      let atkSpreadTag = `${isPhys ? 'A' : 'C'}32${nat > 1 ? '+' : ''}`;
      if (useRankedSpread) {
        spOff = Number(threatInfo.rankedTopSp[isPhys ? 1 : 3] || 0);
        const natName = threatInfo.rankedTopNature || 'Hardy';
        const natInfo = SP_ADV_NATURES[natName] || { plus: null, minus: null };
        nat = natInfo.plus === statK ? 1.1 : (natInfo.minus === statK ? 0.9 : 1.0);
        atkSpreadTag = formatCompactAtkSpreadTag(statK, spOff, natName);
      }
      const offStat = Math.floor((baseOff + spOff + 20) * nat);
      for (const tp of spTypes.slice(0, 2)) {
        kit.push({
          moveId: `stab_${tp.toLowerCase()}`,
          moveEntry: { id: `stab_${tp.toLowerCase()}`, name: `${tp} STAB`, ko: `${tp} 자속기`, ja: `${tp}一致技`, type: tp },
          cat: isPhys ? 'Physical' : 'Special',
          type: tp,
          bp: 90,
          spread: false,
          stab: 1.5,
          extra: 1.0,
          atkStage: commanderStage,
          contact: isPhys,
          offStat,
          atkSpreadTag,
          tag: commanderStage > 0 ? 'commander' : ''
        });
      }
    }
    return kit;
  }

  function evalThreatDamageAgainstParty(active, threatSp, threatInfo, battleMode, teamContext, movesMap, evalOpts = {}) {
    if (!active || !active.length || !threatSp) return null;
    const isDoubles = battleMode === 'doubles';
    const threatCommanderStage = Number(evalOpts && evalOpts.commanderStage) || 0;
    const kit = buildThreatAttackKit(threatSp, threatInfo, battleMode, movesMap, { commanderStage: threatCommanderStage });
    if (!kit.length) return null;

    const abIds = (threatSp.ab || []).map(a => normId(a));
    const blocksIntimidate = abIds.length > 0 && abIds.every(a => THREAT_INTIMIDATE_IMMUNE_ABS.has(a));
    const partyHasIntimidate = !blocksIntimidate && active.some(s => s.shownAbilId === 'intimidate');
    const partyHasNeutralizingGas = active.some(s => s.shownAbilId === 'neutralizinggas');
    const partyCommanderInfo = detectPartyCommanderInfo(active, battleMode);
    const targetEffAb = resolveTargetEffectiveAbility(threatSp, (threatInfo && threatInfo.rankedTopAbId) || '');
    const targetTopItemId = (threatInfo && Array.isArray(threatInfo.simTopItems) && threatInfo.simTopItems[0])
      ? normId(threatInfo.simTopItems[0].id || threatInfo.simTopItems[0].name)
      : '';
    const baseThreatSpe = calcThreatLv50Speed((threatSp.bs && threatSp.bs.spe) || 50, (threatInfo && threatInfo.speTier) || 'max+');
    const threatSpe = threatCommanderStage > 0 ? Math.floor(baseThreatSpe * ((2 + threatCommanderStage) / 2)) : baseThreatSpe;
    const targetMeta = {
      effectiveAbId: targetEffAb,
      types: threatSp.types || ['Normal'],
      topItemId: targetTopItemId,
      blocksIntimidate
    };

    const baseActiveTerrains = collectActiveTeamTerrains(active);
    const enrichedTeamCtx = {
      activeWeathers: (teamContext && Array.isArray(teamContext.activeWeathers)) ? teamContext.activeWeathers : [],
      activeTerrains: [...baseActiveTerrains]
    };

    const pickWorst = (list) => {
      let best = null;
      for (const r of list) {
        if (!r) continue;
        if (!best || r.ohkoRolls > best.ohkoRolls || (r.ohkoRolls === best.ohkoRolls && r.maxPct > best.maxPct)) {
          best = r;
        }
      }
      return best;
    };

    const slotResults = [];
    for (const s of active) {
      const slotEffSpe = getEffectiveSlotSpeed(s.realStats && s.realStats.spe, s.itemId, s.shownAbilId, { hasNeutralizingGas: partyHasNeutralizingGas });
      const matchupField = resolveMatchupField(s.shownAbilId || '', slotEffSpe, targetEffAb, threatSpe, enrichedTeamCtx);
      const slotTerrains = new Set(matchupField.effectiveTerrains);
      const seedBoost = getActiveSeedBoost(s.itemId, slotTerrains);
      const isAllyCommanderDozo = Boolean(partyCommanderInfo && partyCommanderInfo.dondozoSlotIndex === s.slotIndex);
      const defInfo = {
        spEntry: s.activeSp,
        abId: s.shownAbilId || '',
        itemId: s.itemId || '',
        realStats: s.realStats || {}
      };
      const evalSlotKit = (useIntim, seed, commanderBoost = false) => kit
        .map(atk => evalThreatMoveVsDefender(defInfo, atk, targetMeta, matchupField, { useIntim, seedBoost: seed, commanderBoost, isDoubles }))
        .filter(Boolean);

      const rawHits = evalSlotKit(false, null, false);
      const worstRaw = pickWorst(rawHits);
      const worstSeRaw = pickWorst(rawHits.filter(r => r.rawTypeMult >= 2));
      const intimHits = partyHasIntimidate ? evalSlotKit(true, null, false) : [];
      const worstIntim = partyHasIntimidate ? pickWorst(intimHits) : null;
      const worstSeIntim = partyHasIntimidate ? pickWorst(intimHits.filter(r => r.rawTypeMult >= 2)) : null;
      const seedHits = seedBoost ? evalSlotKit(false, seedBoost, false) : [];
      const worstSeed = seedBoost ? pickWorst(seedHits) : null;
      const worstSeSeed = seedBoost ? pickWorst(seedHits.filter(r => r.rawTypeMult >= 2)) : null;
      const seedIntimHits = (seedBoost && partyHasIntimidate) ? evalSlotKit(true, seedBoost, false) : [];
      const worstSeedIntim = (seedBoost && partyHasIntimidate) ? pickWorst(seedIntimHits) : null;
      const worstSeSeedIntim = (seedBoost && partyHasIntimidate) ? pickWorst(seedIntimHits.filter(r => r.rawTypeMult >= 2)) : null;
      const cmdHits = isAllyCommanderDozo ? evalSlotKit(false, null, true) : [];
      const worstCommander = isAllyCommanderDozo ? pickWorst(cmdHits) : null;
      const worstSeCommander = isAllyCommanderDozo ? pickWorst(cmdHits.filter(r => r.rawTypeMult >= 2)) : null;

      const isFocusSash = s.itemId === 'focussash';
      const isSelfIntimidate = s.shownAbilId === 'intimidate';
      const rawOhko = worstRaw ? worstRaw.ohkoRolls : 0;
      const intimOhko = worstIntim ? worstIntim.ohkoRolls : rawOhko;
      const seedOhko = worstSeed ? worstSeed.ohkoRolls : rawOhko;
      const seedIntimOhko = worstSeedIntim ? worstSeedIntim.ohkoRolls : Math.min(intimOhko, seedOhko);
      const cmdOhko = worstCommander ? worstCommander.ohkoRolls : rawOhko;
      const intimFlipsSurvival = Boolean(
        partyHasIntimidate && worstRaw && worstIntim && rawOhko > 0 && intimOhko === 0
      );
      const intimReducesDmg = Boolean(
        partyHasIntimidate && worstRaw && worstIntim && worstIntim.maxPct < worstRaw.maxPct - 0.5
      );
      const seedFlipsSurvival = Boolean(
        seedBoost && worstRaw && worstSeed && rawOhko > 0 && seedOhko === 0
      );
      const seedReducesDmg = Boolean(
        seedBoost && worstRaw && worstSeed && worstSeed.maxPct < worstRaw.maxPct - 0.5
      );
      const seedIntimFlipsSurvival = Boolean(
        seedBoost && partyHasIntimidate && worstRaw && worstSeedIntim && rawOhko > 0 && !intimFlipsSurvival && !seedFlipsSurvival && seedIntimOhko === 0
      );
      const commanderFlipsSurvival = Boolean(
        isAllyCommanderDozo && worstRaw && worstCommander && rawOhko > 0 && cmdOhko === 0
      );
      const commanderReducesDmg = Boolean(
        isAllyCommanderDozo && worstRaw && worstCommander && worstCommander.maxPct < worstRaw.maxPct - 0.5
      );
      let status = 'safeSurvive';
      if (!worstRaw) status = 'immune';
      else if (rawOhko === 16) status = 'ohko';
      else if (rawOhko >= 1) status = 'rollOhko';
      else if (worstRaw.maxPct >= 75) status = 'closeSurvive';

      slotResults.push({
        slot: s,
        slotIndex: s.slotIndex,
        speciesEntry: s.activeSp,
        isFocusSash,
        isSelfIntimidate,
        seedBoost,
        isAllyCommanderDozo,
        worstRaw,
        worstIntim,
        worstSeed,
        worstSeedIntim,
        worstCommander,
        worstSeRaw,
        worstSeIntim,
        worstSeSeed,
        worstSeSeedIntim,
        worstSeCommander,
        intimFlipsSurvival,
        intimReducesDmg,
        seedFlipsSurvival,
        seedReducesDmg,
        seedIntimFlipsSurvival,
        commanderFlipsSurvival,
        commanderReducesDmg,
        status
      });
    }

    const ohkoSlots = slotResults
      .filter(x => x.status === 'ohko')
      .sort((a, b) => (b.worstRaw.maxPct - a.worstRaw.maxPct));
    const rollOhkoSlots = slotResults
      .filter(x => x.status === 'rollOhko')
      .sort((a, b) => (b.worstRaw.ohkoRolls - a.worstRaw.ohkoRolls) || (b.worstRaw.maxPct - a.worstRaw.maxPct));
    const intimSavedSlots = slotResults
      .filter(x => x.intimFlipsSurvival)
      .sort((a, b) => (a.worstIntim.maxPct - b.worstIntim.maxPct));
    const seedSavedSlots = slotResults
      .filter(x => x.seedFlipsSurvival)
      .sort((a, b) => (a.worstSeed.maxPct - b.worstSeed.maxPct));
    const commanderSavedSlots = slotResults
      .filter(x => x.commanderFlipsSurvival)
      .sort((a, b) => (a.worstCommander.maxPct - b.worstCommander.maxPct));
    const surviveSlots = slotResults
      .filter(x => x.status === 'closeSurvive' || x.status === 'safeSurvive' || x.status === 'immune')
      .sort((a, b) => ((a.worstRaw ? a.worstRaw.maxPct : 0) - (b.worstRaw ? b.worstRaw.maxPct : 0)));

    return {
      kitMoves: kit,
      partyHasIntimidate,
      blocksIntimidate,
      threatCommanderStage,
      slotResults,
      ohkoSlots,
      rollOhkoSlots,
      intimSavedSlots,
      seedSavedSlots,
      commanderSavedSlots,
      surviveSlots
    };
  }

  function evaluateMetaThreats(resolvedSlots, threatConfigs, mode = 'doubles', simStats = null, metaOpts = {}) {
    const battleMode = normalizeBattleMode(mode);
    const metaSource = (metaOpts && metaOpts.metaSource) || 'ranked';
    const dex = getDex();
    const movesMap = getMoves();
    const itemsMap = getItems();
    const sim = simStats || getCachedSimMetaStats();
    const simActive = isSimStatsActiveForMode(battleMode, sim);
    const rankedData = metaSource !== 'sim' ? getCachedLiveRankedMeta() : null;
    const rankedList = rankedData ? (battleMode === 'singles' ? rankedData.singles : rankedData.doubles) : null;
    const rankedMap = new Map(Array.isArray(rankedList) ? rankedList.map(x => [x.speciesId, x]) : []);
    const rankedActive = rankedMap.size > 0;
    const active = resolvedSlots.filter(s => !s.empty);
    const teamContext = detectTeamContext(resolvedSlots);
    const list = Array.isArray(threatConfigs) && threatConfigs.length
      ? threatConfigs
      : getMetaThreatsPreset(battleMode, { simStats: sim, metaSource });

    const rows = [];
    const seenSpecies = new Set();
    for (const cfg of list) {
      const sp = dex[cfg.speciesId];
      if (!sp || seenSpecies.has(sp.id)) continue;
      seenSpecies.add(sp.id);

      const rankedEntry = rankedActive ? (rankedMap.get(sp.id) || null) : null;
      const isFromRanked = Boolean(cfg.fromRanked || (rankedActive && rankedEntry && metaSource !== 'sim'));
      const threatRankedProf = (metaSource !== 'sim' && rankedActive) ? getRankedProfileForSpecies(sp.id, battleMode) : null;
      const simStat = simActive ? getSimSpeciesStat(sp.id, sim) : null;
      const simPreset = (simActive && sim.threatRankMapDoubles) ? sim.threatRankMapDoubles.get(sp.id) : null;
      const rankedProfAtkTypes = (!rankedEntry && threatRankedProf) ? deriveRankedAtkTypesForSpecies(sp, threatRankedProf, movesMap) : [];
      const atkTypes = (Array.isArray(cfg.atkTypes) && cfg.atkTypes.length)
        ? cfg.atkTypes
        : ((isFromRanked && rankedEntry && Array.isArray(rankedEntry.atkTypes) && rankedEntry.atkTypes.length)
          ? rankedEntry.atkTypes
          : (rankedProfAtkTypes.length
            ? rankedProfAtkTypes
            : ((simPreset && simPreset.atkTypes && simPreset.atkTypes.length)
              ? simPreset.atkTypes
              : ((simStat && simStat.atkTypes && simStat.atkTypes.length) ? simStat.atkTypes : (sp.types || ['Normal'])))));

      const resolvedTopSp = (isFromRanked ? (cfg.rankedTopSp || (rankedEntry && rankedEntry.topSp) || null) : null)
        || (threatRankedProf && threatRankedProf.topSp)
        || null;
      const resolvedTopNatures = (threatRankedProf && Array.isArray(threatRankedProf.topNatures)) ? threatRankedProf.topNatures : [];
      const resolvedTopNature = (isFromRanked ? (cfg.rankedTopNature || (rankedEntry && rankedEntry.topNature) || '') : '')
        || (resolvedTopNatures[0] && resolvedTopNatures[0].nature)
        || '';
      const resolvedTopNaturePct = (resolvedTopNatures[0] && resolvedTopNatures[0].pct) || 0;
      const resolvedTopItemPct = (isFromRanked ? (cfg.rankedTopItemPct || (rankedEntry && rankedEntry.topItemPct) || 0) : 0)
        || (threatRankedProf && threatRankedProf.topItemPct)
        || 0;
      const resolvedTopAbId = (isFromRanked ? (cfg.topAbId || (rankedEntry && rankedEntry.topAbId) || '') : '')
        || (threatRankedProf && threatRankedProf.topAbilities && threatRankedProf.topAbilities[0] && threatRankedProf.topAbilities[0].abilityId)
        || '';

      const speTier = cfg.speTier
        || (isFromRanked && rankedEntry && rankedEntry.speTier)
        || (threatRankedProf && (resolvedTopNature || resolvedTopSp || threatRankedProf.topItemId)
          ? inferRankedSpeTier(threatRankedProf.topItemId || '', resolvedTopNature, resolvedTopSp)
          : '')
        || (simPreset && simPreset.speTier)
        || (simStat && simStat.speTier)
        || 'max+';

      const rankedMovesRaw = isFromRanked
        ? ((Array.isArray(cfg.topMoves) && cfg.topMoves.length) ? cfg.topMoves : (rankedEntry && rankedEntry.topMoves))
        : (threatRankedProf && Array.isArray(threatRankedProf.topMoves) && threatRankedProf.topMoves.length
          ? threatRankedProf.topMoves.slice(0, 4).map(m => m.moveId)
          : null);
      const rankedItemsRaw = isFromRanked
        ? ((Array.isArray(cfg.topItems) && cfg.topItems.length) ? cfg.topItems : (rankedEntry && rankedEntry.topItems))
        : (threatRankedProf && Array.isArray(threatRankedProf.topItems) && threatRankedProf.topItems.length
          ? threatRankedProf.topItems
          : null);
      const resolvedEffAbId = resolveTargetEffectiveAbility(sp, resolvedTopAbId);
      const resolvedTopItemId = (Array.isArray(rankedItemsRaw) && rankedItemsRaw[0])
        ? normId(rankedItemsRaw[0])
        : ((simStat && Array.isArray(simStat.topItems) && simStat.topItems[0])
          ? normId(typeof simStat.topItems[0] === 'string' ? simStat.topItems[0] : simStat.topItems[0].item)
          : '');
      const evalRes = calcThreatMatchupForParty(active, sp, atkTypes, speTier, teamContext, {
        targetAbId: resolvedEffAbId,
        targetItemId: resolvedTopItemId
      });
      const rankedPartnersRaw = isFromRanked
        ? ((Array.isArray(cfg.topPartners) && cfg.topPartners.length) ? cfg.topPartners : (rankedEntry && rankedEntry.topPartners))
        : null;

      const simTopMoves = (Array.isArray(rankedMovesRaw) && rankedMovesRaw.length)
        ? resolveSimMovesList(rankedMovesRaw.slice(0, 4), movesMap)
        : (simStat
          ? resolveSimMovesList(simStat.topMoves.slice(0, 4), movesMap)
          : (simPreset ? resolveSimMovesList((simPreset.topMoves || []).slice(0, 4), movesMap) : []));
      const simTopItems = (Array.isArray(rankedItemsRaw) && rankedItemsRaw.length)
        ? resolveSimItemsList(rankedItemsRaw.slice(0, 5), itemsMap).map((im, idx) => ({
            ...im,
            rank: idx + 1,
            pct: (idx === 0 && resolvedTopItemPct > 0) ? resolvedTopItemPct : null,
            fromRanked: true
          }))
        : (simStat
          ? resolveSimItemsList(simStat.topItems.slice(0, 4), itemsMap).map((im, idx) => ({ ...im, rank: idx + 1 }))
          : (simPreset ? resolveSimItemsList((simPreset.topItems || []).slice(0, 4), itemsMap).map((im, idx) => ({ ...im, rank: idx + 1 })) : []));
      const simTopPartners = (Array.isArray(rankedPartnersRaw) && rankedPartnersRaw.length)
        ? (() => {
            const seenP = new Set();
            const outP = [];
            for (const pid of rankedPartnersRaw) {
              const rawNid = normId(pid);
              const nid = (rawNid && dex[rawNid]) ? getCanonicalMateKey(dex[rawNid], dex) : rawNid;
              if (!nid || !dex[nid] || seenP.has(nid)) continue;
              seenP.add(nid);
              outP.push({
                rank: outP.length + 1,
                speciesId: nid,
                speciesEntry: dex[nid],
                games: 0,
                winratePct: 0,
                fromRanked: true
              });
              if (outP.length >= LIVE_RANKED_PARTNER_LIMIT) break;
            }
            return outP;
          })()
        : (isFromRanked || (metaSource !== 'sim' && rankedActive)
          ? getRankedPartnersForSpecies(sp.id, battleMode, LIVE_RANKED_PARTNER_LIMIT)
          : ((simStat && Array.isArray(simStat.topPartners))
            ? simStat.topPartners.slice(0, LIVE_RANKED_PARTNER_LIMIT)
                .map((p, pIdx) => ({
                  rank: pIdx + 1,
                  speciesId: normId(p.speciesId),
                  speciesEntry: dex[normId(p.speciesId)] || null,
                  games: Number(p.games) || 0,
                  winratePct: Number(p.winratePct) || 0
                }))
                .filter(p => p.speciesEntry)
            : []));

      const partyDamage = evalThreatDamageAgainstParty(
        active,
        sp,
        {
          speTier,
          simTopMoves,
          simTopItems,
          fromRanked: isFromRanked,
          rankedTopSp: resolvedTopSp,
          rankedTopNature: resolvedTopNature,
          rankedTopItemPct: resolvedTopItemPct,
          rankedTopAbId: resolvedTopAbId
        },
        battleMode,
        teamContext,
        movesMap
      );

      // Build target defense profile & (for Doubles Dondozo) Commander (+2 / 2x Spe / 1.0x foe-only spread) scenario first
      const partyHasNeutralizingGas = active.some(s => s.shownAbilId === 'neutralizinggas');
      const targetDef = buildThreatDefenseProfile(sp, {
        rankedTopSp: resolvedTopSp,
        rankedTopNature: resolvedTopNature,
        topItemId: resolvedTopItemId,
        rankedTopItemPct: resolvedTopItemPct,
        rankedTopAbId: resolvedEffAbId
      });

      const pickEffectiveSlotDmg = (sr, useSe = false) => {
        if (!sr) return null;
        if (useSe) {
          if (sr.isSelfIntimidate && sr.seedBoost && sr.worstSeSeedIntim) return sr.worstSeSeedIntim;
          if (sr.isSelfIntimidate && sr.worstSeIntim) return sr.worstSeIntim;
          if (sr.seedBoost && sr.worstSeSeed) return sr.worstSeSeed;
          return sr.worstSeRaw || null;
        }
        if (sr.isSelfIntimidate && sr.seedBoost && sr.worstSeedIntim) return sr.worstSeedIntim;
        if (sr.isSelfIntimidate && sr.worstIntim) return sr.worstIntim;
        if (sr.seedBoost && sr.worstSeed) return sr.worstSeed;
        return sr.worstRaw || null;
      };

      let commanderScenario = null;
      if (battleMode === 'doubles' && sp.id === 'dondozo') {
        const cmdThreatSpe = (evalRes.threatSpe || 0) * 2;
        const cmdOutspeedSlots = active.filter(s => getEffectiveSlotSpeed(s.realStats && s.realStats.spe, s.itemId, s.shownAbilId, { hasNeutralizingGas: partyHasNeutralizingGas }) > cmdThreatSpe);
        const cmdPartyDamage = evalThreatDamageAgainstParty(
          active,
          sp,
          {
            speTier,
            simTopMoves,
            simTopItems,
            fromRanked: isFromRanked,
            rankedTopSp: resolvedTopSp,
            rankedTopNature: resolvedTopNature,
            rankedTopItemPct: resolvedTopItemPct,
            rankedTopAbId: resolvedTopAbId
          },
          battleMode,
          teamContext,
          movesMap,
          { commanderStage: 2 }
        );
        const cmdTargetDef = targetDef ? { ...targetDef, defStage: 2, isCommanderTarget: true } : null;
        const cmdStrongHits = [];
        for (const s of active) {
          if (!s || !s.moves || !s.moves.length) continue;
          const incMod = s.includeModifiers !== false;
          const ab = incMod ? normId(s.shownAbilId) : '';
          const slotEffSpe = getEffectiveSlotSpeed(s.realStats && s.realStats.spe, s.itemId, ab, { hasNeutralizingGas: partyHasNeutralizingGas });
          const matchupField = resolveMatchupField(ab, slotEffSpe, resolvedEffAbId, cmdThreatSpe, teamContext);
          const attackerInfo = {
            spEntry: s.activeSp,
            abId: ab,
            itemId: s.itemId || '',
            realStats: s.realStats || {},
            includeModifiers: incMod
          };
          let bestHit = null;
          for (const candMv of s.moves) {
            if (!candMv || candMv.cat === 'Status') continue;
            const dmgEval = cmdTargetDef
              ? evalAttackerMoveDamageVsTarget(attackerInfo, candMv, cmdTargetDef, matchupField, battleMode, { targetIsCommander: true, hasNeutralizingGas: partyHasNeutralizingGas })
              : null;
            if (!dmgEval) continue;
            if (!bestHit || dmgEval.ohkoRolls > bestHit.ohkoRolls || (dmgEval.ohkoRolls === bestHit.ohkoRolls && dmgEval.maxPct > bestHit.maxPct)) {
              bestHit = dmgEval;
            }
          }
          if (bestHit && bestHit.maxPct >= 30) {
            cmdStrongHits.push({
              slot: s,
              slotIndex: s.slotIndex,
              speciesEntry: s.activeSp,
              move: bestHit.mv,
              mult: bestHit.mult,
              minPct: bestHit.minPct,
              maxPct: bestHit.maxPct,
              ohkoRolls: bestHit.ohkoRolls,
              canOhko: bestHit.canOhko,
              is2Hko: Boolean(bestHit.is2Hko),
              guaranteed2Hko: Boolean(bestHit.guaranteed2Hko),
              hitsToKo: bestHit.hitsToKo || 3,
              ignoresBoosts: Boolean(ab === 'unaware' || IGNORE_DEF_STAGE_MOVES.has(bestHit.mid) || CRIT_GUARANTEED_MOVES.has(bestHit.mid)),
              spreadSingle: Boolean(isCommanderSingleTargetSpread(bestHit.mid, SP_ADV_SPREAD_MOVES.has(bestHit.mid)))
            });
          }
        }
        cmdStrongHits.sort((a, b) => (b.ohkoRolls - a.ohkoRolls) || (b.maxPct - a.maxPct));
        commanderScenario = {
          threatSpe: cmdThreatSpe,
          outspeedSlots: cmdOutspeedSlots,
          partyDamage: cmdPartyDamage,
          targetDef: cmdTargetDef,
          bestHits: cmdStrongHits.slice(0, 6)
        };
      }

      // In Doubles, evaluate Dondozo's matchup & strong answers against Commander (+2 / 2x Spe) unless party has Neutralizing Gas
      const useCommanderEval = Boolean(commanderScenario && !partyHasNeutralizingGas);
      const COMMANDER_TECH_MOVES = new Set(['haze', 'clearsmog', 'perishsong', 'gastroacid', 'worryseed', 'entrainment', 'simplebeam']);
      const partyHasCommanderTech = useCommanderEval && active.some(s =>
        s.shownAbilId === 'unaware' || (s.moves || []).some(mv => mv && COMMANDER_TECH_MOVES.has(normId(mv.id || mv.name)))
      );

      const dmgBySlot = new Map(((partyDamage && partyDamage.slotResults) || []).map(x => [x.slotIndex, x]));
      const cmdDmgBySlot = new Map(((commanderScenario && commanderScenario.partyDamage && commanderScenario.partyDamage.slotResults) || []).map(x => [x.slotIndex, x]));
      const effDmgBySlot = useCommanderEval ? cmdDmgBySlot : dmgBySlot;
      const effTargetDef = (useCommanderEval && commanderScenario.targetDef) ? commanderScenario.targetDef : targetDef;
      const effThreatSpe = useCommanderEval ? commanderScenario.threatSpe : (evalRes.threatSpe || 0);
      const effOutspeedList = useCommanderEval ? (commanderScenario.outspeedSlots || []) : evalRes.outspeedSlots;

      const safeCheckSlotSet = new Set(evalRes.safeCheckIns.map(c => c.slot.slotIndex));
      const outspeedSlotSet = new Set(effOutspeedList.map(o => o.slotIndex));

      // Evaluate which active party slots can actively pressure ("강하게 나갈 수 있다") this meta threat
      const strongSlots = [];
      for (const h of evalRes.seHits) {
        const s = h.slot;
        if (!s || !s.moves || !s.moves.length) continue;
        const incMod = s.includeModifiers !== false;
        const ab = incMod ? normId(s.shownAbilId) : '';
        const slotEffSpe = getEffectiveSlotSpeed(s.realStats && s.realStats.spe, s.itemId, ab, { hasNeutralizingGas: partyHasNeutralizingGas });
        const matchupField = resolveMatchupField(ab, slotEffSpe, resolvedEffAbId, effThreatSpe, teamContext);
        const matchupCtx = { activeWeathers: matchupField.effectiveWeathers, activeTerrains: matchupField.effectiveTerrains };
        const slotOffStats = getSlotOffenseRealStats(s);
        const slotSpId = normId(s.activeSp && s.activeSp.id);
        const slotItemId = incMod ? normId(s.itemId || '') : '';
        const attackerInfo = {
          spEntry: s.activeSp,
          abId: ab,
          itemId: s.itemId || '',
          realStats: slotOffStats,
          includeModifiers: incMod
        };

        // Pick the strongest usable, unblocked SE move from this slot against effTargetDef
        let bestMove = null;
        for (const candMv of s.moves) {
          if (!candMv || candMv.cat === 'Status') continue;
          const cmid = normId(candMv.id || candMv.name);
          if (!cmid || META_PRESSURE_CHIP_SKIP.has(cmid) || isUnreliableAttackMove(cmid, ab)) continue;
          if (isMoveBlockedByTargetInMatchup(candMv, ab, sp, resolvedEffAbId, resolvedTopItemId, matchupField, matchupCtx)) continue;
          const m = getMoveEffectiveness(candMv, sp.types || ['Normal'], s.shownAbilId, matchupCtx, incMod);
          if (m < 2) continue;
          const bpInfo = calcMetaPressureMoveBp(candMv, ab, matchupCtx);
          const isPrio = isMetaPressurePriorityMove(candMv, ab, matchupCtx);
          const minBp = (m >= 4 || isPrio) ? 40 : 55;
          if ((bpInfo.effBp || 0) < minBp) continue;

          const isFoulPlay = cmid === 'foulplay';
          const isBodyPress = cmid === 'bodypress';
          const candEffType = resolveMoveEffectiveType(candMv, s.shownAbilId, matchupCtx, incMod);
          let effOffStat = isFoulPlay
            ? Math.max(115, ((sp.bs && sp.bs.atk) || 80) + 40)
            : (isBodyPress
              ? (s.realStats.def || 0)
              : applyStaticOffenseModifiers(
                  candMv.cat === 'Physical' ? (slotOffStats.atk || 0) : (slotOffStats.spa || 0),
                  candMv.cat,
                  ab,
                  slotItemId,
                  slotSpId,
                  { hasNeutralizingGas: partyHasNeutralizingGas }
                ));
          if (!isFoulPlay && !isBodyPress && incMod && ab === 'waterbubble' && candEffType === 'Water') {
            effOffStat = Math.floor(effOffStat * 2.0);
          }
          if (isBodyPress && effOffStat < 110) continue;
          if (!isBodyPress && effOffStat < (m >= 4 ? 85 : 100)) continue;

          const dmgEval = effTargetDef
            ? evalAttackerMoveDamageVsTarget(attackerInfo, candMv, effTargetDef, matchupField, battleMode, { targetIsCommander: useCommanderEval, hasNeutralizingGas: partyHasNeutralizingGas })
            : null;
          if (effTargetDef && !dmgEval) continue;
          const canOhko = dmgEval ? Boolean(dmgEval.canOhko) : false;
          const is2Hko = dmgEval ? Boolean(dmgEval.is2Hko) : true;
          const guaranteed2Hko = dmgEval ? Boolean(dmgEval.guaranteed2Hko) : true;
          const hitsToKo = dmgEval ? (dmgEval.hitsToKo || 2) : 2;
          const ohkoRolls = dmgEval ? (dmgEval.ohkoRolls || 0) : 0;
          const minPct = dmgEval ? (dmgEval.minPct || 0) : 0;
          const maxPct = dmgEval ? (dmgEval.maxPct || 0) : 0;
          const effType = resolveMoveEffectiveType(candMv, s.shownAbilId, matchupCtx, incMod);
          const isStab = ((s.activeSp && s.activeSp.types) || []).includes(effType);
          const prioOhkoBonus = (canOhko && isPrio && !outspeedSlotSet.has(s.slotIndex)) ? 50000 : 0;
          const score = (canOhko ? 100000 : (is2Hko ? 35000 : 0)) + (guaranteed2Hko ? 8000 : 0) + prioOhkoBonus + (ohkoRolls * 2000) + (maxPct * 10) + (m * bpInfo.effBp * (isStab ? 1.5 : 1.0));
          if (!bestMove || score > bestMove.score) {
            bestMove = { mv: candMv, mult: m, isStab, isPrio, effOffStat, canOhko, is2Hko, guaranteed2Hko, hitsToKo, ohkoRolls, minPct, maxPct, score };
          }
        }
        if (!bestMove) continue;
        // Require at least a 2HKO (exclude weak SE hits taking 3+ hits)
        if (!bestMove.is2Hko) continue;

        const sr = effDmgBySlot.get(s.slotIndex) || null;
        const effWorst = pickEffectiveSlotDmg(sr, false);
        const effWorstSe = pickEffectiveSlotDmg(sr, true);
        const any2HkoByTarget = Boolean(effWorst && effWorst.is2Hko);
        const se2HkoByTarget = Boolean(effWorstSe && effWorstSe.is2Hko);

        const effOhkoRolls = effWorst ? (effWorst.ohkoRolls || 0) : 0;
        const effMaxPct = effWorst ? (effWorst.maxPct || 0) : 0;
        const survivesClean = effOhkoRolls === 0;
        const isFocusSash = Boolean(sr && sr.isFocusSash) || s.itemId === 'focussash';
        const isSafeCheck = safeCheckSlotSet.has(s.slotIndex) && survivesClean && !any2HkoByTarget;
        const outspeeds = outspeedSlotSet.has(s.slotIndex) || Boolean(bestMove.isPrio);

        let reason = '';
        if (bestMove.canOhko) {
          if (se2HkoByTarget || effOhkoRolls > 0) {
            if (outspeeds) reason = 'outspeedSe';
            else if (survivesClean) reason = 'bulkySe';
          } else if (isSafeCheck) {
            reason = 'checkSe';
          } else if (survivesClean && (!h.isMutualWeak || effMaxPct < 85)) {
            reason = 'bulkySe';
          } else if (outspeeds) {
            reason = 'outspeedSe';
          }
        } else {
          // Confirmed 2+ hits to KO target: must survive target's hit cleanly and win the 2-hit exchange
          if (effOhkoRolls > 0) {
            // Cannot be strong when target threatens an OHKO and we still need 2 hits
          } else if (any2HkoByTarget || se2HkoByTarget) {
            if (outspeeds && bestMove.guaranteed2Hko && survivesClean) reason = 'outspeedSe';
          } else if (isSafeCheck) {
            reason = 'checkSe';
          } else if (survivesClean && (!h.isMutualWeak || effMaxPct < 55)) {
            reason = 'bulkySe';
          }
        }
        if (!reason) continue;

        strongSlots.push({
          slot: s,
          slotIndex: s.slotIndex,
          speciesEntry: s.activeSp,
          mult: bestMove.mult,
          move: bestMove.mv,
          isStab: Boolean(bestMove.isStab),
          isPriority: Boolean(bestMove.isPrio),
          canOhko: bestMove.canOhko,
          is2Hko: bestMove.is2Hko,
          guaranteed2Hko: bestMove.guaranteed2Hko,
          hitsToKo: bestMove.hitsToKo,
          minPct: bestMove.minPct,
          maxPct: bestMove.maxPct,
          outspeeds,
          survivesClean,
          effMaxPct,
          reason
        });
      }
      const reasonRank = { checkSe: 0, bulkySe: 1, outspeedSe: 2 };
      strongSlots.sort((a, b) =>
        ((reasonRank[a.reason] ?? 9) - (reasonRank[b.reason] ?? 9)) ||
        (Number(b.canOhko) - Number(a.canOhko)) ||
        (b.mult - a.mult) ||
        (Number(b.isStab) - Number(a.isStab)) ||
        (a.effMaxPct - b.effMaxPct)
      );

      // Evaluate party-wide best effective hit (including strong neutral STAB) to check if threat reliably takes 2+ hits
      let hasOhkoAnswer = strongSlots.some(ss => ss.canOhko);
      let has2HkoAnswer = strongSlots.some(ss => ss.is2Hko);
      let hasFast2HkoAnswer = strongSlots.some(ss => ss.is2Hko && ss.outspeeds);
      if (effTargetDef) {
        for (const s of active) {
          if (!s || !s.moves || !s.moves.length) continue;
          const incMod = s.includeModifiers !== false;
          const ab = incMod ? normId(s.shownAbilId) : '';
          const slotEffSpe = getEffectiveSlotSpeed(s.realStats && s.realStats.spe, s.itemId, ab, { hasNeutralizingGas: partyHasNeutralizingGas });
          const matchupField = resolveMatchupField(ab, slotEffSpe, resolvedEffAbId, effThreatSpe, teamContext);
          const attackerInfo = {
            spEntry: s.activeSp,
            abId: ab,
            itemId: s.itemId || '',
            realStats: s.realStats || {},
            includeModifiers: incMod
          };
          const sr = effDmgBySlot.get(s.slotIndex) || null;
          const effWorst = pickEffectiveSlotDmg(sr, false);
          const effOhkoRolls = effWorst ? (effWorst.ohkoRolls || 0) : 0;
          const effIs2Hko = Boolean(effWorst && effWorst.is2Hko);
          const survivesClean = effOhkoRolls === 0;
          const isFocusSash = Boolean(sr && sr.isFocusSash) || s.itemId === 'focussash';
          for (const candMv of s.moves) {
            if (!candMv || candMv.cat === 'Status') continue;
            const dmgEval = evalAttackerMoveDamageVsTarget(attackerInfo, candMv, effTargetDef, matchupField, battleMode, {
              targetIsCommander: useCommanderEval,
              hasNeutralizingGas: partyHasNeutralizingGas
            });
            if (!dmgEval) continue;
            const outspeeds = outspeedSlotSet.has(s.slotIndex) || Boolean(dmgEval.isPrio);
            if (dmgEval.canOhko && (outspeeds || survivesClean || isFocusSash)) {
              hasOhkoAnswer = true;
              has2HkoAnswer = true;
              if (outspeeds) hasFast2HkoAnswer = true;
            } else if (dmgEval.is2Hko) {
              const wins2Hit = (!effIs2Hko && survivesClean) || (outspeeds && dmgEval.guaranteed2Hko && (survivesClean || isFocusSash));
              if (wins2Hit) {
                has2HkoAnswer = true;
                if (outspeeds) hasFast2HkoAnswer = true;
              }
            }
          }
        }
      }

      // Reconcile verdict using Lv.50 16-roll offense/defense exchanges & Doubles Commander scenario
      let adjVerdict = evalRes.verdict;
      let adjVerdictDetail = evalRes.verdictDetail;
      const effPartyDamage = useCommanderEval ? (commanderScenario && commanderScenario.partyDamage) : partyDamage;
      const checkSafeSurvivesOhko = (c) => {
        const sr = effDmgBySlot.get(c.slot.slotIndex);
        const w = pickEffectiveSlotDmg(sr, false);
        return !w || (w.ohkoRolls || 0) < 8;
      };
      const checkSafeSurvives2Hko = (c) => {
        const sr = effDmgBySlot.get(c.slot.slotIndex);
        const w = pickEffectiveSlotDmg(sr, false);
        return !w || ((w.ohkoRolls || 0) === 0 && !w.is2Hko);
      };
      const surviving2HkoChecks = evalRes.safeCheckIns.filter(checkSafeSurvives2Hko);
      const allChecksOhkoBroken = Boolean(effPartyDamage && evalRes.safeCheckIns.length > 0 && evalRes.safeCheckIns.every(c => !checkSafeSurvivesOhko(c)));
      const allChecks2HkoBroken = Boolean(effPartyDamage && evalRes.safeCheckIns.length > 0 && surviving2HkoChecks.length === 0);

      if (adjVerdict === 'favorable' && allChecksOhkoBroken) {
        adjVerdict = (effOutspeedList.length > 0 && (strongSlots.length > 0 || hasOhkoAnswer)) ? 'even' : 'vulnerable';
        adjVerdictDetail = useCommanderEval ? 'commanderRisk' : 'ohkoBreaksCheck';
      } else if (adjVerdict === 'favorable' && !hasOhkoAnswer) {
        // Target takes 2+ hits to KO: cannot remain 'favorable' without reliable 2HKO pressure & switch-in bulk
        if (!has2HkoAnswer || strongSlots.length === 0) {
          if (allChecks2HkoBroken && !hasFast2HkoAnswer) {
            adjVerdict = 'vulnerable';
          } else {
            adjVerdict = 'even';
          }
          adjVerdictDetail = useCommanderEval ? 'commanderRisk' : 'multiHitGrind';
        } else if (allChecks2HkoBroken) {
          adjVerdict = (strongSlots.length > 0 || hasFast2HkoAnswer) ? 'even' : 'vulnerable';
          adjVerdictDetail = useCommanderEval ? 'commanderRisk' : 'twoHitCheckBreak';
        }
      } else if (adjVerdict === 'even' && !has2HkoAnswer && strongSlots.length === 0 && surviving2HkoChecks.length === 0) {
        adjVerdict = 'vulnerable';
        adjVerdictDetail = useCommanderEval ? 'commanderRisk' : 'multiHitGrind';
      }

      // Doubles Dondozo Commander (+2) additional safeguard when party lacks Haze/Clear Smog/Unaware/Neutralizing Gas
      if (useCommanderEval && !partyHasCommanderTech) {
        if (strongSlots.length === 0 && !has2HkoAnswer) {
          adjVerdict = surviving2HkoChecks.length > 0 ? 'even' : 'vulnerable';
          adjVerdictDetail = 'commanderRisk';
        } else if (adjVerdict === 'favorable' && (surviving2HkoChecks.length === 0 || strongSlots.length === 0)) {
          adjVerdict = 'even';
          adjVerdictDetail = 'commanderRisk';
        }
      }

      const resolvedRankedRank = isFromRanked
        ? (cfg.rankedRank || (rankedEntry && rankedEntry.rank) || (threatRankedProf && threatRankedProf.rank) || null)
        : (threatRankedProf && threatRankedProf.rank ? threatRankedProf.rank : null);
      const metaRisk = computeRankedMetaRisk(sp.id, battleMode, {
        speciesEntry: sp,
        profile: threatRankedProf,
        rankOverride: resolvedRankedRank,
        topItemPct: resolvedTopItemPct,
        topNaturePct: resolvedTopNaturePct,
        spPct: (rankedEntry && rankedEntry.spPct) || (threatRankedProf && threatRankedProf.spPct) || 0,
        isExactForm: Boolean(resolvedRankedRank)
      });
      const riskPartyDamage = (useCommanderEval && !partyHasCommanderTech && commanderScenario && commanderScenario.partyDamage)
        ? commanderScenario.partyDamage
        : partyDamage;
      const koThreatCount = (riskPartyDamage && Array.isArray(riskPartyDamage.slotResults))
        ? riskPartyDamage.slotResults.filter(sr => {
            const w = pickEffectiveSlotDmg(sr, false);
            const wSe = pickEffectiveSlotDmg(sr, true);
            return Boolean((w && w.isOhko) || (wSe && wSe.is2Hko));
          }).length
        : null;
      const effectiveSafeCount = (effPartyDamage && evalRes.safeCheckIns.length > 0)
        ? surviving2HkoChecks.length
        : evalRes.safeCheckIns.length;
      const partyRisk = computePartyThreatRisk(metaRisk, {
        activeCount: active.length,
        weakCount: evalRes.weakMembers.length,
        koThreatCount,
        safeCount: effectiveSafeCount,
        strongCount: strongSlots.length,
        outspeedCount: effOutspeedList.length,
        verdict: adjVerdict,
        maxOffense: Math.max(Number(sp.bs.atk) || 0, Number(sp.bs.spa) || 0)
      });

      rows.push({
        speciesId: sp.id,
        speciesEntry: sp,
        atkTypes,
        speTier,
        fromRanked: isFromRanked,
        rankedSeason: isFromRanked ? (cfg.rankedSeason || (rankedData && rankedData.season) || '') : '',
        rankedRank: resolvedRankedRank,
        rankedUrl: isFromRanked ? (cfg.rankedUrl || (rankedEntry && rankedEntry.url) || (threatRankedProf && threatRankedProf.url) || '') : ((threatRankedProf && threatRankedProf.url) || ''),
        rankedTopItemPct: resolvedTopItemPct,
        rankedTopNature: resolvedTopNature,
        rankedTopNaturePct: resolvedTopNaturePct,
        rankedTopNatures: resolvedTopNatures,
        rankedTopSp: resolvedTopSp,
        rankedTopAbId: resolvedTopAbId,
        rankedTopAbPct: (threatRankedProf && threatRankedProf.topAbilities && threatRankedProf.topAbilities[0] && threatRankedProf.topAbilities[0].pct) || 0,
        rankedTopAbilities: (threatRankedProf && threatRankedProf.topAbilities) || [],
        rankedWeight: metaRisk.score,
        metaRisk,
        partyRisk,
        fromSim: false,
        isCustomAdded: Boolean(cfg.isCustomAdded),
        simRank: resolvedRankedRank,
        simThreatScore: metaRisk.score,
        simWinratePct: 0,
        simBringRatePct: 0,
        simKdRatio: 0,
        simAppearances: 0,
        simKos: 0,
        simTopMoves,
        simTopItems,
        simTopPartners,
        simBestForms: [],
        partyDamage,
        commanderScenario,
        strongSlots,
        hasStrongAnswer: strongSlots.length > 0,
        ...evalRes,
        verdict: adjVerdict,
        verdictDetail: adjVerdictDetail
      });
    }

    const cutlines = rows
      .filter(r => r.speTier !== 'min0')
      .map(r => ({ speciesId: r.speciesId, speciesEntry: r.speciesEntry, spe: r.threatSpe, speTier: r.speTier }))
      .sort((a, b) => a.spe - b.spe);

    const rowWeight = (r) => (r.metaRisk && r.metaRisk.score > 0) ? r.metaRisk.score : (r.rankedWeight || 50);
    let totalWeight = 0;
    let coveredWeight = 0;
    let vulnCount = 0;
    let evenCount = 0;
    let favCount = 0;
    for (const r of rows) {
      const w = rowWeight(r);
      totalWeight += w;
      if (r.verdict === 'favorable') {
        favCount++;
        coveredWeight += w;
      } else if (r.verdict === 'even') {
        evenCount++;
        coveredWeight += w * 0.55;
      } else {
        vulnCount++;
      }
    }
    const weightedCoveragePct = totalWeight > 0 ? Math.round((coveredWeight / totalWeight) * 100) : 100;
    const topExposed = rows
      .filter(r => r.verdict !== 'favorable')
      .sort((a, b) => {
        const vRank = { vulnerable: 0, even: 1, favorable: 2 };
        return ((vRank[a.verdict] ?? 2) - (vRank[b.verdict] ?? 2))
          || (rowWeight(b) - rowWeight(a))
          || ((a.rankedRank || a.simRank || 99) - (b.rankedRank || b.simRank || 99));
      })
      .slice(0, 5);

    // Aggregate party-wide Meta Offense Pressure ("메타 포켓몬에 강하게 나갈 수 있는 포켓몬")
    const nonCustomRows = rows.filter(r => !r.isCustomAdded);
    const coreRows = (nonCustomRows.length >= 10 ? nonCustomRows : rows).slice(0, 15);
    const coreThreatCount = coreRows.length;
    const slotThreshold = Math.max(3, Math.ceil(coreThreatCount * 0.25));
    const coreIdSet = new Set(coreRows.map(r => r.speciesId));
    const top10IdSet = new Set(coreRows.slice(0, 10).map(r => r.speciesId));

    const slotBreakdown = active.map(s => {
      const strongAgainst = [];
      let allStrongCount = 0;
      for (const r of rows) {
        const match = (r.strongSlots || []).find(ss => ss.slotIndex === s.slotIndex);
        if (!match) continue;
        allStrongCount++;
        if (coreIdSet.has(r.speciesId)) {
          strongAgainst.push({
            speciesId: r.speciesId,
            speciesEntry: r.speciesEntry,
            fromRanked: Boolean(r.fromRanked),
            rankedRank: r.rankedRank || null,
            simRank: r.simRank,
            simThreatScore: r.simThreatScore,
            mult: match.mult,
            move: match.move,
            reason: match.reason
          });
        }
      }
      strongAgainst.sort((a, b) => ((a.rankedRank || a.simRank || 99) - (b.rankedRank || b.simRank || 99)) || (b.simThreatScore - a.simThreatScore));
      const top10Count = strongAgainst.filter(x => top10IdSet.has(x.speciesId)).length;
      return {
        slot: s,
        slotIndex: s.slotIndex,
        speciesEntry: s.activeSp,
        strongCount: strongAgainst.length,
        top10Count,
        allStrongCount,
        isMetaStrong: strongAgainst.length >= slotThreshold,
        strongAgainst
      };
    }).sort((a, b) => (b.strongCount - a.strongCount) || (b.top10Count - a.top10Count) || (a.slotIndex - b.slotIndex));

    const strongMetaSlots = slotBreakdown.filter(x => x.isMetaStrong);
    const partialMetaSlots = slotBreakdown.filter(x => !x.isMetaStrong && x.strongCount > 0);
    const pressuredThreats = coreRows.filter(r => (r.strongSlots || []).length > 0);
    const unpressuredThreats = coreRows
      .filter(r => (r.strongSlots || []).length === 0)
      .sort((a, b) => (rowWeight(b) - rowWeight(a)) || ((a.rankedRank || a.simRank || 99) - (b.rankedRank || b.simRank || 99)));
    const pressuredCount = pressuredThreats.length;
    const pressuredPct = coreThreatCount > 0 ? Math.round((pressuredCount / coreThreatCount) * 100) : 0;
    const multiAnswerCount = coreRows.filter(r => (r.strongSlots || []).length >= 2).length;
    const strongSlotCount = strongMetaSlots.length;
    const overlapNarrowed = strongSlotCount === 2 && pressuredPct < 50;

    let level = 'none';
    if (strongSlotCount === 0) {
      level = 'none';
    } else if (strongSlotCount === 1 || overlapNarrowed) {
      level = 'few';
    } else if (strongSlotCount >= 4 && pressuredPct >= 70) {
      level = 'many';
    } else {
      level = 'moderate';
    }

    const metaPressure = {
      level,
      strongSlotCount,
      slotThreshold,
      coreThreatCount,
      pressuredCount,
      pressuredPct,
      multiAnswerCount,
      overlapNarrowed,
      strongMetaSlots,
      partialMetaSlots,
      slotBreakdown,
      unpressuredThreats
    };

    const hasRankedRows = rows.some(r => r.fromRanked);
    return {
      battleMode,
      rows,
      cutlines,
      rankedActive: hasRankedRows,
      simActive: Boolean(simActive),
      metaSourceUsed: hasRankedRows ? 'ranked' : (simActive ? 'sim' : 'preset'),
      rankedMeta: hasRankedRows ? {
        season: (rankedData && rankedData.season) || (rows.find(r => r.rankedSeason) || {}).rankedSeason || '',
        generatedAt: (rankedData && rankedData.generatedAt) || '',
        count: rows.filter(r => r.fromRanked).length
      } : null,
      simSummary: {
        totalThreats: rows.length,
        vulnCount,
        evenCount,
        favCount,
        weightedCoveragePct,
        topExposed
      },
      metaPressure
    };
  }

  const HIGH_POWER_COV_SKIP = new Set([
    'hyperbeam', 'gigaimpact', 'explosion', 'selfdestruct', 'finalgambit',
    'focuspunch', 'lastresort', 'dreameater', 'belch', 'burnup', 'steelbeam',
    'mindblown', 'chloroblast', 'solarbeam', 'solarblade', 'meteorbeam',
    'skullbash', 'skyattack', 'fly', 'bounce', 'dig', 'dive', 'phantomforce',
    'shadowforce', 'razorwind', 'freezeshock', 'iceburn', 'fissure', 'guillotine',
    'horndrill', 'sheercold', 'seismictoss', 'nightshade', 'counter', 'mirrorcoat',
    'metalburst', 'endeavor', 'bide', 'superfang', 'naturesmadness', 'ruination',
    'naturalgift', 'terablast', 'foulplay', 'bodypress', 'futuresight', 'doomdesire'
  ]);
  const DOUBLES_LOCKIN_SKIP = new Set(['outrage', 'thrash', 'petaldance', 'ragingfury']);

  function getSpeciesHighPowerCoverageMoves(sp, db, battleMode, minBp = 85) {
    const learnset = getSpeciesLearnset(sp, db);
    if (!learnset || !learnset.length) return [];
    const movesMap = getMoves();
    const stabSet = new Set(sp.types || []);
    const bs = sp.bs || {};
    const atk = Number(bs.atk) || 0;
    const spa = Number(bs.spa) || 0;
    const abIds = (sp.ab || []).map(a => normId(a));
    const repAccAb = abIds.length === 1
      ? abIds[0]
      : (abIds.includes('noguard') ? 'noguard' : (abIds.includes('compoundeyes') ? 'compoundeyes' : ''));
    const repTypeAb = abIds.length === 1
      ? abIds[0]
      : (abIds.find(a => NORMAL_SKIN_ABILITIES[a]) || abIds.find(a => a === 'liquidvoice') || '');
    const hasHugePower = abIds.some(aid => aid === 'hugepower' || aid === 'purepower');
    const usePhys = hasHugePower || (atk >= 90 && atk >= spa - 20) || atk >= 110;
    const useSpec = (spa >= 90 && spa >= atk - 20) || spa >= 110;
    const isDoubles = battleMode === 'doubles';

    const bestByType = new Map();
    for (const mid of learnset) {
      if (HIGH_POWER_COV_SKIP.has(mid) && !(repTypeAb === 'megasol' && isSolarChargeMove(mid))) continue;
      if (isDoubles && DOUBLES_LOCKIN_SKIP.has(mid)) continue;
      const mv = movesMap[mid];
      if (!mv || mv.cat === 'Status') continue;
      let bp = Number(mv.bp) || 0;
      if (mid === 'weatherball' && SELF_WEATHER_BALL_ABILITIES.has(repTypeAb)) bp = 100;
      if (bp < minBp) continue;
      if (mv.cat === 'Physical' && !usePhys) continue;
      if (mv.cat === 'Special' && !useSpec) continue;
      const effType = resolveMoveEffectiveType(mv, repTypeAb, null, true);
      if (!effType || stabSet.has(effType)) continue;

      const acc = getEffectiveMoveAccuracy(mv, { abilityId: repAccAb });
      const effScore = bp * (isSkinBoostedMove(mv, repTypeAb, null, true) ? 1.2 : 1) * (acc / 100);
      const prev = bestByType.get(effType);
      if (!prev || effScore > prev.effScore || (effScore === prev.effScore && bp > prev.bp)) {
        bestByType.set(effType, { move: mv, type: effType, bp, effScore });
      }
    }
    return Array.from(bestByType.values())
      .sort((a, b) => (b.bp - a.bp) || (b.effScore - a.effScore));
  }

  /**
   * Scan ALL Champions-legal Pokémon up to the latest regulation (via isChampionsSpecies)
   * and return those for which the party has zero safe switch-in resistances against either
   * its STAB types, its real simulation attack kit, OR (STAB + learnable high-power >= 85 BP coverage move).
   */
  function findUncoveredChampionsThreats(resolvedSlots, db, mode = 'doubles', threatConfigs = null, simStats = null, metaOpts = {}) {
    const battleMode = normalizeBattleMode(mode);
    const metaSource = (metaOpts && metaOpts.metaSource) || 'ranked';
    const active = (resolvedSlots || []).filter(s => !s.empty);
    const activeDb = (db && db.species) ? db : getCachedDb();
    const sim = simStats || getCachedSimMetaStats();
    const simActive = isSimStatsActiveForMode(battleMode, sim);
    const rankedData = metaSource !== 'sim' ? getCachedLiveRankedMeta() : null;
    const rankedList = rankedData ? (battleMode === 'singles' ? rankedData.singles : rankedData.doubles) : null;
    const rankedMap = new Map(Array.isArray(rankedList) ? rankedList.map(x => [x.speciesId, x]) : []);
    const rankedActive = rankedMap.size > 0;
    if (!active.length || !activeDb) {
      return { battleMode, dbLoaded: Boolean(activeDb), simActive: Boolean(simActive), rankedActive: Boolean(rankedActive), totalChecked: 0, totalUncovered: 0, stabOnlyCount: 0, simKitUncoveredCount: 0, items: [] };
    }

    const dex = getDex();
    const movesMap = getMoves();
    const itemsMap = getItems();
    const teamContext = detectTeamContext(resolvedSlots);
    const presetList = Array.isArray(threatConfigs) && threatConfigs.length
      ? threatConfigs
      : getMetaThreatsPreset(battleMode, { simStats: sim, metaSource });
    const trackedIds = new Set(presetList.map(c => c.speciesId));

    const seenCosmeticSig = new Set();
    const items = [];
    let totalChecked = 0;

    for (const sp of Object.values(dex)) {
      if (!sp || !sp.id || !sp.bs) continue;
      if (sp.forme && !/(?:^|-)Mega|^Alola|^Galar|^Hisui|^Paldea|^Therian|^Wash|^Heat|^Mow|^Frost|^Fan|^Origin/i.test(sp.forme)) {
        if (['Gmax', 'Totem', 'Busted', 'School', 'Bond'].some(tag => sp.forme.includes(tag))) continue;
      }
      if (!isChampionsSpecies(sp, activeDb)) continue;

      const sig = `${sp.num}|${(sp.types || []).join(',')}|${sp.bs.hp}/${sp.bs.atk}/${sp.bs.def}/${sp.bs.spa}/${sp.bs.spd}/${sp.bs.spe}|${(sp.ab || []).join(',')}`;
      if (seenCosmeticSig.has(sig)) continue;
      seenCosmeticSig.add(sig);
      totalChecked++;

      const rankedEntry = rankedActive ? (rankedMap.get(sp.id) || null) : null;
      const rankedProf = (metaSource !== 'sim' && rankedActive) ? getRankedProfileForSpecies(sp.id, battleMode) : null;
      const simStat = simActive ? getSimSpeciesStat(sp.id, sim) : null;
      const simPreset = (simActive && sim.threatRankMapDoubles) ? sim.threatRankMapDoubles.get(sp.id) : null;
      const stabTypes = (sp.types && sp.types.length) ? sp.types : ['Normal'];
      const speTier = (rankedEntry && rankedEntry.speTier)
        || (rankedProf && rankedProf.speTier)
        || (simStat && simStat.speTier)
        || (sp.bs.spe < 45 ? 'min0' : 'max+');
      const poolTopAbId = (rankedEntry && rankedEntry.topAbId)
        || (rankedProf && rankedProf.topAbilities && rankedProf.topAbilities[0] && rankedProf.topAbilities[0].abilityId)
        || '';
      const poolEffAbId = resolveTargetEffectiveAbility(sp, poolTopAbId);
      const poolTopItemId = (rankedEntry && rankedEntry.topItemId)
        || (rankedProf && rankedProf.topItemId)
        || '';
      const poolThreatMeta = { targetAbId: poolEffAbId, targetItemId: poolTopItemId };
      const evalRes = calcThreatMatchupForParty(active, sp, stabTypes, speTier, teamContext, poolThreatMeta);
      const stabUncovered = evalRes.safeCheckIns.length === 0;

      const rankedMovesRaw = (rankedEntry && Array.isArray(rankedEntry.topMoves) && rankedEntry.topMoves.length)
        ? rankedEntry.topMoves
        : (rankedProf && Array.isArray(rankedProf.topMoves) && rankedProf.topMoves.length
          ? rankedProf.topMoves.slice(0, 4).map(m => m.moveId)
          : null);
      const rankedItemsRaw = (rankedEntry && Array.isArray(rankedEntry.topItems) && rankedEntry.topItems.length)
        ? rankedEntry.topItems
        : (rankedProf && Array.isArray(rankedProf.topItems) && rankedProf.topItems.length
          ? rankedProf.topItems
          : null);
      const rankedAtkTypes = (rankedEntry && Array.isArray(rankedEntry.atkTypes) && rankedEntry.atkTypes.length)
        ? rankedEntry.atkTypes
        : (rankedProf ? deriveRankedAtkTypesForSpecies(sp, rankedProf, movesMap) : []);

      const kitFromRanked = Boolean(rankedAtkTypes.length);
      let simKitUncovered = false;
      const simAtkTypes = kitFromRanked
        ? rankedAtkTypes
        : ((simActive && simStat && simStat.atkTypes && simStat.atkTypes.length) ? simStat.atkTypes : []);
      if ((kitFromRanked || simActive) && simAtkTypes.length) {
        const simKitEval = calcThreatMatchupForParty(active, sp, simAtkTypes, speTier, teamContext, poolThreatMeta);
        simKitUncovered = simKitEval.safeCheckIns.length === 0;
      }

      const killerCovMoves = [];
      if (!stabUncovered) {
        const highPowerCovs = getSpeciesHighPowerCoverageMoves(sp, activeDb, battleMode, 85);
        for (const cov of highPowerCovs) {
          const covCheck = calcThreatMatchupForParty(active, sp, [...stabTypes, cov.type], speTier, teamContext, poolThreatMeta);
          if (covCheck.safeCheckIns.length === 0) {
            killerCovMoves.push(cov);
          }
        }
      }

      if (!stabUncovered && !simKitUncovered && killerCovMoves.length === 0) continue;

      const atk = Number(sp.bs.atk) || 0;
      const spa = Number(sp.bs.spa) || 0;
      const spe = Number(sp.bs.spe) || 0;
      const maxOffense = Math.max(atk, spa);
      const bst = (Number(sp.bs.hp) || 0) + atk + (Number(sp.bs.def) || 0) + spa + (Number(sp.bs.spd) || 0) + spe;
      const isMega = Boolean(isMegaForme(sp.forme));
      const topKillerCov = killerCovMoves.slice(0, 3);
      const covTypes = simKitUncovered && simAtkTypes.length ? [...simAtkTypes] : [...stabTypes];
      for (const kc of killerCovMoves.slice(0, 2)) {
        if (!covTypes.includes(kc.type)) covTypes.push(kc.type);
      }

      const uncoveredReason = stabUncovered ? 'stab' : (simKitUncovered ? 'simKit' : 'coverage');
      const resolvedTopMoves = (Array.isArray(rankedMovesRaw) && rankedMovesRaw.length)
        ? resolveSimMovesList(rankedMovesRaw.slice(0, 4), movesMap)
        : [];
      const resolvedTopItems = (Array.isArray(rankedItemsRaw) && rankedItemsRaw.length)
        ? resolveSimItemsList(rankedItemsRaw.slice(0, 2), itemsMap)
        : [];

      const metaRisk = computeRankedMetaRisk(sp.id, battleMode, {
        speciesEntry: sp,
        profile: rankedProf
      });
      const partyRisk = computePartyThreatRisk(metaRisk, {
        activeCount: active.length,
        weakCount: evalRes.weakMembers.length,
        safeCount: 0,
        outspeedCount: evalRes.outspeedSlots.length,
        stabUncovered,
        maxOffense
      });

      items.push({
        speciesId: sp.id,
        speciesEntry: sp,
        types: stabTypes,
        covTypes,
        stabUncovered,
        simKitUncovered,
        kitFromRanked,
        uncoveredReason,
        killerCovMoves: topKillerCov,
        atk,
        spa,
        spe,
        maxOffense,
        offenseStat: atk > spa ? 'atk' : (spa > atk ? 'spa' : 'both'),
        bst,
        speTier,
        isMega,
        tracked: trackedIds.has(sp.id),
        fromRanked: metaRisk.fromRanked,
        rankedRank: metaRisk.rank,
        metaRisk,
        partyRisk,
        simRank: metaRisk.rank,
        simThreatScore: metaRisk.score,
        simWinratePct: 0,
        simBringRatePct: 0,
        simAppearances: 0,
        simKdRatio: 0,
        simAtkTypes,
        simTopMoves: resolvedTopMoves,
        simTopItems: resolvedTopItems,
        ...evalRes
      });
    }

    items.sort((a, b) =>
      ((b.partyRisk ? b.partyRisk.score : 0) - (a.partyRisk ? a.partyRisk.score : 0)) ||
      ((b.metaRisk ? b.metaRisk.score : 0) - (a.metaRisk ? a.metaRisk.score : 0)) ||
      (b.maxOffense - a.maxOffense) ||
      (b.bst - a.bst)
    );

    return {
      battleMode,
      dbLoaded: true,
      simActive: false,
      rankedActive: Boolean(rankedActive),
      totalChecked,
      totalUncovered: items.length,
      stabOnlyCount: items.filter(x => x.stabUncovered).length,
      simKitUncoveredCount: items.filter(x => x.simKitUncovered).length,
      items
    };
  }

  function analyzeComboCoverage(resolvedSlots) {
    const active = resolvedSlots.filter(s => !s.empty);
    return COMBO_THREAT_CHECKS.map(chk => {
      const [t1, t2] = chk.types;
      const safeResisters = [];
      const neutralChecks = [];
      for (const s of active) {
        const m1 = s.defense[t1].mult;
        const m2 = s.defense[t2].mult;
        if (m1 <= 1 && m2 <= 1) {
          neutralChecks.push({ slot: s, m1, m2 });
          if (m1 < 1 || m2 < 1) {
            safeResisters.push({ slot: s, m1, m2 });
          }
        }
      }
      let status = 'ok';
      if (active.length > 0) {
        if (safeResisters.length === 0 && neutralChecks.length <= 1) status = 'critical';
        else if (safeResisters.length <= 1) status = 'warn';
      }
      return {
        ...chk,
        safeResisters,
        neutralChecks,
        status
      };
    });
  }

  const SEED_TERRAIN_MAP = {
    electricseed: {
      terrain: 'electric',
      boostStat: 'def',
      abilities: ['electricsurge', 'hadronengine'],
      moveId: 'electricterrain',
      roleId: 'seedTerrainElectric',
      roleLabelKey: 'azRecRoleSeedElectric',
      terrainLabel: { id: 'electricterrain', name: 'Electric Terrain', ko: '일렉트릭필드', ja: 'エレキフィールド', en: 'Electric Terrain' }
    },
    grassyseed: {
      terrain: 'grassy',
      boostStat: 'def',
      abilities: ['grassysurge', 'seedsower'],
      moveId: 'grassyterrain',
      roleId: 'seedTerrainGrassy',
      roleLabelKey: 'azRecRoleSeedGrassy',
      terrainLabel: { id: 'grassyterrain', name: 'Grassy Terrain', ko: '그래스필드', ja: 'グラスフィールド', en: 'Grassy Terrain' }
    },
    mistyseed: {
      terrain: 'misty',
      boostStat: 'spd',
      abilities: ['mistysurge'],
      moveId: 'mistyterrain',
      roleId: 'seedTerrainMisty',
      roleLabelKey: 'azRecRoleSeedMisty',
      terrainLabel: { id: 'mistyterrain', name: 'Misty Terrain', ko: '미스트필드', ja: 'ミストフィールド', en: 'Misty Terrain' }
    },
    psychicseed: {
      terrain: 'psychic',
      boostStat: 'spd',
      abilities: ['psychicsurge'],
      moveId: 'psychicterrain',
      roleId: 'seedTerrainPsychic',
      roleLabelKey: 'azRecRoleSeedPsychic',
      terrainLabel: { id: 'psychicterrain', name: 'Psychic Terrain', ko: '사이코필드', ja: 'サイコフィールド', en: 'Psychic Terrain' }
    }
  };

  /**
   * Returns active Seed +1 stat boost metadata ONLY when the party includes a matching Terrain setter.
   */
  function getActiveSeedBoost(itemId, teamCtxOrTerrains) {
    const spec = SEED_TERRAIN_MAP[itemId];
    if (!spec || !teamCtxOrTerrains) return null;
    let hasTerrain = false;
    if (teamCtxOrTerrains instanceof Set) {
      hasTerrain = teamCtxOrTerrains.has(spec.terrain);
    } else if (typeof teamCtxOrTerrains === 'object') {
      if (spec.terrain === 'electric') hasTerrain = Boolean(teamCtxOrTerrains.hasElectric);
      else if (spec.terrain === 'grassy') hasTerrain = Boolean(teamCtxOrTerrains.hasGrassy);
      else if (spec.terrain === 'misty') hasTerrain = Boolean(teamCtxOrTerrains.hasMisty);
      else if (spec.terrain === 'psychic') hasTerrain = Boolean(teamCtxOrTerrains.hasPsychic);
    }
    if (!hasTerrain) return null;
    return {
      itemId,
      terrain: spec.terrain,
      boostStat: spec.boostStat,
      mult: 1.5,
      terrainLabel: spec.terrainLabel
    };
  }

  /**
   * Find Seed item holders lacking any matching Terrain-setting ability or move on the team.
   */
  function findMissingSeedTerrains(resolvedSlots) {
    const active = (resolvedSlots || []).filter(s => s && !s.empty);
    const itemsMap = getItems();
    const missing = [];
    for (const s of active) {
      const spec = SEED_TERRAIN_MAP[s.itemId];
      if (!spec) continue;
      const hasSetter = active.some(p =>
        spec.abilities.includes(p.shownAbilId) ||
        (p.moves || []).some(m => m && m.id === spec.moveId)
      );
      if (!hasSetter) {
        missing.push({
          slotIndex: s.slotIndex,
          slot: s.slotIndex + 1,
          activeSp: s.activeSp,
          itemId: s.itemId,
          itemEntry: s.itemEntry || itemsMap[s.itemId] || { id: s.itemId, name: s.itemId },
          spec
        });
      }
    }
    return missing;
  }

  const HIGH_POWER_STAT_THRESHOLD = 180;
  const TERRAIN_BOOST_TYPE = {
    electric: 'Electric',
    grassy: 'Grass',
    psychic: 'Psychic'
  };
  const GLASS_ATTACKER_ITEMS = new Set(['focussash', 'choicescarf', 'choiceband', 'choicespecs', 'lifeorb']);
  const EVIOLITE_NFE_SET = new Set([
    'clefairy', 'chansey', 'porygon2', 'dusclops', 'murkrow', 'rhydon', 'scyther',
    'electabuzz', 'magmar', 'magneton', 'doublade', 'sneasel', 'gloom', 'haunter',
    'riolu', 'onix', 'dragonair', 'snover', 'floette', 'corsolagalar', 'dipplin',
    'duraludon', 'bisharp', 'stantler', 'ursaring'
  ]);

  function collectActiveTeamTerrains(resolvedSlots) {
    const terrains = new Set(detectTeamContext(resolvedSlots).activeTerrains || []);
    for (const s of (resolvedSlots || [])) {
      if (!s || s.empty) continue;
      if (s.shownAbilId === 'seedsower') terrains.add('grassy');
      else if (s.shownAbilId === 'mistysurge') terrains.add('misty');
      for (const mv of (s.moves || [])) {
        if (!mv) continue;
        if (mv.id === 'electricterrain') terrains.add('electric');
        else if (mv.id === 'psychicterrain') terrains.add('psychic');
        else if (mv.id === 'grassyterrain') terrains.add('grassy');
        else if (mv.id === 'mistyterrain') terrains.add('misty');
      }
    }
    return terrains;
  }

  function collectActiveTeamWeathers(resolvedSlots) {
    const weathers = new Set(detectTeamContext(resolvedSlots).activeWeathers || []);
    for (const s of (resolvedSlots || [])) {
      if (!s || s.empty) continue;
      for (const mv of (s.moves || [])) {
        if (!mv) continue;
        if (mv.id === 'sunnyday') weathers.add('sun');
        else if (mv.id === 'raindance') weathers.add('rain');
        else if (mv.id === 'sandstorm') weathers.add('sand');
        else if (mv.id === 'snowscape' || mv.id === 'hail') weathers.add('snow');
      }
    }
    return weathers;
  }

  function getEffectiveMoveBpForOffense(mv, abilId, itemId, hasAnyWeather) {
    if (!mv || mv.cat === 'Status') return 0;
    const mid = normId(mv.id || mv.name);
    if (!mid || SP_ADV_NON_SCALING_MOVES.has(mid) || mid === 'bodypress') return 0;
    let bp = Number(mv.bp || 0);
    if ((mid === 'heavyslam' || mid === 'heatcrash') && bp === 0) bp = 100;
    else if ((mid === 'lowkick' || mid === 'grassknot') && bp === 0) bp = 80;
    else if (mid === 'eruption' || mid === 'waterspout' || mid === 'dragonenergy') bp = 150;
    else if (mid === 'facade' && ORB_STATUS_ITEMS.has(itemId)) bp = 140;
    else if (mid === 'weatherball') bp = (hasAnyWeather || SELF_WEATHER_BALL_ABILITIES.has(abilId)) ? 100 : 50;
    else if (mid === 'dualwingbeat') bp = 80;
    else if (mid === 'dragondarts') bp = 100;
    else if (mid === 'tripleaxel') bp = 120;
    else if (mid === 'surgingstrikes') bp = 75;
    else if (['iciclespear', 'rockblast', 'bulletseed', 'scaleshot', 'pinmissile'].includes(mid)) {
      bp = itemId === 'loadeddice' ? 100 : 75;
    } else if (mid === 'populationbomb') bp = itemId === 'widelens' ? 180 : 140;
    else if (mid === 'bonemerang') bp = 100;
    else if (mid === 'doubleironbash') bp = 120;
    else if (mid === 'lastrespects') bp = 100;
    return bp;
  }

  function isSlotGrounded(spTypes, abilId, itemId) {
    if (itemId === 'ironball') return true;
    if ((spTypes || []).includes('Flying')) return false;
    if (LEVITATING_ABILITIES.has(abilId)) return false;
    if (itemId === 'airballoon') return false;
    return true;
  }

  function calcEffectiveMaxOffense(realStats, abilId, itemId, spTypes, moves, activeTerrains, opts = {}) {
    const ab = normId(abilId);
    const it = normId(itemId);
    const speciesId = normId(opts.speciesId || '');
    const terrains = activeTerrains instanceof Set
      ? new Set(activeTerrains)
      : new Set(Array.isArray(activeTerrains) ? activeTerrains : []);
    const weathers = opts.activeWeathers instanceof Set
      ? new Set(opts.activeWeathers)
      : new Set(Array.isArray(opts.activeWeathers) ? opts.activeWeathers : []);

    if (ab === 'drought' || ab === 'orichalcumpulse') weathers.add('sun');
    else if (ab === 'drizzle') weathers.add('rain');
    else if (ab === 'sandstream') weathers.add('sand');
    else if (ab === 'snowwarning') weathers.add('snow');
    if (ab === 'electricsurge' || ab === 'hadronengine') terrains.add('electric');
    else if (ab === 'psychicsurge') terrains.add('psychic');
    else if (ab === 'grassysurge' || ab === 'seedsower') terrains.add('grassy');
    else if (ab === 'mistysurge') terrains.add('misty');

    const isMegaSol = ab === 'megasol';
    const slotHasSun = isMegaSol || weathers.has('sun');
    const slotHasRain = !isMegaSol && weathers.has('rain');
    const slotHasSand = !isMegaSol && weathers.has('sand');
    const slotHasSnow = !isMegaSol && weathers.has('snow');
    const hasAnyWeather = slotHasSun || slotHasRain || slotHasSand || slotHasSnow;
    const moveWeatherList = [];
    if (slotHasSun) moveWeatherList.push('sun');
    if (slotHasRain) moveWeatherList.push('rain');
    if (slotHasSand) moveWeatherList.push('sand');
    if (slotHasSnow) moveWeatherList.push('snow');
    const moveTeamCtx = { activeWeathers: moveWeatherList, activeTerrains: Array.from(terrains) };

    const validMoveEntries = [];
    let hasPhysMove = false;
    let hasSpecMove = false;
    for (const mv of (moves || [])) {
      if (!mv || mv.cat === 'Status') continue;
      const mid = normId(mv.id || mv.name);
      const effBp = getEffectiveMoveBpForOffense(mv, ab, it, hasAnyWeather);
      const rawBp = Number(mv.bp || 0);
      const isTechBoost = ab === 'technician' && rawBp > 0 && rawBp <= 60;
      if (effBp <= 0) continue;
      if (effBp < 50 && !(isTechBoost && rawBp * 1.5 >= 50)) continue;
      if (mv.cat === 'Physical') hasPhysMove = true;
      else if (mv.cat === 'Special') hasSpecMove = true;
      validMoveEntries.push({ mv, mid, effBp, rawBp, isTechBoost });
    }
    const hasAnyDmgMove = hasPhysMove || hasSpecMove;
    const applyDualToAtk = !hasAnyDmgMove || hasPhysMove;
    const applyDualToSpa = !hasAnyDmgMove || hasSpecMove;

    let baseEffAtk = (ab === 'hugepower' || ab === 'purepower')
      ? (realStats.atk || 0) * 2
      : (realStats.atk || 0);
    let baseEffSpa = realStats.spa || 0;
    let atkFieldBase = false;
    let spaFieldBase = false;

    if (ab === 'hustle' || ab === 'gorillatactics') baseEffAtk = Math.floor(baseEffAtk * 1.5);
    if (ab === 'toxicboost' && it === 'toxicorb') baseEffAtk = Math.floor(baseEffAtk * 2.0);
    else if (ab === 'guts' && ORB_STATUS_ITEMS.has(it)) baseEffAtk = Math.floor(baseEffAtk * 1.5);
    else if (ab === 'slowstart' && !opts.hasNeutralizingGas) baseEffAtk = Math.floor(baseEffAtk * 0.5);
    if (ab === 'flareboost' && it === 'flameorb') baseEffSpa = Math.floor(baseEffSpa * 1.5);
    if (ab === 'specialorder') baseEffSpa = Math.floor(baseEffSpa * 1.5);
    if (ab === 'solarpower' && slotHasSun) {
      baseEffSpa = Math.floor(baseEffSpa * 1.5);
      spaFieldBase = true;
    }
    if (ab === 'orichalcumpulse' && slotHasSun) {
      baseEffAtk = Math.floor(baseEffAtk * 1.3333);
      atkFieldBase = true;
    }
    if (ab === 'hadronengine' && terrains.has('electric')) {
      baseEffSpa = Math.floor(baseEffSpa * 1.3333);
      spaFieldBase = true;
    }
    if (ab === 'swordofruin') baseEffAtk = Math.floor(baseEffAtk * 1.3333);
    if (ab === 'beadsofruin') baseEffSpa = Math.floor(baseEffSpa * 1.3333);
    if (ab === 'parentalbond') {
      if (applyDualToAtk) baseEffAtk = Math.floor(baseEffAtk * 1.25);
      if (applyDualToSpa) baseEffSpa = Math.floor(baseEffSpa * 1.25);
    }

    if (it === 'choiceband') baseEffAtk = Math.floor(baseEffAtk * 1.5);
    else if (it === 'choicespecs') baseEffSpa = Math.floor(baseEffSpa * 1.5);
    else if (it === 'lifeorb') {
      if (applyDualToAtk) baseEffAtk = Math.floor(baseEffAtk * 1.3);
      if (applyDualToSpa) baseEffSpa = Math.floor(baseEffSpa * 1.3);
    } else if (it === 'muscleband') baseEffAtk = Math.floor(baseEffAtk * 1.1);
    else if (it === 'wiseglasses') baseEffSpa = Math.floor(baseEffSpa * 1.1);
    else if (it === 'lightball' && (!speciesId || speciesId.startsWith('pikachu'))) {
      if (applyDualToAtk) baseEffAtk *= 2;
      if (applyDualToSpa) baseEffSpa *= 2;
    } else if (it === 'thickclub' && (!speciesId || speciesId === 'cubone' || speciesId.startsWith('marowak'))) {
      baseEffAtk *= 2;
    } else if (it === 'deepseatooth' && (!speciesId || speciesId === 'clamperl')) {
      baseEffSpa *= 2;
    } else if ((it === 'wellspringmask' || it === 'hearthflamemask' || it === 'cornerstonemask') && (!speciesId || speciesId.startsWith('ogerpon'))) {
      if (applyDualToAtk) baseEffAtk = Math.floor(baseEffAtk * 1.2);
      if (applyDualToSpa) baseEffSpa = Math.floor(baseEffSpa * 1.2);
    }

    if (opts.commanderBoost) {
      baseEffAtk *= 2;
      baseEffSpa *= 2;
    }

    let bestAtk = baseEffAtk;
    let bestAtkField = atkFieldBase;
    let bestSpa = baseEffSpa;
    let bestSpaField = spaFieldBase;
    const grounded = isSlotGrounded(spTypes, ab, it);
    const typeBoostTarget = SP_ADV_TYPE_BOOST_ITEMS[it] || '';

    for (const { mv, mid, isTechBoost } of validMoveEntries) {
      const effType = resolveMoveEffectiveType(mv, ab, moveTeamCtx, true);
      let moveMult = 1.0;
      let moveField = false;

      if (isSkinBoostedMove(mv, ab, moveTeamCtx, true)) moveMult *= 1.2;
      if (ab === 'transistor' && effType === 'Electric') moveMult *= 1.3;
      if (ab === 'dragonsmaw' && effType === 'Dragon') moveMult *= 1.5;
      if ((ab === 'steelworker' || ab === 'steelyspirit') && effType === 'Steel') moveMult *= 1.5;
      if (ab === 'rockypayload' && effType === 'Rock') moveMult *= 1.5;
      if (ab === 'waterbubble' && effType === 'Water') moveMult *= 2.0;
      if (ab === 'adaptability' && Array.isArray(spTypes) && spTypes.includes(effType)) moveMult *= (2 / 1.5);
      if (ab === 'sheerforce' && SP_ADV_SHEER_FORCE_MOVES.has(mid)) moveMult *= 1.3;
      if (isTechBoost) moveMult *= 1.5;
      if (ab === 'toughclaws' && mv.cat === 'Physical' && !SP_ADV_NON_CONTACT_PHYS.has(mid) && !SP_ADV_SPREAD_MOVES.has(mid)) moveMult *= 1.3;
      if (ab === 'strongjaw' && SP_ADV_BITING_MOVES.has(mid)) moveMult *= 1.5;
      if (ab === 'ironfist' && SP_ADV_PUNCH_MOVES.has(mid)) moveMult *= 1.2;
      if (ab === 'megalauncher' && SP_ADV_PULSE_MOVES.has(mid)) moveMult *= 1.5;
      if (ab === 'sharpness' && SP_ADV_SLICING_MOVES.has(mid)) moveMult *= 1.5;
      if (ab === 'punkrock' && SP_ADV_SOUND_MOVES.has(mid)) moveMult *= 1.3;
      if (ab === 'sandforce' && slotHasSand && (effType === 'Ground' || effType === 'Rock' || effType === 'Steel')) {
        moveMult *= 1.3;
        moveField = true;
      }

      if (it === 'punchingglove' && SP_ADV_PUNCH_MOVES.has(mid)) moveMult *= 1.1;
      if (typeBoostTarget && typeBoostTarget === effType) moveMult *= 1.2;
      if (it === 'souldew' && (speciesId === 'latias' || speciesId === 'latios') && (effType === 'Psychic' || effType === 'Dragon')) moveMult *= 1.2;
      if ((it === 'adamantorb' || it === 'adamantcrystal') && speciesId.startsWith('dialga') && (effType === 'Steel' || effType === 'Dragon')) moveMult *= 1.2;
      if ((it === 'lustrousorb' || it === 'lustrousglobe') && speciesId.startsWith('palkia') && (effType === 'Water' || effType === 'Dragon')) moveMult *= 1.2;
      if ((it === 'griseousorb' || it === 'griseouscore') && speciesId.startsWith('giratina') && (effType === 'Ghost' || effType === 'Dragon')) moveMult *= 1.2;

      if (slotHasSun && (effType === 'Fire' || mid === 'hydrosteam')) {
        moveMult *= 1.5;
        moveField = true;
      } else if (slotHasRain && effType === 'Water') {
        moveMult *= 1.5;
        moveField = true;
      }

      if (grounded && terrains.size) {
        let bestTrMult = 1.0;
        for (const tr of terrains) {
          const boostType = TERRAIN_BOOST_TYPE[tr];
          if (!boostType) continue;
          const isMatch = effType === boostType || mid === 'terrainpulse';
          if (!isMatch) continue;
          const tMult = ((mid === 'expandingforce' && tr === 'psychic') || (mid === 'risingvoltage' && tr === 'electric'))
            ? 1.65
            : 1.3;
          if (tMult > bestTrMult) bestTrMult = tMult;
        }
        if (bestTrMult > 1.0) {
          moveMult *= bestTrMult;
          moveField = true;
        }
      }

      if (mv.cat === 'Physical') {
        const boosted = Math.floor(baseEffAtk * moveMult);
        if (boosted > bestAtk) {
          bestAtk = boosted;
          bestAtkField = atkFieldBase || moveField;
        }
      } else if (mv.cat === 'Special') {
        const boosted = Math.floor(baseEffSpa * moveMult);
        if (boosted > bestSpa) {
          bestSpa = boosted;
          bestSpaField = spaFieldBase || moveField;
        }
      }
    }

    const maxOff = Math.max(bestAtk, bestSpa);
    const fieldBoosted = bestAtk >= bestSpa ? bestAtkField : bestSpaField;
    return {
      maxOff,
      effAtk: bestAtk,
      effSpa: bestSpa,
      fieldBoosted,
      isHighPower: maxOff >= HIGH_POWER_STAT_THRESHOLD
    };
  }

  function calcSlotBulkMetrics(realStats, spPoints, itemId, abilId, speciesId, activeTerrains = null) {
    const defSp = ((spPoints && spPoints.hp) || 0) + ((spPoints && spPoints.def) || 0) + ((spPoints && spPoints.spd) || 0);
    let d = (realStats && realStats.def) || 80;
    let sd = (realStats && realStats.spd) || 80;
    if (itemId === 'eviolite' && EVIOLITE_NFE_SET.has(speciesId)) {
      d = Math.floor(d * 1.5);
      sd = Math.floor(sd * 1.5);
    }
    if (itemId === 'assaultvest') sd = Math.floor(sd * 1.5);
    if (abilId === 'marvelscale' && ORB_STATUS_ITEMS.has(itemId)) d = Math.floor(d * 1.5);
    if (abilId === 'furcoat') d *= 2;
    else if (abilId === 'fluffy') d = Math.floor(d * 1.5);
    if (abilId === 'icescales') sd *= 2;
    if (abilId === 'intimidate' && !GLASS_ATTACKER_ITEMS.has(itemId)) d = Math.floor(d * 1.45);
    if (abilId === 'stamina' && !GLASS_ATTACKER_ITEMS.has(itemId)) d = Math.floor(d * 1.25);
    if (abilId === 'multiscale' || abilId === 'shadowshield') {
      d = Math.floor(d * 1.25);
      sd = Math.floor(sd * 1.25);
    }
    const hp = (realStats && realStats.hp) || 100;
    const pb = hp * d;
    const sb = hp * sd;
    const avgB = (pb + sb) / 2;
    const maxB = Math.max(pb, sb);
    const minB = Math.min(pb, sb);
    const checkBulky = (a, mx, mn) => (defSp >= 16 && !GLASS_ATTACKER_ITEMS.has(itemId) && a >= 21500 && mn >= 17500)
      || (a >= 24500 && mn >= 19500)
      || (mx >= 29000 && mn >= 18000);
    const isBulky = checkBulky(avgB, maxB, minB);

    const seedBoost = getActiveSeedBoost(itemId, activeTerrains);
    let pbSeed = null;
    let sbSeed = null;
    let isBulkyWithSeed = isBulky;
    if (seedBoost) {
      const dSeed = seedBoost.boostStat === 'def' ? Math.floor(d * 1.5) : d;
      const sdSeed = seedBoost.boostStat === 'spd' ? Math.floor(sd * 1.5) : sd;
      pbSeed = hp * dSeed;
      sbSeed = hp * sdSeed;
      const avgBSeed = (pbSeed + sbSeed) / 2;
      const maxBSeed = Math.max(pbSeed, sbSeed);
      const minBSeed = Math.min(pbSeed, sbSeed);
      isBulkyWithSeed = isBulky || checkBulky(avgBSeed, maxBSeed, minBSeed);
    }
    const seedOnlyBulky = Boolean(!isBulky && isBulkyWithSeed);
    return {
      pb, sb, avgB, maxB, minB, defSp, isBulky,
      seedBoost, pbSeed, sbSeed, isBulkyWithSeed, seedOnlyBulky
    };
  }

  function isSlotBulky(realStats, spPoints, itemId, abilId, speciesId, activeTerrains = null) {
    const m = calcSlotBulkMetrics(realStats, spPoints, itemId, abilId, speciesId, activeTerrains);
    return Boolean(m.isBulky || m.isBulkyWithSeed);
  }

  /**
   * Evaluate High-Power (>=180 effective Atk/SpA, with Item/Ability/Weather/Terrain boosts) & Bulky counts.
   */
  function analyzePartyStatsProfile(resolvedSlots, mode = 'doubles') {
    const active = (resolvedSlots || []).filter(s => s && !s.empty);
    const activeCount = active.length;
    const requiredMin = activeCount >= 5 ? 2 : (activeCount >= 3 ? 1 : 0);
    const activeTerrains = collectActiveTeamTerrains(active);
    const activeWeathers = collectActiveTeamWeathers(active);
    const hasNeutralizingGas = active.some(s => s.shownAbilId === 'neutralizinggas');
    const cmdInfo = detectPartyCommanderInfo(active, mode);
    const highPowerSlots = [];
    const fieldBoostedSlots = [];
    const offenseMetricsBySlot = {};
    const bulkySlots = [];
    const bulkyMetricsBySlot = {};
    for (const s of active) {
      const offStats = getSlotOffenseRealStats(s);
      const offEval = calcEffectiveMaxOffense(
        offStats,
        s.shownAbilId,
        s.itemId,
        (s.activeSp && s.activeSp.types) || [],
        s.moves,
        activeTerrains,
        {
          speciesId: s.activeSp && s.activeSp.id,
          activeWeathers,
          hasNeutralizingGas,
          commanderBoost: Boolean(cmdInfo && cmdInfo.dondozoSlotIndex === s.slotIndex)
        }
      );
      offenseMetricsBySlot[s.slotIndex] = offEval;
      if (offEval.isHighPower) {
        highPowerSlots.push(s);
        if (offEval.fieldBoosted) fieldBoostedSlots.push(s);
      }
      const bulkEval = calcSlotBulkMetrics(s.realStats, s.slot && s.slot.sp, s.itemId, s.shownAbilId, s.activeSp && s.activeSp.id, activeTerrains);
      bulkyMetricsBySlot[s.slotIndex] = bulkEval;
      if (bulkEval.isBulky || bulkEval.isBulkyWithSeed) {
        bulkySlots.push(s);
      }
    }
    return {
      activeCount,
      requiredMin,
      highPowerThreshold: HIGH_POWER_STAT_THRESHOLD,
      activeTerrains: Array.from(activeTerrains),
      activeWeathers: Array.from(activeWeathers),
      highPowerSlots,
      offenseMetricsBySlot,
      fieldBoostedCount: fieldBoostedSlots.length,
      highPowerCount: highPowerSlots.length,
      lowFirepower: requiredMin > 0 && highPowerSlots.length < requiredMin,
      bulkySlots,
      bulkyMetricsBySlot,
      bulkyCount: bulkySlots.length,
      lowBulk: requiredMin > 0 && bulkySlots.length < requiredMin
    };
  }

  function isTrickRoomMinusSpeSlot(s, naturesMap) {
    const nat = naturesMap && s && s.slot ? naturesMap[s.slot.nature] : null;
    return Boolean(
      nat &&
      nat.minus === 'spe' &&
      Number((s.slot && s.slot.sp && s.slot.sp.spe) || 0) === 0 &&
      ((s.realStats && s.realStats.spe) || 999) <= 75
    );
  }

  function findPsyTerrainPriorityConflicts(active) {
    const psySetters = active.filter(s => s.shownAbilId === 'psychicsurge' || s.moves.some(m => m.id === 'psychicterrain'));
    if (!psySetters.length) return [];
    const conflicts = [];
    for (const s of active) {
      const prioMove = s.moves.find(m => m && m.cat !== 'Status' && ROLE_SETS.priority.has(m.id));
      if (!prioMove) continue;
      const setter = psySetters.find(st => st.slotIndex !== s.slotIndex) || psySetters[0];
      if (!setter) continue;
      conflicts.push({ setter, attacker: s, move: prioMove });
    }
    return conflicts;
  }

  function findGrassyEqConflicts(active) {
    const gSetters = active.filter(s => s.shownAbilId === 'grassysurge' || s.shownAbilId === 'seedsower' || s.moves.some(m => m.id === 'grassyterrain'));
    if (!gSetters.length) return [];
    const conflicts = [];
    for (const s of active) {
      const eqMove = s.moves.find(m => m && (m.id === 'earthquake' || m.id === 'bulldoze' || m.id === 'magnitude'));
      if (!eqMove) continue;
      const setter = gSetters.find(st => st.slotIndex !== s.slotIndex) || gSetters[0];
      if (!setter) continue;
      conflicts.push({ setter, attacker: s, move: eqMove });
    }
    return conflicts;
  }

  /**
   * Evaluate how well the party handles Opponent Tailwind (4 turns) and Opponent Trick Room (5 turns):
   * counter-speed/disruption, Protect/Redirection/WideGuard stalling, and bulky defensive switch cycles.
   */
  const CHOICE_LOCK_ITEMS = new Set(['choicescarf', 'choiceband', 'choicespecs']);
  const SCREEN_MITIGATE_MOVES = new Set(['reflect', 'lightscreen', 'auroraveil', 'partingshot', 'snarl', 'breakingswipe', 'willowisp']);
  const TAUNT_ENCORE_MOVES = new Set(['taunt', 'encore']);
  const TR_DENIAL_MOVES = new Set(['taunt', 'imprison', 'roar', 'whirlwind', 'dragontail']);
  const MAJOR_SPREAD_PRESSURE_TYPES = new Set(['Water', 'Ground', 'Fire', 'Ice', 'Rock', 'Fairy', 'Electric']);

  function analyzeSpeedFieldDefense(resolvedSlots, defense, roles, mode = 'doubles', statProfile = null) {
    const battleMode = normalizeBattleMode(mode);
    const active = (resolvedSlots || []).filter(s => s && !s.empty);
    if (!active.length) return null;

    const naturesMap = (typeof NATURES !== 'undefined' && NATURES) || root.NATURES || (root.POKEMON_DATA && root.POKEMON_DATA.NATURES) || {};
    const rh = (roles && roles.roleHolders) || {};
    const prof = statProfile || analyzePartyStatsProfile(active, battleMode);

    const usableProtectSlots = active.filter(s =>
      !CHOICE_LOCK_ITEMS.has(s.itemId) &&
      s.moves.some(m => ROLE_SETS.protect.has(m.id))
    );
    const protectCount = usableProtectSlots.length;
    const redirCount = (rh.redirection || []).length;
    const wideGuardCount = (rh.wideguard || []).length;
    const bulkyCount = prof.bulkyCount || 0;
    const intimidateCount = (rh.intimidate || []).length;
    const screenSupportCount = active.filter(s =>
      s.moves.some(m => SCREEN_MITIGATE_MOVES.has(m.id))
    ).length;

    const tailwindCount = (rh.tailwind || []).length;
    const trickRoomCount = (rh.trickroom || []).length;
    const speedDropCount = (rh.speedDrop || []).length;
    const fakeoutCount = (rh.fakeout || []).length;
    const tauntEncoreCount = active.filter(s => s.moves.some(m => TAUNT_ENCORE_MOVES.has(m.id))).length;
    const trDenialMoveCount = active.filter(s => s.moves.some(m => TR_DENIAL_MOVES.has(m.id))).length;
    const trSlowSlots = active.filter(s => (s.realStats.spe || 0) <= 68 || isTrickRoomMinusSpeSlot(s, naturesMap));

    const defRows = (defense && defense.rows) || [];
    const critCount = (defense && defense.criticalTypes ? defense.criticalTypes.length : 0);
    const majorNoResistTypes = defRows
      .filter(r => r.safeCount === 0 && MAJOR_SPREAD_PRESSURE_TYPES.has(r.type))
      .map(r => r.type);
    const psyConflicts = findPsyTerrainPriorityConflicts(active);
    const psyPriorityBlocked = psyConflicts.length > 0;
    const prioCount = roles ? (roles.priorityCount || 0) : 0;

    // 1. Opponent Tailwind (4 turns)
    let twScore = 50;
    const hasTwCounter = (tailwindCount + trickRoomCount + speedDropCount) > 0;
    if (tailwindCount > 0 || trickRoomCount > 0) twScore += 22;
    else if (speedDropCount > 0) twScore += 12;
    if (fakeoutCount > 0) twScore += 9;
    if (tauntEncoreCount > 0) twScore += 7;
    if (!hasTwCounter && fakeoutCount === 0 && tauntEncoreCount === 0) twScore -= 22;

    if (protectCount >= 4) twScore += 14;
    else if (protectCount >= 2) twScore += 5;
    else twScore -= 20;
    if (redirCount >= 1) twScore += 9;
    if (wideGuardCount >= 1) twScore += 12;
    else twScore -= 8;

    if (bulkyCount >= 2) twScore += 10;
    else if (bulkyCount === 0) twScore -= 14;
    if (intimidateCount > 0 || screenSupportCount > 0) twScore += 8;
    else twScore -= 6;
    if (critCount > 0) twScore -= Math.min(18, critCount * 9);
    if (majorNoResistTypes.length > 0) twScore -= Math.min(14, majorNoResistTypes.length * 7);
    if (psyPriorityBlocked) twScore -= 6;
    twScore = Math.max(0, Math.min(100, Math.round(twScore)));

    const twVerdict = twScore >= 66 ? 'favorable' : (twScore >= 42 ? 'caution' : 'vulnerable');

    // 2. Opponent Trick Room (5 turns)
    let trScore = 50;
    if (trickRoomCount > 0) trScore += 24;
    if (trSlowSlots.length >= 2) trScore += 14;
    else if (trSlowSlots.length === 1) trScore += 7;
    if (fakeoutCount > 0) trScore += 10;
    if (trDenialMoveCount > 0) trScore += 11;
    if (trickRoomCount === 0 && fakeoutCount === 0 && trDenialMoveCount === 0) trScore -= 18;
    if (trSlowSlots.length === 0 && trickRoomCount === 0) trScore -= 8;

    if (protectCount >= 4) trScore += 14;
    else if (protectCount >= 2) trScore += 5;
    else trScore -= 20;
    if (redirCount >= 1) trScore += 8;
    if (wideGuardCount >= 1) trScore += 12;
    else trScore -= 8;

    if (bulkyCount >= 2) trScore += 10;
    else if (bulkyCount === 0) trScore -= 14;
    if (intimidateCount > 0 || screenSupportCount > 0) trScore += 8;
    else trScore -= 6;
    if (critCount > 0) trScore -= Math.min(18, critCount * 9);
    if (majorNoResistTypes.length > 0) trScore -= Math.min(12, majorNoResistTypes.length * 6);
    if (psyPriorityBlocked) trScore -= 7;
    trScore = Math.max(0, Math.min(100, Math.round(trScore)));

    const trVerdict = trScore >= 66 ? 'favorable' : (trScore >= 42 ? 'caution' : 'vulnerable');

    return {
      battleMode,
      activeCount: active.length,
      common: {
        protectCount,
        redirCount,
        wideGuardCount,
        bulkyCount,
        intimidateCount,
        screenSupportCount,
        majorNoResistTypes,
        psyPriorityBlocked,
        prioCount
      },
      tailwind: {
        score: twScore,
        verdict: twVerdict,
        tailwindCount,
        trickRoomCount,
        speedDropCount,
        fakeoutCount,
        tauntEncoreCount,
        hasCounter: hasTwCounter
      },
      trickRoom: {
        score: trScore,
        verdict: trVerdict,
        trickRoomCount,
        fakeoutCount,
        trDenialMoveCount,
        trSlowSlots
      }
    };
  }

  function analyzeBuildAudits(resolvedSlots, offense, roles, mode = 'doubles', statProfile = null, speedFieldDefense = null, extraOpts = {}) {
    const battleMode = normalizeBattleMode(mode);
    const active = resolvedSlots.filter(s => !s.empty);
    const naturesMap = (typeof NATURES !== 'undefined' && NATURES) || root.NATURES || (root.POKEMON_DATA && root.POKEMON_DATA.NATURES) || {};
    const audits = [];
    if (!active.length) return audits;
    const toMonRef = (s, extra = {}) => ({
      slotIndex: s.slotIndex,
      speciesEntry: s.activeSp,
      baseSp: s.baseSp || s.activeSp,
      move: extra.move || null,
      type: extra.type || '',
      types: Array.isArray(extra.types) ? extra.types : null,
      note: extra.note || ''
    });

    // 1. Nature / SP investment vs damaging move category consistency
    for (const s of active) {
      let physStrong = 0;
      let specStrong = 0;
      for (const mv of s.moves) {
        const id = mv.id || normId(mv.name);
        if (mv.cat === 'Status' || (mv.bp || 0) < 65) continue;
        if (id === 'bodypress' || id === 'foulplay') continue;
        if (mv.cat === 'Physical') physStrong++;
        else if (mv.cat === 'Special') specStrong++;
      }
      const nat = naturesMap[s.slot.nature] || {};
      const sp = s.slot.sp || {};
      const atkSp = Number(sp.atk || 0);
      const spaSp = Number(sp.spa || 0);

      if (physStrong > 0 && specStrong === 0 && (nat.minus === 'atk' || nat.plus === 'spa' || (spaSp >= 12 && atkSp < spaSp))) {
        audits.push({
          id: `build_phys_${s.slotIndex}`,
          severity: 'crit',
          slotIndex: s.slotIndex,
          involvedMons: [toMonRef(s)],
          key: 'auditBuildMismatchPhys',
          params: { slot: s.slotIndex + 1, name: s.activeSp, nature: s.slot.nature, spaSp }
        });
      } else if (specStrong > 0 && physStrong === 0 && (nat.minus === 'spa' || nat.plus === 'atk' || (atkSp >= 12 && spaSp < atkSp))) {
        audits.push({
          id: `build_spec_${s.slotIndex}`,
          severity: 'crit',
          slotIndex: s.slotIndex,
          involvedMons: [toMonRef(s)],
          key: 'auditBuildMismatchSpec',
          params: { slot: s.slotIndex + 1, name: s.activeSp, nature: s.slot.nature, atkSp }
        });
      }

      if (!s.itemId) {
        const useRanked = !extraOpts || extraOpts.metaSource !== 'sim';
        const rItems = useRanked
          ? getRankedHeldItemsForSpecies(s.activeSp.id, battleMode, { party: active, excludeSlotIndex: s.slotIndex, limit: 5 })
          : null;
        const suggItems = rItems
          ? rItems.items.filter(x => !x.conflictInParty && !x.missingTerrain).slice(0, 3)
          : [];
        if (suggItems.length) {
          audits.push({
            id: `missing_item_${s.slotIndex}`,
            severity: 'warn',
            slotIndex: s.slotIndex,
            involvedMons: [toMonRef(s)],
            key: 'auditMissingItemRanked',
            params: {
              slot: s.slotIndex + 1,
              name: s.activeSp,
              items: suggItems.map(x => x.itemEntry)
            }
          });
        } else {
          audits.push({
            id: `missing_item_${s.slotIndex}`,
            severity: 'warn',
            slotIndex: s.slotIndex,
            involvedMons: [toMonRef(s)],
            key: 'auditMissingItem',
            params: { slot: s.slotIndex + 1, name: s.activeSp }
          });
        }
      }
    }

    // 1B. Duplicate Held Items (Champions Item Clause) + Ranked Alternative Suggestion
    const itemHolders = new Map();
    for (const s of active) {
      if (!s.itemId) continue;
      if (!itemHolders.has(s.itemId)) itemHolders.set(s.itemId, []);
      itemHolders.get(s.itemId).push(s);
    }
    const itemsMapForAudit = getItems();
    const useRankedItemsForAudit = !extraOpts || extraOpts.metaSource !== 'sim';
    for (const [dupItemId, holders] of itemHolders.entries()) {
      if (holders.length < 2) continue;
      const dupItemEntry = itemsMapForAudit[dupItemId] || (holders[0] && holders[0].itemEntry) || { id: dupItemId, name: dupItemId };
      let altSlot = null;
      let altItem = null;
      if (useRankedItemsForAudit) {
        for (const h of holders) {
          const ri = getRankedHeldItemsForSpecies(h.activeSp.id, battleMode, { party: active, excludeSlotIndex: -1, limit: 6 });
          if (!ri) continue;
          const isMegaSlot = Boolean(h.megaSp || (h.activeSp && isMegaForme(h.activeSp.forme)));
          const cand = ri.items.find(x => x.itemId !== dupItemId && !x.conflictInParty && !x.missingTerrain && (isMegaSlot || !x.isMegaStone));
          if (cand && (!altItem || cand.rank < altItem.rank)) {
            altSlot = h;
            altItem = cand;
          }
        }
      }
      if (altSlot && altItem) {
        audits.push({
          id: `dup_item_${dupItemId}`,
          severity: 'crit',
          slotIndex: holders[0].slotIndex,
          involvedMons: holders.map(h => toMonRef(h)),
          key: 'auditDupItemRanked',
          params: {
            item: dupItemEntry,
            slots: holders.map(h => ({ slot: h.slotIndex + 1, sp: h.activeSp })),
            altSlot: altSlot.slotIndex + 1,
            altMon: altSlot.activeSp,
            altItem: altItem.itemEntry,
            altRank: altItem.rank
          }
        });
      } else {
        audits.push({
          id: `dup_item_${dupItemId}`,
          severity: 'crit',
          slotIndex: holders[0].slotIndex,
          involvedMons: holders.map(h => toMonRef(h)),
          key: 'auditDupItem',
          params: {
            item: dupItemEntry,
            slots: holders.map(h => ({ slot: h.slotIndex + 1, sp: h.activeSp }))
          }
        });
      }
    }

    // 2. Dedicated Special / Physical carry concentration & Intimidate exposure
    const dedicatedSpec = [];
    const dedicatedPhys = [];
    let intimidatePunishers = 0;
    for (const s of active) {
      if (['defiant', 'competitive', 'clearbody', 'mirrorarmor', 'whitesmoke', 'innerfocus', 'oblivious', 'owntempo', 'scrappy', 'fullmetalbody'].includes(s.shownAbilId)) {
        intimidatePunishers++;
      }
      const dmgRole = classifySlotDamageRole(s);
      if (dmgRole.isSpecDedicated && (!dmgRole.isPhysDedicated || dmgRole.specScore >= dmgRole.physScore)) dedicatedSpec.push(s);
      else if (dmgRole.isPhysDedicated) dedicatedPhys.push(s);
    }

    if (active.length >= 4 && dedicatedSpec.length === 1 && dedicatedPhys.length >= 2) {
      audits.push({
        id: 'sole_special_carry',
        severity: 'warn',
        slotIndex: dedicatedSpec[0].slotIndex,
        involvedMons: [toMonRef(dedicatedSpec[0])],
        key: 'auditSoleSpecial',
        params: { name: dedicatedSpec[0].activeSp, physCount: dedicatedPhys.length, antiIntim: intimidatePunishers }
      });
    } else if (active.length >= 4 && dedicatedPhys.length === 1 && dedicatedSpec.length >= 2) {
      audits.push({
        id: 'sole_physical_carry',
        severity: 'warn',
        slotIndex: dedicatedPhys[0].slotIndex,
        involvedMons: [toMonRef(dedicatedPhys[0])],
        key: 'auditSolePhysical',
        params: { name: dedicatedPhys[0].activeSp, specCount: dedicatedSpec.length }
      });
    }

    // 3. Weather-dependent moves & Weather Anti-Synergy
    const auditTeamCtx = detectTeamContext(resolvedSlots);
    const sunSetter = active.find(s => ['drought', 'orichalcumpulse'].includes(s.shownAbilId) || s.moves.some(m => m.id === 'sunnyday'));
    const rainSetter = active.find(s => s.shownAbilId === 'drizzle' || s.moves.some(m => m.id === 'raindance'));
    const hasSunSetter = Boolean(sunSetter);
    for (const s of active) {
      const hasMegaSol = s.includeModifiers !== false && s.shownAbilId === 'megasol';
      const hasSolar = s.moves.some(m => m.id === 'solarbeam' || m.id === 'solarblade');
      const hasWeatherBall = s.moves.some(m => m.id === 'weatherball');
      if (hasSolar && !hasMegaSol) {
        const solarMons = [toMonRef(s)];
        if (sunSetter && sunSetter.slotIndex !== s.slotIndex) solarMons.push(toMonRef(sunSetter));
        if (hasSunSetter && hasWeatherBall) {
          audits.push({
            id: `sun_double_dep_${s.slotIndex}`,
            severity: 'warn',
            slotIndex: s.slotIndex,
            involvedMons: solarMons,
            key: 'auditSunDoubleDependence',
            params: { name: s.activeSp }
          });
        } else {
          audits.push({
            id: `solar_dep_${s.slotIndex}`,
            severity: hasSunSetter ? 'info' : 'crit',
            slotIndex: s.slotIndex,
            involvedMons: solarMons,
            key: hasSunSetter ? 'auditSolarConditional' : 'auditSolarNoSun',
            params: { name: s.activeSp }
          });
        }
      }
      if (sunSetter && !rainSetter && (s.activeSp.types || []).includes('Water')) {
        const wMove = s.moves.find(m => resolveMoveEffectiveType(m, s.shownAbilId, auditTeamCtx, s.includeModifiers !== false) === 'Water' && m.cat !== 'Status' && (m.bp || 0) >= 50 && m.id !== 'hydrosteam');
        if (wMove) {
          const cfMons = [toMonRef(s, { move: wMove })];
          if (sunSetter.slotIndex !== s.slotIndex) cfMons.push(toMonRef(sunSetter));
          audits.push({
            id: `weather_anti_sun_${s.slotIndex}`,
            severity: 'warn',
            slotIndex: s.slotIndex,
            involvedMons: cfMons,
            key: 'auditSunWaterConflict',
            params: { slot: s.slotIndex + 1, name: s.activeSp, move: wMove, setter: sunSetter.activeSp }
          });
        }
      }
      if (rainSetter && !sunSetter && !hasMegaSol && (s.activeSp.types || []).includes('Fire')) {
        const fMove = s.moves.find(m => resolveMoveEffectiveType(m, s.shownAbilId, auditTeamCtx, s.includeModifiers !== false) === 'Fire' && m.cat !== 'Status' && (m.bp || 0) >= 50);
        if (fMove) {
          const cfMons = [toMonRef(s, { move: fMove })];
          if (rainSetter.slotIndex !== s.slotIndex) cfMons.push(toMonRef(rainSetter));
          audits.push({
            id: `weather_anti_rain_${s.slotIndex}`,
            severity: 'warn',
            slotIndex: s.slotIndex,
            involvedMons: cfMons,
            key: 'auditRainFireConflict',
            params: { slot: s.slotIndex + 1, name: s.activeSp, move: fMove, setter: rainSetter.activeSp }
          });
        }
      }
    }

    const isTrickRoomMinusSpeTier = (s, nat) => isTrickRoomMinusSpeSlot(s, naturesMap);

    // 3c. Wasted -Spe Natures vs Intentional TR-tier -Spe Speed Drops
    const metaSource = (extraOpts && extraOpts.metaSource) || 'ranked';
    const hasTrickRoomOnTeam = roles.roleHolders.trickroom.length > 0;
    if (!hasTrickRoomOnTeam) {
      for (const s of active) {
        const nat = naturesMap[s.slot.nature] || {};
        if (nat.minus !== 'spe') continue;
        if (s.moves.some(m => m.id === 'gyroball')) continue;
        const hasAnySpec = s.moves.some(m => m.cat === 'Special' && (m.bp || 0) >= 40);
        const hasAnyPhys = s.moves.some(m => m.cat === 'Physical' && (m.bp || 0) >= 40);
        let suggestedNat = (nat.plus === 'atk' && !hasAnySpec) ? 'Adamant' : ((nat.plus === 'spa' && !hasAnyPhys) ? 'Modest' : '');
        if (!suggestedNat) continue;
        if (metaSource !== 'sim') {
          const rProf = getRankedProfileForSpecies(s.activeSp.id, battleMode);
          if (rProf && Array.isArray(rProf.topNatures)) {
            const rankedNonMinusSpe = rProf.topNatures.find(n => {
              const info = naturesMap[n.nature];
              if (!info || !info.plus || info.minus === 'spe') return false;
              if (info.minus === 'atk' && hasAnyPhys) return false;
              if (info.minus === 'spa' && hasAnySpec) return false;
              if (info.plus === 'atk' && !hasAnyPhys) return false;
              if (info.plus === 'spa' && !hasAnySpec) return false;
              return true;
            });
            if (rankedNonMinusSpe) suggestedNat = rankedNonMinusSpe.nature;
          }
        }
        if (isTrickRoomMinusSpeTier(s, nat)) {
          const neutralSpe = (s.activeSp && s.activeSp.bs && s.activeSp.bs.spe ? s.activeSp.bs.spe : 60) + 20;
          audits.push({
            id: `tr_counter_minus_spe_${s.slotIndex}`,
            severity: 'info',
            slotIndex: s.slotIndex,
            involvedMons: [toMonRef(s, { note: `S ${s.realStats.spe}` })],
            key: 'auditTrCounterMinusSpeed',
            params: {
              slot: s.slotIndex + 1,
              name: s.activeSp,
              nature: s.slot.nature,
              spe: s.realStats.spe,
              suggestedNature: suggestedNat,
              diff: Math.max(1, neutralSpe - (s.realStats.spe || 0))
            }
          });
        } else {
          audits.push({
            id: `wasted_minus_spe_${s.slotIndex}`,
            severity: 'warn',
            slotIndex: s.slotIndex,
            involvedMons: [toMonRef(s)],
            key: 'auditWastedMinusSpeed',
            params: { slot: s.slotIndex + 1, name: s.activeSp, nature: s.slot.nature, suggestedNature: suggestedNat }
          });
        }
      }
    }

    // 3d. Accuracy Reliability Checks (Sole Type Coverage <= 85% or Heavy Miss Concentration)
    const snowSetter = active.some(p => p.shownAbilId === 'snowwarning' || p.moves.some(m => m.id === 'snowscape' || m.id === 'hail'));
    const movesByType = new Map();
    const missProneEntries = [];
    for (const s of active) {
      const hasVictoryStarAlly = battleMode === 'doubles' && active.some(p => p !== s && p.shownAbilId === 'victorystar');
      for (const mv of s.moves) {
        if (!mv || mv.cat === 'Status') continue;
        let tp = resolveMoveEffectiveType(mv, s.shownAbilId, auditTeamCtx, s.includeModifiers !== false);
        if (mv.id === 'weatherball' && tp === 'Normal') {
          if (s.shownAbilId === 'megasol') tp = 'Fire';
          else if (s.shownAbilId === 'drizzle' || (rainSetter && !sunSetter)) tp = 'Water';
          else if (s.shownAbilId === 'drought' || s.shownAbilId === 'orichalcumpulse' || (sunSetter && !rainSetter)) tp = 'Fire';
          else if (s.shownAbilId === 'snowwarning' || snowSetter) tp = 'Ice';
        }
        const effBp = (mv.id === 'weatherball' && tp !== 'Normal') ? 100 : (mv.bp || 0);
        if (effBp < 55) continue;
        if (!movesByType.has(tp)) movesByType.set(tp, []);
        const acc = getEffectiveMoveAccuracy(mv, {
          abilityId: s.shownAbilId,
          itemId: s.itemId,
          rainSetter,
          snowSetter,
          hasVictoryStarAlly
        });
        movesByType.get(tp).push({ slot: s, mv, acc });
        if (acc > 0 && acc <= 90) missProneEntries.push({ slot: s, mv, acc });
      }
    }
    for (const [tp, list] of movesByType.entries()) {
      if (list.length === 1 && list[0].acc <= 85 && (list[0].slot.activeSp.types || []).includes(tp)) {
        audits.push({
          id: `sole_low_acc_${tp}_${list[0].slot.slotIndex}`,
          severity: 'warn',
          slotIndex: list[0].slot.slotIndex,
          involvedMons: [toMonRef(list[0].slot, { move: list[0].mv, note: `${list[0].acc}%` })],
          key: 'auditSoleLowAccType',
          params: { type: tp, name: list[0].slot.activeSp, move: list[0].mv, acc: list[0].acc }
        });
      }
    }
    if (active.length >= 4 && missProneEntries.length >= 4) {
      audits.push({
        id: 'multi_miss_moves',
        severity: 'info',
        involvedMons: missProneEntries.slice(0, 6).map(e => toMonRef(e.slot, { move: e.mv, note: `${e.acc}%` })),
        key: 'auditMultiLowAccMoves',
        params: {
          count: missProneEntries.length,
          slots: missProneEntries.slice(0, 4).map(e => ({ slot: e.slot.slotIndex + 1, sp: e.slot.activeSp, move: e.mv, acc: e.acc }))
        }
      });
    }

    // 3b. Terrain Seed items without matching Terrain setter (ability or move)
    const missingSeeds = findMissingSeedTerrains(active);
    for (const ms of missingSeeds) {
      const seedSlotObj = active.find(x => x.slotIndex === ms.slotIndex);
      audits.push({
        id: `seed_no_terrain_${ms.slotIndex}`,
        severity: 'warn',
        slotIndex: ms.slotIndex,
        involvedMons: seedSlotObj ? [toMonRef(seedSlotObj)] : [],
        itemId: ms.itemId,
        terrainSpec: ms.spec,
        key: 'auditSeedNoTerrain',
        params: {
          slot: ms.slot,
          name: ms.activeSp,
          item: ms.itemEntry,
          terrain: ms.spec.terrainLabel
        }
      });
    }

    // 4. Mode-specific Turn-Order & Spread Friendly-Fire Risks
    if (battleMode === 'doubles' && active.length >= 4) {
      if (roles.speedControlCount === 0) {
        audits.push({ id: 'dbl_no_speed_ctrl', severity: 'warn', key: 'auditNoSpeedCtrl', params: {} });
      } else if (roles.speedControlCount === 1 && roles.roleHolders.tailwind.length === 0 && roles.roleHolders.trickroom.length === 0) {
        const dropHolder = roles.roleHolders.speedDrop[0];
        if (dropHolder && dropHolder.detail && dropHolder.detail.move) {
          audits.push({
            id: 'dbl_single_speed_drop',
            severity: 'warn',
            slotIndex: dropHolder.slotIndex,
            involvedMons: [toMonRef(dropHolder, { move: dropHolder.detail.move })],
            key: 'auditSingleSpeedDropCtrl',
            params: { name: dropHolder.activeSp, move: dropHolder.detail.move }
          });
        }
      }
      const trUsers = roles.roleHolders.trickroom.length;
      const fakeOutUsers = roles.roleHolders.fakeout.length;
      const wideGuardUsers = roles.roleHolders.wideguard.length;
      const redirUsers = roles.roleHolders.redirection.length;
      if (active.length >= 5 && fakeOutUsers === 0 && wideGuardUsers === 0 && redirUsers <= 1) {
        audits.push({
          id: 'dbl_no_fakeout_wideguard',
          severity: 'warn',
          involvedMons: (roles.roleHolders.redirection || []).map(h => toMonRef(h)),
          key: 'auditNoFakeoutNoWideguard',
          params: { redirCount: redirUsers }
        });
      }
      const tauntPhaze = active.filter(s => s.moves.some(m => TR_DENIAL_MOVES.has(m.id))).length;
      const trSlowCount = active.filter(s => (s.realStats.spe || 0) <= 68).length;
      const trMinusSpeCount = active.filter(s => isTrickRoomMinusSpeTier(s, naturesMap[s.slot.nature])).length;
      if (trUsers === 0 && fakeOutUsers === 0 && tauntPhaze === 0 && trSlowCount < 2 && trMinusSpeCount === 0) {
        audits.push({ id: 'dbl_tr_exposed', severity: 'warn', key: 'auditTrDenialGap', params: {} });
      }

      for (const s of active) {
        if (!['choicescarf', 'choiceband', 'choicespecs'].includes(s.itemId)) continue;
        const allyHitMv = s.moves.find(m => ROLE_SETS.allyHitSpread.has(m.id));
        if (!allyHitMv) continue;
        const allyMvType = resolveMoveEffectiveType(allyHitMv, s.shownAbilId, auditTeamCtx, s.includeModifiers !== false);
        const partners = active.filter(p => p.slotIndex !== s.slotIndex);
        const safePartners = partners.filter(p => p.defense[allyMvType].mult === 0 || p.shownAbilId === 'telepathy');
        const weakPartners = partners.filter(p => p.defense[allyMvType].mult >= 1.5);
        if (partners.length >= 2 && safePartners.length <= 1) {
          audits.push({
            id: `scarf_ally_spread_${s.slotIndex}`,
            severity: 'warn',
            slotIndex: s.slotIndex,
            involvedMons: [
              toMonRef(s, { move: allyHitMv }),
              ...safePartners.map(p => toMonRef(p, { note: '0×' })),
              ...weakPartners.slice(0, 3).map(p => toMonRef(p, { type: allyMvType, note: `${p.defense[allyMvType].mult}×` }))
            ],
            key: 'auditChoiceSpreadTrap',
            params: { name: s.activeSp, move: allyHitMv, moveType: allyMvType, safeCount: safePartners.length }
          });
        } else if (partners.length >= 2 && safePartners.length <= 2 && weakPartners.length >= 2) {
          audits.push({
            id: `scarf_ally_spread_${s.slotIndex}`,
            severity: 'warn',
            slotIndex: s.slotIndex,
            involvedMons: [
              toMonRef(s, { move: allyHitMv }),
              ...weakPartners.map(p => toMonRef(p, { type: allyMvType, note: `${p.defense[allyMvType].mult}×` }))
            ],
            key: 'auditChoiceSpreadTrapWeak',
            params: {
              name: s.activeSp,
              move: allyHitMv,
              moveType: allyMvType,
              safeCount: safePartners.length,
              weakCount: weakPartners.length,
              slots: weakPartners.map(p => ({ slot: p.slotIndex + 1, sp: p.activeSp }))
            }
          });
        }
      }
    } else if (battleMode === 'singles' && active.length >= 4) {
      const rockWeakSlots = active.filter(s => s.defense.Rock.mult >= 2);
      if (rockWeakSlots.length >= 2 && roles.roleHolders.hazardRemoval.length === 0) {
        audits.push({
          id: 'sgl_sr_exposed',
          severity: 'warn',
          involvedMons: rockWeakSlots.map(s => toMonRef(s, { type: 'Rock', note: `${s.defense.Rock.mult}×` })),
          key: 'auditStealthRockGap',
          params: {
            count: rockWeakSlots.length,
            slots: rockWeakSlots.map(s => ({ slot: s.slotIndex + 1, sp: s.activeSp }))
          }
        });
      }
    }

    // 3e. Self-Terrain vs Ally Moves Conflict (Psychic Terrain x Priority, Grassy Terrain x EQ/Bulldoze)
    for (const cf of findPsyTerrainPriorityConflicts(active)) {
      audits.push({
        id: `psy_prio_conflict_${cf.attacker.slotIndex}`,
        severity: 'warn',
        slotIndex: cf.attacker.slotIndex,
        involvedMons: [toMonRef(cf.setter), toMonRef(cf.attacker, { move: cf.move })],
        key: 'auditPsyTerrainPriorityConflict',
        params: {
          setterSlot: cf.setter.slotIndex + 1,
          setter: cf.setter.activeSp,
          slot: cf.attacker.slotIndex + 1,
          name: cf.attacker.activeSp,
          move: cf.move
        }
      });
    }
    for (const gf of findGrassyEqConflicts(active)) {
      audits.push({
        id: `grassy_eq_conflict_${gf.attacker.slotIndex}`,
        severity: 'warn',
        slotIndex: gf.attacker.slotIndex,
        involvedMons: [toMonRef(gf.setter), toMonRef(gf.attacker, { move: gf.move })],
        key: 'auditGrassyEqConflict',
        params: {
          setterSlot: gf.setter.slotIndex + 1,
          setter: gf.setter.activeSp,
          slot: gf.attacker.slotIndex + 1,
          name: gf.attacker.activeSp,
          move: gf.move
        }
      });
    }

    // 3f. Regulation M-D Item & Synergy Audits (Assault Vest + Status, Orbs without synergy, Commander pairing, Slow Start)
    const ORB_SYNERGY_ABS = new Set(['guts', 'toxicboost', 'flareboost', 'marvelscale', 'quickfeet', 'poisonheal', 'magicguard', 'synchronize', 'immunity', 'waterveil']);
    const ORB_SYNERGY_MOVES = new Set(['facade', 'trick', 'switcheroo', 'fling', 'psychoshift']);
    const SLOWSTART_FIX_MOVES = new Set(['doodle', 'skillswap', 'simplebeam', 'worryseed', 'gastroacid', 'entrainment']);
    const hasGasOrSwapAlly = (slotIdx) => active.some(p =>
      p.slotIndex !== slotIdx && (
        p.shownAbilId === 'neutralizinggas' ||
        (p.moves || []).some(m => m && SLOWSTART_FIX_MOVES.has(m.id))
      )
    );
    const partyCommanderInfo = detectPartyCommanderInfo(active, battleMode);
    for (const s of active) {
      if (s.itemId === 'assaultvest') {
        const blockedStatus = (s.moves || []).filter(m => m && m.cat === 'Status');
        if (blockedStatus.length) {
          audits.push({
            id: `av_status_conflict_${s.slotIndex}`,
            severity: 'warn',
            slotIndex: s.slotIndex,
            involvedMons: [toMonRef(s, { move: blockedStatus[0] })],
            key: 'auditAssaultVestStatus',
            params: {
              slot: s.slotIndex + 1,
              name: s.activeSp,
              move: blockedStatus[0],
              count: blockedStatus.length
            }
          });
        }
      }
      if (ORB_STATUS_ITEMS.has(s.itemId)) {
        const baseAb = normId(s.baseAbilId || s.shownAbilId);
        const isCommanderSelfKoTech = battleMode === 'doubles' && isTatsugiriSpeciesId((s.baseSp && s.baseSp.id) || s.activeSp.id) && (s.shownAbilId === 'commander' || baseAb === 'commander') && Boolean(partyCommanderInfo);
        const hasAbSynergy = ORB_SYNERGY_ABS.has(s.shownAbilId) || (s.itemId === 'toxicorb' && s.shownAbilId === 'toxicboost');
        const hasMoveSynergy = (s.moves || []).some(m => m && ORB_SYNERGY_MOVES.has(m.id));
        if (!hasAbSynergy && !hasMoveSynergy && !isCommanderSelfKoTech) {
          audits.push({
            id: `orb_no_synergy_${s.slotIndex}`,
            severity: 'warn',
            slotIndex: s.slotIndex,
            involvedMons: [toMonRef(s)],
            key: 'auditOrbNoSynergy',
            params: {
              slot: s.slotIndex + 1,
              name: s.activeSp,
              item: s.itemEntry || { id: s.itemId, name: s.itemId }
            }
          });
        }
      }
      if (s.shownAbilId === 'slowstart' && !hasGasOrSwapAlly(s.slotIndex)) {
        audits.push({
          id: `slowstart_no_support_${s.slotIndex}`,
          severity: 'info',
          slotIndex: s.slotIndex,
          involvedMons: [toMonRef(s)],
          key: 'auditSlowStartNoSupport',
          params: {
            slot: s.slotIndex + 1,
            name: s.activeSp
          }
        });
      }
    }
    if (battleMode === 'doubles' && !partyCommanderInfo) {
      const cmdTatsu = active.find(s => {
        const baseId = normId((s.baseSp && s.baseSp.id) || (s.activeSp && s.activeSp.id));
        const baseAb = normId(s.baseAbilId || s.shownAbilId);
        return isTatsugiriSpeciesId(baseId) && (s.shownAbilId === 'commander' || baseAb === 'commander');
      });
      if (cmdTatsu) {
        audits.push({
          id: `commander_no_dondozo_${cmdTatsu.slotIndex}`,
          severity: 'warn',
          slotIndex: cmdTatsu.slotIndex,
          involvedMons: [toMonRef(cmdTatsu)],
          key: 'auditCommanderNoDondozo',
          params: {
            slot: cmdTatsu.slotIndex + 1,
            name: cmdTatsu.activeSp
          }
        });
      }
    }

    // 4b. High-Power (>=180) & Bulky Archtype Deficit Checks
    const prof = statProfile || analyzePartyStatsProfile(active, battleMode);
    if (prof.lowFirepower) {
      audits.push({
        id: 'low_high_power',
        severity: 'warn',
        involvedMons: (prof.highPowerSlots || []).map(s => toMonRef(s)),
        key: 'auditLowFirepower',
        params: { count: prof.highPowerCount, total: prof.activeCount, threshold: prof.highPowerThreshold }
      });
    }
    if (prof.lowBulk) {
      audits.push({
        id: 'low_bulk_mons',
        severity: 'warn',
        involvedMons: (prof.bulkySlots || []).map(s => toMonRef(s)),
        key: 'auditLowBulk',
        params: { count: prof.bulkyCount, total: prof.activeCount }
      });
    }

    // 4c. Opponent Tailwind / Trick Room Stall & Defensive Cycle Audit
    if (battleMode === 'doubles' && active.length >= 4 && speedFieldDefense) {
      const twVuln = speedFieldDefense.tailwind.verdict === 'vulnerable';
      const trVuln = speedFieldDefense.trickRoom.verdict === 'vulnerable';
      if (twVuln || trVuln) {
        const stallSlotMap = new Map();
        for (const h of [...(roles.roleHolders.protect || []), ...(roles.roleHolders.redirection || []), ...(roles.roleHolders.wideguard || []), ...(prof.bulkySlots || [])]) {
          if (h && !stallSlotMap.has(h.slotIndex)) stallSlotMap.set(h.slotIndex, toMonRef(h));
        }
        audits.push({
          id: 'opp_speed_field_exposed',
          severity: (twVuln && trVuln) ? 'warn' : 'info',
          involvedMons: [...stallSlotMap.values()],
          key: 'auditSpeedFieldExposed',
          params: {
            prot: speedFieldDefense.common.protectCount,
            redir: speedFieldDefense.common.redirCount,
            wg: speedFieldDefense.common.wideGuardCount,
            bulky: speedFieldDefense.common.bulkyCount
          }
        });
      }
    }

    // 4d. Multiple Mega Stones / Mega Evolutions Warning (1 Mega per Battle Rule)
    const megaHolders = active.filter(s => (s.itemEntry && s.itemEntry.mega) || (s.baseSp && isMegaForme(s.baseSp.forme)));
    if (megaHolders.length >= 2) {
      const slotEntries = megaHolders.map(s => ({ slot: s.slotIndex + 1, sp: s.activeSp }));
      const isPickedSubset = Boolean(extraOpts && extraOpts.isPickedSubset);
      audits.push({
        id: isPickedSubset ? 'multi_mega_picked' : 'multi_mega_roster',
        severity: isPickedSubset ? 'crit' : 'warn',
        involvedMons: megaHolders.map(s => toMonRef(s)),
        key: isPickedSubset ? 'auditMultiMegaPicked' : 'auditMultiMegaRoster',
        params: {
          count: megaHolders.length,
          unused: megaHolders.length - 1,
          slots: slotEntries
        }
      });
    }

    // 5. Ranked S-Tier Threat Exposure Audit (Doubles & Singles)
    const metaThreatsRef = extraOpts && extraOpts.metaThreats;
    if (active.length >= 4 && metaThreatsRef && Array.isArray(metaThreatsRef.rows)) {
      const topSVuln = metaThreatsRef.rows
        .filter(r => r.verdict === 'vulnerable' && ((r.metaRisk && r.metaRisk.tier === 'S') || (r.rankedRank && r.rankedRank <= 10)))
        .sort((a, b) => ((b.partyRisk ? b.partyRisk.score : 0) - (a.partyRisk ? a.partyRisk.score : 0)) || ((a.rankedRank || 99) - (b.rankedRank || 99)));
      if (topSVuln.length >= 2) {
        audits.push({
          id: 'ranked_s_threats_exposed',
          severity: topSVuln.length >= 4 ? 'crit' : 'warn',
          key: 'auditRankedTopThreatsExposed',
          params: {
            count: topSVuln.length,
            threats: topSVuln.slice(0, 3).map(r => r.speciesEntry)
          }
        });
      }
    }

    // 6. Party Meta-Offense Pressure Audit (works in both Doubles & Singles)
    if (active.length >= 3 && metaThreatsRef && metaThreatsRef.metaPressure && metaThreatsRef.metaPressure.coreThreatCount > 0) {
      const mp = metaThreatsRef.metaPressure;
      const topUnpressured = (mp.unpressuredThreats || []).slice(0, 3).map(r => r.speciesEntry);
      const strongRefs = (mp.strongMetaSlots || []).map(x => toMonRef(x.slot, { note: `${x.strongCount}/${mp.coreThreatCount}` }));
      const strongSlotsParam = (mp.strongMetaSlots || []).map(x => ({ slot: x.slotIndex + 1, sp: x.speciesEntry }));
      if (mp.level === 'none') {
        audits.push({
          id: 'meta_pressure_none',
          severity: active.length >= 4 ? 'crit' : 'warn',
          key: 'auditMetaPressureNone',
          params: {
            coreCount: mp.coreThreatCount,
            threshold: mp.slotThreshold,
            pressured: mp.pressuredCount,
            threats: topUnpressured
          }
        });
      } else if (mp.level === 'few') {
        audits.push({
          id: 'meta_pressure_few',
          severity: 'warn',
          involvedMons: strongRefs,
          key: 'auditMetaPressureFew',
          params: {
            count: mp.strongSlotCount,
            coreCount: mp.coreThreatCount,
            threshold: mp.slotThreshold,
            pressured: mp.pressuredCount,
            slots: strongSlotsParam,
            threats: topUnpressured
          }
        });
      } else if (mp.level === 'many' && audits.length <= 2) {
        audits.push({
          id: 'meta_pressure_many',
          severity: 'info',
          involvedMons: strongRefs,
          key: 'auditMetaPressureMany',
          params: {
            count: mp.strongSlotCount,
            coreCount: mp.coreThreatCount,
            pressured: mp.pressuredCount,
            pct: mp.pressuredPct,
            slots: strongSlotsParam
          }
        });
      }
    }

    // 7. Single-move offensive coverage warning (types with only 1 super-effective move across party)
    if (active.length >= 3 && offense && Array.isArray(offense.singleHitTypes) && offense.singleHitTypes.length > 0) {
      const singleHitSet = new Set(offense.singleHitTypes);
      const orderedSingle = OFFENSE_PRIORITY_ORDER.filter(tp => singleHitSet.has(tp));
      const rowMap = new Map((offense.rows || []).map(r => [r.type, r]));
      const singleMonMap = new Map();
      for (const tp of orderedSingle) {
        const r = rowMap.get(tp);
        const h = r && r.hits && r.hits[0];
        if (!h || !h.slot) continue;
        const mKey = `${h.slot.slotIndex}|${h.moveId || (h.move && h.move.id) || ''}`;
        if (!singleMonMap.has(mKey)) {
          singleMonMap.set(mKey, toMonRef(h.slot, { move: h.move, types: [tp] }));
        } else {
          singleMonMap.get(mKey).types.push(tp);
        }
      }
      audits.push({
        id: 'offense_single_hit_types',
        severity: 'warn',
        involvedMons: [...singleMonMap.values()].slice(0, 6),
        key: 'auditOffenseSingleHitTypes',
        params: {
          count: orderedSingle.length,
          types: orderedSingle.slice(0, 5)
        }
      });
    }

    return audits;
  }

  const OFFENSE_PRIORITY_ORDER = [
    'Steel', 'Fairy', 'Ground', 'Water', 'Fire', 'Electric',
    'Ice', 'Fighting', 'Dark', 'Ghost', 'Dragon', 'Rock',
    'Flying', 'Grass', 'Poison', 'Psychic', 'Bug', 'Normal'
  ];

  function collectNeededRolesForEmptySlot(resolvedSlots, roles, audits, mode) {
    const active = resolvedSlots.filter(s => !s.empty);
    const needed = [];
    const pushNeed = (id, labelKey, roleKeys, moveIds, finderRoleKey, extra = {}) => {
      needed.push({ id, labelKey, roleKeys, moveIds, finderRoleKey, ...extra });
    };

    const seenTerrains = new Set();
    for (const a of (audits || [])) {
      if (String(a.id || '').startsWith('seed_no_terrain_') && a.terrainSpec && !seenTerrains.has(a.terrainSpec.terrain)) {
        seenTerrains.add(a.terrainSpec.terrain);
        pushNeed(a.terrainSpec.roleId, a.terrainSpec.roleLabelKey, ['weatherTerrain'], [a.terrainSpec.moveId], 'weatherTerrain', {
          terrainAbilities: a.terrainSpec.abilities,
          terrainMoveId: a.terrainSpec.moveId
        });
      }
    }

    if (mode === 'doubles') {
      if (roles.speedControlCount === 0) {
        pushNeed('speedControl', 'azRecRoleSpeedCtrl', ['tailwind', 'speedDrop', 'trickroom'], ['tailwind', 'icywind', 'electroweb', 'trickroom'], 'tailwind');
      }
      if (!roles.roleHolders.fakeout.length && !roles.roleHolders.redirection.length) {
        pushNeed('redirFakeout', 'azRecRoleRedirFakeout', ['fakeout', 'redirection'], ['fakeout', 'followme', 'ragepowder'], 'redirection');
      }
      if (audits.some(a => a.id === 'dbl_tr_exposed')) {
        pushNeed('trDenial', 'azRecRoleTrDenial', ['antiSetup', 'fakeout', 'trickroom'], ['taunt', 'trickroom', 'fakeout'], 'antiSetup');
      }
      const spreadWeakTypes = active.length
        ? ALL_TYPES.filter(tp => COMMON_SPREAD_TYPES.has(tp) && active.filter(s => s.defense[tp].mult >= 2).length >= 2).length
        : 0;
      if (!roles.roleHolders.wideguard.length && spreadWeakTypes >= 2) {
        pushNeed('wideguard', 'azRecRoleWideguard', ['wideguard'], ['wideguard'], 'wideguard');
      }
      if (!roles.roleHolders.intimidate.length && active.length >= 2) {
        pushNeed('intimidate', 'azRecRoleIntimidate', ['intimidate'], [], 'intimidate');
      }
      if (roles.protectCount < Math.min(2, active.length)) {
        pushNeed('protect', 'azRecRoleProtect', ['protect'], ['protect', 'detect'], 'protect');
      }
      const choiceSpreadAudit = audits.find(a => String(a.id || '').startsWith('scarf_ally_spread_'));
      if (choiceSpreadAudit && choiceSpreadAudit.params && choiceSpreadAudit.params.move) {
        pushNeed('allySafe', 'azRecRoleAllySafe', [], [], '', { allyImmuneType: choiceSpreadAudit.params.moveType || choiceSpreadAudit.params.move.type || 'Ground' });
      }
    } else {
      if (audits.some(a => a.id === 'sgl_sr_exposed')) {
        pushNeed('hazardRemoval', 'azRecRoleHazardRemoval', ['hazardRemoval'], ['rapidspin', 'defog', 'tidyup', 'mortalspin'], 'hazardRemoval');
      }
      if (!roles.roleHolders.hazards.length) {
        pushNeed('hazards', 'azRecRoleHazards', ['hazards'], ['stealthrock', 'spikes', 'toxicspikes'], 'hazards');
      }
      if (!roles.roleHolders.pivot.length) {
        pushNeed('pivot', 'azRecRolePivot', ['pivot'], ['uturn', 'voltswitch', 'flipturn', 'partingshot'], 'pivot');
      }
      if (!roles.roleHolders.setup.length) {
        pushNeed('setup', 'azRecRoleSetup', ['setup'], ['swordsdance', 'nastyplot', 'dragondance', 'calmmind'], 'setup');
      }
      if (!roles.roleHolders.antiSetup.length && active.length >= 2) {
        pushNeed('antiSetup', 'azRecRoleAntiSetup', ['antiSetup'], ['taunt', 'encore', 'haze'], 'antiSetup');
      }
      if (!roles.roleHolders.priority.length && active.length >= 2) {
        pushNeed('priority', 'azRecRolePriority', ['priority'], ['suckerpunch', 'extremespeed', 'aquajet', 'bulletpunch', 'iceshard'], 'priority');
      }
      if (!roles.roleHolders.recovery.length && active.length >= 3) {
        pushNeed('recovery', 'azRecRoleRecovery', ['recovery'], ['recover', 'roost', 'slackoff'], 'recovery');
      }
    }
    return needed;
  }

  function matchCandidateRoleNeed(need, abCandidates, learnSet, movesMap) {
    if (need.allyImmuneType || need.bulkyTarget) return { matched: false, moves: [], abilityId: '' };
    if (need.terrainAbilities || need.terrainMoveId) {
      const tAb = (need.terrainAbilities || []).find(a => abCandidates.includes(a)) || '';
      const tMoves = (!tAb && need.terrainMoveId && learnSet.has(need.terrainMoveId) && movesMap[need.terrainMoveId])
        ? [movesMap[need.terrainMoveId]]
        : [];
      return { matched: Boolean(tAb || tMoves.length), moves: tMoves, abilityId: tAb, roleForcedAbility: Boolean(tAb) };
    }
    const matchedMoves = [];
    let matchedAb = '';
    for (const rk of (need.roleKeys || [])) {
      if (rk === 'intimidate' && abCandidates.includes('intimidate')) matchedAb = 'intimidate';
      if (rk === 'recovery' && abCandidates.some(a => ROLE_SETS.recoveryAbilities.has(a))) {
        matchedAb = abCandidates.find(a => ROLE_SETS.recoveryAbilities.has(a));
      }
      if (rk === 'quickguard' && abCandidates.some(a => ROLE_SETS.priorityBlockAbilities.has(a))) {
        matchedAb = abCandidates.find(a => ROLE_SETS.priorityBlockAbilities.has(a));
      }
      if (rk === 'priority' && abCandidates.includes('prankster')) matchedAb = 'prankster';
    }
    for (const mid of (need.moveIds || [])) {
      if (learnSet.has(mid) && movesMap[mid] && !matchedMoves.some(m => m.id === mid)) {
        matchedMoves.push(movesMap[mid]);
      }
    }
    if (!matchedMoves.length && !matchedAb) {
      for (const rk of (need.roleKeys || [])) {
        const set = getMoveIdsForRole(rk);
        if (!set) continue;
        for (const mid of set) {
          if (learnSet.has(mid) && movesMap[mid] && !matchedMoves.some(m => m.id === mid)) {
            matchedMoves.push(movesMap[mid]);
            break;
          }
        }
      }
    }
    return { matched: Boolean(matchedAb || matchedMoves.length), moves: matchedMoves, abilityId: matchedAb };
  }

  /**
   * Diagnose what Types, Offensive Categories, Moves/Roles, and Champions-legal Pokémon
   * best fill remaining empty party slots (when activeCount is 1..5).
   */
  function recommendForEmptySlots(party, opts = {}) {
    const battleMode = normalizeBattleMode(opts.battleMode);
    const db = (opts.db && opts.db.species) ? opts.db : getCachedDb();
    const dex = getDex();
    const movesMap = getMoves();
    const includeModifiers = opts.includeModifiers !== false;

    const padded = Array.from({ length: 6 }, (_, i) => (party && party[i]) || null);
    const sim = opts.simStats || getCachedSimMetaStats();
    const simActive = isSimStatsActiveForMode(battleMode, sim);
    const analysis = analyzeParty(padded, { ...opts, pickedSlotSet: null, skipMetaThreats: true, skipSpNature: true, skipUncoveredPool: true, db, simStats: sim });
    const resolvedSlots = analysis.resolvedSlots;
    const active = resolvedSlots.filter(s => !s.empty);
    const emptySlotIndices = resolvedSlots.filter(s => s.empty).map(s => s.slotIndex);

    if (!active.length || !emptySlotIndices.length) {
      return {
        applicable: false,
        battleMode,
        simActive: Boolean(simActive),
        activeCount: active.length,
        emptySlotIndices,
        targetSlot: emptySlotIndices[0] != null ? emptySlotIndices[0] : 0,
        needResistTypes: [],
        avoidWeakTypes: [],
        needOffenseTypes: [],
        wantedOffCategory: null,
        neededRoles: [],
        recommendedTypings: [],
        metaPressure: null,
        needMetaPressure: false,
        candidates: []
      };
    }

    const targetSlot = (opts.targetSlot != null && emptySlotIndices.includes(Number(opts.targetSlot)))
      ? Number(opts.targetSlot)
      : emptySlotIndices[0];

    const activeSpeciesIds = active.map(s => s.activeSp && s.activeSp.id).filter(Boolean);
    const simArchetypeKey = (analysis.simInsights && analysis.simInsights.simArchetypeKey) || null;
    const metaSource = opts.metaSource || 'ranked';
    const quickThreatList = (Array.isArray(opts.threatConfigs) && opts.threatConfigs.length)
      ? opts.threatConfigs.slice(0, 15)
      : getMetaThreatsPreset(battleMode, { simStats: sim, metaSource }).slice(0, 15);
    const quickMeta = evaluateMetaThreats(resolvedSlots, quickThreatList, battleMode, sim, { metaSource });
    const metaPressure = (quickMeta && quickMeta.metaPressure) || null;
    const needMetaPressure = Boolean(metaPressure && (metaPressure.level === 'none' || metaPressure.level === 'few'));
    const coreMetaTargets = buildCoreMetaTargetsForCandidate(quickMeta ? quickMeta.rows : null, battleMode, sim, { metaSource });
    const metaSlotThreshold = (metaPressure && metaPressure.slotThreshold) || Math.max(3, Math.ceil(coreMetaTargets.length * 0.25));
    const vulnerableTopThreats = ((simActive || (quickMeta && quickMeta.rankedActive)) && quickMeta && Array.isArray(quickMeta.rows))
      ? quickMeta.rows
          .filter(r => r.verdict === 'vulnerable' || (r.verdict === 'even' && r.safeCheckIns.length === 0))
          .sort((a, b) => ((b.fromRanked ? (b.rankedWeight || 80) : b.simThreatScore) - (a.fromRanked ? (a.rankedWeight || 80) : a.simThreatScore)))
          .slice(0, 8)
      : [];

    // 1. Defensive Resist & Overlap-Avoidance Priorities (boosted by real simulation KO share)
    const defWeightMap = new Map();
    const needResistTypes = [];
    for (const row of analysis.defense.rows) {
      if (row.severity === 'critical' || row.severity === 'warn' || row.isOverlap) {
        let weight = 8 + row.weakCount * 3;
        let urgency = 'overlap';
        if (row.severity === 'critical') {
          weight = 32 + row.weakCount * 10 + (row.isSpread ? 4 : 0);
          urgency = 'critical';
        } else if (row.severity === 'warn') {
          weight = 20 + row.weakCount * 6 + (row.isSpread ? 2 : 0);
          urgency = 'warn';
        }
        const koSharePct = (row.simKo && row.simKo.sharePct) || 0;
        if (simActive && koSharePct > 0) {
          weight = Math.round(weight * (1 + Math.min(0.45, koSharePct / 28)));
        }
        defWeightMap.set(row.type, { weight, urgency, row });
        needResistTypes.push({ type: row.type, urgency, weight, weakCount: row.weakCount, safeCount: row.safeCount, isSpread: row.isSpread, koSharePct });
      }
    }
    needResistTypes.sort((a, b) => b.weight - a.weight);

    const avoidWeakTypes = analysis.defense.rows
      .filter(r => r.severity === 'critical' || r.severity === 'warn' || r.weakCount >= 2)
      .sort((a, b) => b.weakCount - a.weakCount)
      .map(r => r.type);

    // 2. Offensive Coverage & Physical/Special Balance
    const uncoverSet = new Set(analysis.offense.uncoveredTypes);
    const missingDualTargets = new Set();
    for (const dc of analysis.offense.dualChecks) {
      if (!dc.covered) {
        for (const tp of dc.types) missingDualTargets.add(tp);
      }
    }
    const needOffenseTypes = OFFENSE_PRIORITY_ORDER
      .filter(tp => uncoverSet.has(tp))
      .slice(0, 4);

    let wantedOffCategory = null;
    if (active.length >= 2) {
      if (analysis.offense.physAttackers === 0 || (analysis.offense.specAttackers >= 3 && analysis.offense.physAttackers <= 1)) {
        wantedOffCategory = 'Physical';
      } else if (analysis.offense.specAttackers === 0 || (analysis.offense.physAttackers >= 3 && analysis.offense.specAttackers <= 1)) {
        wantedOffCategory = 'Special';
      }
    }

    const statProfile = analysis.statProfile || analyzePartyStatsProfile(resolvedSlots, battleMode);
    const needHighPower = Boolean(statProfile.lowFirepower);
    const needBulkyTank = Boolean(statProfile.lowBulk);

    // 3. Role & Move Gaps
    const neededRoles = collectNeededRolesForEmptySlot(resolvedSlots, analysis.roles, analysis.audits, battleMode);
    if (needBulkyTank) {
      neededRoles.unshift({ id: 'bulkyTank', labelKey: 'azRecRoleBulkyTank', roleKeys: [], moveIds: [], finderRoleKey: '', bulkyTarget: true });
    }
    const allySafeType = (neededRoles.find(r => r.allyImmuneType) || {}).allyImmuneType || null;
    const exposedCombos = (analysis.comboCoverage || []).filter(c => c.status === 'critical' || c.status === 'warn');

    // 4. Ideal Defensive + Offensive Type Combinations existing in Champions Pool
    const existingTypingMap = new Map();
    for (const sp of Object.values(dex)) {
      if (!sp || !sp.types || !sp.types.length) continue;
      if (db && !isChampionsSpecies(sp, db)) continue;
      const sorted = [...new Set(sp.types)].sort((a, b) => ALL_TYPES.indexOf(a) - ALL_TYPES.indexOf(b));
      const key = sorted.join('/');
      if (!existingTypingMap.has(key)) existingTypingMap.set(key, sorted);
    }

    const typingScores = [];
    for (const [key, typesArr] of existingTypingMap.entries()) {
      const prof = calcDefenseProfile(typesArr, '', '', false);
      let score = 0;
      const resistsCovered = [];
      const weakShared = [];
      for (const need of needResistTypes.slice(0, 5)) {
        const m = prof[need.type].mult;
        if (m === 0) {
          score += need.weight * 1.25;
          resistsCovered.push({ type: need.type, mult: m });
        } else if (m <= 0.25) {
          score += need.weight * 1.1;
          resistsCovered.push({ type: need.type, mult: m });
        } else if (m <= 0.5) {
          score += need.weight * 0.85;
          resistsCovered.push({ type: need.type, mult: m });
        }
      }
      for (const wt of avoidWeakTypes) {
        if (prof[wt].mult >= 2) {
          const wEntry = defWeightMap.get(wt);
          score -= wEntry && wEntry.urgency === 'critical' ? 28 : 16;
          weakShared.push(wt);
        }
      }
      if (allySafeType && prof[allySafeType].mult === 0) score += 12;

      const offHits = [];
      for (const targetTp of needOffenseTypes) {
        if (typesArr.some(st => getTypeEffectiveness(st, [targetTp]) >= 2)) {
          offHits.push(targetTp);
          score += 7;
        }
      }
      if (resistsCovered.length > 0 || offHits.length > 0) {
        typingScores.push({ key, types: typesArr, score, resistsCovered, offHits, weakShared });
      }
    }
    typingScores.sort((a, b) => (b.score - a.score) || (b.resistsCovered.length - a.resistsCovered.length));
    const recommendedTypings = typingScores.slice(0, 4);

    // 5. Rank Real Champions-Legal Species by Transparent Fit Reasons + ChampionsBattleData Common Teammates
    const excludedMatcher = buildExcludedSpeciesMatcher({
      excludeParty: [...(Array.isArray(party) ? party : []), ...active],
      excludeSpeciesIds: opts.excludeSpeciesIds,
      excludeSpeciesNums: opts.excludeSpeciesNums
    }, dex);
    const megaAlreadyUsed = analysis.rules.megaStoneCount >= 1;
    const topResistList = needResistTypes.slice(0, 4).map(r => r.type);

    // Build real teammate index from championsbattledata.com (or AI Sim when metaSource === 'sim')
    const entryPartnerIndex = new Map();
    let trackedEntryCount = 0;
    for (const s of active) {
      if (!s || s.empty || !s.activeSp) continue;
      let mateList = [];
      if (metaSource !== 'sim') {
        mateList = getRankedPartnersForSpecies(s.activeSp.id, battleMode, LIVE_RANKED_PARTNER_LIMIT);
      } else if (simActive) {
        const sStat = getSimSpeciesStat(s.activeSp.id, sim);
        if (sStat && Array.isArray(sStat.topPartners)) {
          mateList = sStat.topPartners.slice(0, LIVE_RANKED_PARTNER_LIMIT)
            .map((p, idx) => {
              const pid = normId(p.speciesId);
              return (pid && dex[pid])
                ? { rank: idx + 1, speciesId: pid, baseId: getCanonicalMateKey(dex[pid], dex), speciesEntry: dex[pid], fromRanked: false }
                : null;
            })
            .filter(Boolean);
        }
      }
      if (!mateList.length) continue;
      trackedEntryCount++;
      const seenKeysForSlot = new Set();
      for (const m of mateList) {
        const key = m.baseId || getCanonicalMateKey(m.speciesEntry || m.speciesId, dex);
        if (!key || seenKeysForSlot.has(key)) continue;
        seenKeysForSlot.add(key);
        if (!entryPartnerIndex.has(key)) {
          entryPartnerIndex.set(key, { matches: [], bestRank: 99, rankSum: 0, avgRank: 99 });
        }
        const recEntry = entryPartnerIndex.get(key);
        recEntry.matches.push({
          slotIndex: s.slotIndex,
          speciesId: s.activeSp.id,
          speciesEntry: s.activeSp,
          rank: m.rank,
          fromRanked: Boolean(m.fromRanked)
        });
        if (m.rank < recEntry.bestRank) recEntry.bestRank = m.rank;
        recEntry.rankSum += m.rank;
        recEntry.avgRank = Math.round((recEntry.rankSum / recEntry.matches.length) * 10) / 10;
      }
    }

    const rawCandidates = [];

    for (const sp of Object.values(dex)) {
      if (!sp || !sp.id) continue;
      if (excludedMatcher.isExcluded(sp)) continue;
      if (sp.forme && !/(?:^|-)Mega|^Alola|^Galar|^Hisui|^Paldea|^Therian|^Wash|^Heat|^Mow|^Frost|^Fan|^Origin/i.test(sp.forme)) {
        if (['Gmax', 'Totem', 'Busted', 'School', 'Bond'].some(tag => sp.forme.includes(tag))) continue;
      }
      if (db && !isChampionsSpecies(sp, db)) continue;

      const isMega = Boolean(isMegaForme(sp.forme));
      const { abCandidates, bestAb, bestProfile } = pickBestAbilityForResists(sp, topResistList, includeModifiers, battleMode, metaSource);
      let chosenAbId = bestAb;
      const levAb = abCandidates.find(a => LEVITATING_ABILITIES.has(a));
      if (allySafeType === 'Ground' && levAb) chosenAbId = levAb;
      else if (allySafeType && abCandidates.includes('telepathy') && battleMode === 'doubles') chosenAbId = 'telepathy';

      const evalProfile = chosenAbId === bestAb
        ? bestProfile
        : calcDefenseProfile(sp.types || ['Normal'], chosenAbId, sp.reqItem || '', includeModifiers);

      let score = 0;
      const defResists = [];
      const cautionWeak = [];
      for (const need of needResistTypes.slice(0, 5)) {
        const m = evalProfile[need.type].mult;
        if (m === 0) {
          score += need.weight * 1.2;
          defResists.push({ type: need.type, mult: m, modifier: evalProfile[need.type].modifier });
        } else if (m <= 0.25) {
          score += need.weight * 1.05;
          defResists.push({ type: need.type, mult: m, modifier: evalProfile[need.type].modifier });
        } else if (m <= 0.5) {
          score += need.weight * 0.85;
          defResists.push({ type: need.type, mult: m, modifier: evalProfile[need.type].modifier });
        }
      }
      for (const wt of avoidWeakTypes) {
        if (evalProfile[wt].mult >= 2) {
          const wEntry = defWeightMap.get(wt);
          score -= wEntry && wEntry.urgency === 'critical' ? 28 : 16;
          cautionWeak.push(wt);
        }
      }

      for (const cc of exposedCombos) {
        const [t1, t2] = cc.types;
        const m1 = evalProfile[t1].mult;
        const m2 = evalProfile[t2].mult;
        if (m1 <= 1 && m2 <= 1 && (m1 < 1 || m2 < 1)) score += 10;
      }

      if (allySafeType) {
        if (evalProfile[allySafeType].mult === 0 || (chosenAbId === 'telepathy' && battleMode === 'doubles')) {
          score += 14;
        }
      }

      // Check learnset roles & offensive coverage
      const learnset = getSpeciesLearnset(sp, db);
      const learnSet = new Set(learnset);
      const bs = sp.bs || { hp: 70, atk: 70, def: 70, spa: 70, spd: 70, spe: 70 };
      const prefersPhys = bs.atk >= bs.spa;
      const matchedRoles = [];
      const pickedRoleMoveIds = [];

      for (let rIdx = 0; rIdx < neededRoles.length; rIdx++) {
        const nr = neededRoles[rIdx];
        const mRes = matchCandidateRoleNeed(nr, abCandidates, learnSet, movesMap);
        if (mRes.matched) {
          score += Math.max(6, 18 - rIdx * 2);
          if (mRes.abilityId && (!defResists.some(r => r.modifier) || !chosenAbId)) chosenAbId = mRes.abilityId;
          matchedRoles.push({ id: nr.id, labelKey: nr.labelKey, moves: mRes.moves.slice(0, 2) });
          for (const mv of mRes.moves.slice(0, 1)) {
            if (!pickedRoleMoveIds.includes(mv.id)) pickedRoleMoveIds.push(mv.id);
          }
        }
      }

      const offHits = [];
      const covMoveIds = [];
      const spTypes = sp.types || ['Normal'];
      const candidateOffTargets = [...new Set([...needOffenseTypes, ...missingDualTargets])];
      for (const targetTp of candidateOffTargets) {
        let bestMv = null;
        let bestMoveScore = -1;
        for (const mid of learnset) {
          const mv = movesMap[mid];
          if (!mv || mv.cat === 'Status' || (mv.bp || 0) < 55) continue;
          if (Math.abs(bs.atk - bs.spa) > 20 && (mv.cat === 'Physical') !== prefersPhys) continue;
          const emptyCtx = { activeWeathers: [], activeTerrains: [] };
          const mult = getMoveEffectiveness(mv, [targetTp], chosenAbId, emptyCtx, includeModifiers);
          if (mult < 2) continue;
          const effType = resolveMoveEffectiveType(mv, chosenAbId, emptyCtx, includeModifiers);
          const isStab = spTypes.includes(effType);
          const catMatch = (mv.cat === 'Physical') === prefersPhys;
          const mScore = (isStab ? 40 : 12) + (catMatch ? 20 : 0) + Math.min(130, calcCompetitiveMovePower(mv, { abilityId: chosenAbId, includeModifiers })) * 0.25;
          if (mScore > bestMoveScore) {
            bestMoveScore = mScore;
            bestMv = { mv, isStab };
          }
        }
        if (bestMv) {
          const isUncov = uncoverSet.has(targetTp);
          if (isUncov) {
            score += bestMv.isStab ? 14 : 7;
            offHits.push(targetTp);
          } else {
            score += 4;
          }
          if (!covMoveIds.includes(bestMv.mv.id)) covMoveIds.push(bestMv.mv.id);
        }
      }

      let catFit = null;
      if (wantedOffCategory === 'Physical') {
        if (bs.atk >= 95 && bs.atk >= bs.spa - 10) { score += 12; catFit = 'Physical'; }
        else if (bs.spa > bs.atk + 25) score -= 8;
      } else if (wantedOffCategory === 'Special') {
        if (bs.spa >= 95 && bs.spa >= bs.atk - 10) { score += 12; catFit = 'Special'; }
        else if (bs.atk > bs.spa + 25) score -= 8;
      }

      const megaConflict = Boolean(megaAlreadyUsed && isMega);
      if (megaConflict) score -= 28;

      const bst = STAT_KEYS.reduce((acc, k) => acc + (bs[k] || 0), 0);
      score += Math.max(-8, Math.min(18, Math.round((bst - 440) / 14)));

      const bulkSpTest = { hp: 32, atk: 0, def: 17, spa: 0, spd: 17, spe: 0 };
      const bulkStatsTest = typeof root.calcChampionsStats === 'function'
        ? root.calcChampionsStats(bs, bulkSpTest, 'Serious', sp.id)
        : bs;
      const isBulkyCand = isSlotBulky(bulkStatsTest, bulkSpTest, '', chosenAbId, sp.id);
      if (needBulkyTank && isBulkyCand) score += 12;

      const preferredMoves = [...pickedRoleMoveIds, ...covMoveIds].slice(0, 3);
      const preCandTerrains = new Set(statProfile.activeTerrains || []);
      if (chosenAbId === 'electricsurge' || chosenAbId === 'hadronengine') preCandTerrains.add('electric');
      if (chosenAbId === 'psychicsurge') preCandTerrains.add('psychic');
      if (chosenAbId === 'grassysurge' || chosenAbId === 'seedsower') preCandTerrains.add('grassy');
      if (chosenAbId === 'mistysurge') preCandTerrains.add('misty');
      const preCandWeathers = new Set(statProfile.activeWeathers || []);
      if (chosenAbId === 'drought' || chosenAbId === 'orichalcumpulse') preCandWeathers.add('sun');
      if (chosenAbId === 'drizzle') preCandWeathers.add('rain');
      if (chosenAbId === 'sandstream') preCandWeathers.add('sand');
      if (chosenAbId === 'snowwarning') preCandWeathers.add('snow');
      const tpl = buildCandidateSlotTemplate(sp.id, {
        db,
        battleMode,
        metaSource,
        party: active,
        activeTerrains: [...preCandTerrains],
        abilityId: chosenAbId,
        preferredMoves,
        simStats: sim
      });
      const tplStats = tpl && typeof root.calcChampionsStats === 'function'
        ? root.calcChampionsStats(bs, tpl.sp, tpl.nature, sp.id)
        : bs;
      const candOffStats = (sp.id === 'aegislash' && tpl && typeof root.calcChampionsStats === 'function')
        ? root.calcChampionsStats({ ...bs, atk: 140, spa: 140 }, tpl.sp, tpl.nature, sp.id)
        : tplStats;
      const candMoves = (tpl && tpl.moves ? tpl.moves : []).map(mid => mid ? movesMap[mid] : null).filter(Boolean);
      const candTerrains = new Set(preCandTerrains);
      if (candMoves.some(m => m.id === 'electricterrain')) candTerrains.add('electric');
      if (candMoves.some(m => m.id === 'psychicterrain')) candTerrains.add('psychic');
      if (candMoves.some(m => m.id === 'grassyterrain')) candTerrains.add('grassy');
      if (candMoves.some(m => m.id === 'mistyterrain')) candTerrains.add('misty');
      const candWeathers = new Set(preCandWeathers);
      if (candMoves.some(m => m.id === 'sunnyday')) candWeathers.add('sun');
      if (candMoves.some(m => m.id === 'raindance')) candWeathers.add('rain');
      if (candMoves.some(m => m.id === 'sandstorm')) candWeathers.add('sand');
      if (candMoves.some(m => m.id === 'snowscape' || m.id === 'hail')) candWeathers.add('snow');
      const isHighPowerCand = calcEffectiveMaxOffense(
        candOffStats,
        chosenAbId,
        tpl ? tpl.itemId : '',
        sp.types,
        candMoves,
        candTerrains,
        { speciesId: sp.id, activeWeathers: candWeathers }
      ).isHighPower;
      if (needHighPower && isHighPowerCand) score += 12;

      // Meta-Offense Pressure scoring: reward candidates that can strongly pressure top/unpressured meta Pokemon
      const metaOffense = coreMetaTargets.length
        ? evalCandidateStrongVsMetaThreats(sp, chosenAbId, evalProfile, candMoves, coreMetaTargets, {
            candStats: tplStats,
            candItemId: tpl ? tpl.itemId : '',
            battleMode,
            slotThreshold: metaSlotThreshold,
            teamContext: { activeWeathers: [], activeTerrains: [...candTerrains] }
          })
        : { targets: [], totalCount: 0, gapCount: 0, isMetaStrongCand: false };
      if (metaOffense.totalCount > 0) {
        if (metaPressure && metaPressure.level === 'none') {
          score += Math.min(28, metaOffense.gapCount * 8)
            + Math.min(8, Math.max(0, metaOffense.totalCount - metaOffense.gapCount) * 2)
            + (metaOffense.isMetaStrongCand ? 14 : 0);
        } else if (metaPressure && metaPressure.level === 'few') {
          score += Math.min(22, metaOffense.gapCount * 6)
            + Math.min(6, Math.max(0, metaOffense.totalCount - metaOffense.gapCount) * 1.5)
            + (metaOffense.isMetaStrongCand ? 9 : 0);
        } else {
          score += Math.min(14, metaOffense.gapCount * 4.5) + Math.min(4, metaOffense.totalCount * 0.8);
        }
      }

      // Simulation & ranked threat counterplay scoring: partner synergy, vulnerable threat counterplay, proven viability & archetype fit
      let simMeta = null;
      const counteredThreats = [];
      if (vulnerableTopThreats.length) {
        for (const vt of vulnerableTopThreats) {
          const tSp = vt.speciesEntry;
          if (!tSp) continue;
          const tAtkTypes = (vt.atkTypes && vt.atkTypes.length) ? vt.atkTypes : (tSp.types || ['Normal']);
          const tPrimary = new Set(tSp.types || ['Normal']);
          let maxM = 0;
          let pRes = 0;
          for (const tp of tAtkTypes) {
            const m = evalProfile[tp] ? evalProfile[tp].mult : 1;
            if (m > maxM) maxM = m;
            if (m < 1 && tPrimary.has(tp)) pRes++;
          }
          if (maxM <= 1 && pRes >= 1) {
            const canHitSe = candMoves.some(mv => mv.cat !== 'Status' && getMoveEffectiveness(mv, tSp.types || ['Normal'], chosenAbId, { activeWeathers: [], activeTerrains: [] }) >= 2);
            counteredThreats.push({
              speciesId: tSp.id,
              speciesEntry: tSp,
              simThreatScore: vt.simThreatScore || 0,
              rankedRank: vt.rankedRank || null,
              canHitSe
            });
          }
        }
        if (counteredThreats.length) {
          let cBonus = 0;
          for (const ct of counteredThreats.slice(0, 3)) {
            cBonus += ct.canHitSe ? 9 : 6;
          }
          score += Math.min(24, cBonus);
        }
      }
      const candMetaRisk = computeRankedMetaRisk(sp.id, battleMode, { speciesEntry: sp });
      if (candMetaRisk.tier === 'S') score += 12;
      else if (candMetaRisk.tier === 'A') score += 8;
      else if (candMetaRisk.tier === 'B') score += 4;
      if (counteredThreats.length) {
        simMeta = {
          threatScore: candMetaRisk.score,
          winratePct: 0,
          bringRatePct: 0,
          kdRatio: 0,
          appearances: 0,
          bestForms: [],
          archMatch: false,
          partnerSynergies: [],
          counteredThreats: counteredThreats.slice(0, 3)
        };
      }

      const candCanonKey = getCanonicalMateKey(sp, dex);
      const epInfo = entryPartnerIndex.get(candCanonKey) || null;
      const entryPartnerMatches = epInfo ? epInfo.matches : [];
      const entryPartnerCount = entryPartnerMatches.length;
      const isEntryPartner = entryPartnerCount > 0;
      const isAllEntryPartner = Boolean(trackedEntryCount >= 2 && entryPartnerCount === trackedEntryCount);
      const entryPartnerBestRank = epInfo ? epInfo.bestRank : 99;
      const entryPartnerAvgRank = epInfo ? epInfo.avgRank : 99;
      const dominantRankedId = (metaSource !== 'sim') ? getDominantRankedSpeciesId(candCanonKey, battleMode) : '';
      const formPrefBonus = dominantRankedId
        ? ((!megaAlreadyUsed && dominantRankedId === sp.id)
          ? 34
          : (megaAlreadyUsed && !isMega ? 16 : 0))
        : 0;
      const entryPartnerRankBonus = isEntryPartner
        ? Math.round((11 - Math.min(10, entryPartnerAvgRank)) * 3 + (11 - Math.min(10, entryPartnerBestRank)) * 1.5 + formPrefBonus)
        : 0;

      const hasSimReason = Boolean(simMeta && (simMeta.partnerSynergies.length || simMeta.counteredThreats.length));
      const hasMetaOffReason = Boolean(metaOffense.gapCount >= 2 || (needMetaPressure && metaOffense.isMetaStrongCand));
      if (!isEntryPartner && (score <= 0 || (!defResists.length && !offHits.length && !matchedRoles.length && !hasSimReason && !hasMetaOffReason && !(needHighPower && isHighPowerCand) && !(needBulkyTank && isBulkyCand)))) continue;

      const suggestedMoveObjs = candMoves;

      rawCandidates.push({
        speciesId: sp.id,
        speciesEntry: sp,
        num: getSpeciesDexNum(sp, dex),
        isMega,
        megaConflict,
        bst,
        score: Math.round(score),
        bestAbilityId: chosenAbId,
        bestAbility: getAbilities()[chosenAbId] || { id: chosenAbId, name: chosenAbId },
        defResists,
        cautionWeak,
        offHits: offHits.slice(0, 4),
        matchedRoles: matchedRoles.slice(0, 3),
        catFit,
        isHighPowerCand,
        isBulkyCand,
        isMetaStrongCand: metaOffense.isMetaStrongCand,
        strongMetaTargets: metaOffense.targets,
        strongMetaCount: metaOffense.totalCount,
        strongMetaGapCount: metaOffense.gapCount,
        entryPartnerMatches,
        entryPartnerCount,
        entryPartnerTotalTracked: trackedEntryCount,
        isAllEntryPartner,
        entryPartnerBestRank,
        entryPartnerAvgRank,
        entryPartnerRankBonus,
        metaRisk: candMetaRisk,
        simMeta,
        rankedHeldItems: (metaSource !== 'sim')
          ? getRankedHeldItemsForSpecies(sp.id, battleMode, {
              party: active,
              activeTerrains: [...candTerrains],
              limit: 5
            })
          : null,
        suggestedMoveIds: tpl ? tpl.moves : ['', '', '', ''],
        suggestedMoves: suggestedMoveObjs,
        slotTemplate: tpl
      });
    }

    rawCandidates.sort((a, b) => {
      const allDiff = Number(b.isAllEntryPartner) - Number(a.isAllEntryPartner);
      if (allDiff !== 0) return allDiff;
      const cntDiff = (b.entryPartnerCount || 0) - (a.entryPartnerCount || 0);
      if (cntDiff !== 0) return cntDiff;
      if ((b.entryPartnerCount || 0) > 0) {
        const aComb = (a.score || 0) + (a.entryPartnerRankBonus || 0);
        const bComb = (b.score || 0) + (b.entryPartnerRankBonus || 0);
        if (bComb !== aComb) return bComb - aComb;
        if (a.entryPartnerAvgRank !== b.entryPartnerAvgRank) return a.entryPartnerAvgRank - b.entryPartnerAvgRank;
      }
      return (b.score - a.score) || ((b.metaRisk ? b.metaRisk.score : 0) - (a.metaRisk ? a.metaRisk.score : 0)) || (b.bst - a.bst);
    });

    // Keep 1 top entry per species Dex number; include ALL entry-partner teammates + up to 6 general coverage candidates
    const seenSpeciesKeys = new Set();
    const candidates = [];
    let nonPartnerCount = 0;
    for (const c of rawCandidates) {
      const dedupKey = c.num
        ? `num:${c.num}`
        : `id:${normId((c.speciesEntry && c.speciesEntry.base) || c.speciesId)}`;
      if (seenSpeciesKeys.has(dedupKey)) continue;
      const isPartner = (c.entryPartnerCount || 0) > 0;
      if (!isPartner && nonPartnerCount >= 6) continue;
      seenSpeciesKeys.add(dedupKey);
      candidates.push(c);
      if (!isPartner) nonPartnerCount++;
    }

    const allEntryPartnerCount = candidates.filter(c => c.isAllEntryPartner).length;
    const anyEntryPartnerCount = candidates.filter(c => (c.entryPartnerCount || 0) > 0).length;

    return {
      applicable: true,
      battleMode,
      simActive: Boolean(simActive),
      activeCount: active.length,
      emptySlotIndices,
      targetSlot,
      needResistTypes,
      avoidWeakTypes: avoidWeakTypes.slice(0, 4),
      needOffenseTypes,
      wantedOffCategory,
      needHighPower,
      needBulkyTank,
      neededRoles,
      recommendedTypings,
      metaPressure,
      needMetaPressure,
      entryPartnerTrackedCount: trackedEntryCount,
      allEntryPartnerCount,
      anyEntryPartnerCount,
      candidates
    };
  }

  const ARCHETYPE_CATALOG = {
    doubles: [
      { id: 'dbl_balance', kind: 'major' },
      { id: 'dbl_tailwind', kind: 'major' },
      { id: 'dbl_trickroom', kind: 'major' },
      { id: 'dbl_hybrid', kind: 'major' },
      { id: 'dbl_weather', kind: 'major' },
      { id: 'dbl_terrain', kind: 'major' },
      { id: 'dbl_pure_offense', kind: 'skew' },
      { id: 'dbl_pure_stall', kind: 'skew' }
    ],
    singles: [
      { id: 'sgl_duel', kind: 'major' },
      { id: 'sgl_cycle', kind: 'major' },
      { id: 'sgl_setup', kind: 'major' },
      { id: 'sgl_weather', kind: 'major' },
      { id: 'sgl_trickroom', kind: 'major' },
      { id: 'sgl_balance', kind: 'major' },
      { id: 'sgl_pure_offense', kind: 'skew' },
      { id: 'sgl_pure_stall', kind: 'skew' }
    ]
  };

  /**
   * Classify the active party's competitive archetype (Singles & Doubles), detect
   * single-dimensional skews (pure-offense / pure-stall), and return format reference archetypes.
   */
  function analyzePartyArchetype(resolvedSlots, roles, offense, defense, statProfile, mode = 'doubles') {
    const battleMode = normalizeBattleMode(mode);
    const active = (resolvedSlots || []).filter(s => s && !s.empty);
    const activeCount = active.length;
    if (!activeCount) return null;

    const naturesMap = (typeof NATURES !== 'undefined' && NATURES) || root.NATURES || (root.POKEMON_DATA && root.POKEMON_DATA.NATURES) || {};
    const rh = (roles && roles.roleHolders) || {};
    const prof = statProfile || analyzePartyStatsProfile(active, battleMode);

    const highPowerCount = prof.highPowerCount || 0;
    const bulkyCount = prof.bulkyCount || 0;

    let pureAttackerCount = 0;
    let supportSlots = 0;
    let passiveSlots = 0;
    const pureAttackerSlotList = [];
    const supportSlotList = [];
    const passiveSlotList = [];
    let totalDamageMoves = 0;
    let weatherAbuserCount = 0;

    const weatherAbuseMoves = new Set(['weatherball', 'solarbeam', 'solarblade', 'thunder', 'hurricane', 'blizzard', 'hydrosteam', 'auroraveil']);
    const weatherAbuseAbs = new Set(['chlorophyll', 'swiftswim', 'sandrush', 'slushrush', 'solarpower', 'protosynthesis']);

    for (const s of active) {
      const dmgMoves = s.moves.filter(m => m && m.cat !== 'Status').length;
      const nonProtStatus = s.moves.filter(m => m && m.cat === 'Status' && !ROLE_SETS.protect.has(m.id)).length;
      const hasFakeOutOrSpeedDrop = s.moves.some(m => m && ['fakeout', 'icywind', 'electroweb', 'snarl', 'partingshot', 'chillingwater', 'strugglebug'].includes(m.id));
      const nonProtSupport = s.moves.filter(m =>
        m && !ROLE_SETS.protect.has(m.id) && (
          m.cat === 'Status' ||
          ['fakeout', 'icywind', 'electroweb', 'snarl', 'uturn', 'voltswitch', 'flipturn', 'partingshot', 'chillingwater', 'strugglebug', 'knockoff'].includes(m.id)
        )
      ).length;
      totalDamageMoves += dmgMoves;

      const isBulky = isSlotBulky(s.realStats, s.slot && s.slot.sp, s.itemId, s.shownAbilId, s.activeSp && s.activeSp.id);
      const hasSupportAb = ['intimidate', 'friendguard', 'psychicsurge', 'grassysurge', 'electricsurge', 'mistysurge', 'drought', 'drizzle', 'sandstream', 'snowwarning'].includes(s.shownAbilId);
      if (dmgMoves >= 3 && nonProtStatus === 0 && !hasFakeOutOrSpeedDrop && (!isBulky || !hasSupportAb || s.moves.some(m => ROLE_SETS.priority.has(m.id) || ROLE_SETS.spread.has(m.id)))) {
        pureAttackerCount++;
        pureAttackerSlotList.push(s);
      }
      if (nonProtSupport >= 2 || (nonProtSupport >= 1 && dmgMoves <= 2)) {
        supportSlots++;
        supportSlotList.push(s);
      }
      if (dmgMoves <= 1) {
        passiveSlots++;
        passiveSlotList.push(s);
      }

      const isMegaSol = s.shownAbilId === 'megasol';
      const hasWeatherAbuseMove = s.moves.some(m =>
        weatherAbuseMoves.has(m.id) && !(isMegaSol && (m.id === 'weatherball' || m.id === 'solarbeam' || m.id === 'solarblade'))
      );
      if (weatherAbuseAbs.has(s.shownAbilId) || hasWeatherAbuseMove) weatherAbuserCount++;
    }

    const tailwindCount = (rh.tailwind || []).length;
    const trickRoomCount = (rh.trickroom || []).length;
    const speedDropCount = (rh.speedDrop || []).length;
    const speedControlCount = roles ? (roles.speedControlCount || 0) : 0;
    const fakeoutCount = (rh.fakeout || []).length;
    const redirCount = (rh.redirection || []).length;
    const wideguardCount = (rh.wideguard || []).length;
    const intimidateCount = (rh.intimidate || []).length;
    const mitigSupportCount = active.filter(s =>
      s.moves.some(m => ['reflect', 'lightscreen', 'auroraveil', 'partingshot', 'snarl', 'breakingswipe', 'willowisp'].includes(m.id))
    ).length;

    const setupCount = roles ? (roles.setupCount || 0) : 0;
    const pivotCount = roles ? (roles.pivotCount || 0) : 0;
    const hazardCount = roles ? (roles.hazardCount || 0) : 0;
    const screensCount = (rh.screens || []).length;
    const priorityCount = roles ? (roles.priorityCount || 0) : 0;
    const recoveryCount = (rh.recovery || []).length;
    const statusCount = (rh.statusMoves || []).length;
    const sashScarfCount = (rh.sashScarf || []).length;
    const trSlowCount = active.filter(s => (s.realStats.spe || 0) <= 68 || isTrickRoomMinusSpeSlot(s, naturesMap)).length;

    const teamCtx = detectTeamContext(active);
    const activeWeathers = teamCtx.activeWeathers || [];
    const activeTerrains = Array.from(collectActiveTeamTerrains(active));
    const hasSun = activeWeathers.includes('sun') || active.some(s => s.moves.some(m => m.id === 'sunnyday'));
    const hasRain = activeWeathers.includes('rain') || active.some(s => s.moves.some(m => m.id === 'raindance'));
    const hasSand = activeWeathers.includes('sand') || active.some(s => s.moves.some(m => m.id === 'sandstorm'));
    const hasSnow = activeWeathers.includes('snow') || active.some(s => s.moves.some(m => m.id === 'snowscape'));
    const hasWeatherCore = hasSun || hasRain || hasSand || hasSnow;

    // Require genuine terrain synergy beyond a single splashed terrain setter:
    // at least one teammate (or 2nd terrain member) must leverage the active terrain via
    // terrain-affected moves (matching Grass/Psychic/Electric attacks, Expanding Force, Grassy Glide,
    // Rising Voltage, Misty Explosion, Terrain Pulse), Terrain Seeds, or terrain-synergy abilities.
    const terrainSynergyByType = {};
    const terrainTeamCtx = { activeWeathers, activeTerrains };
    for (const tr of activeTerrains) {
      const setters = active.filter(s => {
        const ab = s.shownAbilId;
        if (tr === 'psychic') return ab === 'psychicsurge' || s.moves.some(m => m && m.id === 'psychicterrain');
        if (tr === 'grassy') return ab === 'grassysurge' || ab === 'seedsower' || s.moves.some(m => m && m.id === 'grassyterrain');
        if (tr === 'electric') return ab === 'electricsurge' || ab === 'hadronengine' || s.moves.some(m => m && m.id === 'electricterrain');
        if (tr === 'misty') return ab === 'mistysurge' || s.moves.some(m => m && m.id === 'mistyterrain');
        return false;
      });
      if (!setters.length) continue;

      const boostType = TERRAIN_BOOST_TYPE[tr] || '';
      const beneficiaries = [];
      let hasGroundedExpandingForce = false;
      for (const s of active) {
        const spTypes = (s.activeSp && s.activeSp.types) || [];
        const grounded = isSlotGrounded(spTypes, s.shownAbilId, s.itemId);
        const seedSpec = SEED_TERRAIN_MAP[s.itemId];
        const hasMatchingSeed = Boolean(seedSpec && seedSpec.terrain === tr);
        const hasTerrainAbil =
          (tr === 'electric' && (s.shownAbilId === 'quarkdrive' || s.shownAbilId === 'surgesurfer')) ||
          (tr === 'grassy' && s.shownAbilId === 'grasspelt');

        let hasSignatureMove = false;
        let hasBoostedMove = false;
        for (const mv of (s.moves || [])) {
          if (!mv || mv.cat === 'Status') continue;
          const mid = normId(mv.id || mv.name);
          if (!mid || SP_ADV_NON_SCALING_MOVES.has(mid)) continue;
          if (tr === 'psychic' && grounded && mid === 'expandingforce') {
            hasSignatureMove = true;
            hasGroundedExpandingForce = true;
          } else if (tr === 'grassy' && grounded && mid === 'grassyglide') {
            hasSignatureMove = true;
          } else if (tr === 'electric' && mid === 'risingvoltage') {
            hasSignatureMove = true;
          } else if (tr === 'misty' && grounded && mid === 'mistyexplosion') {
            hasSignatureMove = true;
          } else if (grounded && mid === 'terrainpulse') {
            hasSignatureMove = true;
          }
          if (boostType && grounded) {
            const effBp = getEffectiveMoveBpForOffense(mv, s.shownAbilId, s.itemId, hasWeatherCore);
            const rawBp = Number(mv.bp || 0);
            const techBp = (s.shownAbilId === 'technician' && rawBp > 0 && rawBp <= 60) ? Math.round(rawBp * 1.5) : 0;
            if (Math.max(effBp, techBp) >= 50) {
              const effType = resolveMoveEffectiveType(mv, s.shownAbilId, terrainTeamCtx, true);
              if (effType === boostType) hasBoostedMove = true;
            }
          }
        }

        if (hasMatchingSeed || hasSignatureMove || hasBoostedMove || hasTerrainAbil) {
          beneficiaries.push(s);
        }
      }

      const hasPartnerSynergy = beneficiaries.some(b => setters.length >= 2 || b.slotIndex !== setters[0].slotIndex);
      if (hasPartnerSynergy) {
        terrainSynergyByType[tr] = {
          setters,
          beneficiaries,
          hasGroundedExpandingForce
        };
      }
    }

    const hasPsyTerrainCore = Boolean(terrainSynergyByType.psychic);
    const hasElecTerrainCore = Boolean(terrainSynergyByType.electric);
    const hasGrassyTerrainCore = Boolean(terrainSynergyByType.grassy);
    const hasMistyTerrainCore = Boolean(terrainSynergyByType.misty);
    const hasTerrainCore = hasPsyTerrainCore || hasElecTerrainCore || hasGrassyTerrainCore || hasMistyTerrainCore;
    const hasPsySpamCore = Boolean(hasPsyTerrainCore && terrainSynergyByType.psychic.hasGroundedExpandingForce);

    // Collect tactical theme tags cleanly
    const themeTags = [];
    if (hasSun) themeTags.push('theme_sun');
    if (hasRain) themeTags.push('theme_rain');
    if (hasSand) themeTags.push('theme_sand');
    if (hasSnow) themeTags.push('theme_snow');
    if (hasPsySpamCore) themeTags.push('theme_psyspam');
    else if (hasTerrainCore) themeTags.push('theme_terrain');
    if (tailwindCount >= 1) themeTags.push('theme_tailwind');
    if (trickRoomCount >= 1 || trSlowCount >= 2) themeTags.push('theme_trickroom');
    if (pivotCount >= 2) themeTags.push('theme_pivot');
    if (setupCount >= 2) themeTags.push('theme_setup');

    // Detect single-dimension bias / skew (active >= 4)
    let skewType = null;
    if (activeCount >= 4) {
      const supportToolSum = fakeoutCount + redirCount + wideguardCount + intimidateCount + mitigSupportCount;
      const isOffenseSkew = battleMode === 'doubles'
        ? (
          (bulkyCount <= 1 && pureAttackerCount >= activeCount - 1 && supportToolSum <= 1) ||
          (pureAttackerCount >= activeCount - 1 && speedControlCount === 0 && (fakeoutCount + wideguardCount + intimidateCount + mitigSupportCount) === 0)
        )
        : (
          (bulkyCount === 0 && pureAttackerCount >= activeCount - 1 && (pivotCount + hazardCount + screensCount) <= 1) ||
          (pureAttackerCount >= activeCount && bulkyCount <= 1)
        );
      const isStallSkew = (
        (highPowerCount <= 1 && bulkyCount >= Math.min(4, activeCount - 1) && passiveSlots >= 2) ||
        (highPowerCount === 0 && bulkyCount >= 3) ||
        (passiveSlots >= Math.ceil(activeCount * 0.5) && totalDamageMoves < activeCount * 1.8)
      );
      if (isStallSkew) skewType = 'pureStall';
      else if (isOffenseSkew) skewType = 'pureOffense';
    }

    // Determine primary archetype ID
    let primaryId = battleMode === 'doubles' ? 'dbl_balance' : 'sgl_balance';
    if (battleMode === 'doubles') {
      if (tailwindCount >= 1 && trickRoomCount >= 1) primaryId = 'dbl_hybrid';
      else if (trickRoomCount >= 1 && trSlowCount >= 2) primaryId = 'dbl_trickroom';
      else if (hasWeatherCore && weatherAbuserCount >= 2) primaryId = 'dbl_weather';
      else if (hasTerrainCore) {
        primaryId = 'dbl_terrain';
      } else if (tailwindCount >= 1 && pureAttackerCount >= 3) primaryId = 'dbl_tailwind';
      else if (skewType === 'pureStall') primaryId = 'dbl_pure_stall';
      else if (skewType === 'pureOffense') primaryId = 'dbl_pure_offense';
      else primaryId = 'dbl_balance';
    } else {
      if (skewType === 'pureStall') primaryId = 'sgl_pure_stall';
      else if (skewType === 'pureOffense' && setupCount < 2) primaryId = 'sgl_pure_offense';
      else if (trickRoomCount >= 1 && trSlowCount >= 2) primaryId = 'sgl_trickroom';
      else if (hasWeatherCore && weatherAbuserCount >= 2) primaryId = 'sgl_weather';
      else if ((screensCount >= 1 || hazardCount >= 1) && setupCount >= 2) primaryId = 'sgl_setup';
      else if (bulkyCount >= 2 && pivotCount >= 2) primaryId = 'sgl_cycle';
      else if ((sashScarfCount >= 2 || priorityCount >= 2) && highPowerCount >= 2 && pureAttackerCount >= Math.max(3, activeCount - 2) && bulkyCount <= 2) {
        primaryId = 'sgl_duel';
      } else if (skewType === 'pureOffense') primaryId = 'sgl_pure_offense';
      else primaryId = 'sgl_balance';
    }

    const matchedIds = new Set([primaryId]);
    if (skewType === 'pureOffense') matchedIds.add(battleMode === 'doubles' ? 'dbl_pure_offense' : 'sgl_pure_offense');
    if (skewType === 'pureStall') matchedIds.add(battleMode === 'doubles' ? 'dbl_pure_stall' : 'sgl_pure_stall');
    if (battleMode === 'doubles') {
      if (hasWeatherCore) matchedIds.add('dbl_weather');
      if (hasTerrainCore) matchedIds.add('dbl_terrain');
      if (tailwindCount >= 1) matchedIds.add('dbl_tailwind');
      if (trickRoomCount >= 1) matchedIds.add('dbl_trickroom');
    } else {
      if (hasWeatherCore) matchedIds.add('sgl_weather');
      if (trickRoomCount >= 1) matchedIds.add('sgl_trickroom');
      if (bulkyCount >= 2 && pivotCount >= 1) matchedIds.add('sgl_cycle');
      if (setupCount >= 2) matchedIds.add('sgl_setup');
      if (sashScarfCount >= 2 || priorityCount >= 2) matchedIds.add('sgl_duel');
    }

    const speedCtrlBySlot = new Map();
    for (const rk of ['tailwind', 'trickroom', 'speedDrop']) {
      for (const h of (rh[rk] || [])) {
        let entry = speedCtrlBySlot.get(h.slotIndex);
        if (!entry) {
          const fullSlot = active.find(x => x.slotIndex === h.slotIndex);
          entry = { slotIndex: h.slotIndex, activeSp: h.activeSp, slot: fullSlot, moves: [] };
          speedCtrlBySlot.set(h.slotIndex, entry);
        }
        if (h.detail && h.detail.move && !entry.moves.some(m => m.id === h.detail.move.id)) {
          entry.moves.push(h.detail.move);
        }
      }
    }
    const speedControlSlotList = Array.from(speedCtrlBySlot.values()).sort((a, b) => a.slotIndex - b.slotIndex);

    return {
      battleMode,
      primaryId,
      skewType,
      themeTags: themeTags.slice(0, 3),
      matchedIds: Array.from(matchedIds),
      stats: {
        activeCount,
        highPowerCount,
        bulkyCount,
        pureAttackerCount,
        supportSlots,
        passiveSlots,
        speedControlCount,
        pivotCount,
        setupCount,
        hazardCount,
        highPowerSlotList: prof.highPowerSlots || [],
        bulkySlotList: prof.bulkySlots || [],
        pureAttackerSlotList,
        speedControlSlotList,
        supportSlotList,
        passiveSlotList
      },
      catalog: ARCHETYPE_CATALOG
    };
  }

  function mapPartyToSimArchetype(archetype, resolvedSlots, roles, simStats) {
    const active = (resolvedSlots || []).filter(s => s && !s.empty);
    const rh = (roles && roles.roleHolders) || {};
    const teamCtx = detectTeamContext(active);
    const activeWeathers = teamCtx.activeWeathers || [];
    const themeTags = (archetype && archetype.themeTags) || [];
    const primaryId = (archetype && archetype.primaryId) || 'dbl_balance';

    let partyWeatherSubtype = null;
    if (activeWeathers.includes('rain') || themeTags.includes('theme_rain')) partyWeatherSubtype = 'weather_rain';
    else if (activeWeathers.includes('snow') || themeTags.includes('theme_snow')) partyWeatherSubtype = 'weather_snow';
    else if (activeWeathers.includes('sun') || themeTags.includes('theme_sun')) partyWeatherSubtype = 'weather_sun';
    else if (activeWeathers.includes('sand') || themeTags.includes('theme_sand')) partyWeatherSubtype = 'weather_sand';

    let key = 'standard';
    if (primaryId === 'dbl_trickroom') key = 'hard_trick_room';
    else if (primaryId === 'dbl_tailwind') key = 'tailwind';
    else if (primaryId === 'dbl_hybrid') key = 'semi_room';
    else if (primaryId === 'dbl_weather') key = 'weather';
    else {
      const hasScreens = (rh.screens && rh.screens.length >= 1) || active.some(s => s.moves.some(m => ['reflect', 'lightscreen', 'auroraveil'].includes(m.id)));
      const setupCount = (roles && roles.setupCount) || 0;
      const bulkyCount = (archetype && archetype.stats && archetype.stats.bulkyCount) || 0;
      if (hasScreens && (setupCount >= 1 || bulkyCount >= 3)) {
        key = 'screens_setup';
      } else if (primaryId === 'dbl_terrain') {
        if ((rh.trickroom || []).length >= 1 && (rh.tailwind || []).length >= 1) key = 'semi_room';
        else if ((rh.trickroom || []).length >= 1) key = 'hard_trick_room';
        else if ((rh.tailwind || []).length >= 1) key = 'tailwind';
        else key = 'standard';
      } else if (primaryId === 'dbl_pure_stall') {
        key = 'screens_setup';
      } else if (primaryId === 'dbl_pure_offense' && (rh.tailwind || []).length >= 1) {
        key = 'tailwind';
      }
    }

    const available = simStats && simStats.archetypeMatchups ? simStats.archetypeMatchups : {};
    if (!available[key]) {
      const firstKey = Object.keys(available)[0];
      if (firstKey) key = firstKey;
    }

    return {
      simArchetypeKey: key,
      partyWeatherSubtype,
      isWeatherParty: key === 'weather' || Boolean(partyWeatherSubtype && (archetype && archetype.primaryId === 'dbl_weather'))
    };
  }

  function analyzeSimPartyInsights(resolvedSlots, archetype, defense, roles, metaThreats, mode = 'doubles', simStats = null) {
    const battleMode = normalizeBattleMode(mode);
    const sim = simStats || getCachedSimMetaStats();
    if (!isSimStatsActiveForMode(battleMode, sim)) return null;

    const active = (resolvedSlots || []).filter(s => s && !s.empty);
    if (!active.length) return null;

    const dex = getDex();
    const movesMap = getMoves();
    const itemsMap = getItems();

    const mapped = mapPartyToSimArchetype(archetype, active, roles, sim);
    const simArchKey = mapped.simArchetypeKey;
    const archMap = sim.archetypeMatchups || {};
    const myArchEntry = archMap[simArchKey] || null;

    const allArchetypes = Object.entries(archMap)
      .map(([k, v]) => ({
        key: k,
        labelKo: (v && v.labelKo) || k,
        games: Number(v && v.games) || 0,
        wins: Number(v && v.wins) || 0,
        winratePct: Number(v && v.winratePct) || 0
      }))
      .sort((a, b) => b.winratePct - a.winratePct);

    const matchups = [];
    if (myArchEntry && myArchEntry.matchups) {
      for (const [oppKey, mVal] of Object.entries(myArchEntry.matchups)) {
        const oppMeta = archMap[oppKey] || {};
        const wr = Number(mVal && mVal.winratePct) || 0;
        const verdict = wr >= 54 ? 'good' : (wr <= 46 ? 'bad' : 'even');
        matchups.push({
          key: oppKey,
          labelKo: oppMeta.labelKo || oppKey,
          games: Number(mVal && mVal.games) || 0,
          wins: Number(mVal && mVal.wins) || 0,
          winratePct: wr,
          verdict
        });
      }
      matchups.sort((a, b) => a.winratePct - b.winratePct);
    }

    const worstMatchup = matchups.length ? matchups[0] : null;
    const bestMatchup = matchups.length ? matchups[matchups.length - 1] : null;

    const weatherSubtypes = Object.entries(sim.weatherSubtypes || {})
      .map(([k, v]) => ({
        key: k,
        weatherType: k.replace(/^weather_/, ''),
        games: Number(v && v.games) || 0,
        wins: Number(v && v.wins) || 0,
        winratePct: Number(v && v.winratePct) || 0
      }))
      .sort((a, b) => b.winratePct - a.winratePct);

    // Anti-Weather Readiness check (since weather is often top meta WR)
    const weatherMetaEntry = archMap.weather || null;
    const weatherMetaWr = weatherMetaEntry ? (Number(weatherMetaEntry.winratePct) || 0) : 0;
    const teamCtx = detectTeamContext(active);
    const hasWeatherControl = (teamCtx.activeWeathers && teamCtx.activeWeathers.length > 0) ||
      active.some(s => s.moves.some(m => ['sunnyday', 'raindance', 'sandstorm', 'snowscape', 'chillyreception'].includes(m.id)) || ['cloudnine', 'airlock'].includes(s.shownAbilId));
    const hasWideGuard = Boolean(roles && roles.roleHolders && roles.roleHolders.wideguard && roles.roleHolders.wideguard.length > 0);
    const hasSpeedControl = Boolean(roles && roles.speedControlCount > 0);

    const weatherCoreIds = ['charizardmegay', 'politoed', 'pelipper', 'vanilluxe', 'hippowdon', 'tyranitarmega', 'torkoal', 'ninetales', 'archaludon', 'basculegion'];
    const weatherChecks = weatherCoreIds
      .filter(id => dex[id] && sim.speciesMap && sim.speciesMap[id] && sim.speciesMap[id].appearances >= 30)
      .slice(0, 6);
    const exposedWeatherThreats = [];
    for (const wid of weatherChecks) {
      const wsp = dex[wid];
      const wSim = sim.speciesMap[wid];
      const evalRes = calcThreatMatchupForParty(active, wsp, (wSim && wSim.atkTypes && wSim.atkTypes.length) ? wSim.atkTypes : wsp.types, (wSim && wSim.speTier) || 'max+', teamCtx);
      if (evalRes.verdict === 'vulnerable') {
        exposedWeatherThreats.push({ speciesId: wid, speciesEntry: wsp, threatScore: wSim ? wSim.threatScore : 0 });
      }
    }
    let antiWeatherVerdict = 'solid';
    if (!mapped.isWeatherParty && weatherMetaWr >= 53) {
      if (!hasWeatherControl && !hasWideGuard && exposedWeatherThreats.length >= 2) antiWeatherVerdict = 'vulnerable';
      else if ((!hasWeatherControl && !hasWideGuard) || exposedWeatherThreats.length >= 2) antiWeatherVerdict = 'caution';
    }

    // Per-slot Simulation Health & Internal Party Partner Synergies
    const slotStats = active.map(s => {
      const activeId = s.activeSp && s.activeSp.id;
      const baseId = s.baseSp && s.baseSp.id;
      const st = getSimSpeciesStat(activeId, sim) || getSimSpeciesStat(baseId, sim);
      const threatRank = (sim.threatRankMapDoubles && (sim.threatRankMapDoubles.get(activeId) || sim.threatRankMapDoubles.get(baseId))) || null;
      const bestForms = st ? [...st.bestForms] : [];
      const formAligned = Boolean(bestForms.length && (bestForms.includes(simArchKey) || (mapped.isWeatherParty && bestForms.includes('weather'))));
      return {
        slotIndex: s.slotIndex,
        speciesId: activeId,
        speciesEntry: s.activeSp,
        found: Boolean(st),
        appearances: st ? st.appearances : 0,
        bringRatePct: st ? st.bringRatePct : 0,
        winratePct: st ? st.winratePct : 0,
        broughtWinratePct: st ? st.broughtWinratePct : 0,
        kdRatio: st ? st.kdRatio : 0,
        threatScore: st ? st.threatScore : 0,
        simRank: threatRank ? threatRank.rank : null,
        bestForms,
        formAligned,
        topMoves: st ? resolveSimMovesList(st.topMoves.slice(0, 4), movesMap) : [],
        topItems: st ? resolveSimItemsList(st.topItems.slice(0, 3), itemsMap) : [],
        topPartners: st
          ? st.topPartners.slice(0, 4)
              .map(p => ({
                speciesId: normId(p.speciesId),
                speciesEntry: dex[normId(p.speciesId)] || null,
                games: Number(p.games) || 0,
                winratePct: Number(p.winratePct) || 0
              }))
              .filter(p => p.speciesEntry)
          : []
      };
    });

    const partyPartnerPairMap = new Map();
    for (const sA of active) {
      const idA = sA.activeSp && sA.activeSp.id;
      const stA = getSimSpeciesStat(idA, sim);
      if (!stA || !Array.isArray(stA.topPartners)) continue;
      for (const sB of active) {
        if (sA.slotIndex === sB.slotIndex) continue;
        const idB = sB.activeSp && sB.activeSp.id;
        const match = stA.topPartners.find(p => normId(p.speciesId) === idB);
        if (!match || (Number(match.games) || 0) < 8) continue;
        const pairKey = [Math.min(sA.slotIndex, sB.slotIndex), Math.max(sA.slotIndex, sB.slotIndex)].join('-');
        const prev = partyPartnerPairMap.get(pairKey);
        const games = Number(match.games) || 0;
        const winratePct = Number(match.winratePct) || 0;
        if (!prev || games > prev.games) {
          partyPartnerPairMap.set(pairKey, {
            slotA: sA.slotIndex < sB.slotIndex ? sA : sB,
            slotB: sA.slotIndex < sB.slotIndex ? sB : sA,
            games,
            winratePct
          });
        }
      }
    }
    const partyPartnerPairs = Array.from(partyPartnerPairMap.values())
      .sort((a, b) => (b.winratePct - a.winratePct) || (b.games - a.games));

    const defRowByType = new Map(((defense && defense.rows) || []).map(r => [r.type, r]));
    const topKoTypes = (sim.topKoTypes || []).slice(0, 12).map((entry, idx) => {
      const dRow = defRowByType.get(entry.type);
      return {
        rank: idx + 1,
        type: entry.type,
        kos: Number(entry.kos) || 0,
        sharePct: Number(entry.sharePct) || 0,
        weakCount: dRow ? dRow.weakCount : 0,
        safeCount: dRow ? dRow.safeCount : 0,
        severity: dRow ? dRow.severity : 'neutral'
      };
    });

    const topKoMoves = (sim.topKoMoves || []).slice(0, 15).map((m, idx) => {
      const mid = normId(m.moveId || m.move);
      const dRow = defRowByType.get(m.type);
      return {
        rank: idx + 1,
        move: m.move,
        moveId: mid,
        moveEntry: movesMap[mid] || { id: mid, name: m.move, type: m.type },
        type: m.type,
        kos: Number(m.kos) || 0,
        weakCount: dRow ? dRow.weakCount : 0,
        safeCount: dRow ? dRow.safeCount : 0
      };
    });

    return {
      battleMode,
      simArchetypeKey: simArchKey,
      simArchetypeLabel: myArchEntry ? (myArchEntry.labelKo || simArchKey) : simArchKey,
      overallWinratePct: myArchEntry ? (Number(myArchEntry.winratePct) || 0) : 0,
      overallGames: myArchEntry ? (Number(myArchEntry.games) || 0) : 0,
      matchups,
      worstMatchup,
      bestMatchup,
      allArchetypes,
      weatherSubtypes,
      partyWeatherSubtype: mapped.partyWeatherSubtype,
      isWeatherParty: mapped.isWeatherParty,
      antiWeatherReadiness: {
        weatherMetaWr,
        hasWeatherControl,
        hasWideGuard,
        hasSpeedControl,
        exposedThreats: exposedWeatherThreats,
        verdict: antiWeatherVerdict
      },
      slotStats,
      partyPartnerPairs,
      topKoTypes,
      topKoMoves,
      metaInfo: {
        totalBattles: (sim.sampleSize && sim.sampleSize.totalBattles) || 0,
        avgTurns: (sim.sampleSize && sim.sampleSize.avgTurns) || 0,
        confidenceLevel: (sim.sampleSize && sim.sampleSize.confidenceLevel) || 'unknown',
        confidenceNoteKo: (sim.sampleSize && sim.sampleSize.confidenceNoteKo) || '',
        generatedAt: sim.generatedAt || '',
        format: sim.format || ''
      }
    };
  }

  function analyzeParty(party, opts = {}) {
    const battleMode = normalizeBattleMode(opts.battleMode);
    const db = opts.db || getCachedDb();
    const sim = opts.simStats || getCachedSimMetaStats();
    const resolvedSlots = resolvePartySlots(party, opts);
    const defense = analyzeTeamDefense(resolvedSlots, battleMode, sim);
    const comboCoverage = analyzeComboCoverage(resolvedSlots);
    const offense = analyzeTeamOffense(resolvedSlots, battleMode);
    const roles = analyzeTeamRoles(resolvedSlots, battleMode);
    const leadPairs = analyzePairSynergy(resolvedSlots, battleMode);
    const pickBottlenecks = opts.pickedSlotSet ? null : analyzePickBottlenecks(resolvedSlots, battleMode);
    const metaThreats = opts.skipMetaThreats ? null : evaluateMetaThreats(resolvedSlots, opts.threatConfigs, battleMode, sim, { metaSource: opts.metaSource });
    const uncoveredPoolThreats = (opts.skipMetaThreats || opts.skipUncoveredPool) ? null : findUncoveredChampionsThreats(resolvedSlots, db, battleMode, opts.threatConfigs, sim, { metaSource: opts.metaSource });
    const statProfile = analyzePartyStatsProfile(resolvedSlots, battleMode);
    const speedFieldDefense = analyzeSpeedFieldDefense(resolvedSlots, defense, roles, battleMode, statProfile);
    const archetype = analyzePartyArchetype(resolvedSlots, roles, offense, defense, statProfile, battleMode);
    const simInsights = analyzeSimPartyInsights(resolvedSlots, archetype, defense, roles, metaThreats, battleMode, sim);
    const audits = analyzeBuildAudits(resolvedSlots, offense, roles, battleMode, statProfile, speedFieldDefense, {
      isPickedSubset: Boolean(opts.pickedSlotSet),
      metaSource: opts.metaSource || 'ranked',
      simInsights,
      defense,
      metaThreats
    });
    const rules = analyzeChampionsRules(resolvedSlots, db, battleMode);
    const spNatureAdvice = opts.skipSpNature ? null : analyzePartySpAndNature(resolvedSlots, roles, battleMode, sim, opts.spTargetBulk || 'meta', opts.metaSource || 'ranked');

    return {
      battleMode,
      resolvedSlots,
      defense,
      comboCoverage,
      offense,
      roles,
      leadPairs,
      pickBottlenecks,
      metaThreats,
      uncoveredPoolThreats,
      statProfile,
      speedFieldDefense,
      archetype,
      simInsights,
      audits,
      rules,
      spNatureAdvice,
      dbLoaded: Boolean(db),
      simLoaded: isSimStatsActiveForMode(battleMode, sim),
      rankedLoaded: isLiveRankedActiveForMode(battleMode)
    };
  }

  // ==================== 66-SP & NATURE MATHEMATICAL ADVISOR v2 ====================
  const SP_ADV_STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];

  const SP_ADV_NATURES = {
    Hardy:   { plus: null,  minus: null },
    Lonely:  { plus: 'atk', minus: 'def' },
    Brave:   { plus: 'atk', minus: 'spe' },
    Adamant: { plus: 'atk', minus: 'spa' },
    Naughty: { plus: 'atk', minus: 'spd' },
    Bold:    { plus: 'def', minus: 'atk' },
    Docile:  { plus: null,  minus: null },
    Relaxed: { plus: 'def', minus: 'spe' },
    Impish:  { plus: 'def', minus: 'spa' },
    Lax:     { plus: 'def', minus: 'spd' },
    Timid:   { plus: 'spe', minus: 'atk' },
    Hasty:   { plus: 'spe', minus: 'def' },
    Serious: { plus: null,  minus: null },
    Jolly:   { plus: 'spe', minus: 'spa' },
    Naive:   { plus: 'spe', minus: 'spd' },
    Modest:  { plus: 'spa', minus: 'atk' },
    Mild:    { plus: 'spa', minus: 'def' },
    Quiet:   { plus: 'spa', minus: 'spe' },
    Bashful: { plus: null,  minus: null },
    Rash:    { plus: 'spa', minus: 'spd' },
    Calm:    { plus: 'spd', minus: 'atk' },
    Gentle:  { plus: 'spd', minus: 'def' },
    Sassy:   { plus: 'spd', minus: 'spe' },
    Careful: { plus: 'spd', minus: 'spa' },
    Quirky:  { plus: null,  minus: null }
  };

  const SP_ADV_RESIST_BERRIES = {
    chopleberry: 'Fighting', occaberry: 'Fire', passhoberry: 'Water', wacanberry: 'Electric',
    rindoberry: 'Grass', yacheberry: 'Ice', kebiaberry: 'Poison', shucaberry: 'Ground',
    cobaberry: 'Flying', payapaberry: 'Psychic', tangaberry: 'Bug', chartiberry: 'Rock',
    kasibberry: 'Ghost', habanberry: 'Dragon', colburberry: 'Dark', babiriberry: 'Steel',
    roseliberry: 'Fairy'
  };

  const SP_ADV_TYPE_BOOST_ITEMS = {
    silkscarf: 'Normal',
    charcoal: 'Fire', flameplate: 'Fire',
    mysticwater: 'Water', splashplate: 'Water', seaincense: 'Water', waveincense: 'Water',
    miracleseed: 'Grass', meadowplate: 'Grass', roseincense: 'Grass',
    magnet: 'Electric', zapplate: 'Electric',
    nevermeltice: 'Ice', icicleplate: 'Ice',
    blackbelt: 'Fighting', fistplate: 'Fighting',
    poisonbarb: 'Poison', toxicplate: 'Poison',
    softsand: 'Ground', earthplate: 'Ground',
    sharpbeak: 'Flying', skyplate: 'Flying',
    twistedspoon: 'Psychic', mindplate: 'Psychic', oddincense: 'Psychic',
    silverpowder: 'Bug', insectplate: 'Bug',
    hardstone: 'Rock', stoneplate: 'Rock', rockincense: 'Rock',
    spelltag: 'Ghost', spookyplate: 'Ghost',
    dragonfang: 'Dragon', dracoplate: 'Dragon',
    blackglasses: 'Dark', dreadplate: 'Dark',
    metalcoat: 'Steel', ironplate: 'Steel',
    fairyfeather: 'Fairy', pixieplate: 'Fairy'
  };

  const SP_ADV_SPREAD_MOVES = new Set([
    'heatwave', 'rockslide', 'earthquake', 'dazzlinggleam', 'hypervoice', 'blizzard',
    'makeitrain', 'eruption', 'waterspout', 'surf', 'muddywater', 'discharge',
    'snarl', 'icywind', 'electroweb', 'breakingswipe', 'bleakwindstorm', 'sandsearstorm',
    'wildboltstorm', 'springtidestorm', 'sludgewave', 'bulldoze', 'brutalswing',
    'paraboliccharge', 'originpulse', 'precipiceblades', 'astralbarrage', 'glacialance',
    'aircutter', 'razorleaf', 'petalblizzard', 'lavaplume', 'glaciate', 'boomburst',
    'sparklingaria', 'matchagotcha', 'mortalspin', 'strangesteam', 'dragonenergy'
  ]);

  const SP_ADV_NON_SCALING_MOVES = new Set([
    'fakeout', 'feint', 'foulplay', 'finalgambit', 'seismictoss', 'nightshade',
    'superfang', 'naturesmadness', 'ruination', 'endeavor', 'counter', 'mirrorcoat',
    'metalburst', 'bide', 'fissure', 'guillotine', 'horndrill', 'sheercold',
    'explosion', 'selfdestruct', 'rapidspin', 'nuzzle'
  ]);

  const SP_ADV_SHEER_FORCE_MOVES = new Set([
    'earthpower', 'heatwave', 'flamethrower', 'fireblast', 'icebeam', 'blizzard',
    'thunderbolt', 'thunder', 'psychic', 'sludgebomb', 'sludgewave', 'flashcannon',
    'moonblast', 'energyball', 'darkpulse', 'shadowball', 'scald', 'rockslide',
    'ironhead', 'liquidation', 'waterfall', 'iciclecrash', 'crunch', 'playrough',
    'bodyslam', 'zenheadbutt', 'flareblitz', 'airslash', 'bugbuzz', 'focusblast',
    'mysticalfire', 'hurricane', 'firepunch', 'icepunch', 'thunderpunch', 'poisonjab',
    'throatchop', 'gunkshot', 'signalbeam', 'muddywater', 'discharge', 'lavaplume',
    'extrasensory', 'irontail', 'bite', 'psychicfangs', 'snarl', 'icywind',
    'electroweb', 'spiritbreak'
  ]);

  const SP_ADV_PUNCH_MOVES = new Set([
    'firepunch', 'icepunch', 'thunderpunch', 'drainpunch', 'machpunch', 'bulletpunch',
    'shadowpunch', 'meteormash', 'hammerarm', 'icehammer', 'dynamicpunch', 'focuspunch',
    'poweruppunch', 'skyuppercut', 'megapunch', 'ragefist', 'jetpunch', 'headlongrush',
    'wickedblow', 'surgingstrikes', 'plasmafists', 'doubleironbash'
  ]);

  const SP_ADV_BITING_MOVES = new Set([
    'crunch', 'bite', 'firefang', 'icefang', 'thunderfang', 'psychicfangs',
    'poisonfang', 'hyperfang', 'jawlock', 'fishiousrend'
  ]);

  const SP_ADV_PULSE_MOVES = new Set([
    'waterpulse', 'darkpulse', 'dragonpulse', 'aurasphere', 'originpulse', 'terrainpulse'
  ]);

  const SP_ADV_SLICING_MOVES = new Set([
    'sacredsword', 'secretsword', 'airslash', 'psychocut', 'leafblade', 'nightslash',
    'xscissor', 'aquacutter', 'ceaselessedge', 'kowtowcleave', 'razorshell',
    'solarblade', 'bitterblade', 'slash', 'crosspoison', 'aerialace', 'razorleaf',
    'stoneaxe', 'populationbomb', 'behemothblade', 'tachyoncutter', 'mightycleave'
  ]);

  const SP_ADV_NON_CONTACT_PHYS = new Set([
    'earthquake', 'rockslide', 'stoneedge', 'bulldoze', 'iceshard', 'iciclespear',
    'rockblast', 'bulletseed', 'gunkshot', 'sacredfire', 'poltergeist', 'scaleshot',
    'precipiceblades', 'pyroball', 'bonemerang', 'petalblizzard', 'seedbomb'
  ]);

  const SP_ADV_ATTACK_BENCHMARKS = [
    { id: 'gardevoirmega_hv', speciesId: 'gardevoirmega', moveId: 'hypervoice', baseOff: 165, spOff: 32, nat: 1.1, cat: 'Special', type: 'Fairy', bp: 90, spread: true, stab: 1.5, extra: 1.2, contact: false, tag: 'pixilate' },
    { id: 'gardevoirmega_dg', speciesId: 'gardevoirmega', moveId: 'dazzlinggleam', baseOff: 165, spOff: 32, nat: 1.0, cat: 'Special', type: 'Fairy', bp: 80, spread: true, stab: 1.5, extra: 1.0, contact: false, tag: '' },
    { id: 'gardevoirmega_mb', speciesId: 'gardevoirmega', moveId: 'moonblast', baseOff: 165, spOff: 32, nat: 1.1, cat: 'Special', type: 'Fairy', bp: 95, spread: false, stab: 1.5, extra: 1.0, contact: false, tag: '' },
    { id: 'charizardmegay_hw', speciesId: 'charizardmegay', moveId: 'heatwave', baseOff: 159, spOff: 32, nat: 1.0, cat: 'Special', type: 'Fire', bp: 95, spread: true, stab: 1.5, extra: 1.5, contact: false, tag: 'sun' },
    { id: 'cameruptmega_ep', speciesId: 'cameruptmega', moveId: 'earthpower', baseOff: 145, spOff: 32, nat: 1.1, cat: 'Special', type: 'Ground', bp: 90, spread: false, stab: 1.5, extra: 1.3, contact: false, tag: 'sheerforce' },
    { id: 'cameruptmega_hw', speciesId: 'cameruptmega', moveId: 'heatwave', baseOff: 145, spOff: 32, nat: 1.1, cat: 'Special', type: 'Fire', bp: 95, spread: true, stab: 1.5, extra: 1.3, contact: false, tag: 'sheerforce' },
    { id: 'sneasler_cc', speciesId: 'sneasler', moveId: 'closecombat', baseOff: 130, spOff: 32, nat: 1.0, cat: 'Physical', type: 'Fighting', bp: 120, spread: false, stab: 1.5, extra: 1.0, contact: true, tag: '' },
    { id: 'incineroar_fb', speciesId: 'incineroar', moveId: 'flareblitz', baseOff: 115, spOff: 32, nat: 1.1, cat: 'Physical', type: 'Fire', bp: 120, spread: false, stab: 1.5, extra: 1.0, contact: true, tag: '' },
    { id: 'gholdengo_mir', speciesId: 'gholdengo', moveId: 'makeitrain', baseOff: 133, spOff: 32, nat: 1.1, cat: 'Special', type: 'Steel', bp: 120, spread: true, stab: 1.5, extra: 1.0, contact: false, tag: '' },
    { id: 'garchompz_dm', speciesId: 'garchompmegaz', moveId: 'dracometeor', baseOff: 141, spOff: 32, nat: 1.1, cat: 'Special', type: 'Dragon', bp: 130, spread: false, stab: 1.5, extra: 1.0, contact: false, tag: '' },
    { id: 'garchompz_dp', speciesId: 'garchompmegaz', moveId: 'dragonpulse', baseOff: 141, spOff: 32, nat: 1.1, cat: 'Special', type: 'Dragon', bp: 85, spread: false, stab: 1.5, extra: 1.0, contact: false, tag: '' },
    { id: 'baxcalibur_ic', speciesId: 'baxcalibur', moveId: 'iciclecrash', baseOff: 145, spOff: 32, nat: 1.1, cat: 'Physical', type: 'Ice', bp: 85, spread: false, stab: 1.5, extra: 1.0, contact: false, tag: '' },
    { id: 'golisopodmega_fi', speciesId: 'golisopodmega', moveId: 'firstimpression', baseOff: 150, spOff: 32, nat: 1.1, cat: 'Physical', type: 'Bug', bp: 90, spread: false, stab: 1.5, extra: 1.0, contact: true, tag: '' },
    { id: 'aggronmega_hs', speciesId: 'aggronmega', moveId: 'heavyslam', baseOff: 140, spOff: 32, nat: 1.1, cat: 'Physical', type: 'Steel', bp: 120, spread: false, stab: 1.5, extra: 1.0, contact: true, tag: '' },
    { id: 'mawilemega_pr', speciesId: 'mawilemega', moveId: 'playrough', baseOff: 105, spOff: 32, nat: 1.1, cat: 'Physical', type: 'Fairy', bp: 90, spread: false, stab: 1.5, extra: 2.0, contact: true, tag: 'hugepower' },
    { id: 'metagrossmega_ih', speciesId: 'metagrossmega', moveId: 'ironhead', baseOff: 145, spOff: 32, nat: 1.0, cat: 'Physical', type: 'Steel', bp: 80, spread: false, stab: 1.5, extra: 1.3, contact: true, tag: 'toughclaws' },
    { id: 'swampertmega_lq', speciesId: 'swampertmega', moveId: 'liquidation', baseOff: 150, spOff: 32, nat: 1.1, cat: 'Physical', type: 'Water', bp: 85, spread: false, stab: 1.5, extra: 1.5, contact: true, tag: 'rain' },
    { id: 'chandeluremega_sb', speciesId: 'chandeluremega', moveId: 'shadowball', baseOff: 175, spOff: 32, nat: 1.0, cat: 'Special', type: 'Ghost', bp: 80, spread: false, stab: 1.5, extra: 1.0, contact: false, tag: '' },
    { id: 'primarina_mb', speciesId: 'primarina', moveId: 'moonblast', baseOff: 126, spOff: 32, nat: 1.1, cat: 'Special', type: 'Fairy', bp: 95, spread: false, stab: 1.5, extra: 1.0, contact: false, tag: '' },
    { id: 'indeedee_psy', speciesId: 'indeedeef', moveId: 'psychic', baseOff: 95, spOff: 32, nat: 1.0, cat: 'Special', type: 'Psychic', bp: 90, spread: false, stab: 1.5, extra: 1.3, contact: false, tag: 'pterrain' },
    { id: 'grimmsnarl_sb', speciesId: 'grimmsnarl', moveId: 'spiritbreak', baseOff: 120, spOff: 20, nat: 1.1, cat: 'Physical', type: 'Fairy', bp: 75, spread: false, stab: 1.5, extra: 1.0, contact: true, tag: '' },
    { id: 'ampharos_tb', speciesId: 'ampharosmega', moveId: 'thunderbolt', baseOff: 165, spOff: 32, nat: 1.1, cat: 'Special', type: 'Electric', bp: 90, spread: false, stab: 1.5, extra: 1.0, contact: false, tag: '' },
    { id: 'excadrill_eq', speciesId: 'excadrillmega', moveId: 'highhorsepower', baseOff: 165, spOff: 32, nat: 1.0, cat: 'Physical', type: 'Ground', bp: 95, spread: false, stab: 1.5, extra: 1.0, contact: true, tag: '' },
    { id: 'kingambit_kc', speciesId: 'kingambit', moveId: 'kowtowcleave', baseOff: 135, spOff: 32, nat: 1.1, cat: 'Physical', type: 'Dark', bp: 85, spread: false, stab: 1.5, extra: 1.0, contact: true, tag: '' },
    { id: 'rillaboom_gg', speciesId: 'rillaboom', moveId: 'woodhammer', baseOff: 125, spOff: 32, nat: 1.1, cat: 'Physical', type: 'Grass', bp: 120, spread: false, stab: 1.5, extra: 1.3, contact: true, tag: 'gterrain' },
    { id: 'torkoal_er', speciesId: 'torkoal', moveId: 'eruption', baseOff: 85, spOff: 32, nat: 1.1, cat: 'Special', type: 'Fire', bp: 150, spread: true, stab: 1.5, extra: 1.8, contact: false, tag: 'sunCharcoal' },
    { id: 'pelipper_wb', speciesId: 'pelipper', moveId: 'weatherball', baseOff: 95, spOff: 32, nat: 1.1, cat: 'Special', type: 'Water', bp: 100, spread: false, stab: 1.5, extra: 1.5, contact: false, tag: 'rain' },
    { id: 'froslassmega_bl', speciesId: 'froslassmega', moveId: 'blizzard', baseOff: 140, spOff: 32, nat: 1.0, cat: 'Special', type: 'Ice', bp: 110, spread: true, stab: 1.5, extra: 1.0, contact: false, tag: '' },
    { id: 'dondozo_wc_cmd', speciesId: 'dondozo', moveId: 'wavecrash', baseOff: 100, spOff: 32, nat: 1.1, cat: 'Physical', type: 'Water', bp: 120, spread: false, stab: 1.5, extra: 1.0, atkStage: 2, contact: true, doublesOnly: true, tag: 'commander' },
    { id: 'tatsugirimega_dm', speciesId: 'tatsugiricurlymega', moveId: 'dracometeor', baseOff: 135, spOff: 32, nat: 1.1, cat: 'Special', type: 'Dragon', bp: 130, spread: false, stab: 1.5, extra: 1.0, atkStage: 1, contact: false, tag: 'specialorder' },
    { id: 'heatranmega_hw', speciesId: 'heatranmega', moveId: 'heatwave', baseOff: 175, spOff: 32, nat: 1.1, cat: 'Special', type: 'Fire', bp: 95, spread: true, stab: 1.5, extra: 1.0, contact: false, tag: '' },
    { id: 'regidrago_de', speciesId: 'regidrago', moveId: 'dragonenergy', baseOff: 100, spOff: 32, nat: 1.1, cat: 'Special', type: 'Dragon', bp: 150, spread: true, stab: 1.5, extra: 1.5, contact: false, tag: 'dragonsmaw' },
    { id: 'zangoose_fac', speciesId: 'zangoose', moveId: 'facade', baseOff: 115, spOff: 32, nat: 1.0, cat: 'Physical', type: 'Normal', bp: 140, spread: false, stab: 1.5, extra: 2.0, contact: true, tag: 'toxicboost' }
  ];

  const SP_ADV_CORE_DEFENSE_STAPLES = [
    'golisopodmega', 'cameruptmega', 'aggronmega', 'charizardmegay', 'blastoisemega',
    'mawilemega', 'pyroarmega', 'ampharosmega', 'froslassmega', 'gardevoirmega',
    'garchompmegaz', 'clefablemega', 'chandeluremega', 'swampertmega', 'metagrossmega',
    'venusaurmega', 'excadrillmega', 'incineroar', 'gholdengo', 'rillaboom',
    'primarina', 'baxcalibur', 'kingambit', 'archaludon', 'volcarona',
    'torkoal', 'grimmsnarl', 'indeedeef', 'gyarados', 'aegislash', 'sneasler',
    'dondozo', 'tatsugiricurlymega', 'heatranmega', 'latiosmega', 'regieleki', 'regidrago'
  ];

  const SP_ADV_DEF_SIG_ABS = new Set([
    'filter', 'solidrock', 'prismarmor', 'thickfat', 'levitate', 'eelevate', 'eartheater',
    'furcoat', 'icescales', 'multiscale', 'shadowshield', 'fluffy',
    'purifyingsalt', 'heatproof', 'waterbubble', 'unaware', 'marvelscale',
    'waterabsorb', 'stormdrain', 'dryskin', 'voltabsorb', 'lightningrod',
    'flashfire', 'wellbakedbody', 'sapsipper'
  ]);
  const SP_ADV_STRONG_DEF_ABS = new Set([
    'levitate', 'eelevate', 'eartheater', 'thickfat', 'filter', 'solidrock',
    'multiscale', 'shadowshield', 'furcoat', 'icescales', 'purifyingsalt', 'waterbubble', 'unaware'
  ]);
  const SP_ADV_TARGET_BULK_MODES = ['meta', 'h2', 'h32', 'hbhd', 'full'];

  function spAdvNormalizeBulkMode(rawMode) {
    return SP_ADV_TARGET_BULK_MODES.includes(rawMode) ? rawMode : 'meta';
  }

  function spAdvSynthesizeDefenseTarget(speciesId, spEntry, bulkMode = 'meta', rankedSpread = null) {
    const mode = spAdvNormalizeBulkMode(bulkMode);
    const bs = spEntry.bs || { hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe: 80 };

    const absNorm = (spEntry.ab || []).map(a => normId(a));
    let ab = '';
    if (absNorm.length === 1) {
      ab = SP_ADV_DEF_SIG_ABS.has(absNorm[0]) ? absNorm[0] : '';
    } else if (mode === 'meta' && rankedSpread && rankedSpread.topAbId && absNorm.includes(rankedSpread.topAbId)) {
      ab = SP_ADV_DEF_SIG_ABS.has(rankedSpread.topAbId) ? rankedSpread.topAbId : '';
    } else {
      ab = absNorm.find(a => SP_ADV_STRONG_DEF_ABS.has(a)) || '';
    }

    let sp, nat, tag, item = '', notableItemId = '', notableItemPct = 0, fromMetaSpread = false, metaSpPct = 0;
    if (mode === 'meta' && rankedSpread && rankedSpread.sp) {
      sp = {
        hp: Number(rankedSpread.sp.hp || 0),
        def: Number(rankedSpread.sp.def || 0),
        spd: Number(rankedSpread.sp.spd || 0)
      };
      nat = (rankedSpread.nature && SP_ADV_NATURES[rankedSpread.nature]) ? rankedSpread.nature : 'Hardy';
      const topIt = rankedSpread.topItemId || '';
      const topPct = Number(rankedSpread.topItemPct || 0);
      if (topIt === 'assaultvest' && topPct >= 20) {
        item = 'assaultvest';
        notableItemId = 'assaultvest';
        notableItemPct = topPct;
      } else if (topIt === 'eviolite' && EVIOLITE_NFE_SET.has(speciesId) && topPct >= 20) {
        item = 'eviolite';
        notableItemId = 'eviolite';
        notableItemPct = topPct;
      } else if (SP_ADV_RESIST_BERRIES[topIt] && topPct >= 30) {
        item = topIt;
        notableItemId = topIt;
        notableItemPct = topPct;
      } else if (topIt === 'focussash' && topPct >= 35) {
        notableItemId = 'focussash';
        notableItemPct = topPct;
      } else if (topIt === 'airballoon' && topPct >= 30) {
        notableItemId = 'airballoon';
        notableItemPct = topPct;
      } else if (topIt === 'sitrusberry' && topPct >= 40) {
        notableItemId = 'sitrusberry';
        notableItemPct = topPct;
      }
      tag = formatCompactDefSpreadTag(sp, nat, item, speciesId === 'aegislash');
      fromMetaSpread = true;
      metaSpPct = Number(rankedSpread.spPct || 0);
    } else if (mode === 'h2') {
      sp = { hp: 2, def: 0, spd: 0 };
      nat = 'Hardy';
      tag = speciesId === 'aegislash' ? 'Shield H2' : 'H2';
    } else if (mode === 'hbhd') {
      sp = { hp: 20, def: 12, spd: 12 };
      nat = 'Hardy';
      tag = speciesId === 'aegislash' ? 'Shield H20 B/D12' : 'H20 B/D12';
    } else if (mode === 'full') {
      sp = { hp: 32, def: 16, spd: 18 };
      nat = (bs.def || 0) >= (bs.spd || 0) ? 'Careful' : 'Bold';
      tag = speciesId === 'aegislash' ? 'Shield H32 B16 D18+' : 'H32 B16 D18+';
    } else {
      sp = { hp: 32, def: 0, spd: 0 };
      nat = 'Hardy';
      tag = speciesId === 'aegislash' ? 'Shield H32' : 'H32';
    }

    return {
      id: speciesId,
      spreadTag: tag,
      types: spEntry.types || ['Normal'],
      bs: { hp: bs.hp || 80, def: bs.def || 80, spd: bs.spd || 80 },
      sp,
      nat,
      ab,
      item,
      notableItemId,
      notableItemPct,
      fromMetaSpread,
      metaSpPct
    };
  }

  function spAdvBuildDefenseBenchmarks(dex, simStats, bulkMode = 'meta', battleMode = 'doubles', metaSource = 'ranked') {
    const mode = spAdvNormalizeBulkMode(bulkMode);
    const normMode = normalizeBattleMode(battleMode);
    const rankedData = metaSource !== 'sim' ? getCachedLiveRankedMeta() : null;
    const rankedList = rankedData ? (normMode === 'singles' ? rankedData.singles : rankedData.doubles) : null;
    const useRankedIds = Array.isArray(rankedList) && rankedList.length > 0;
    const topIds = useRankedIds
      ? rankedList.slice(0, 25).map(t => normId(t && t.speciesId)).filter(Boolean)
      : ((simStats && Array.isArray(simStats.metaThreatsDoubles))
        ? simStats.metaThreatsDoubles.slice(0, 25).map(t => normId(t && t.speciesId)).filter(Boolean)
        : []);
    const seen = new Set();
    const out = [];
    for (const sid of [...topIds, ...SP_ADV_CORE_DEFENSE_STAPLES]) {
      if (!sid || seen.has(sid) || !dex[sid]) continue;
      seen.add(sid);
      const rs = (mode === 'meta' && metaSource !== 'sim') ? getRankedSpreadForSpecies(sid, normMode) : null;
      const tgt = spAdvSynthesizeDefenseTarget(sid, dex[sid], mode, rs);
      out.push(tgt);
      // In Doubles (Reg M-D), also evaluate Commander (+2 Def/SpD, foe-only spread = 1.0x) Dondozo
      if (normMode === 'doubles' && sid === 'dondozo') {
        out.push({
          ...tgt,
          targetKey: 'dondozo_commander',
          isCommanderTarget: true,
          defStage: 2,
          spreadTag: `Cmd+2 ${tgt.spreadTag}`
        });
      }
    }
    return out;
  }

  function spAdvBuildAttackBenchmarks(dex, movesMap, battleMode = 'doubles', bulkMode = 'meta', metaSource = 'ranked') {
    const mode = spAdvNormalizeBulkMode(bulkMode);
    const normMode = normalizeBattleMode(battleMode);
    const rankedData = (mode === 'meta' && metaSource !== 'sim') ? getCachedLiveRankedMeta() : null;
    const rankedList = rankedData ? (normMode === 'singles' ? rankedData.singles : rankedData.doubles) : null;

    if (!Array.isArray(rankedList) || !rankedList.length) {
      return SP_ADV_ATTACK_BENCHMARKS
        .filter(b => !(b.doublesOnly && normMode !== 'doubles'))
        .map(b => {
          const statK = b.cat === 'Physical' ? 'atk' : 'spa';
          const atkSpreadTag = `${statK === 'spa' ? 'C' : 'A'}${b.spOff}${b.nat > 1 ? '+' : ''}`;
          return { ...b, atkSpreadTag, fromMetaSpread: false };
        });
    }

    const out = [];
    const coveredSpecies = new Set();
    for (const item of rankedList.slice(0, 20)) {
      const sp = dex[item.speciesId];
      if (!sp) continue;
      const moveCands = [];
      for (const mid of (item.topMoves || [])) {
        const mv = movesMap[mid];
        const entry = synthesizeRankedMoveAttack(sp, mid, mv, {
          battleMode: normMode,
          topItemId: item.topItemId || '',
          topItemPct: item.topItemPct || 0,
          topAbId: item.topAbId || '',
          speTier: item.speTier,
          rankedTopSp: item.topSp,
          rankedTopNature: item.topNature
        });
        if (!entry) continue;
        const stageMult = entry.atkStage > 0 ? ((2 + entry.atkStage) / 2) : (entry.atkStage < 0 ? (2 / (2 - entry.atkStage)) : 1);
        const effPower = entry.offStat * stageMult * entry.bp * entry.stab * entry.extra * (entry.isCrit ? 1.5 : 1.0) * (entry.spread ? 0.75 : 1.0);
        moveCands.push({ entry, effPower });
      }
      moveCands.sort((a, b) => b.effPower - a.effPower);
      const pickedTypes = new Set();
      let addedForMon = 0;
      for (const mc of moveCands) {
        if (addedForMon >= 2) break;
        if (addedForMon >= 1 && pickedTypes.has(mc.entry.type)) continue;
        pickedTypes.add(mc.entry.type);
        addedForMon++;
        out.push({
          id: `ranked_${sp.id}_${mc.entry.moveId}`,
          speciesId: sp.id,
          moveId: mc.entry.moveId,
          baseOff: mc.entry.baseOff,
          spOff: mc.entry.spOff,
          nat: mc.entry.nat,
          offStat: mc.entry.offStat,
          atkSpreadTag: mc.entry.atkSpreadTag,
          cat: mc.entry.cat,
          type: mc.entry.type,
          bp: mc.entry.bp,
          spread: mc.entry.spread,
          stab: mc.entry.stab,
          extra: mc.entry.extra,
          atkStage: Number(mc.entry.atkStage || 0),
          isCrit: Boolean(mc.entry.isCrit),
          ignoreDefStages: Boolean(mc.entry.ignoreDefStages),
          usesDef: Boolean(mc.entry.usesDef),
          contact: mc.entry.contact,
          tag: mc.entry.tag || '',
          fromMetaSpread: true
        });
        // In Doubles, also include Commander (+2) benchmark for top Dondozo attack
        if (normMode === 'doubles' && sp.id === 'dondozo' && addedForMon === 1) {
          out.push({
            id: `ranked_dondozo_cmd_${mc.entry.moveId}`,
            speciesId: sp.id,
            moveId: mc.entry.moveId,
            baseOff: mc.entry.baseOff,
            spOff: mc.entry.spOff,
            nat: mc.entry.nat,
            offStat: mc.entry.offStat,
            atkSpreadTag: mc.entry.atkSpreadTag,
            cat: mc.entry.cat,
            type: mc.entry.type,
            bp: mc.entry.bp,
            spread: mc.entry.spread,
            stab: mc.entry.stab,
            extra: mc.entry.extra,
            atkStage: 2,
            isCrit: Boolean(mc.entry.isCrit),
            ignoreDefStages: Boolean(mc.entry.ignoreDefStages),
            usesDef: Boolean(mc.entry.usesDef),
            contact: mc.entry.contact,
            tag: 'commander',
            fromMetaSpread: true
          });
        }
      }
      if (addedForMon > 0) coveredSpecies.add(sp.id);
    }

    // Supplement with curated heavy-hitter benchmarks not in Top 20, updating their SP/nature to real ranked spreads when present
    for (const b of SP_ADV_ATTACK_BENCHMARKS) {
      if (b.doublesOnly && normMode !== 'doubles') continue;
      if (coveredSpecies.has(b.speciesId) || !dex[b.speciesId]) continue;
      const rs = getRankedSpreadForSpecies(b.speciesId, normMode);
      if (normMode === 'singles' && !rs) continue;
      const statK = b.cat === 'Physical' ? 'atk' : 'spa';
      if (rs && rs.sp) {
        const spOff = Number(rs.sp[statK] || 0);
        const natName = rs.nature || 'Hardy';
        const natInfo = SP_ADV_NATURES[natName] || { plus: null, minus: null };
        const nat = natInfo.plus === statK ? 1.1 : (natInfo.minus === statK ? 0.9 : 1.0);
        const atkSpreadTag = formatCompactAtkSpreadTag(statK, spOff, natName);
        out.push({
          ...b,
          spOff,
          nat,
          offStat: Math.floor((b.baseOff + spOff + 20) * nat),
          atkSpreadTag,
          fromMetaSpread: true
        });
      } else {
        const atkSpreadTag = `${statK === 'spa' ? 'C' : 'A'}${b.spOff}${b.nat > 1 ? '+' : ''}`;
        out.push({ ...b, atkSpreadTag, fromMetaSpread: false });
      }
    }
    return out;
  }

  const SP_ADV_SPEED_BENCHMARKS = [
    { speciesId: 'torkoal', spe: 36, tier: 'min0' },
    { speciesId: 'cameruptmega', spe: 36, tier: 'min0' },
    { speciesId: 'golisopodmega', spe: 54, tier: 'min0' },
    { speciesId: 'ampharosmega', spe: 58, tier: 'min0' },
    { speciesId: 'eelektross', spe: 63, tier: 'min0' },
    { speciesId: 'aggronmega', spe: 63, tier: 'min0' },
    { speciesId: 'hatterene', spe: 70, tier: '0' },
    { speciesId: 'aegislash', spe: 72, tier: 'min0' },
    { speciesId: 'incineroar', spe: 80, tier: '0' },
    { speciesId: 'pelipper', spe: 90, tier: '0' },
    { speciesId: 'incineroar', spe: 112, tier: 'max0' },
    { speciesId: 'swampertmega', spe: 122, tier: 'max0' },
    { speciesId: 'heatranmega', spe: 130, tier: 'max+' },
    { speciesId: 'venusaurmega', spe: 132, tier: 'max0' },
    { speciesId: 'gyarados', spe: 133, tier: 'max0' },
    { speciesId: 'gholdengo', spe: 136, tier: 'max0' },
    { speciesId: 'rillaboom', spe: 137, tier: 'max0' },
    { speciesId: 'baxcalibur', spe: 139, tier: 'max0' },
    { speciesId: 'venusaurmega', spe: 145, tier: 'max+' },
    { speciesId: 'gholdengo', spe: 149, tier: 'max+' },
    { speciesId: 'archaludon', spe: 150, tier: 'max+' },
    { speciesId: 'charizardmegay', spe: 152, tier: 'max0' },
    { speciesId: 'baxcalibur', spe: 152, tier: 'max+' },
    { speciesId: 'garchomp', spe: 154, tier: 'max0' },
    { speciesId: 'tatsugiricurlymega', spe: 158, tier: 'max+' },
    { speciesId: 'arcanine', spe: 161, tier: 'max+' },
    { speciesId: 'charizardmegay', spe: 167, tier: 'max+' },
    { speciesId: 'garchomp', spe: 169, tier: 'max+' },
    { speciesId: 'excadrillmega', spe: 170, tier: 'max+' },
    { speciesId: 'dondozo', spe: 174, tier: 'cmd0' },
    { speciesId: 'cobalion', spe: 176, tier: 'max+' },
    { speciesId: 'ninetalesalola', spe: 177, tier: 'max+' },
    { speciesId: 'metagrossmega', spe: 178, tier: 'max+' },
    { speciesId: 'latios', spe: 178, tier: 'max+' },
    { speciesId: 'whimsicott', spe: 184, tier: 'max+' },
    { speciesId: 'sneasler', spe: 189, tier: 'max+' },
    { speciesId: 'dondozo', spe: 190, tier: 'cmdPlus' },
    { speciesId: 'pyroarmega', spe: 195, tier: 'max+' },
    { speciesId: 'gengarmega', spe: 200, tier: 'max+' },
    { speciesId: 'garchompmegaz', spe: 203, tier: 'max0' },
    { speciesId: 'gholdengo', spe: 204, tier: 'scarf0' },
    { speciesId: 'dragapult', spe: 213, tier: 'max+' },
    { speciesId: 'garchompmegaz', spe: 223, tier: 'max+' },
    { speciesId: 'gholdengo', spe: 223, tier: 'scarf' },
    { speciesId: 'swampertmega', spe: 244, tier: 'rain2x' },
    { speciesId: 'garchomp', spe: 253, tier: 'scarf' },
    { speciesId: 'regieleki', spe: 277, tier: 'max+' },
    { speciesId: 'gholdengo', spe: 298, tier: 'tw' },
    { speciesId: 'charizardmegay', spe: 334, tier: 'tw' }
  ];

  function spAdvCalcStat(statKey, base, sp, nature, speciesId) {
    if (statKey === 'hp') return speciesId === 'shedinja' ? 1 : (base + sp + 75);
    const nat = SP_ADV_NATURES[nature] || SP_ADV_NATURES.Hardy;
    const mult = nat.plus === statKey ? 1.1 : (nat.minus === statKey ? 0.9 : 1.0);
    return Math.floor((base + sp + 20) * mult);
  }

  function spAdvCalcAll(bs, spMap, nature, speciesId) {
    const out = {};
    for (const k of SP_ADV_STATS) {
      out[k] = spAdvCalcStat(k, Number(bs[k] || 50), Number(spMap[k] || 0), nature, speciesId);
    }
    return out;
  }

  function spAdvMinSpForTarget(statKey, base, target, nature, speciesId) {
    for (let sp = 0; sp <= 32; sp++) {
      if (spAdvCalcStat(statKey, base, sp, nature, speciesId) >= target) return sp;
    }
    return null;
  }

  function applyStatStage(stat, stage) {
    const s = Math.max(-6, Math.min(6, Number(stage) || 0));
    if (s < 0) return Math.floor(stat * (2 / (2 - s)));
    if (s > 0) return Math.floor(stat * ((2 + s) / 2));
    return stat;
  }

  function spAdvExact16Rolls(atkStat, defStat, bp, isSpread, stab, typeMult, extraMult, berryHalve, atkStage = 0, defStage = 0, isCrit = false) {
    if (typeMult <= 0 || bp <= 0) return new Array(16).fill(0);
    const effAtkStage = isCrit ? Math.max(0, Number(atkStage) || 0) : (Number(atkStage) || 0);
    const effDefStage = isCrit ? Math.min(0, Number(defStage) || 0) : (Number(defStage) || 0);
    const effAtk = applyStatStage(atkStat, effAtkStage);
    const effDef = Math.max(1, applyStatStage(defStat, effDefStage));
    const base = Math.floor(Math.floor(22 * bp * effAtk / effDef) / 50) + 2;
    const rolls = [];
    for (let r = 85; r <= 100; r++) {
      let d = base;
      if (isSpread) d = Math.floor(d * 0.75 + 0.0001);
      if (isCrit) d = Math.floor(d * 1.5);
      d = Math.floor(d * r / 100);
      d = Math.floor(d * stab);
      d = Math.floor(d * typeMult);
      d = Math.floor(d * extraMult);
      if (berryHalve && typeMult >= 2) d = Math.floor(d * 0.5);
      rolls.push(Math.max(1, d));
    }
    return rolls;
  }

  function spAdvMaxRoll(atkStat, defStat, bp, isSpread, stab, typeMult, extraMult, berryHalve, atkStage = 0, defStage = 0, isCrit = false) {
    if (typeMult <= 0 || bp <= 0) return 0;
    const effAtkStage = isCrit ? Math.max(0, Number(atkStage) || 0) : (Number(atkStage) || 0);
    const effDefStage = isCrit ? Math.min(0, Number(defStage) || 0) : (Number(defStage) || 0);
    const effAtk = applyStatStage(atkStat, effAtkStage);
    const effDef = Math.max(1, applyStatStage(defStat, effDefStage));
    let d = Math.floor(Math.floor(22 * bp * effAtk / effDef) / 50) + 2;
    if (isSpread) d = Math.floor(d * 0.75 + 0.0001);
    if (isCrit) d = Math.floor(d * 1.5);
    d = Math.floor(d * stab);
    d = Math.floor(d * typeMult);
    d = Math.floor(d * extraMult);
    if (berryHalve && typeMult >= 2) d = Math.floor(d * 0.5);
    return Math.max(1, d);
  }

  function spAdvNormalizeSp(rawSp) {
    const out = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    if (!rawSp || typeof rawSp !== 'object') return out;
    for (const k of SP_ADV_STATS) {
      out[k] = Math.max(0, Math.min(32, Math.round(Number(rawSp[k] || 0))));
    }
    return out;
  }

  function spAdvGetDefMultipliers(speciesId, types, itemId, abId, teamCtx) {
    let defM = 1.0;
    let spdM = 1.0;
    if (itemId === 'assaultvest') spdM *= 1.5;
    if (itemId === 'eviolite' && EVIOLITE_NFE_SET.has(speciesId)) {
      defM *= 1.5;
      spdM *= 1.5;
    }
    if (abId === 'marvelscale' && ORB_STATUS_ITEMS.has(itemId)) defM *= 1.5;
    if (abId === 'furcoat') defM *= 2.0;
    if (abId === 'icescales') spdM *= 2.0;
    if (teamCtx.hasSand && (types || []).includes('Rock')) spdM *= 1.5;
    if (teamCtx.hasSnow && (types || []).includes('Ice')) defM *= 1.5;
    return { defM, spdM };
  }

  function spAdvGetSpeedMode(itemId, abId, teamCtx) {
    if ((abId === 'chlorophyll' && teamCtx.hasSun) ||
        (abId === 'swiftswim' && teamCtx.hasRain) ||
        (abId === 'sandrush' && teamCtx.hasSand) ||
        (abId === 'slushrush' && teamCtx.hasSnow)) {
      return { mode: 'weather2x', mult: 2.0 };
    }
    if (itemId === 'choicescarf') return { mode: 'scarf', mult: 1.5 };
    if (abId === 'quickfeet' && ORB_STATUS_ITEMS.has(itemId)) return { mode: 'quickfeet', mult: 1.5 };
    if (abId === 'slowstart' && !(teamCtx && teamCtx.hasNeutralizingGas)) return { mode: 'slowstart', mult: 0.5 };
    return { mode: 'normal', mult: 1.0 };
  }

  function spAdvOptimizeBulk(bs, spMap, nature, speciesId, physWeight, defM = 1.0, spdM = 1.0) {
    const bulkBudget = spMap.hp + spMap.def + spMap.spd;
    const evalTriple = (hpSp, defSp, spdSp) => {
      const hp = spAdvCalcStat('hp', bs.hp, hpSp, nature, speciesId);
      const df = Math.floor(spAdvCalcStat('def', bs.def, defSp, nature, speciesId) * defM);
      const sd = Math.floor(spAdvCalcStat('spd', bs.spd, spdSp, nature, speciesId) * spdM);
      const pb = hp * df;
      const sb = hp * sd;
      const harm = 1 / (physWeight / pb + (1 - physWeight) / sb);
      return { harm, pb, sb };
    };
    const cur = evalTriple(spMap.hp, spMap.def, spMap.spd);
    let best = { ...cur, hpSp: spMap.hp, defSp: spMap.def, spdSp: spMap.spd };
    for (let hpSp = 0; hpSp <= Math.min(32, bulkBudget); hpSp++) {
      const rem = bulkBudget - hpSp;
      for (let defSp = 0; defSp <= Math.min(32, rem); defSp++) {
        const spdSp = rem - defSp;
        if (spdSp > 32) continue;
        const cand = evalTriple(hpSp, defSp, spdSp);
        if (cand.harm > best.harm + 1e-6) {
          best = { ...cand, hpSp, defSp, spdSp };
        }
      }
    }
    const optSp = { ...spMap, hp: best.hpSp, def: best.defSp, spd: best.spdSp };
    const gainPct = Math.round(((best.harm - cur.harm) / Math.max(cur.harm, 1)) * 10000) / 100;
    return {
      bulkBudget,
      curBulk: [spMap.hp, spMap.def, spMap.spd],
      optBulk: [best.hpSp, best.defSp, best.spdSp],
      optSp,
      gainPct,
      curPhysBulk: Math.round(cur.pb),
      optPhysBulk: Math.round(best.pb),
      curSpecBulk: Math.round(cur.sb),
      optSpecBulk: Math.round(best.sb)
    };
  }

  function spAdvResolveOffenseMoves(s, teamCtx) {
    const ab = s.shownAbilId || '';
    const it = s.itemId || '';
    const types = (s.activeSp && s.activeSp.types) || ['Normal'];
    const isDoubles = teamCtx.isDoubles;
    const grounded = isSlotGrounded(types, ab, it);
    const isMegaSol = ab === 'megasol';
    const slotHasSun = isMegaSol || teamCtx.hasSun;
    const slotHasRain = !isMegaSol && teamCtx.hasRain;
    const slotHasSand = !isMegaSol && teamCtx.hasSand;
    const slotHasSnow = !isMegaSol && teamCtx.hasSnow;
    const out = [];

    for (const mv of (s.moves || [])) {
      if (!mv || mv.cat === 'Status') continue;
      const mid = normId(mv.id || mv.name);
      if (SP_ADV_NON_SCALING_MOVES.has(mid)) continue;

      let mtype = mv.type || 'Normal';
      const cat = mv.cat;
      let bp = Number(mv.bp || 0);
      let extra = 1.0;
      let isSpread = isDoubles && SP_ADV_SPREAD_MOVES.has(mid);
      const usesDef = mid === 'bodypress';

      if ((mid === 'heavyslam' || mid === 'heatcrash') && bp === 0) bp = 100;
      else if ((mid === 'lowkick' || mid === 'grassknot') && bp === 0) bp = 80;
      else if (mid === 'eruption' || mid === 'waterspout' || mid === 'dragonenergy') bp = 150;
      else if (mid === 'facade' && ORB_STATUS_ITEMS.has(it)) bp = 140;
      else if (mid === 'weatherball') {
        if (slotHasSun) { mtype = 'Fire'; bp = 100; }
        else if (slotHasRain) { mtype = 'Water'; bp = 100; }
        else if (slotHasSand) { mtype = 'Rock'; bp = 100; }
        else if (slotHasSnow) { mtype = 'Ice'; bp = 100; }
        else bp = 50;
      } else if (mid === 'expandingforce' && teamCtx.hasPsychic && grounded) {
        bp = 120;
        isSpread = isDoubles;
      } else if (mid === 'risingvoltage' && teamCtx.hasElectric) bp = 140;
      else if (mid === 'dualwingbeat') bp = 80;
      else if (mid === 'dragondarts') bp = isDoubles ? 50 : 100;
      else if (mid === 'tripleaxel') bp = 120;
      else if (mid === 'surgingstrikes') bp = 75;
      else if (['iciclespear', 'rockblast', 'bulletseed', 'scaleshot', 'pinmissile'].includes(mid)) {
        bp = it === 'loadeddice' ? 100 : 75;
      } else if (mid === 'populationbomb') bp = it === 'widelens' ? 180 : 140;
      else if (mid === 'bonemerang') bp = 100;
      else if (mid === 'doubleironbash') bp = 120;

      if (bp <= 0) continue;

      const isCrit = CRIT_GUARANTEED_MOVES.has(mid);
      const ignoreDefStages = IGNORE_DEF_STAGE_MOVES.has(mid) || ab === 'unaware';

      if (ab === 'normalize' && !NORMALIZE_SKIP_MOVES.has(mid)) {
        mtype = 'Normal'; extra *= 1.2;
      } else if (mtype === 'Normal') {
        if (ab === 'pixilate') { mtype = 'Fairy'; extra *= 1.2; }
        else if (ab === 'aerilate') { mtype = 'Flying'; extra *= 1.2; }
        else if (ab === 'refrigerate') { mtype = 'Ice'; extra *= 1.2; }
        else if (ab === 'galvanize') { mtype = 'Electric'; extra *= 1.2; }
        else if (ab === 'dragonize') { mtype = 'Dragon'; extra *= 1.2; }
      }
      if (ab === 'liquidvoice' && SP_ADV_SOUND_MOVES.has(mid)) mtype = 'Water';

      const stab = types.includes(mtype) ? (ab === 'adaptability' ? 2.0 : 1.5) : 1.0;

      const spId = normId(s.activeSp && s.activeSp.id);
      if ((ab === 'hugepower' || ab === 'purepower') && cat === 'Physical' && !usesDef) extra *= 2.0;
      else if ((ab === 'hustle' || ab === 'gorillatactics') && cat === 'Physical' && !usesDef) extra *= 1.5;
      else if (ab === 'toxicboost' && it === 'toxicorb' && cat === 'Physical' && !usesDef) extra *= 2.0;
      else if (ab === 'guts' && ORB_STATUS_ITEMS.has(it) && cat === 'Physical' && !usesDef) extra *= 1.5;
      else if (ab === 'flareboost' && it === 'flameorb' && cat === 'Special') extra *= 1.5;
      else if (ab === 'orichalcumpulse' && teamCtx.hasSun && cat === 'Physical' && !usesDef) extra *= 1.3333;
      else if (ab === 'hadronengine' && teamCtx.hasElectric && cat === 'Special') extra *= 1.3333;
      else if (ab === 'solarpower' && teamCtx.hasSun && cat === 'Special') extra *= 1.5;
      else if (ab === 'slowstart' && !teamCtx.hasNeutralizingGas && cat === 'Physical' && !usesDef) extra *= 0.5;
      if (ab === 'swordofruin' && cat === 'Physical' && !usesDef) extra *= 1.3333;
      if (ab === 'beadsofruin' && cat === 'Special') extra *= 1.3333;
      if (it === 'flameorb' && cat === 'Physical' && ab !== 'guts' && mid !== 'facade') extra *= 0.5;

      const baseAtkStage = (ab === 'specialorder' && cat === 'Special') ? 1 : 0;

      if (ab === 'sheerforce' && SP_ADV_SHEER_FORCE_MOVES.has(mid)) extra *= 1.3;
      if (ab === 'technician' && bp <= 60) extra *= 1.5;
      if (ab === 'toughclaws' && cat === 'Physical' && !SP_ADV_NON_CONTACT_PHYS.has(mid) && !isSpread) extra *= 1.3;
      if (ab === 'strongjaw' && SP_ADV_BITING_MOVES.has(mid)) extra *= 1.5;
      if (ab === 'ironfist' && SP_ADV_PUNCH_MOVES.has(mid)) extra *= 1.2;
      if (ab === 'megalauncher' && SP_ADV_PULSE_MOVES.has(mid)) extra *= 1.5;
      if (ab === 'sharpness' && SP_ADV_SLICING_MOVES.has(mid)) extra *= 1.5;
      if (ab === 'punkrock' && SP_ADV_SOUND_MOVES.has(mid)) extra *= 1.3;
      if (ab === 'transistor' && mtype === 'Electric') extra *= 1.3;
      if (ab === 'dragonsmaw' && mtype === 'Dragon') extra *= 1.5;
      if ((ab === 'steelworker' || ab === 'steelyspirit') && mtype === 'Steel') extra *= 1.5;
      if (ab === 'rockypayload' && mtype === 'Rock') extra *= 1.5;
      if (ab === 'waterbubble' && mtype === 'Water') extra *= 2.0;
      if (ab === 'sandforce' && teamCtx.hasSand && ['Ground', 'Rock', 'Steel'].includes(mtype)) extra *= 1.3;
      if (ab === 'parentalbond') extra *= 1.25;

      if (it === 'choiceband' && cat === 'Physical' && !usesDef) extra *= 1.5;
      else if (it === 'choicespecs' && cat === 'Special') extra *= 1.5;
      else if (it === 'lifeorb') extra *= 1.3;
      else if (it === 'muscleband' && cat === 'Physical') extra *= 1.1;
      else if (it === 'wiseglasses' && cat === 'Special') extra *= 1.1;
      else if (it === 'punchingglove' && SP_ADV_PUNCH_MOVES.has(mid)) extra *= 1.1;
      else if (it === 'lightball' && spId.startsWith('pikachu') && !usesDef) extra *= 2.0;
      else if (it === 'thickclub' && (spId === 'cubone' || spId.startsWith('marowak')) && cat === 'Physical' && !usesDef) extra *= 2.0;
      else if (it === 'deepseatooth' && spId === 'clamperl' && cat === 'Special') extra *= 2.0;
      else if (it === 'souldew' && (spId === 'latias' || spId === 'latios') && (mtype === 'Psychic' || mtype === 'Dragon')) extra *= 1.2;
      else if ((it === 'adamantorb' || it === 'adamantcrystal') && spId.startsWith('dialga') && (mtype === 'Steel' || mtype === 'Dragon')) extra *= 1.2;
      else if ((it === 'lustrousorb' || it === 'lustrousglobe') && spId.startsWith('palkia') && (mtype === 'Water' || mtype === 'Dragon')) extra *= 1.2;
      else if ((it === 'griseousorb' || it === 'griseouscore') && spId.startsWith('giratina') && (mtype === 'Ghost' || mtype === 'Dragon')) extra *= 1.2;
      else if ((it === 'wellspringmask' || it === 'hearthflamemask' || it === 'cornerstonemask') && spId.startsWith('ogerpon')) extra *= 1.2;
      if (SP_ADV_TYPE_BOOST_ITEMS[it] === mtype) extra *= 1.2;

      if (slotHasSun) {
        if (mtype === 'Fire' || mid === 'hydrosteam') extra *= 1.5;
        else if (mtype === 'Water') extra *= 0.5;
      } else if (slotHasRain) {
        if (mtype === 'Water') extra *= 1.5;
        else if (mtype === 'Fire') extra *= 0.5;
      }
      if (grounded) {
        if (teamCtx.hasGrassy && mtype === 'Grass') extra *= 1.3;
        if (teamCtx.hasPsychic && mtype === 'Psychic') extra *= 1.3;
        if (teamCtx.hasElectric && mtype === 'Electric') extra *= 1.3;
      }
      if (teamCtx.hasGrassy && (mid === 'earthquake' || mid === 'bulldoze')) extra *= 0.5;

      const statKey = usesDef ? 'def' : (cat === 'Physical' ? 'atk' : 'spa');
      out.push({
        id: mid,
        name: mv.name || mid,
        type: mtype,
        cat,
        statKey,
        bp,
        isSpread,
        stab,
        extra,
        baseAtkStage,
        isCrit,
        ignoreDefStages,
        megaSol: isMegaSol,
        isLastRespects: mid === 'lastrespects',
        maxStacks: mid === 'lastrespects' ? (isDoubles ? 3 : 2) : 0,
        expertBelt: it === 'expertbelt',
        tintedLens: ab === 'tintedlens',
        scrappy: ab === 'scrappy' || ab === 'mindseye',
        moldBreaker: ab === 'moldbreaker' || ab === 'teravolt' || ab === 'turboblaze'
      });
    }
    return out;
  }

  function spAdvEvalOffenseTargets(bs, offBs, speciesId, spMap, nature, offMoves, teamCtx, simRankMap, defenseTargets, evalOpts = {}) {
    const defStats = spAdvCalcAll(bs, spMap, nature, speciesId);
    const offStats = spAdvCalcAll(offBs, spMap, nature, speciesId);
    const res = {};
    const atkStageBonus = Number(evalOpts && evalOpts.atkStageBonus) || 0;

    for (const tgt of (defenseTargets || [])) {
      const tkey = tgt.targetKey || tgt.id;
      const tgtHp = spAdvCalcStat('hp', tgt.bs.hp, tgt.sp.hp, tgt.nat, tgt.id);
      let tgtDefBase = spAdvCalcStat('def', tgt.bs.def, tgt.sp.def, tgt.nat, tgt.id);
      let tgtSpdBase = spAdvCalcStat('spd', tgt.bs.spd, tgt.sp.spd, tgt.nat, tgt.id);
      if (tgt.item === 'assaultvest') tgtSpdBase = Math.floor(tgtSpdBase * 1.5);
      else if (tgt.item === 'eviolite') {
        tgtDefBase = Math.floor(tgtDefBase * 1.5);
        tgtSpdBase = Math.floor(tgtSpdBase * 1.5);
      }
      const tgtDefWeather = (teamCtx.hasSnow && tgt.types.includes('Ice')) ? Math.floor(tgtDefBase * 1.5) : tgtDefBase;
      const tgtSpdWeather = (teamCtx.hasSand && tgt.types.includes('Rock')) ? Math.floor(tgtSpdBase * 1.5) : tgtSpdBase;

      let best = null;
      let lastRespectsEval = null;
      for (const mv of offMoves) {
        const tAb = mv.moldBreaker ? '' : tgt.ab;
        if ((LEVITATING_ABILITIES.has(tAb) || tAb === 'eartheater') && mv.type === 'Ground') continue;
        if ((tAb === 'waterabsorb' || tAb === 'stormdrain' || tAb === 'dryskin') && mv.type === 'Water') continue;
        if ((tAb === 'voltabsorb' || tAb === 'lightningrod') && mv.type === 'Electric') continue;
        if ((tAb === 'flashfire' || tAb === 'wellbakedbody') && mv.type === 'Fire') continue;
        if (tAb === 'sapsipper' && mv.type === 'Grass') continue;
        let mult = getTypeEffectiveness(mv.type, tgt.types);
        if (mult <= 0 && mv.scrappy && (mv.type === 'Normal' || mv.type === 'Fighting') && tgt.types.includes('Ghost')) {
          const otherTypes = tgt.types.filter(t => t !== 'Ghost');
          mult = otherTypes.length ? getTypeEffectiveness(mv.type, otherTypes) : 1.0;
        }
        if (mult <= 0) continue;
        if (tAb === 'thickfat' && (mv.type === 'Fire' || mv.type === 'Ice')) mult *= 0.5;
        if ((tAb === 'filter' || tAb === 'solidrock' || tAb === 'prismarmor') && mult >= 2) mult *= 0.75;
        if ((tAb === 'heatproof' || tAb === 'waterbubble') && mv.type === 'Fire') mult *= 0.5;
        if (tAb === 'purifyingsalt' && mv.type === 'Ghost') mult *= 0.5;
        if (tAb === 'dryskin' && mv.type === 'Fire') mult *= 1.25;

        let ex = mv.extra;
        if (mv.expertBelt && mult >= 2) ex *= 1.2;
        if (mv.tintedLens && mult < 1) ex *= 2.0;
        if (tAb === 'multiscale' || tAb === 'shadowshield') ex *= 0.5;

        const atkVal = mv.statKey === 'def' ? defStats.def : offStats[mv.statKey];
        const effTgtDef = mv.megaSol ? tgtDefBase : tgtDefWeather;
        const effTgtSpd = mv.megaSol ? tgtSpdBase : tgtSpdWeather;
        let defVal = mv.cat === 'Physical' ? effTgtDef : effTgtSpd;
        if (tAb === 'marvelscale' && ORB_STATUS_ITEMS.has(tgt.item) && mv.cat === 'Physical') defVal = Math.floor(defVal * 1.5);
        if (tAb === 'furcoat' && mv.cat === 'Physical') defVal *= 2;
        if (tAb === 'icescales' && mv.cat === 'Special') defVal *= 2;
        const tgtBerryType = (tgt.item && SP_ADV_RESIST_BERRIES[tgt.item]) ? SP_ADV_RESIST_BERRIES[tgt.item] : '';
        const tgtBerryHalve = Boolean(tgtBerryType && tgtBerryType === mv.type && mult >= 2);
        // Pokémon Champions Reg M-D: Commander Dondozo takes 1.0x single-target damage from foe-only spread moves
        const effSpread = (tgt.isCommanderTarget && isCommanderSingleTargetSpread(mv.id, mv.isSpread)) ? false : mv.isSpread;
        const effAtkStage = tAb === 'unaware' ? 0 : ((Number(mv.baseAtkStage || 0)) + atkStageBonus);
        const effDefStage = mv.ignoreDefStages ? 0 : Number(tgt.defStage || 0);
        const evalBp = (bpVal) => {
          const rolls = spAdvExact16Rolls(atkVal, defVal, bpVal, effSpread, mv.stab, mult, ex, tgtBerryHalve, effAtkStage, effDefStage, Boolean(mv.isCrit));
          const ohkoRolls = rolls.filter(d => d >= tgtHp).length;
          let tier = 0;
          if (ohkoRolls === 16) tier = 4;
          else if (ohkoRolls >= 8) tier = 3;
          else if (ohkoRolls >= 1) tier = 2;
          else if (rolls[0] * 2 >= tgtHp) tier = 1;
          return {
            bp: bpVal,
            minPct: Math.round((rolls[0] / tgtHp) * 1000) / 10,
            maxPct: Math.round((rolls[15] / tgtHp) * 1000) / 10,
            ohkoRolls,
            ohkoPct: Math.round((ohkoRolls / 16) * 1000) / 10,
            tier
          };
        };

        const baseRes = evalBp(mv.bp);
        if (mv.isLastRespects) {
          const stacks = [];
          let minOhko = null;
          for (let f = 0; f <= mv.maxStacks; f++) {
            const stRes = f === 0 ? baseRes : evalBp(50 * (f + 1));
            const entry = { fainted: f, ...stRes };
            stacks.push(entry);
            if (!minOhko && entry.tier === 4) minOhko = entry;
          }
          const prevStack = (minOhko && minOhko.fainted > 0) ? stacks[minOhko.fainted - 1] : null;
          lastRespectsEval = {
            targetKey: tkey,
            targetId: tgt.id,
            isCommanderTarget: Boolean(tgt.isCommanderTarget),
            spreadTag: tgt.spreadTag,
            targetItemId: tgt.notableItemId || '',
            targetItemPct: tgt.notableItemPct || 0,
            simRank: simRankMap.get(tgt.id) || null,
            moveId: mv.id,
            moveName: mv.name,
            statKey: mv.statKey,
            stacks,
            minOhko,
            prevStack,
            maxStack: stacks[stacks.length - 1]
          };
        }

        const cand = {
          targetKey: tkey,
          targetId: tgt.id,
          isCommanderTarget: Boolean(tgt.isCommanderTarget),
          spreadTag: tgt.spreadTag,
          targetItemId: tgt.notableItemId || '',
          targetItemPct: tgt.notableItemPct || 0,
          berryHalved: tgtBerryHalve,
          simRank: simRankMap.get(tgt.id) || null,
          moveId: mv.id,
          moveName: mv.name,
          statKey: mv.statKey,
          minPct: baseRes.minPct,
          maxPct: baseRes.maxPct,
          ohkoRolls: baseRes.ohkoRolls,
          ohkoPct: baseRes.ohkoPct,
          tier: baseRes.tier
        };
        if (!best
            || cand.tier > best.tier
            || (cand.tier === best.tier && cand.ohkoRolls > best.ohkoRolls)
            || (cand.tier === best.tier && cand.ohkoRolls === best.ohkoRolls && cand.minPct > best.minPct)) {
          best = cand;
        }
      }
      if (best) {
        best.lastRespects = lastRespectsEval;
        res[tkey] = best;
      }
    }
    return res;
  }

  function analyzePartySpAndNature(resolvedSlots, roles, mode = 'doubles', simStats = null, targetBulkMode = 'meta', metaSource = 'ranked') {
    const battleMode = normalizeBattleMode(mode);
    const bulkMode = spAdvNormalizeBulkMode(targetBulkMode);
    const isDoubles = battleMode === 'doubles';
    const dex = getDex();
    const movesMap = getMoves();
    const active = (resolvedSlots || []).filter(s => s && !s.empty);

    const allPartyMoveIds = new Set();
    const allPartyAbIds = new Set();
    for (const s of active) {
      if (s.shownAbilId) allPartyAbIds.add(s.shownAbilId);
      for (const mv of (s.moves || [])) {
        if (mv) allPartyMoveIds.add(normId(mv.id || mv.name));
      }
    }
    const teamCtx = {
      isDoubles,
      hasTailwind: isDoubles && allPartyMoveIds.has('tailwind'),
      hasTrickRoom: isDoubles && allPartyMoveIds.has('trickroom'),
      hasSun: allPartyAbIds.has('drought') || allPartyAbIds.has('orichalcumpulse') || allPartyMoveIds.has('sunnyday'),
      hasRain: allPartyAbIds.has('drizzle') || allPartyMoveIds.has('raindance'),
      hasSand: allPartyAbIds.has('sandstream') || allPartyAbIds.has('sandspit') || allPartyMoveIds.has('sandstorm'),
      hasSnow: allPartyAbIds.has('snowwarning') || allPartyMoveIds.has('snowscape'),
      hasGrassy: allPartyAbIds.has('grassysurge') || allPartyAbIds.has('seedsower') || allPartyMoveIds.has('grassyterrain'),
      hasPsychic: allPartyAbIds.has('psychicsurge') || allPartyMoveIds.has('psychicterrain'),
      hasElectric: allPartyAbIds.has('electricsurge') || allPartyAbIds.has('hadronengine') || allPartyMoveIds.has('electricterrain'),
      hasMisty: allPartyAbIds.has('mistysurge') || allPartyMoveIds.has('mistyterrain'),
      hasNeutralizingGas: allPartyAbIds.has('neutralizinggas')
    };
    const partyCommanderInfo = detectPartyCommanderInfo(active, battleMode);
    const hasTailwind = teamCtx.hasTailwind;
    const hasTrickRoom = teamCtx.hasTrickRoom;

    const rankedData = metaSource !== 'sim' ? getCachedLiveRankedMeta() : null;
    const rankedList = rankedData ? (battleMode === 'singles' ? rankedData.singles : rankedData.doubles) : null;
    const rankedSpreads = rankedData ? (battleMode === 'singles' ? rankedData.singlesSpreads : rankedData.doublesSpreads) : null;
    const rankedActive = Boolean(Array.isArray(rankedList) && rankedList.length);
    const rankedSeason = (rankedData && rankedData.season) || '';
    const simRankMap = new Map();
    if (rankedActive) {
      rankedList.forEach(th => {
        if (th && th.speciesId) simRankMap.set(normId(th.speciesId), th.rank);
      });
      if (rankedSpreads && typeof rankedSpreads === 'object') {
        for (const [sid, entry] of Object.entries(rankedSpreads)) {
          if (!simRankMap.has(sid) && Array.isArray(entry) && entry[0]) {
            simRankMap.set(sid, Number(entry[0]));
          }
        }
      }
    } else if (simStats && Array.isArray(simStats.metaThreatsDoubles)) {
      simStats.metaThreatsDoubles.forEach((th, idx) => {
        if (th && th.speciesId) simRankMap.set(normId(th.speciesId), idx + 1);
      });
    }
    const defenseTargets = spAdvBuildDefenseBenchmarks(dex, simStats, bulkMode, battleMode, metaSource);
    const defenseTargetByKey = new Map(defenseTargets.map(t => [t.targetKey || t.id, t]));
    const attackBenchmarks = spAdvBuildAttackBenchmarks(dex, movesMap, battleMode, bulkMode, metaSource);

    let actionableCount = 0;
    const members = active.map(s => {
      const sp = s.activeSp;
      const speciesId = sp.id;
      const bs = sp.bs || { hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe: 80 };
      const offBs = speciesId === 'aegislash' ? { ...bs, atk: 140, spa: 140 } : { ...bs };
      const curSp = spAdvNormalizeSp(s.slot && s.slot.sp);
      const spSum = SP_ADV_STATS.reduce((a, k) => a + curSp[k], 0);
      const unspentSp = Math.max(0, 66 - spSum);
      const curNature = (s.slot && s.slot.nature && SP_ADV_NATURES[s.slot.nature]) ? s.slot.nature : 'Hardy';
      const curStats = spAdvCalcAll(bs, curSp, curNature, speciesId);
      const curOffStats = spAdvCalcAll(offBs, curSp, curNature, speciesId);
      const itemId = s.itemId || '';
      const abId = s.shownAbilId || '';
      const baseAbId = normId(s.baseAbilId || (s.baseAbil && (s.baseAbil.id || s.baseAbil.name)));
      const isIntimidate = abId === 'intimidate';
      const { defM, spdM } = spAdvGetDefMultipliers(speciesId, sp.types, itemId, abId, teamCtx);
      const seedBoost = getActiveSeedBoost(itemId, teamCtx);
      const seedDefM = seedBoost ? defM * (seedBoost.boostStat === 'def' ? 1.5 : 1.0) : defM;
      const seedSpdM = seedBoost ? spdM * (seedBoost.boostStat === 'spd' ? 1.5 : 1.0) : spdM;
      const commanderBoost = (partyCommanderInfo && partyCommanderInfo.dondozoSlotIndex === s.slotIndex)
        ? partyCommanderInfo
        : null;
      const speModeObj = spAdvGetSpeedMode(itemId, abId, teamCtx);

      const usesPhys = (s.moves || []).some(mv => mv && mv.cat === 'Physical' && !SP_ADV_NON_SCALING_MOVES.has(normId(mv.id || mv.name)) && normId(mv.id || mv.name) !== 'bodypress');
      const usesSpec = (s.moves || []).some(mv => mv && mv.cat === 'Special' && !SP_ADV_NON_SCALING_MOVES.has(normId(mv.id || mv.name)));

      // 1) Nature Efficiency (Free SP Solver)
      const activeKeys = ['hp', 'def', 'spd', 'spe'];
      if (usesPhys) activeKeys.push('atk');
      if (usesSpec) activeKeys.push('spa');
      const curNatInfo = SP_ADV_NATURES[curNature] || SP_ADV_NATURES.Hardy;
      const isMinSpeIntent = curNatInfo.minus === 'spe' && curSp.spe === 0;
      let natureEfficiency = null;
      if (spSum > 0) {
        for (const [natName, nInfo] of Object.entries(SP_ADV_NATURES)) {
          if (natName === curNature) continue;
          if (isMinSpeIntent && nInfo.minus !== 'spe') continue;
          if (nInfo.minus === 'atk' && usesPhys) continue;
          if (nInfo.minus === 'spa' && usesSpec) continue;
          const req = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
          let ok = true;
          for (const k of activeKeys) {
            if (k === 'spe' && isMinSpeIntent) { req.spe = 0; continue; }
            const bVal = (k === 'atk' || k === 'spa') ? offBs[k] : bs[k];
            const tVal = (k === 'atk' || k === 'spa') ? curOffStats[k] : curStats[k];
            const need = spAdvMinSpForTarget(k, bVal, tVal, natName, speciesId);
            if (need === null) { ok = false; break; }
            req[k] = need;
          }
          if (!ok) continue;
          const tot = SP_ADV_STATS.reduce((a, k) => a + req[k], 0);
          if (tot < spSum) {
            const savedSp = spSum - tot;
            if (!natureEfficiency || savedSp > natureEfficiency.savedSp) {
              const sugg = { ...req };
              let remFree = Math.min(66 - tot, savedSp);
              for (const bk of ['hp', bs.def <= bs.spd ? 'def' : 'spd', bs.def <= bs.spd ? 'spd' : 'def']) {
                const add = Math.min(remFree, 32 - sugg[bk]);
                sugg[bk] += add;
                remFree -= add;
              }
              natureEfficiency = { betterNature: natName, savedSp, minSp: req, suggestedSp: sugg };
            }
          }
        }
      }

      // 2) Offensive KO Breakpoints & Attack/Speed Nature Bidirectional Tradeoff
      const offMoves = spAdvResolveOffenseMoves(s, teamCtx);
      let primaryOffKey = null;
      if (offMoves.length) {
        const statSet = new Set(offMoves.map(m => m.statKey));
        if (statSet.has('atk') && !statSet.has('spa')) primaryOffKey = 'atk';
        else if (statSet.has('spa') && !statSet.has('atk')) primaryOffKey = 'spa';
        else if (statSet.has('atk') && statSet.has('spa')) {
          if (curSp.atk > curSp.spa) primaryOffKey = 'atk';
          else if (curSp.spa > curSp.atk) primaryOffKey = 'spa';
          else primaryOffKey = offBs.atk >= offBs.spa ? 'atk' : 'spa';
        } else primaryOffKey = 'def';
      }

      const memberRankedProfile = (metaSource !== 'sim')
        ? getRankedProfileForSpecies(speciesId, battleMode)
        : null;
      const pickRankedCompatibleNature = (requireMinusSpe = false) => {
        if (!memberRankedProfile || !Array.isArray(memberRankedProfile.topNatures)) return null;
        for (const rn of memberRankedProfile.topNatures) {
          const info = SP_ADV_NATURES[rn.nature];
          if (!info || !info.plus) continue;
          if (requireMinusSpe && info.minus !== 'spe') continue;
          if (!requireMinusSpe && isMinSpeIntent && info.minus !== 'spe') continue;
          if (info.minus === 'atk' && usesPhys && !usesSpec) continue;
          if (info.minus === 'spa' && usesSpec && !usesPhys) continue;
          if (info.plus === 'atk' && !usesPhys && usesSpec) continue;
          if (info.plus === 'spa' && !usesSpec && usesPhys) continue;
          return rn.nature;
        }
        return null;
      };

      let natureMismatch = null;
      let fixNat = null;
      let mismatchReason = '';
      if (!curNatInfo.plus && spSum > 0) {
        mismatchReason = 'neutral';
        const wantMinusSpe = isMinSpeIntent || (hasTrickRoom && bs.spe <= 55 && curSp.spe === 0);
        fixNat = pickRankedCompatibleNature(wantMinusSpe) || (!wantMinusSpe ? null : pickRankedCompatibleNature(false));
        if (!fixNat) {
          if (wantMinusSpe) {
            fixNat = primaryOffKey === 'atk' ? 'Brave' : (primaryOffKey === 'spa' ? 'Quiet' : 'Relaxed');
          } else {
            const invNonHp = ['atk', 'def', 'spa', 'spd', 'spe'].map(k => [k, curSp[k]]).sort((a, b) => b[1] - a[1]);
            const [topStat, topSp] = invNonHp[0];
            const offSp = primaryOffKey ? (curSp[primaryOffKey] || 0) : 0;
            if (topSp >= 12 && (topStat === 'def' || topStat === 'spd') && offSp < 12) {
              fixNat = topStat === 'def' ? (usesPhys ? 'Impish' : 'Bold') : (usesPhys ? 'Careful' : 'Calm');
            } else if (primaryOffKey === 'atk') {
              fixNat = (curSp.spe >= 20 && bs.spe >= 85) ? 'Jolly' : 'Adamant';
            } else if (primaryOffKey === 'spa') {
              fixNat = (curSp.spe >= 20 && bs.spe >= 85) ? 'Timid' : 'Modest';
            } else {
              fixNat = bs.def >= bs.spd ? 'Impish' : 'Calm';
            }
          }
        }
      } else if (curNatInfo.minus === 'atk' && usesPhys && !usesSpec) {
        mismatchReason = 'penalizesAtk';
        fixNat = pickRankedCompatibleNature(isMinSpeIntent)
          || (curNatInfo.plus === 'spe' ? 'Jolly' : (curNatInfo.plus === 'def' ? 'Impish' : (curNatInfo.plus === 'spd' ? 'Careful' : 'Adamant')));
      } else if (curNatInfo.minus === 'spa' && usesSpec && !usesPhys) {
        mismatchReason = 'penalizesSpa';
        fixNat = pickRankedCompatibleNature(isMinSpeIntent)
          || (curNatInfo.plus === 'spe' ? 'Timid' : (curNatInfo.plus === 'def' ? 'Bold' : (curNatInfo.plus === 'spd' ? 'Calm' : 'Modest')));
      } else if (curNatInfo.plus === 'atk' && !usesPhys && usesSpec) {
        mismatchReason = 'unusedAtk';
        fixNat = pickRankedCompatibleNature(isMinSpeIntent) || (isMinSpeIntent ? 'Quiet' : 'Modest');
      } else if (curNatInfo.plus === 'spa' && !usesSpec && usesPhys) {
        mismatchReason = 'unusedSpa';
        fixNat = pickRankedCompatibleNature(isMinSpeIntent) || (isMinSpeIntent ? 'Brave' : 'Adamant');
      }
      if (fixNat && fixNat !== curNature) {
        natureMismatch = { reason: mismatchReason, curNature, fixNature: fixNat };
      }

      const effSpeOf = (natName, speSp) => Math.floor(spAdvCalcStat('spe', bs.spe, speSp, natName, speciesId) * speModeObj.mult);
      let securedOhkos = [];
      let rollOhkos = [];
      let lastRespectsTargets = [];
      let attackNatureUpgrade = null;
      let speedNatureTradeoff = null;
      const offenseSpFlips = [];
      const hasLastRespects = offMoves.some(m => m.isLastRespects);
      const lrEasyOhko = (row) => Boolean(row && row.lastRespects && row.lastRespects.minOhko && row.lastRespects.minOhko.fainted <= 1);
      const lrOhkoFainted = (row) => (row && row.lastRespects && row.lastRespects.minOhko) ? row.lastRespects.minOhko.fainted : 99;

      if (offMoves.length && primaryOffKey) {
        const baseOffRes = spAdvEvalOffenseTargets(bs, offBs, speciesId, curSp, curNature, offMoves, teamCtx, simRankMap, defenseTargets);
        securedOhkos = Object.values(baseOffRes)
          .filter(r => r.tier === 4 && dex[r.targetId])
          .sort((a, b) => ((a.simRank || 99) - (b.simRank || 99)) || (b.minPct - a.minPct))
          .slice(0, 6);
        rollOhkos = Object.values(baseOffRes)
          .filter(r => (r.tier === 2 || r.tier === 3) && dex[r.targetId] && !lrEasyOhko(r))
          .sort((a, b) => (b.ohkoRolls - a.ohkoRolls) || ((a.simRank || 99) - (b.simRank || 99)) || (b.minPct - a.minPct))
          .slice(0, 6);

        if (hasLastRespects) {
          lastRespectsTargets = Object.values(baseOffRes)
            .filter(r => r.lastRespects && r.lastRespects.minOhko && dex[r.targetId])
            .map(r => {
              const lr = r.lastRespects;
              const mo = lr.minOhko;
              return {
                targetId: r.targetId,
                spreadTag: r.spreadTag,
                simRank: r.simRank,
                moveId: lr.moveId,
                moveName: lr.moveName,
                minOhkoFainted: mo.fainted,
                minOhkoBp: mo.bp,
                minPct: mo.minPct,
                maxPct: mo.maxPct,
                prevStack: lr.prevStack ? {
                  fainted: lr.prevStack.fainted,
                  bp: lr.prevStack.bp,
                  minPct: lr.prevStack.minPct,
                  maxPct: lr.prevStack.maxPct,
                  ohkoPct: lr.prevStack.ohkoPct
                } : null
              };
            })
            .sort((a, b) => (a.minOhkoFainted - b.minOhkoFainted) || ((a.simRank || 99) - (b.simRank || 99)) || (b.minPct - a.minPct))
            .slice(0, 9);
        }

        // 2A) Switching TO Offensive Nature (+Atk / +SpA / +Def for Body Press)
        if (curNatInfo.plus !== primaryOffKey) {
          let altNat = null;
          if (isMinSpeIntent) {
            altNat = primaryOffKey === 'atk' ? 'Brave' : (primaryOffKey === 'spa' ? 'Quiet' : 'Relaxed');
          } else if (primaryOffKey === 'atk') {
            altNat = (usesSpec && curSp.spa >= 8) ? 'Naughty' : 'Adamant';
          } else if (primaryOffKey === 'spa') {
            altNat = (usesPhys && curSp.atk >= 8) ? 'Rash' : 'Modest';
          } else {
            altNat = usesPhys ? 'Impish' : 'Bold';
          }
          if (altNat && altNat !== curNature) {
            const altOffRes = spAdvEvalOffenseTargets(bs, offBs, speciesId, curSp, altNat, offMoves, teamCtx, simRankMap, defenseTargets);
            const gains = [];
            for (const [tkey, aft] of Object.entries(altOffRes)) {
              const bef = baseOffRes[tkey];
              const tid = (aft && aft.targetId) || tkey;
              if (!bef || !dex[tid]) continue;
              const befF = lrOhkoFainted(bef);
              const aftF = lrOhkoFainted(aft);
              // Check genuine Last Respects stack-threshold drop (e.g. 2기절 위력150 -> 1기절 위력100 확정 1타)
              if (hasLastRespects && bef.tier < 4 && aft.lastRespects && aft.lastRespects.minOhko && aftF < befF) {
                const mo = aft.lastRespects.minOhko;
                const befAtSame = (bef.lastRespects && bef.lastRespects.stacks[mo.fainted]) || bef;
                gains.push({
                  targetId: tid,
                  isCommanderTarget: Boolean(aft.isCommanderTarget),
                  spreadTag: aft.spreadTag,
                  simRank: aft.simRank,
                  moveId: 'lastrespects',
                  moveName: aft.lastRespects.moveName,
                  lrBp: mo.bp,
                  lrFainted: mo.fainted,
                  beforeTier: befAtSame.tier,
                  afterTier: 4,
                  beforeOhkoPct: befAtSame.ohkoPct || 0,
                  afterOhkoPct: 100,
                  beforeRange: `${befAtSame.minPct}~${befAtSame.maxPct}%`,
                  afterRange: `${mo.minPct}~${mo.maxPct}%`,
                  flipKind: 'ohko'
                });
                continue;
              }
              // Skip redundant non-Last-Respects flips when Last Respects already cleanly OHKOs at <= 1 fainted (BP 100)
              if (lrEasyOhko(bef) && aft.moveId !== 'lastrespects') continue;
              const isOhkoFlip = bef.tier < 4 && aft.tier === 4;
              const isHighFlip = bef.tier < 3 && aft.tier === 3 && (aft.ohkoPct - bef.ohkoPct >= 35);
              const is2hkoFlip = bef.tier === 0 && aft.tier === 1;
              if (isOhkoFlip || isHighFlip || is2hkoFlip) {
                gains.push({
                  targetId: tid,
                  isCommanderTarget: Boolean(aft.isCommanderTarget),
                  spreadTag: aft.spreadTag,
                  simRank: aft.simRank,
                  moveId: aft.moveId,
                  moveName: aft.moveName,
                  beforeTier: bef.tier,
                  afterTier: aft.tier,
                  beforeOhkoPct: bef.ohkoPct,
                  afterOhkoPct: aft.ohkoPct,
                  beforeRange: `${bef.minPct}~${bef.maxPct}%`,
                  afterRange: `${aft.minPct}~${aft.maxPct}%`,
                  flipKind: isOhkoFlip ? 'ohko' : (isHighFlip ? 'high_ohko' : '2hko')
                });
              }
            }
            gains.sort((a, b) => {
              const rk = k => (k === 'ohko' ? 0 : (k === '2hko' ? 1 : 2));
              return (rk(a.flipKind) - rk(b.flipKind)) || ((a.simRank || 99) - (b.simRank || 99)) || ((b.afterOhkoPct - b.beforeOhkoPct) - (a.afterOhkoPct - a.beforeOhkoPct));
            });

            if (gains.length) {
              const curEffS = effSpeOf(curNature, curSp.spe);
              const altEffS = effSpeOf(altNat, curSp.spe);
              const lostSpeeds = [];
              if (altEffS < curEffS) {
                for (const b of SP_ADV_SPEED_BENCHMARKS) {
                  if (!dex[b.speciesId]) continue;
                  if (b.spe >= altEffS && b.spe < curEffS) lostSpeeds.push({ ...b, isTie: false });
                  else if (b.spe === curEffS && b.spe > altEffS) lostSpeeds.push({ ...b, isTie: true });
                }
              }
              const altStats = spAdvCalcAll(bs, curSp, altNat, speciesId);
              const curOffV = spAdvCalcStat(primaryOffKey, offBs[primaryOffKey], curSp[primaryOffKey], curNature, speciesId);
              const altOffV = spAdvCalcStat(primaryOffKey, offBs[primaryOffKey], curSp[primaryOffKey], altNat, speciesId);
              const lostStatKey = ['def', 'spd', 'spe'].includes(curNatInfo.plus) ? curNatInfo.plus : null;
              attackNatureUpgrade = {
                altNature: altNat,
                statKey: primaryOffKey,
                curOffStat: curOffV,
                altOffStat: altOffV,
                curEffSpe: curEffS,
                altEffSpe: altEffS,
                lostSpeeds: lostSpeeds.slice(0, 4),
                lostStatKey,
                lostStatBefore: lostStatKey ? curStats[lostStatKey] : null,
                lostStatAfter: lostStatKey ? altStats[lostStatKey] : null,
                ohkoFlipCount: gains.filter(g => g.flipKind === 'ohko').length,
                twohkoFlipCount: gains.filter(g => g.flipKind === '2hko').length,
                gains: gains.slice(0, 5)
              };
            }
          }
        }

        // 2B) Reverse Check: Currently +Atk/+SpA → +Spe (Jolly/Timid) Speed vs KO Tradeoff
        if ((curNatInfo.plus === 'atk' || curNatInfo.plus === 'spa') && !isMinSpeIntent && curSp.spe >= 8 && bs.spe >= 65) {
          const speNat = (usesPhys && usesSpec && Math.min(curSp.atk, curSp.spa) >= 8)
            ? 'Naive'
            : (curNatInfo.plus === 'atk' ? 'Jolly' : 'Timid');
          const curEffS = effSpeOf(curNature, curSp.spe);
          const altEffS = effSpeOf(speNat, curSp.spe);
          const gainedSpeeds = [];
          for (const b of SP_ADV_SPEED_BENCHMARKS) {
            if (!dex[b.speciesId]) continue;
            if (b.spe >= curEffS && b.spe < altEffS) gainedSpeeds.push({ ...b, isTie: false });
            else if (b.spe === altEffS && b.spe > curEffS) gainedSpeeds.push({ ...b, isTie: true });
          }
          if (gainedSpeeds.length) {
            const altOffRes = spAdvEvalOffenseTargets(bs, offBs, speciesId, curSp, speNat, offMoves, teamCtx, simRankMap, defenseTargets);
            const lostKos = [];
            for (const [tkey, bef] of Object.entries(baseOffRes)) {
              const aft = altOffRes[tkey];
              const tid = (bef && bef.targetId) || tkey;
              if (!aft || !dex[tid]) continue;
              const befF = lrOhkoFainted(bef);
              const aftF = lrOhkoFainted(aft);
              if (hasLastRespects && aft.tier < 4 && bef.lastRespects && bef.lastRespects.minOhko && aftF > befF) {
                const mo = bef.lastRespects.minOhko;
                const aftAtSame = (aft.lastRespects && aft.lastRespects.stacks[mo.fainted]) || aft;
                lostKos.push({
                  targetId: tid,
                  isCommanderTarget: Boolean(bef.isCommanderTarget),
                  spreadTag: bef.spreadTag,
                  simRank: bef.simRank,
                  moveId: 'lastrespects',
                  moveName: bef.lastRespects.moveName,
                  lrBp: mo.bp,
                  lrFainted: mo.fainted,
                  lostKind: 'ohko',
                  beforeTier: 4,
                  afterTier: aftAtSame.tier,
                  beforeRange: `${mo.minPct}~${mo.maxPct}%`,
                  afterRange: `${aftAtSame.minPct}~${aftAtSame.maxPct}%`,
                  afterOhkoPct: aftAtSame.ohkoPct || 0,
                  afterOhkoRolls: aftAtSame.ohkoRolls || 0
                });
                continue;
              }
              if (lrEasyOhko(aft) && bef.moveId !== 'lastrespects') continue;
              if ((bef.tier === 4 && aft.tier < 4) || (bef.tier === 1 && aft.tier === 0)) {
                lostKos.push({
                  targetId: tid,
                  isCommanderTarget: Boolean(bef.isCommanderTarget),
                  spreadTag: bef.spreadTag,
                  simRank: bef.simRank,
                  moveId: bef.moveId,
                  moveName: bef.moveName,
                  lostKind: bef.tier === 4 ? 'ohko' : '2hko',
                  beforeTier: bef.tier,
                  afterTier: aft.tier,
                  beforeRange: `${bef.minPct}~${bef.maxPct}%`,
                  afterRange: `${aft.minPct}~${aft.maxPct}%`,
                  afterOhkoPct: aft.ohkoPct,
                  afterOhkoRolls: aft.ohkoRolls
                });
              }
            }
            lostKos.sort((a, b) => ((a.lostKind === 'ohko' ? 0 : 1) - (b.lostKind === 'ohko' ? 0 : 1)) || ((a.simRank || 99) - (b.simRank || 99)));
            const offKey = curNatInfo.plus;
            const curOffStatV = spAdvCalcStat(offKey, offBs[offKey], curSp[offKey], curNature, speciesId);
            const altOffStatV = spAdvCalcStat(offKey, offBs[offKey], curSp[offKey], speNat, speciesId);
            speedNatureTradeoff = {
              altNature: speNat,
              offStatKey: offKey,
              curOffStat: curOffStatV,
              altOffStat: altOffStatV,
              curEffSpe: curEffS,
              altEffSpe: altEffS,
              gainedSpeeds: gainedSpeeds.slice(0, 4),
              lostOhkoCount: lostKos.filter(x => x.lostKind === 'ohko').length,
              lost2hkoCount: lostKos.filter(x => x.lostKind === '2hko').length,
              lostKos: lostKos.slice(0, 5)
            };
          }
        }

        // 2C) Offensive SP Small-Investment KO Breakpoints (+1..+16 SP)
        const curOffSp = curSp[primaryOffKey];
        if (curOffSp < 32) {
          const maxAdd = Math.min(16, 32 - curOffSp);
          const donorOrder = ['spd', 'def', 'hp', 'spe'].filter(k => k !== primaryOffKey && curSp[k] > 0).sort((a, b) => curSp[b] - curSp[a]);
          const cands = Object.entries(baseOffRes).filter(([tkey, r]) => {
            const tid = (r && r.targetId) || tkey;
            if (!dex[tid]) return false;
            const hasLrCand = hasLastRespects && r.tier < 4 && r.lastRespects &&
              r.lastRespects.stacks.some(st => st.tier === 2 || st.tier === 3 || (st.tier === 1 && st.maxPct >= 84));
            const hasNormalCand = !lrEasyOhko(r) &&
              (r.tier === 2 || r.tier === 3 || (r.tier === 1 && r.maxPct >= 82) || (r.tier === 0 && r.maxPct >= 44));
            return hasLrCand || hasNormalCand;
          });
          for (const [tkey, bef] of cands) {
            const tid = (bef && bef.targetId) || tkey;
            const wantTier = bef.tier >= 1 ? 4 : 1;
            const befF = lrOhkoFainted(bef);
            for (let add = 1; add <= maxAdd; add++) {
              const testSp = { ...curSp, [primaryOffKey]: curOffSp + add };
              let remPay = Math.max(0, add - unspentSp);
              let donorUsed = null;
              for (const dk of donorOrder) {
                if (remPay <= 0) break;
                const take = Math.min(remPay, testSp[dk]);
                if (take > 0) {
                  testSp[dk] -= take;
                  remPay -= take;
                  if (!donorUsed) donorUsed = dk;
                }
              }
              if (remPay > 0) continue;
              const singleTarget = defenseTargetByKey.get(tkey);
              if (!singleTarget) break;
              const aftMap = spAdvEvalOffenseTargets(bs, offBs, speciesId, testSp, curNature, offMoves, teamCtx, simRankMap, [singleTarget]);
              const aft = aftMap[tkey];
              if (!aft) continue;
              const aftF = lrOhkoFainted(aft);
              if (hasLastRespects && bef.tier < 4 && aft.lastRespects && aft.lastRespects.minOhko && aftF < befF) {
                const mo = aft.lastRespects.minOhko;
                const befAtSame = (bef.lastRespects && bef.lastRespects.stacks[mo.fainted]) || bef;
                offenseSpFlips.push({
                  targetId: tid,
                  isCommanderTarget: Boolean(aft.isCommanderTarget),
                  spreadTag: aft.spreadTag,
                  targetItemId: aft.targetItemId || '',
                  targetItemPct: aft.targetItemPct || 0,
                  simRank: aft.simRank,
                  moveId: 'lastrespects',
                  moveName: aft.lastRespects.moveName,
                  lrBp: mo.bp,
                  lrFainted: mo.fainted,
                  statKey: primaryOffKey,
                  deltaSp: add,
                  newOffSp: curOffSp + add,
                  donorKey: donorUsed,
                  flipKind: 'ohko',
                  beforeRange: `${befAtSame.minPct}~${befAtSame.maxPct}%`,
                  afterRange: `${mo.minPct}~${mo.maxPct}%`,
                  suggestedSp: testSp
                });
                break;
              }
              if (!lrEasyOhko(bef) && aft.tier >= wantTier) {
                offenseSpFlips.push({
                  targetId: tid,
                  isCommanderTarget: Boolean(aft.isCommanderTarget),
                  spreadTag: aft.spreadTag,
                  targetItemId: aft.targetItemId || '',
                  targetItemPct: aft.targetItemPct || 0,
                  simRank: aft.simRank,
                  moveId: aft.moveId,
                  moveName: aft.moveName,
                  statKey: primaryOffKey,
                  deltaSp: add,
                  newOffSp: curOffSp + add,
                  donorKey: donorUsed,
                  flipKind: wantTier === 4 ? 'ohko' : '2hko',
                  beforeRange: `${bef.minPct}~${bef.maxPct}%`,
                  afterRange: `${aft.minPct}~${aft.maxPct}%`,
                  suggestedSp: testSp
                });
                break;
              }
            }
          }
          offenseSpFlips.sort((a, b) => ((a.flipKind === 'ohko' ? 0 : 1) - (b.flipKind === 'ohko' ? 0 : 1)) || (a.deltaSp - b.deltaSp) || ((a.simRank || 99) - (b.simRank || 99)));
        }
      }

      // 2D) Commander (+2 All Stats) Dual Offense Evaluation for Ally Dondozo
      let commanderOffense = null;
      if (commanderBoost && offMoves.length && primaryOffKey) {
        const cmdOffRes = spAdvEvalOffenseTargets(bs, offBs, speciesId, curSp, curNature, offMoves, teamCtx, simRankMap, defenseTargets, { atkStageBonus: 2 });
        const cmdSecured = Object.values(cmdOffRes)
          .filter(r => r.tier === 4 && dex[r.targetId])
          .sort((a, b) => ((a.simRank || 99) - (b.simRank || 99)) || (b.minPct - a.minPct))
          .slice(0, 6);
        const cmdRolls = Object.values(cmdOffRes)
          .filter(r => (r.tier === 2 || r.tier === 3) && dex[r.targetId])
          .sort((a, b) => (b.ohkoRolls - a.ohkoRolls) || ((a.simRank || 99) - (b.simRank || 99)) || (b.minPct - a.minPct))
          .slice(0, 6);
        commanderOffense = {
          securedOhkos: cmdSecured,
          rollOhkos: cmdRolls
        };
      }

      // 3) Bulk Golden Ratio (with AV/Eviolite/Fur Coat/Ice Scales/Marvel Scale/Weather + dual Seed +1 / Commander +2)
      const bulkOpt = spAdvOptimizeBulk(bs, curSp, curNature, speciesId, isIntimidate ? 0.45 : 0.5, defM, spdM);
      const bulkOptSeed = seedBoost
        ? spAdvOptimizeBulk(bs, curSp, curNature, speciesId, isIntimidate ? 0.45 : 0.5, seedDefM, seedSpdM)
        : null;
      const bulkOptCommander = commanderBoost
        ? spAdvOptimizeBulk(bs, curSp, curNature, speciesId, 0.5, defM * 2, spdM * 2)
        : null;

      // 4) Speed Cutlines (Scarf / Quick Feet / Slow Start / Weather 2x / Commander +2 / Tailwind / Trick Room)
      const curSpe = curStats.spe;
      const effSpe = Math.floor(curSpe * speModeObj.mult);
      const twSpe = speModeObj.mode === 'weather2x' ? effSpe : effSpe * 2;
      const plusOneSpe = Math.floor(curSpe * 1.5);
      const commanderSpe = commanderBoost ? (effSpe * 2) : null;
      const minSpForEffSpe = (targetEff) => {
        for (let x = 0; x <= 32; x++) {
          if (Math.floor(spAdvCalcStat('spe', bs.spe, x, curNature, speciesId) * speModeObj.mult) >= targetEff) return x;
        }
        return null;
      };
      const justBelow = SP_ADV_SPEED_BENCHMARKS.filter(b => b.spe < effSpe && effSpe - b.spe <= 6 && dex[b.speciesId]);
      const ties = SP_ADV_SPEED_BENCHMARKS.filter(b => b.spe === effSpe && dex[b.speciesId]);
      const twJustBelow = (hasTailwind && speModeObj.mode === 'normal' && curSp.spe > 0)
        ? SP_ADV_SPEED_BENCHMARKS.filter(b => b.spe >= 180 && b.spe < twSpe && twSpe - b.spe <= 6 && dex[b.speciesId])
        : [];
      const cmdJustBelow = commanderBoost
        ? SP_ADV_SPEED_BENCHMARKS.filter(b => b.spe < commanderSpe && commanderSpe - b.spe <= 8 && dex[b.speciesId])
        : [];
      const cmdTies = commanderBoost
        ? SP_ADV_SPEED_BENCHMARKS.filter(b => b.spe === commanderSpe && dex[b.speciesId])
        : [];
      const cmdReachable = [];
      if (commanderBoost && !isMinSpeIntent) {
        for (const b of SP_ADV_SPEED_BENCHMARKS) {
          if (!dex[b.speciesId] || b.spe < commanderSpe) continue;
          const need = minSpForEffSpe(Math.floor(b.spe / 2) + 1);
          if (need !== null && need > curSp.spe && (need - curSp.spe) <= 16) {
            const ns = Math.floor(spAdvCalcStat('spe', bs.spe, need, curNature, speciesId) * speModeObj.mult);
            cmdReachable.push({ ...b, needSp: need, deltaSp: need - curSp.spe, newCmdSpe: ns * 2 });
          }
        }
      }

      const highestBeaten = SP_ADV_SPEED_BENCHMARKS.reduce((mx, b) => (b.spe < effSpe ? Math.max(mx, b.spe) : mx), 0);
      let minSpSameTier = highestBeaten > 0 ? (minSpForEffSpe(highestBeaten + 1) || 0) : 0;
      if (hasTailwind && speModeObj.mode === 'normal' && curSp.spe > 0) {
        const highestTw = SP_ADV_SPEED_BENCHMARKS.reduce((mx, b) => (b.spe >= 180 && b.spe < twSpe ? Math.max(mx, b.spe) : mx), 0);
        if (highestTw > 0) {
          const spTw = spAdvMinSpForTarget('spe', bs.spe, Math.floor(highestTw / 2) + 1, curNature, speciesId) || 0;
          minSpSameTier = Math.max(minSpSameTier, spTw);
        }
      }
      if (commanderBoost && curSp.spe > 0) {
        const highestCmd = SP_ADV_SPEED_BENCHMARKS.reduce((mx, b) => (b.spe < commanderSpe ? Math.max(mx, b.spe) : mx), 0);
        if (highestCmd > 0) {
          const spCmd = minSpForEffSpe(Math.floor(highestCmd / 2) + 1) || 0;
          minSpSameTier = Math.max(minSpSameTier, spCmd);
        }
      }
      if (ties.length || cmdTies.length) minSpSameTier = curSp.spe;
      const deadzoneSp = curSp.spe > 0 ? Math.max(0, curSp.spe - minSpSameTier) : 0;

      const reachableUp = [];
      if (!isMinSpeIntent) {
        for (const b of SP_ADV_SPEED_BENCHMARKS) {
          if (!dex[b.speciesId] || b.spe < effSpe) continue;
          const need = minSpForEffSpe(b.spe + 1);
          if (need !== null && need > curSp.spe && (need - curSp.spe) <= 12) {
            const newRaw = spAdvCalcStat('spe', bs.spe, need, curNature, speciesId);
            reachableUp.push({ ...b, needSp: need, deltaSp: need - curSp.spe, newSpe: Math.floor(newRaw * speModeObj.mult) });
          }
        }
      }
      const twReachable = [];
      if (hasTailwind && speModeObj.mode === 'normal' && curSp.spe > 0) {
        for (const b of SP_ADV_SPEED_BENCHMARKS) {
          if (!dex[b.speciesId] || b.spe < twSpe || b.spe < 189) continue;
          const need = spAdvMinSpForTarget('spe', bs.spe, Math.floor(b.spe / 2) + 1, curNature, speciesId);
          if (need !== null && need > curSp.spe && (need - curSp.spe) <= 10) {
            const ns = spAdvCalcStat('spe', bs.spe, need, curNature, speciesId);
            twReachable.push({ ...b, needSp: need, deltaSp: need - curSp.spe, newTwSpe: ns * 2 });
          }
        }
      }

      let trNatureNote = null;
      if (hasTrickRoom && bs.spe <= 60 && curSp.spe === 0 && curNatInfo.minus !== 'spe') {
        const altNat = (usesSpec && !usesPhys) ? 'Quiet' : (usesPhys ? 'Brave' : (bs.def <= bs.spd ? 'Relaxed' : 'Sassy'));
        const altSpe = spAdvCalcStat('spe', bs.spe, 0, altNat, speciesId);
        const undercuts = SP_ADV_SPEED_BENCHMARKS.filter(b => b.spe > altSpe && b.spe <= curSpe && dex[b.speciesId]);
        trNatureNote = { altNature: altNat, curSpe, altSpe, undercuts: undercuts.slice(0, 3) };
      }

      // 5) 16-Roll Defense & Survival Flip Solver (Universal abilities/items/weather + dual Seed +1 + dual Commander +2 / 1.0x spread)
      const berryType = SP_ADV_RESIST_BERRIES[itemId] || '';
      const evalDefenseRows = (useIntim, useDefM = defM, useSpdM = spdM, defOpts = {}) => {
        const rows = [];
        const isCmdDef = Boolean(defOpts && defOpts.commanderBoost);
        const baseDefStage = Number(defOpts && defOpts.defStage) || (isCmdDef ? 2 : 0);
        for (const atk of attackBenchmarks) {
          if ((abId === 'eartheater' || (LEVITATING_ABILITIES.has(abId) && itemId !== 'ironball')) && atk.type === 'Ground') continue;
          if ((abId === 'waterabsorb' || abId === 'stormdrain' || abId === 'dryskin') && atk.type === 'Water') continue;
          if ((abId === 'voltabsorb' || abId === 'lightningrod' || abId === 'motordrive') && atk.type === 'Electric') continue;
          if ((abId === 'flashfire' || abId === 'wellbakedbody') && atk.type === 'Fire') continue;
          if (abId === 'sapsipper' && atk.type === 'Grass') continue;

          let mult = getTypeEffectiveness(atk.type, sp.types || ['Normal']);
          if (mult <= 0) continue;
          if (abId === 'thickfat' && (atk.type === 'Fire' || atk.type === 'Ice')) mult *= 0.5;
          if ((abId === 'filter' || abId === 'solidrock' || abId === 'prismarmor') && mult >= 2) mult *= 0.75;
          if ((abId === 'heatproof' || abId === 'waterbubble') && atk.type === 'Fire') mult *= 0.5;
          if (abId === 'purifyingsalt' && atk.type === 'Ghost') mult *= 0.5;
          if (abId === 'dryskin' && atk.type === 'Fire') mult *= 1.25;
          if (abId === 'fluffy') {
            if (atk.type === 'Fire') mult *= 2.0;
            if (atk.contact) mult *= 0.5;
          }
          const extraDefMult = (abId === 'multiscale' || abId === 'shadowshield') ? 0.5 : 1.0;

          const offStat = atk.offStat || Math.floor((atk.baseOff + atk.spOff + 20) * atk.nat);
          const defStat = atk.cat === 'Physical' ? Math.floor(curStats.def * useDefM) : Math.floor(curStats.spd * useSpdM);
          let atkStage = Number(atk.atkStage || 0) + ((useIntim && atk.cat === 'Physical' && !atk.usesDef) ? -1 : 0);
          if (abId === 'unaware') atkStage = 0;
          let effDefStage = baseDefStage;
          if (atk.ignoreDefStages || IGNORE_DEF_STAGE_MOVES.has(normId(atk.moveId))) effDefStage = 0;
          const isCrit = Boolean(atk.isCrit || CRIT_GUARANTEED_MOVES.has(normId(atk.moveId)));
          const berryHalve = Boolean(berryType === atk.type && mult >= 2);
          let effSpread = isDoubles && atk.spread;
          // Pokémon Champions Reg M-D: Commander Dondozo takes 1.0x single-target damage from foe-only spread moves
          const spreadSingleApplied = Boolean(isCmdDef && isCommanderSingleTargetSpread(atk.moveId, effSpread));
          if (spreadSingleApplied) effSpread = false;
          const rolls = spAdvExact16Rolls(offStat, defStat, atk.bp, effSpread, atk.stab, mult, atk.extra * extraDefMult, berryHalve, atkStage, effDefStage, isCrit);
          const ohkoRolls = rolls.filter(d => d >= curStats.hp).length;
          rows.push({
            ...atk,
            simRank: simRankMap.get(normId(atk.speciesId)) || null,
            mult,
            extraDefMult,
            minPct: Math.round((rolls[0] / curStats.hp) * 1000) / 10,
            maxPct: Math.round((rolls[15] / curStats.hp) * 1000) / 10,
            ohkoRolls,
            ohkoPct: Math.round((ohkoRolls / 16) * 1000) / 10,
            berryApplied: berryHalve,
            intimidateApplied: Boolean(useIntim && atk.cat === 'Physical' && abId !== 'unaware'),
            effAtkStage: atkStage,
            effDefStage,
            isCrit,
            effSpread,
            spreadSingleApplied
          });
        }
        return rows;
      };

      const findFlips = (rows, useIntim, useDefM = defM, useSpdM = spdM, defOpts = {}) => {
        if (itemId === 'focussash') return [];
        const risky = rows.filter(r => r.ohkoRolls > 0 && r.maxPct <= 135);
        const curBulk = curSp.hp + curSp.def + curSp.spd;
        const hpTable = new Int32Array(33);
        const defTable = new Int32Array(33);
        const spdTable = new Int32Array(33);
        for (let i = 0; i <= 32; i++) {
          hpTable[i] = spAdvCalcStat('hp', bs.hp, i, curNature, speciesId);
          defTable[i] = Math.floor(spAdvCalcStat('def', bs.def, i, curNature, speciesId) * useDefM);
          spdTable[i] = Math.floor(spAdvCalcStat('spd', bs.spd, i, curNature, speciesId) * useSpdM);
        }
        const nonBulkDonors = ['atk', 'spa', 'spe'].filter(k => curSp[k] > 0).sort((a, b) => {
          const unusedA = (a === 'atk' && !usesPhys) || (a === 'spa' && !usesSpec) ? 1 : 0;
          const unusedB = (b === 'atk' && !usesPhys) || (b === 'spa' && !usesSpec) ? 1 : 0;
          return (unusedB - unusedA) || (curSp[b] - curSp[a]);
        });
        const totalNonBulk = nonBulkDonors.reduce((acc, k) => acc + curSp[k], 0);
        const maxExtra = Math.min(16, unspentSp + totalNonBulk, 66 - curBulk);

        const flips = [];
        for (const r of risky) {
          const statK = r.cat === 'Physical' ? 'def' : 'spd';
          const otherK = statK === 'def' ? 'spd' : 'def';
          const statTbl = statK === 'def' ? defTable : spdTable;
          const offStat = r.offStat || Math.floor((r.baseOff + r.spOff + 20) * r.nat);
          const atkStage = r.effAtkStage != null ? r.effAtkStage : ((useIntim && r.cat === 'Physical') ? -1 : 0);
          const defStage = r.effDefStage != null ? r.effDefStage : (Number(defOpts && defOpts.defStage) || 0);
          const isCrit = Boolean(r.isCrit);
          const effExtra = r.extra * r.extraDefMult;

          let bestSame = null;
          const maxHpSame = Math.min(32, curBulk);
          for (let hpSp = 0; hpSp <= maxHpSame; hpSp++) {
            const dSp = Math.min(32, curBulk - hpSp);
            const oSp = curBulk - hpSp - dSp;
            if (oSp < 0 || oSp > 32) continue;
            const hpV = hpTable[hpSp];
            const maxDmg = spAdvMaxRoll(offStat, statTbl[dSp], r.bp, r.effSpread, r.stab, r.mult, effExtra, r.berryApplied, atkStage, defStage, isCrit);
            if (maxDmg < hpV) {
              const cost = Math.abs(hpSp - curSp.hp) + Math.abs(dSp - curSp[statK]);
              if (!bestSame || cost < bestSame.cost) {
                const nextSp = { ...curSp, hp: hpSp, [statK]: dSp, [otherK]: oSp };
                bestSame = {
                  mode: 'same_budget',
                  hpSp,
                  statK,
                  dSp,
                  extraSp: 0,
                  newMaxPct: Math.round((maxDmg / hpV) * 1000) / 10,
                  cost,
                  suggestedSp: nextSp
                };
              }
            }
          }
          if (bestSame) {
            flips.push({ ...r, solution: bestSame });
            continue;
          }

          if (maxExtra <= 0) continue;
          // Fast O(33) upper-bound feasibility check at maxExtra before searching extra = 1..maxExtra
          const maxTotB = curBulk + maxExtra;
          const maxHpFeas = Math.min(32, maxTotB);
          let feasible = false;
          for (let hpSp = 0; hpSp <= maxHpFeas; hpSp++) {
            const dSpMax = Math.min(32, maxTotB - hpSp);
            if (maxTotB - hpSp - dSpMax > 32) continue;
            if (spAdvMaxRoll(offStat, statTbl[dSpMax], r.bp, r.effSpread, r.stab, r.mult, effExtra, r.berryApplied, atkStage, defStage, isCrit) < hpTable[hpSp]) {
              feasible = true;
              break;
            }
          }
          if (!feasible) continue;

          let bestExtra = null;
          for (let extra = 1; extra <= maxExtra && !bestExtra; extra++) {
            const totB = curBulk + extra;
            const maxHpCur = Math.min(32, totB);
            for (let hpSp = 0; hpSp <= maxHpCur && !bestExtra; hpSp++) {
              const dSpMax = Math.min(32, totB - hpSp);
              const dSpMin = Math.max(0, totB - hpSp - 32);
              if (dSpMin > dSpMax) continue;
              const hpV = hpTable[hpSp];
              // Check strongest possible dSp for this hpSp first; if it fails, no smaller dSp can survive
              if (spAdvMaxRoll(offStat, statTbl[dSpMax], r.bp, r.effSpread, r.stab, r.mult, effExtra, r.berryApplied, atkStage, defStage, isCrit) >= hpV) continue;
              for (let dSp = dSpMin; dSp <= dSpMax; dSp++) {
                const maxDmg = spAdvMaxRoll(offStat, statTbl[dSp], r.bp, r.effSpread, r.stab, r.mult, effExtra, r.berryApplied, atkStage, defStage, isCrit);
                if (maxDmg < hpV) {
                  const oSp = totB - hpSp - dSp;
                  const nextSp = { ...curSp, hp: hpSp, [statK]: dSp, [otherK]: oSp };
                  let remPay = Math.max(0, extra - unspentSp);
                  let primaryDonor = null;
                  for (const dk of nonBulkDonors) {
                    if (remPay <= 0) break;
                    const take = Math.min(remPay, nextSp[dk]);
                    if (take > 0) {
                      nextSp[dk] -= take;
                      remPay -= take;
                      if (!primaryDonor) primaryDonor = dk;
                    }
                  }
                  if (remPay > 0) continue;
                  bestExtra = {
                    mode: 'add_bulk',
                    hpSp,
                    statK,
                    dSp,
                    donorKey: primaryDonor || 'free',
                    extraSp: extra,
                    newMaxPct: Math.round((maxDmg / hpV) * 1000) / 10,
                    suggestedSp: nextSp
                  };
                  break;
                }
              }
            }
          }
          if (bestExtra) flips.push({ ...r, solution: bestExtra });
        }
        flips.sort((a, b) => (a.solution.extraSp - b.solution.extraSp) || ((a.simRank || 99) - (b.simRank || 99)));
        return flips;
      };

      const defRaw = evalDefenseRows(false, defM, spdM);
      const defIntim = isIntimidate ? evalDefenseRows(true, defM, spdM) : [];
      const defSeed = seedBoost ? evalDefenseRows(false, seedDefM, seedSpdM) : [];
      const defCommander = commanderBoost ? evalDefenseRows(false, defM, spdM, { commanderBoost: true, defStage: 2 }) : [];
      const flipsRaw = findFlips(defRaw, false, defM, spdM);
      const flipsIntim = isIntimidate ? findFlips(defIntim, true, defM, spdM) : [];
      const flipsSeed = seedBoost ? findFlips(defSeed, false, seedDefM, seedSpdM) : [];
      const flipsCommander = commanderBoost ? findFlips(defCommander, false, defM, spdM, { commanderBoost: true, defStage: 2 }) : [];
      const defSeedByKey = new Map();
      for (const r of defSeed) {
        defSeedByKey.set(`${r.speciesId}|${r.moveId}|${r.tag || ''}`, r);
      }
      const defCmdByKey = new Map();
      for (const r of defCommander) {
        defCmdByKey.set(`${r.speciesId}|${r.moveId}|${r.tag || ''}`, r);
      }
      const seedSavedBenchmarks = seedBoost
        ? defRaw
            .map(r => {
              const sr = defSeedByKey.get(`${r.speciesId}|${r.moveId}|${r.tag || ''}`);
              if (!sr || r.ohkoRolls <= 0 || sr.ohkoRolls > 0) return null;
              return {
                ...sr,
                rawMinPct: r.minPct,
                rawMaxPct: r.maxPct,
                rawOhkoPct: r.ohkoPct
              };
            })
            .filter(Boolean)
            .sort((a, b) => ((a.simRank || 99) - (b.simRank || 99)) || (b.rawMaxPct - a.rawMaxPct))
            .slice(0, 6)
        : [];
      const commanderSavedBenchmarks = commanderBoost
        ? defRaw
            .map(r => {
              const cr = defCmdByKey.get(`${r.speciesId}|${r.moveId}|${r.tag || ''}`);
              if (!cr || r.ohkoRolls <= 0 || cr.ohkoRolls > 0) return null;
              return {
                ...cr,
                rawMinPct: r.minPct,
                rawMaxPct: r.maxPct,
                rawOhkoPct: r.ohkoPct
              };
            })
            .filter(Boolean)
            .sort((a, b) => ((a.simRank || 99) - (b.simRank || 99)) || (b.rawMaxPct - a.rawMaxPct))
            .slice(0, 6)
        : [];
      const close2hko = defRaw
        .filter(r => r.ohkoRolls === 0 && r.maxPct >= 78)
        .sort((a, b) => b.maxPct - a.maxPct)
        .slice(0, 6)
        .map(r => {
          const sr = defSeedByKey.get(`${r.speciesId}|${r.moveId}|${r.tag || ''}`);
          const cr = defCmdByKey.get(`${r.speciesId}|${r.moveId}|${r.tag || ''}`);
          const next = { ...r };
          if (sr && sr.maxPct < r.maxPct - 0.5) {
            next.seedMinPct = sr.minPct;
            next.seedMaxPct = sr.maxPct;
          }
          if (cr && cr.maxPct < r.maxPct - 0.5) {
            next.cmdMinPct = cr.minPct;
            next.cmdMaxPct = cr.maxPct;
          }
          return next;
        });

      // Regulation M-D auto-active & conditional mechanic badges for transparent calc visibility
      const mdNotes = [];
      if (commanderBoost) mdNotes.push({ kind: 'commander', tone: 'good', orderUpStat: commanderBoost.orderUpStat });
      if (abId === 'specialorder') mdNotes.push({ kind: 'specialorder', tone: 'good' });
      if (abId === 'toxicboost' && itemId === 'toxicorb') mdNotes.push({ kind: 'toxicboost', tone: 'good' });
      if (abId === 'guts' && ORB_STATUS_ITEMS.has(itemId)) mdNotes.push({ kind: 'guts', tone: 'good' });
      if (abId === 'flareboost' && itemId === 'flameorb') mdNotes.push({ kind: 'flareboost', tone: 'good' });
      if (abId === 'marvelscale' && ORB_STATUS_ITEMS.has(itemId)) mdNotes.push({ kind: 'marvelscale', tone: 'good' });
      if (abId === 'quickfeet' && ORB_STATUS_ITEMS.has(itemId)) mdNotes.push({ kind: 'quickfeet', tone: 'good' });
      if (abId === 'unaware') mdNotes.push({ kind: 'unaware', tone: 'info' });
      if (abId === 'slowstart') mdNotes.push({ kind: teamCtx.hasNeutralizingGas ? 'slowstartNegated' : 'slowstart', tone: teamCtx.hasNeutralizingGas ? 'good' : 'warn' });
      if (itemId === 'weaknesspolicy') mdNotes.push({ kind: 'weaknesspolicy', tone: 'info' });
      if (itemId === 'adrenalineorb') mdNotes.push({ kind: 'adrenalineorb', tone: 'info' });
      if (itemId === 'mirrorherb') mdNotes.push({ kind: 'mirrorherb', tone: 'info' });
      if (abId === 'watercompaction') {
        mdNotes.push({ kind: 'watercompaction', tone: 'info' });
        if (baseAbId === 'flashfire') mdNotes.push({ kind: 'flashfireCarry', tone: 'info' });
      }
      if (abId === 'battlebond') mdNotes.push({ kind: 'battlebond', tone: 'info' });

      const freeFlipCount = flipsRaw.filter(f => f.solution.mode === 'same_budget').length;
      const offenseAnalysis = {
        primaryOffKey,
        hasAdaptability: abId === 'adaptability',
        hasSpecialOrder: abId === 'specialorder',
        hasToxicBoost2x: abId === 'toxicboost' && itemId === 'toxicorb',
        natureMismatch,
        securedOhkos,
        rollOhkos,
        lastRespectsTargets,
        attackNatureUpgrade,
        speedNatureTradeoff,
        offenseSpFlips: offenseSpFlips.slice(0, 6),
        commanderOffense
      };

      const hasAction = Boolean(
        natureMismatch
        || unspentSp >= 2
        || natureEfficiency
        || trNatureNote
        || freeFlipCount > 0
        || (attackNatureUpgrade && (attackNatureUpgrade.ohkoFlipCount > 0 || attackNatureUpgrade.twohkoFlipCount >= 2))
        || offenseSpFlips.some(f => f.deltaSp <= 8)
        || (bulkOpt.bulkBudget >= 8 && bulkOpt.gainPct >= 1.0)
        || flipsRaw.some(f => f.solution.extraSp <= 6)
        || (ties.length > 0 && !isMinSpeIntent && curSp.spe > 0 && curSp.spe < 32)
      );
      if (hasAction) actionableCount++;

      const memberRankedHeldItems = (metaSource !== 'sim')
        ? getRankedHeldItemsForSpecies(speciesId, battleMode, {
            party: active,
            excludeSlotIndex: s.slotIndex,
            currentItemId: itemId,
            limit: 5
          })
        : null;

      return {
        slotIndex: s.slotIndex,
        activeSp: sp,
        baseSp: s.baseSp,
        itemId,
        itemEntry: s.itemEntry,
        rankedHeldItems: memberRankedHeldItems,
        rankedProfile: memberRankedProfile,
        moves: s.moves || [],
        baseAbilId: baseAbId,
        shownAbilId: abId,
        nature: curNature,
        sp: curSp,
        spSum,
        unspentSp,
        realStats: curStats,
        offRealStats: curOffStats,
        isAegislash: speciesId === 'aegislash',
        isIntimidate,
        seedBoost,
        commanderBoost,
        mdNotes,
        natureEfficiency,
        offenseAnalysis,
        bulkOpt,
        bulkOptSeed,
        bulkOptCommander,
        speedAnalysis: {
          curSpe,
          effSpe,
          speedMode: speModeObj.mode,
          isMinSpeIntent,
          curSpeSp: curSp.spe,
          twSpe,
          plusOneSpe,
          commanderSpe,
          justBelow: justBelow.slice(-3),
          twJustBelow: twJustBelow.slice(-3),
          cmdJustBelow: cmdJustBelow.slice(-3),
          ties: ties.slice(0, 2),
          cmdTies: cmdTies.slice(0, 2),
          deadzoneSp,
          reachableUp: reachableUp.slice(0, 3),
          twReachable: twReachable.slice(0, 2),
          cmdReachable: cmdReachable.slice(0, 3),
          trNatureNote
        },
        flipsRaw: flipsRaw.slice(0, 9),
        flipsIntim: flipsIntim.slice(0, 6),
        flipsSeed: flipsSeed.slice(0, 6),
        flipsCommander: flipsCommander.slice(0, 6),
        seedSavedBenchmarks,
        commanderSavedBenchmarks,
        close2hko,
        freeFlipCount,
        hasAction
      };
    });

    return {
      battleMode,
      targetBulkMode: bulkMode,
      rankedActive,
      metaSpreadActive: Boolean(bulkMode === 'meta' && rankedActive),
      rankedSeason,
      hasTailwind,
      hasTrickRoom,
      partyCommanderInfo,
      teamCtx,
      actionableCount,
      members
    };
  }

  // ==================== FULL-SWITCH 6-TYPE DEFENSIVE CORES ====================
  const DEFENSIVE_SWITCH_CORES = [
    {
      id: 'pure_12type',
      recommendedMode: 'both',
      pureTypeGuaranteed: true,
      hasMega: true,
      badge: { ko: '12/12 무중복 · 순수타입', ja: '12種重複なし・純相性', en: '12/12 Unique · Pure Typing' },
      title: {
        ko: '12타입 무중복 · 순수 타입 코어',
        ja: '12タイプ無重複・純相性コア',
        en: '12-Type Unique · Pure-Typing Switch Core'
      },
      tagline: {
        ko: '특성 무효 의존 없이 12개 고유 타입만으로 모든 약점 2마리 이상 받기',
        ja: '特性無効に頼らず12タイプ重複ゼロ＆全弱点2枚以上受け',
        en: 'Zero ability reliance · 12 distinct types · ≥2 switch-ins per weakness'
      },
      summary: {
        ko: '부유·초식 같은 무효 특성 없이 순수 타입 상성만으로 18타입 내성을 다 채우고 단독 내성과 4배 약점도 없앤 밸런스 코어입니다.',
        ja: '特性無効なしでもタイプ相性だけで18タイプ耐性完備・単独耐性0・4倍弱点0・攻撃18/18を満たす王道バランス構成です。',
        en: 'Covers all 18 resistances with zero sole anchors, zero 4× weaknesses, and 18/18 attack coverage from typing alone.'
      },
      altNote: {
        ko: '변형안: 악비아르(땅/악) + 메가샹델라/히스이 블레이범(불꽃/고스트) + 누리레느 + 올리르바 + 스핀로토무 + 메타그로스로 짜도 12타입 무중복이 됩니다.',
        ja: 'B案(代替): ワルビアル(地/悪) + メガシャンデラ/ヒスイバクフーン(炎/霊) + アシレーヌ + オリーヴァ + スピンロトム + メタグロスでも12種無重複が成立。',
        en: 'Alt B: Krookodile + Mega Chandelure / Hisuian Typhlosion + Primarina + Arboliva + Rotom-Fan + Metagross keeps all 12 types unique.'
      },
      slotRoles: [
        { ko: '악/불꽃(위협): 에스퍼·고스트·얼음·불꽃·풀 견제', ja: '悪/炎(いかく): 超・霊・氷・炎・草を牽制', en: 'Intimidate Fire/Dark: covers Ghost, Ice, Grass, Fire' },
        { ko: '강철/에스퍼: 바위·페어리·드래곤·노말·독·에스퍼 차단', ja: '鋼/超: 岩・妖・竜・無・毒・超を遮断', en: 'Steel/Psychic: checks Rock, Fairy, Dragon, Poison, Psychic' },
        { ko: '물/페어리: 드래곤 무효 + 격투·불꽃·물·얼음·악 반감', ja: '水/妖: 竜無効 + 闘・炎・水・氷・悪を半減', en: 'Water/Fairy: Dragon immune + Fighting/Fire/Water/Ice/Dark resist' },
        { ko: '풀/노말: 고스트 무효 + 땅·물·전기·풀 반감 (그래스필드)', ja: '草/無: 霊無効 + 地・水・電・草を半減', en: 'Grass/Normal: Ghost immune + Ground/Water/Electric/Grass resist' },
        { ko: '전기/비행: 땅 무효 + 비행·격투·강철·풀·벌레 반감', ja: '電/飛: 地無効 + 飛・闘・鋼・草・虫を半減', en: 'Electric/Flying: Ground immune + Flying/Fighting/Steel/Bug resist' },
        { ko: '땅/고스트: 노말·격투·전기 3무효 + 바위·독·벌레 반감', ja: '地/霊: 無・闘・電3無効 + 岩・毒・虫を半減', en: 'Ground/Ghost: Normal/Fighting/Electric 3 immunities + Rock/Bug resist' }
      ],
      paste: `Incineroar @ Sitrus Berry
Ability: Intimidate
EVs: 32 HP / 18 Def / 16 SpD
Careful Nature
- Flare Blitz
- Throat Chop
- Fake Out
- Parting Shot

Metagross @ Metagrossite
Ability: Clear Body
EVs: 18 HP / 32 Atk / 16 Spe
Adamant Nature
- Iron Head
- Psychic Fangs
- Ice Punch
- Protect

Primarina @ Mystic Water
Ability: Liquid Voice
EVs: 32 HP / 32 SpA / 2 SpD
Modest Nature
- Hyper Voice
- Moonblast
- Energy Ball
- Ice Beam

Arboliva @ Leftovers
Ability: Seed Sower
EVs: 32 HP / 2 Def / 32 SpA
Quiet Nature
- Giga Drain
- Hyper Voice
- Earth Power
- Protect

Rotom-Fan @ Rocky Helmet
Ability: Levitate
EVs: 32 HP / 32 Def / 2 SpA
Bold Nature
- Thunderbolt
- Air Slash
- Will-O-Wisp
- Volt Switch

Golurk @ Expert Belt
Ability: Iron Fist
EVs: 32 HP / 32 Atk / 2 SpD
Adamant Nature
- High Horsepower
- Poltergeist
- Rock Slide
- Drain Punch`
    },
    {
      id: 'min_weak_9',
      recommendedMode: 'both',
      pureTypeGuaranteed: false,
      hasMega: true,
      badge: { ko: '총 약점 9개 · 철벽 사이클', ja: '合計弱点9・鉄壁サイクル', en: '9 Total Weaknesses' },
      title: {
        ko: '총 약점 9개 · 철벽 사이클형',
        ja: '総弱点最小(9個)・鉄壁サイクル型',
        en: 'Ultra-Low Weakness (9 Total) Fortress'
      },
      tagline: {
        ko: '마리당 평균 약점 1.5개, 4배 약점 0개로 쉽게 뚫리지 않는 내구 사이클',
        ja: '1体平均弱点1.5個・4倍弱点0・非常に崩されにくい耐久サイクル',
        en: 'Avg 1.5 weaknesses/mon · 0× 4×-weak · hardest core to break cleanly'
      },
      summary: {
        ko: '약점이 1개뿐인 화강돌·잠만보에 흙먹기 꿈트렁, 부유 워시로토무, 두꺼운지방 메가이상해꽃을 묶어 파티 전체 약점을 9개로 줄이고 내성·무효 41개를 채웠습니다.',
        ja: '単弱点ポケモン(ミカルゲ・カビゴン)とどしょくミミズズ・ふゆうウォッシュロトム・あついしぼうメガフシギバナで総弱点9/耐性41を実現します。',
        en: 'Pairs single-weakness anchors with Earth Eater Orthworm, Levitate Rotom-Wash, and Thick Fat Mega Venusaur for just 9 weaknesses vs 41 resists/immunities.'
      },
      altNote: {
        ko: '대체: 클레피 ↔ 두드리짱, 화강돌 ↔ 메가앱솔Z(또는 아머까오)로 바꿔도 더블·싱글 모두 4선출 빈틈이 7% 이하로 유지됩니다.',
        ja: '代替: クレッフィ ↔ デカヌチャン、ミカルゲ ↔ メガアブソルZ 等にも調整可能。選出穴も極小です。',
        en: 'Swaps: Klefki ↔ Tinkaton; Spiritomb ↔ Mega Absol-Z if shifting Mega slot. Keeps Doubles 6C4 bottleneck ≤7%.'
      },
      slotRoles: [
        { ko: '고스트/악: 노말·격투·에스퍼 3무효, 약점 페어리 1개', ja: '霊/悪: 無・闘・超3無効、弱点は妖1つのみ', en: 'Ghost/Dark: 3 immunities, weak only to Fairy' },
        { ko: '전기/물(부유): 땅 무효, 약점 풀 1개 + 도깨비불/볼트체인지', ja: '電/水(ふゆう): 地無効、弱点草1つのみ', en: 'Electric/Water (Levitate): Ground immune, weak only to Grass' },
        { ko: '강철/페어리: 드래곤·독 2무효 + 9반감, 벽·전기자석파 서포트', ja: '鋼/妖: 竜・毒2無効 + 9半減、壁サポート', en: 'Steel/Fairy: 2 immunities + 9 resists + dual screens' },
        { ko: '풀/독(두꺼운지방): 불꽃·얼음 상쇄로 약점 에스퍼·비행 2개뿐', ja: '草/毒(あついしぼう): 炎・氷等倍化で弱点2つのみ', en: 'Grass/Poison (Thick Fat): neutralizes Fire/Ice down to 2 weaknesses' },
        { ko: '노말(두꺼운지방): 고스트 무효 + 불꽃·얼음 반감, 약점 격투 1개', ja: '無(あついしぼう): 霊無効 + 炎・氷半減、弱点闘1つ', en: 'Normal (Thick Fat): Ghost immune + Fire/Ice resist, 1 weakness' },
        { ko: '강철(흙먹기): 땅·독 2무효 + 10반감, 꼬리자르기·바디프레스 연계', ja: '鋼(どしょく): 地・毒2無効 + 10半減、しっぽきり始動', en: 'Steel (Earth Eater): Ground/Poison immune + 10 resists + Shed Tail' }
      ],
      paste: `Spiritomb @ Leftovers
Ability: Pressure
EVs: 32 HP / 32 Def / 2 SpD
Bold Nature
- Foul Play
- Shadow Sneak
- Will-O-Wisp
- Protect

Rotom-Wash @ Sitrus Berry
Ability: Levitate
EVs: 32 HP / 20 Def / 14 SpD
Calm Nature
- Hydro Pump
- Volt Switch
- Will-O-Wisp
- Protect

Klefki @ Light Clay
Ability: Prankster
EVs: 32 HP / 17 Def / 17 SpD
Bold Nature
- Dazzling Gleam
- Reflect
- Light Screen
- Thunder Wave

Venusaur @ Venusaurite
Ability: Chlorophyll
EVs: 32 HP / 2 Def / 32 SpA
Modest Nature
- Giga Drain
- Sludge Bomb
- Earth Power
- Protect

Snorlax @ Lum Berry
Ability: Thick Fat
EVs: 32 HP / 2 Atk / 32 SpD
Careful Nature
- Body Slam
- High Horsepower
- Crunch
- Protect

Orthworm @ Rocky Helmet
Ability: Earth Eater
EVs: 32 HP / 32 Def / 2 SpD
Impish Nature
- Body Press
- Iron Head
- Shed Tail
- Protect`
    },
    {
      id: 'hybrid_9immune',
      recommendedMode: 'both',
      pureTypeGuaranteed: false,
      hasMega: false,
      badge: { ko: '9타입 무효 · 논메가 가능', ja: '9タイプ無効・非メガ可', en: '9 Immunities · No-Mega Ready' },
      title: {
        ko: '고종족값 · 9타입 무효 밸런스 코어',
        ja: '高種族値・9タイプ無効バランス型',
        en: 'High-BST 9-Immunity Hybrid Balance'
      },
      tagline: {
        ko: '고유 타입 11종, 9타입 무효(0×), 4배 약점 0, 공격 18/18 커버',
        ja: '11/12種タイプ・9タイプ無効・4倍弱点0・攻撃18/18完備',
        en: '11/12 distinct types · 9 type immunities · 0 quad-weak · 18/18 offense'
      },
      summary: {
        ko: '메가진화 없이도 돌아가는 밸런스 코어입니다. 노말·풀·전기·격투·독·땅·에스퍼·고스트·드래곤 9개 타입을 무효로 받아 공짜 교체를 자주 노릴 수 있습니다.',
        ja: 'メガ枠を使わずに組める高種族値ハイブリッド構築。無・草・電・闘・毒・地・超・霊・竜の計9タイプに無効を持ち、無償降臨を狙えます。',
        en: 'Works even without a Mega slot. Packs immunities to 9 types (Normal, Grass, Electric, Fighting, Poison, Ground, Psychic, Ghost, Dragon) for free switches.'
      },
      altNote: {
        ko: '메가 선택: 아머까오 대신 메가무장조(Skarmory @ Skarmorite)를 넣으면 상성 구조는 그대로 두고 메가 화력과 방어를 챙길 수 있습니다.',
        ja: 'メガ枠採用時: アーマーガアをメガエアームドに変更しても同じ相性構造で火力を補強できます。',
        en: 'Mega option: Swap Corviknight for Skarmory @ Skarmorite to add a Mega without altering the defensive graph.'
      },
      slotRoles: [
        { ko: '땅/악(위협): 전기·에스퍼 무효 + 바위·고스트·악 반감', ja: '地/悪(いかく): 電・超無効 + 岩・霊・悪半減', en: 'Ground/Dark (Intimidate): Electric/Psychic immune + Rock/Ghost/Dark resist' },
        { ko: '강철/드래곤(초식): 풀·독 2무효 + 9반감 (바위·물·전기·불꽃 등배)', ja: '鋼/竜(そうしょく): 草・毒2無効 + 9半減', en: 'Steel/Dragon (Sap Sipper): Grass/Poison immune + 9 resists' },
        { ko: '전기/불꽃(부유): 땅 무효 + 불꽃·전기·얼음·페어리·강철·비행 반감', ja: '電/炎(ふゆう): 地無効 + 炎・電・氷・妖・鋼・飛半減', en: 'Electric/Fire (Levitate): Ground immune + Fire/Ice/Fairy/Steel/Electric resist' },
        { ko: '물/페어리: 드래곤 무효 + 불꽃·물·얼음·격투·악 반감', ja: '水/妖: 竜無効 + 炎・水・氷・闘・悪半減', en: 'Water/Fairy: Dragon immune + 6 key resists' },
        { ko: '비행/강철: 땅·독 2무효 + 8반감 (약점 불꽃·전기 2개뿐)', ja: '飛/鋼: 地・毒2無効 + 8半減(弱点炎・電のみ)', en: 'Flying/Steel: Ground/Poison immune + 8 resists, 2 weaknesses' },
        { ko: '노말/고스트: 노말·격투·고스트 3무효, 약점 악 1개', ja: '無/霊: 無・闘・霊3無効 + 弱点悪1つのみ', en: 'Normal/Ghost: 3 immunities, weak only to Dark' }
      ],
      paste: `Krookodile @ Choice Scarf
Ability: Intimidate
EVs: 2 HP / 32 Atk / 32 Spe
Jolly Nature
- High Horsepower
- Knock Off
- Rock Slide
- Close Combat

Goodra-Hisui @ Leftovers
Ability: Sap Sipper
EVs: 32 HP / 32 SpA / 2 SpD
Modest Nature
- Flash Cannon
- Draco Meteor
- Flamethrower
- Thunderbolt

Rotom-Heat @ Sitrus Berry
Ability: Levitate
EVs: 32 HP / 2 SpA / 32 Spe
Timid Nature
- Overheat
- Thunderbolt
- Volt Switch
- Protect

Primarina @ Mystic Water
Ability: Liquid Voice
EVs: 32 HP / 32 SpA / 2 SpD
Modest Nature
- Hyper Voice
- Moonblast
- Ice Beam
- Protect

Corviknight @ Rocky Helmet
Ability: Mirror Armor
EVs: 32 HP / 32 Def / 2 SpD
Impish Nature
- Brave Bird
- Body Press
- Roost
- U-turn

Zoroark-Hisui @ Focus Sash
Ability: Illusion
EVs: 2 HP / 32 SpA / 32 Spe
Timid Nature
- Bitter Malice
- Hyper Voice
- Focus Blast
- U-turn`
    },
    {
      id: 'imm_12_pivot',
      recommendedMode: 'singles',
      pureTypeGuaranteed: false,
      hasMega: true,
      badge: { ko: '12슬롯 무효 · 0뎀 피벗', ja: '12枠無効・0ダメ受け', en: '12 Immunity Slots' },
      title: {
        ko: '12슬롯 무효 · 0뎀 피벗 코어',
        ja: '12枠無効・ノーダメージ交代コア',
        en: '12-Immunity Zero-Damage Pivot Core'
      },
      tagline: {
        ko: '7타입 무효 12칸, 총 약점 11개, 4배 약점 0개 (사이클 특화)',
        ja: '7タイプ計12無効判定・総弱点11・4倍弱点0 (サイクル戦特化)',
        en: '12 immunity slots across 7 types · 11 total weak · 0× 4×-weak'
      },
      summary: {
        ko: '노말(×2)·격투(×2)·독(×2)·땅(×2)·드래곤(×2)·에스퍼·고스트까지 무효가 12칸이라 구애 고정기나 일관된 공격을 끊고 공짜 교체를 계속 돌리기 좋습니다.',
        ja: '無×2・闘×2・毒×2・地×2・竜×2・超・霊の計12枠の無効判定で相手の一貫を切り、サイクルを回せます。',
        en: 'Stacks double immunities to Normal, Fighting, Poison, Ground, and Dragon alongside Psychic/Ghost to shut down choice-locked sweepers.'
      },
      altNote: {
        ko: '두드리짱 대신 클레피(짓궂은마음 벽 서포트)를 넣어도 상성 구조는 똑같습니다. 드래곤/페어리 자리는 메가파비코리만 맡을 수 있습니다.',
        ja: '補足: デカヌチャン↔クレッフィ(いたずらごころ壁)に差し替えても同一耐性を維持できます。',
        en: 'Tip: Tinkaton swaps cleanly with Prankster Klefki for dual screens without changing any defensive coverage.'
      },
      slotRoles: [
        { ko: '고스트/악: 노말·격투·에스퍼 3무효, 화상·속임수로 물리 견제', ja: '霊/悪: 無・闘・超3無効、鬼火・イカサマで物理受け', en: 'Ghost/Dark: 3 immunities + Foul Play / Burn support' },
        { ko: '드래곤/페어리: 드래곤 무효 + 불꽃·물·풀·전기·격투·악·벌레 7반감', ja: '竜/妖: 竜無効 + 炎・水・草・電・闘・悪・虫7半減', en: 'Dragon/Fairy: Dragon immune + 7 key resists' },
        { ko: '전기/물(부유): 땅 무효 + 볼트체인지 피벗 & 도깨비불', ja: '電/水(ふゆう): 地無効 + ボルチェン対面操作', en: 'Electric/Water (Levitate): Ground immune + Volt Switch pivot' },
        { ko: '페어리/강철: 드래곤·독 2무효 + 9반감 (바위·페어리·강철 차단)', ja: '妖/鋼: 竜・毒2無効 + 9半減', en: 'Fairy/Steel: 2 immunities + 9 resists + Fake Out support' },
        { ko: '노말/고스트: 노말·격투·고스트 3무효 (일루전 심리전)', ja: '無/霊: 無・闘・霊3無効(イリュージョン牽制)', en: 'Normal/Ghost: 3 immunities + Illusion pressure' },
        { ko: '강철(흙먹기): 땅·독 2무효 + 10반감 + 꼬리자르기 대타 인계', ja: '鋼(どしょく): 地・毒2無効 + 10半減 + しっぽきり', en: 'Steel (Earth Eater): Ground/Poison immune + Shed Tail pass' }
      ],
      paste: `Spiritomb @ Leftovers
Ability: Pressure
EVs: 32 HP / 32 Def / 2 SpD
Bold Nature
- Foul Play
- Shadow Sneak
- Will-O-Wisp
- Protect

Altaria @ Altarianite
Ability: Natural Cure
EVs: 2 HP / 32 SpA / 32 Spe
Modest Nature
- Hyper Voice
- Draco Meteor
- Flamethrower
- Protect

Rotom-Wash @ Sitrus Berry
Ability: Levitate
EVs: 32 HP / 20 Def / 14 SpD
Bold Nature
- Hydro Pump
- Volt Switch
- Will-O-Wisp
- Protect

Tinkaton @ Lum Berry
Ability: Mold Breaker
EVs: 32 HP / 32 Atk / 2 SpD
Adamant Nature
- Gigaton Hammer
- Play Rough
- Fake Out
- Knock Off

Zoroark-Hisui @ Focus Sash
Ability: Illusion
EVs: 2 HP / 32 SpA / 32 Spe
Timid Nature
- Bitter Malice
- Hyper Voice
- Flamethrower
- Shadow Sneak

Orthworm @ Rocky Helmet
Ability: Earth Eater
EVs: 32 HP / 32 Def / 2 SpD
Impish Nature
- Body Press
- Iron Head
- Shed Tail
- Protect`
    },
    {
      id: 'doubles_pick_zero',
      recommendedMode: 'doubles',
      pureTypeGuaranteed: false,
      hasMega: true,
      badge: { ko: '6C4 선출 병목 0%', ja: '6C4 選出穴 0%', en: '0% 6C4 Pick Risk' },
      title: {
        ko: '더블 4선출(6C4) 빈틈 0% 코어',
        ja: 'ダブル4選出(6C4)穴0%・全選出完結コア',
        en: '0% Doubles 4-Pick (6C4) Bottleneck Core'
      },
      tagline: {
        ko: '어떤 4마리를 뽑아도 15조합 모두 약점 빈틈 0%, 총 내성 52슬롯',
        ja: 'どの4体を選出しても15通り全てで弱点無防備0%・総耐性52枠',
        en: 'Zero uncovered weaknesses across all 15 possible 4-mon picks · 52 resists'
      },
      summary: {
        ko: '파티 내 약점마다 내성·무효 포켓몬을 3마리 이상 넣어둬서 더블 4선출 15가지 조합 어디서도 교체 구멍이 안 생깁니다 (싱글 6C3 병목도 최대 5%).',
        ja: '弱点ごとに耐性/無効役を3体以上確保し、4体選出の全15パターンで受け先欠落を0%にします(3選出でも最大5%)。',
        en: 'Guarantees ≥3 checks for every team weakness so none of the 15 Doubles 4-mon picks can ever lack a switch-in (tradeoff: two 4× weaknesses & BoltBeam watch).'
      },
      altNote: {
        ko: '주의: 삼삼드래(페어리 4×)와 글라이온(얼음 4×)의 4배 약점 2곳, 얼음+전기 동시 압박이 있으니 선출할 때 내성 포켓몬을 꼭 같이 챙기세요.',
        ja: '注意点: サザンドラ(妖4倍)・グライオン(氷4倍)の4倍弱点と氷+電同時範囲に注意して回してください。',
        en: 'Tradeoff: Watch Hydreigon (4× Fairy), Gliscor (4× Ice), and BoltBeam combinations despite redundant individual resists.'
      },
      slotRoles: [
        { ko: '악/드래곤(부유): 에스퍼·땅 2무효 + 불꽃·물·풀·전기·고스트·악 6반감', ja: '悪/竜(ふゆう): 超・地2無効 + 炎・水・草・電・霊・悪6半減', en: 'Dark/Dragon (Levitate): 2 immunities + 6 key resists' },
        { ko: '드래곤/페어리: 드래곤 무효 + 불꽃·물·풀·전기·격투·악·벌레 7반감', ja: '竜/妖: 竜無効 + 炎・水・草・電・闘・悪・虫7半減', en: 'Dragon/Fairy: Dragon immune + 7 key resists' },
        { ko: '땅/비행: 전기·땅 2무효 + 격투·독·벌레 반감 + 방어/유턴 루프', ja: '地/飛: 電・地2無効 + 闘・毒・虫半減', en: 'Ground/Flying: Electric/Ground immune + U-turn/Protect' },
        { ko: '독/물: 8반감(격투·불꽃·물·얼음·독·벌레·페어리·강철) + 재생력', ja: '毒/水: 8半減 + さいせいりょくで無限受け', en: 'Poison/Water: 8 key resists (incl. Fighting/Fairy/Ice) + Regenerator' },
        { ko: '강철(흙먹기): 땅·독 2무효 + 10반감(얼음·페어리·바위·드래곤 등)', ja: '鋼(どしょく): 地・毒2無効 + 10半減', en: 'Steel (Earth Eater): Ground/Poison immune + 10 resists' },
        { ko: '물/강철: 독 무효 + 10반감(얼음·강철 0.25×, 물·바위·페어리·비행 등)', ja: '水/鋼: 毒無効 + 10半減(氷/鋼0.25倍)', en: 'Water/Steel: Poison immune + 0.25× Ice/Steel + 10 resists' }
      ],
      paste: `Hydreigon @ Life Orb
Ability: Levitate
EVs: 2 HP / 32 SpA / 32 Spe
Timid Nature
- Draco Meteor
- Dark Pulse
- Flamethrower
- Flash Cannon

Altaria @ Altarianite
Ability: Natural Cure
EVs: 2 HP / 32 SpA / 32 Spe
Modest Nature
- Hyper Voice
- Draco Meteor
- Flamethrower
- Protect

Gliscor @ Sitrus Berry
Ability: Poison Heal
EVs: 32 HP / 32 Def / 2 Spe
Impish Nature
- Earthquake
- Knock Off
- Protect
- U-turn

Toxapex @ Leftovers
Ability: Regenerator
EVs: 32 HP / 17 Def / 17 SpD
Bold Nature
- Liquidation
- Toxic
- Haze
- Recover

Orthworm @ Rocky Helmet
Ability: Earth Eater
EVs: 32 HP / 32 Def / 2 SpD
Impish Nature
- Body Press
- Iron Head
- Shed Tail
- Protect

Empoleon @ Wacan Berry
Ability: Competitive
EVs: 32 HP / 32 SpA / 2 SpD
Modest Nature
- Hydro Pump
- Flash Cannon
- Ice Beam
- Protect`
    }
  ];

  const CORE_EVAL_CACHE = new Map();

  function analyzeDefensiveSwitchReadiness(resolvedSlots) {
    const active = (resolvedSlots || []).filter(s => s && !s.empty);
    const unresistedTypes = [];
    const soleAnchorWeakTypes = [];
    const netNegativeTypes = [];
    const unprotectedQuads = [];

    for (const atkType of ALL_TYPES) {
      let weakCount = 0;
      const weakSlots = [];
      const safeSlots = [];
      const quadSlots = [];
      let immuneCount = 0;

      for (const s of active) {
        const d = s.defense && s.defense[atkType];
        const m = d ? d.mult : 1;
        if (m >= 1.5) {
          weakCount++;
          weakSlots.push({ slot: s, mult: m });
          if (m >= 3) quadSlots.push(s);
        } else if (m < 1) {
          safeSlots.push({ slot: s, mult: m });
          if (m === 0) immuneCount++;
        }
      }

      if (safeSlots.length === 0) {
        unresistedTypes.push({ type: atkType, weakCount, weakSlots });
      }
      if (weakCount > 0 && safeSlots.length === 1) {
        soleAnchorWeakTypes.push({
          type: atkType,
          weakCount,
          weakSlots,
          soleResister: safeSlots[0].slot,
          soleMult: safeSlots[0].mult
        });
      }
      if (weakCount > safeSlots.length) {
        netNegativeTypes.push({ type: atkType, weakCount, safeCount: safeSlots.length });
      }
      if (quadSlots.length > 0 && immuneCount === 0 && safeSlots.length < 2) {
        unprotectedQuads.push({ type: atkType, quadSlots, safeCount: safeSlots.length });
      }
    }

    // Also inspect per-slot worst switches (when slot A is weak to T, are there >= 2 OTHER switch-ins?)
    const tightSwitches = [];
    for (const s of active) {
      for (const atkType of ALL_TYPES) {
        const d = s.defense && s.defense[atkType];
        if (!d || d.mult < 1.5) continue;
        const others = active.filter(o => o !== s && o.defense[atkType].mult < 1);
        if (others.length <= 1) {
          tightSwitches.push({
            slot: s,
            type: atkType,
            mult: d.mult,
            switchCount: others.length,
            switchIns: others
          });
        }
      }
    }

    const isComplete =
      active.length >= 6 &&
      unresistedTypes.length === 0 &&
      soleAnchorWeakTypes.length === 0 &&
      netNegativeTypes.length === 0 &&
      unprotectedQuads.length === 0;

    return {
      activeCount: active.length,
      unresistedTypes,
      soleAnchorWeakTypes,
      netNegativeTypes,
      unprotectedQuads,
      tightSwitches,
      isComplete
    };
  }

  function evaluateDefensiveSwitchCore(coreDef, currentResolvedSlots = [], opts = {}) {
    if (!coreDef) return null;
    const battleMode = normalizeBattleMode(opts.battleMode);
    const db = getCachedDb();
    const cacheKey = `${coreDef.id}:${battleMode}:${db ? 1 : 0}`;
    let baseEval = CORE_EVAL_CACHE.get(cacheKey);

    if (!baseEval) {
      const parsed = typeof root.parseShowdownPaste === 'function'
        ? root.parseShowdownPaste(coreDef.paste, true, { skipEvConversion: true })
        : { party: [] };
      const dbl = analyzeParty(parsed.party, {
        battleMode: 'doubles',
        includeModifiers: true,
        skipMetaThreats: true,
        db
      });
      const sgl = analyzeParty(parsed.party, {
        battleMode: 'singles',
        includeModifiers: true,
        skipMetaThreats: true,
        db
      });
      const active = dbl.resolvedSlots.filter(s => s && !s.empty);

      const unresisted = dbl.defense.rows.filter(r => r.safeCount === 0).length;
      const soleAnchor = dbl.defense.rows.filter(r => r.weakCount > 0 && r.safeCount === 1).length;
      const netNegative = dbl.defense.rows.filter(r => r.weakCount > r.safeCount).length;
      const totalWeak = dbl.defense.rows.reduce((a, r) => a + r.weakCount, 0);
      const totalSafe = dbl.defense.rows.reduce((a, r) => a + r.safeCount, 0);
      const immuneSlotCount = dbl.defense.rows.reduce((a, r) => a + r.immuneCount, 0);
      const immuneTypeCount = dbl.defense.rows.filter(r => r.immuneCount >= 1).length;
      const quadCount = active.reduce((acc, s) => acc + ALL_TYPES.filter(tp => s.defense[tp].mult >= 3).length, 0);
      const uniqueTypeCount = new Set(active.flatMap(s => (s.activeSp && s.activeSp.types) || [])).size;
      const dblRiskMax = (dbl.pickBottlenecks && dbl.pickBottlenecks.riskDefTypes && dbl.pickBottlenecks.riskDefTypes.length)
        ? Math.max(...dbl.pickBottlenecks.riskDefTypes.map(r => r.rate))
        : 0;
      const sglRiskMax = (sgl.pickBottlenecks && sgl.pickBottlenecks.riskDefTypes && sgl.pickBottlenecks.riskDefTypes.length)
        ? Math.max(...sgl.pickBottlenecks.riskDefTypes.map(r => r.rate))
        : 0;
      const comboAlertCount = (dbl.comboCoverage || []).filter(c => c.status !== 'ok').length;

      const slotSwitchMap = active.map(s => {
        const weakSwitches = [];
        for (const tp of ALL_TYPES) {
          const m = s.defense[tp].mult;
          if (m < 1.5) continue;
          const safePartners = active
            .filter(o => o !== s && o.defense[tp].mult < 1)
            .sort((a, b) => a.defense[tp].mult - b.defense[tp].mult)
            .map(o => ({ slot: o, mult: o.defense[tp].mult, modifier: o.defense[tp].modifier }));
          weakSwitches.push({ type: tp, mult: m, safePartners });
        }
        const immunities = ALL_TYPES.filter(tp => s.defense[tp].mult === 0);
        return { slot: s, weakSwitches, immunities };
      });

      baseEval = {
        active,
        defense: dbl.defense,
        offenseCovered: dbl.offense.coveredCount,
        unresisted,
        soleAnchor,
        netNegative,
        totalWeak,
        totalSafe,
        immuneSlotCount,
        immuneTypeCount,
        quadCount,
        uniqueTypeCount,
        dblRiskMax,
        sglRiskMax,
        comboAlertCount,
        slotSwitchMap
      };
      if (CORE_EVAL_CACHE.size >= 64) {
        const oldestKey = CORE_EVAL_CACHE.keys().next().value;
        if (oldestKey !== undefined) CORE_EVAL_CACHE.delete(oldestKey);
      }
      CORE_EVAL_CACHE.set(cacheKey, baseEval);
    }

    const curActive = (currentResolvedSlots || []).filter(s => s && !s.empty);
    const curNums = new Set(curActive.map(s => s.activeSp && s.activeSp.num).filter(Boolean));
    const curSigs = new Set(curActive.map(s => ((s.activeSp && s.activeSp.types) || []).slice().sort().join('/')));

    let exactSpeciesMatches = 0;
    let typeSignatureMatches = 0;
    const slotMatchFlags = baseEval.active.map(s => {
      const exactMatch = Boolean(s.activeSp && curNums.has(s.activeSp.num));
      const sig = ((s.activeSp && s.activeSp.types) || []).slice().sort().join('/');
      const typeMatch = curSigs.has(sig);
      if (exactMatch) exactSpeciesMatches++;
      if (typeMatch) typeSignatureMatches++;
      return { exactMatch, typeMatch };
    });

    return {
      core: coreDef,
      ...baseEval,
      exactSpeciesMatches,
      typeSignatureMatches,
      slotMatchFlags
    };
  }

  root.DoublesAnalyzer = {
    ALL_TYPES,
    TYPE_CHART,
    COMMON_SPREAD_TYPES,
    MUTUAL_SE_TYPES,
    COMBO_THREAT_CHECKS,
    KEY_DUAL_CHECKS,
    KEY_DUAL_CHECKS_DOUBLES,
    KEY_DUAL_CHECKS_SINGLES,
    ROLE_SETS,
    SEED_TERRAIN_MAP,
    getActiveSeedBoost,
    detectPartyCommanderInfo,
    isCommanderSingleTargetSpread,
    isMegaForme,
    spAdvExact16Rolls,
    evalAttackerMoveDamageVsTarget,
    evalThreatMoveVsDefender,
    synthesizeRankedMoveAttack,
    META_THREAT_PRESETS,
    DEFENSIVE_SWITCH_CORES,
    normalizeBattleMode,
    ensureChampionsDb,
    setDbForTest,
    getCachedDb,
    ensureSimMetaStats,
    setSimMetaStatsForTest,
    getCachedSimMetaStats,
    isSimStatsActiveForMode,
    getSimSpeciesStat,
    getSimMetaThreatsPreset,
    getSimMetaStatus,
    ensureLiveRankedMeta,
    setLiveRankedMetaForTest,
    getCachedLiveRankedMeta,
    isLiveRankedActiveForMode,
    getLiveRankedMetaStatus,
    getRankedSpreadForSpecies,
    getRankedHeldItemsForSpecies,
    getRankedPartnersForSpecies,
    getRankedProfileForSpecies,
    scoreToRiskTier,
    computeRankedMetaRisk,
    computePartyThreatRisk,
    getMetaThreatsPreset,
    analyzeSimPartyInsights,
    getTypeEffectiveness,
    resolveMoveEffectiveType,
    isSkinBoostedMove,
    NORMAL_SKIN_ABILITIES,
    getMoveEffectiveness,
    calcDefenseProfile,
    calcThreatLv50Speed,
    resolvePartySlots,
    findMissingSeedTerrains,
    analyzeTeamDefense,
    analyzeComboCoverage,
    analyzeTeamOffense,
    analyzeTeamRoles,
    analyzeDoublesRoles,
    analyzePairSynergy,
    analyzeLeadPairs,
    analyzePickBottlenecks,
    analyzePartyStatsProfile,
    calcSlotBulkMetrics,
    isSlotBulky,
    analyzeSpeedFieldDefense,
    analyzePartyArchetype,
    analyzeBuildAudits,
    analyzeDefensiveSwitchReadiness,
    evaluateDefensiveSwitchCore,
    getEffectiveMoveAccuracy,
    searchSwapCandidates,
    buildCandidateSlotTemplate,
    compareSwapDiff,
    evaluateMetaThreats,
    findUncoveredChampionsThreats,
    analyzeChampionsRules,
    analyzeParty,
    analyzePartySpAndNature,
    recommendForEmptySlots,
    isChampionsSpecies,
    getSpeciesLearnset
  };
})(typeof window !== 'undefined' ? window : globalThis);
