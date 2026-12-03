// Domain Constants, Showdown Paste Parser, and Champions Lv.50 Stat Calculator

const SAMPLE_PASTES = {
  1: `Torkoal (F) @ Charcoal
Ability: Drought
EVs: 17 HP / 32 SpA / 17 SpD
Quiet Nature
- Weather Ball
- Earth Power
- Protect
- Eruption

Farigiraf (M) @ Mental Herb
Ability: Armor Tail
EVs: 23 HP / 1 Def / 32 SpA / 10 SpD
Relaxed Nature
- Hyper Voice
- Helping Hand
- Trick Room
- Expanding Force

Maushold-Four @ Rocky Helmet
Ability: Friend Guard
EVs: 19 HP / 10 Def / 5 SpD / 32 Spe
Timid Nature
- After You
- Protect
- Feint
- Follow Me

Gardevoir (F) @ Gardevoirite
Ability: Telepathy
EVs: 19 HP / 15 Def / 32 SpA
Quiet Nature
- Psyshock
- Trick Room
- Protect
- Hyper Voice

Overqwil (M) @ Black Glasses
Ability: Intimidate
EVs: 19 HP / 32 Atk / 15 SpD
Brave Nature
- Poison Jab
- Throat Chop
- Taunt
- Protect

Pelipper (M) @ Mystic Water
Ability: Drizzle
EVs: 24 HP / 32 SpA / 10 SpD
Quiet Nature
- Hurricane
- Weather Ball
- Wide Guard
- Muddy Water`,

  2: `Clefable (M) @ Rocky Helmet
Ability: Magic Guard
EVs: 32 HP / 17 Def / 17 SpD
Relaxed Nature
- Helping Hand
- Dazzling Gleam
- Protect
- Follow Me

Indeedee-F @ Colbur Berry
Ability: Psychic Surge
EVs: 32 HP / 32 Def / 2 SpA
Relaxed Nature
- Helping Hand
- Psychic
- Follow Me
- Trick Room

Sneasler (M) @ Psychic Seed
Ability: Unburden
EVs: 2 HP / 32 Atk / 32 Spe
Jolly Nature
- Dire Claw
- Rock Slide
- Protect
- Close Combat

Charizard (M) @ Charizardite Y
Ability: Blaze
EVs: 2 HP / 32 SpA / 32 Spe
Modest Nature
- Weather Ball
- Solar Beam
- Heat Wave
- Protect

Garchomp (F) @ Choice Scarf
Ability: Rough Skin
EVs: 9 HP / 32 Atk / 10 Def / 15 Spe
Jolly Nature
- Earthquake
- Stomping Tantrum
- Rock Slide
- Dragon Claw

Gholdengo @ Life Orb
Ability: Good as Gold
EVs: 32 HP / 32 SpA / 2 SpD
Quiet Nature
- Make It Rain
- Nasty Plot
- Protect
- Shadow Ball`,

  3: `Gardevoir (M) @ Life Orb
Ability: Telepathy
EVs: 19 HP / 15 Def / 32 SpA
Modest Nature
- Moonblast
- Expanding Force
- Psychic
- Protect

Indeedee-F @ Rocky Helmet
Ability: Psychic Surge
EVs: 32 HP / 32 Def / 2 SpA
Relaxed Nature
- Helping Hand
- Psychic
- Follow Me
- Protect

Sneasler (M) @ Psychic Seed
Ability: Unburden
EVs: 2 HP / 32 Atk / 32 Spe
Jolly Nature
- Dire Claw
- Rock Slide
- Protect
- Close Combat

Charizard (M) @ Charizardite Y
Ability: Blaze
EVs: 2 HP / 32 SpA / 32 Spe
Modest Nature
- Weather Ball
- Solar Beam
- Heat Wave
- Protect

Garchomp (F) @ Choice Scarf
Ability: Rough Skin
EVs: 9 HP / 32 Atk / 10 Def / 15 Spe
Jolly Nature
- Earthquake
- Stomping Tantrum
- Rock Slide
- Dragon Claw

Milotic (M) @ Mystic Water
Ability: Competitive
EVs: 31 HP / 3 Def / 32 SpA
Quiet Nature
- Muddy Water
- Ice Beam
- Protect
- Scald`,

  4: `Garchomp (M) @ Garchompite Z
Ability: Rough Skin
EVs: 2 HP / 32 SpA / 32 Spe
Timid Nature
- Draco Meteor
- Earth Power
- Flamethrower
- Protect

Golisopod (M) @ Golisopite
Ability: Emergency Exit
EVs: 32 HP / 32 Atk / 2 SpD
Adamant Nature
- First Impression
- Liquidation
- Leech Life
- Aqua Jet

Lucario (M) @ Lucarionite Z
Ability: Inner Focus
EVs: 2 HP / 32 SpA / 32 Spe
Timid Nature
- Aura Sphere
- Flash Cannon
- Vacuum Wave
- Nasty Plot

Baxcalibur (F) @ Baxcalibrite
Ability: Thermal Exchange
EVs: 18 HP / 32 Atk / 16 Spe
Adamant Nature
- Glaive Rush
- Icicle Crash
- Ice Shard
- Protect

Rillaboom (M) @ Assault Vest
Ability: Grassy Surge
EVs: 32 HP / 20 Atk / 14 SpD
Adamant Nature
- Fake Out
- Grassy Glide
- Wood Hammer
- U-turn

Incineroar (M) @ Sitrus Berry
Ability: Intimidate
EVs: 32 HP / 18 Def / 16 SpD
Careful Nature
- Fake Out
- Flare Blitz
- Parting Shot
- Knock Off`,

  5: `Dragapult (M) @ Focus Sash
Ability: Infiltrator
EVs: 2 HP / 32 Atk / 32 Spe
Jolly Nature
- Dragon Darts
- Phantom Force
- U-turn
- Will-O-Wisp

Scizor (M) @ Scizorite
Ability: Technician
EVs: 32 HP / 32 Atk / 2 SpD
Adamant Nature
- Bullet Punch
- U-turn
- Swords Dance
- Close Combat

Rotom-Wash @ Sitrus Berry
Ability: Levitate
EVs: 32 HP / 32 Def / 2 SpA
Bold Nature
- Hydro Pump
- Volt Switch
- Will-O-Wisp
- Pain Split

Mimikyu (F) @ Life Orb
Ability: Disguise
EVs: 2 HP / 32 Atk / 32 Spe
Jolly Nature
- Play Rough
- Shadow Claw
- Shadow Sneak
- Swords Dance

Dragonite (M) @ Lum Berry
Ability: Multiscale
EVs: 2 HP / 32 Atk / 32 Spe
Adamant Nature
- Extreme Speed
- Outrage
- Earthquake
- Dragon Dance

Garchomp (M) @ Choice Scarf
Ability: Rough Skin
EVs: 2 HP / 32 Atk / 32 Spe
Jolly Nature
- Earthquake
- Outrage
- Rock Slide
- Stealth Rock`,

  6: `Glimmora (F) @ Focus Sash
Ability: Toxic Debris
EVs: 2 HP / 32 SpA / 32 Spe
Timid Nature
- Stealth Rock
- Mortal Spin
- Sludge Wave
- Earth Power

Corviknight (M) @ Rocky Helmet
Ability: Mirror Armor
EVs: 32 HP / 32 Def / 2 SpD
Impish Nature
- Brave Bird
- Body Press
- Roost
- Defog

Hippowdon (M) @ Leftovers
Ability: Sand Stream
EVs: 32 HP / 32 Def / 2 SpD
Impish Nature
- Earthquake
- Slack Off
- Stealth Rock
- Yawn

Gholdengo @ Choice Scarf
Ability: Good as Gold
EVs: 2 HP / 32 SpA / 32 Spe
Timid Nature
- Make It Rain
- Shadow Ball
- Nasty Plot
- Trick

Volcarona (F) @ Sitrus Berry
Ability: Flame Body
EVs: 2 HP / 32 SpA / 32 Spe
Timid Nature
- Quiver Dance
- Fiery Dance
- Bug Buzz
- Giga Drain

Kingambit (M) @ Lum Berry
Ability: Supreme Overlord
EVs: 32 HP / 32 Atk / 2 SpD
Adamant Nature
- Kowtow Cleave
- Sucker Punch
- Iron Head
- Swords Dance`
};

const SAMPLE_META = {
  1: { battleMode: 'doubles', title: '날씨 탈환 + 당신먼저 + 하드룸', subtitle: '파티 1 · 더블 배틀' },
  2: { battleMode: 'doubles', title: '사이코필드 & 메가리자몽Y', subtitle: '파티 2 · 더블 배틀' },
  3: { battleMode: 'doubles', title: '날따름 중심 스탠다드', subtitle: '파티 3 · 더블 배틀' },
  4: { battleMode: 'doubles', title: '신규 Z-메가진화 엔트리', subtitle: '샘플 파티 · 더블 배틀' },
  5: { battleMode: 'singles', title: '대면 스탠다드 & 메가핫삼', subtitle: '샘플 파티 · 싱글 배틀' },
  6: { battleMode: 'singles', title: '기점 · 사이클 & 랭크업 구축', subtitle: '샘플 파티 · 싱글 배틀' }
};

const TYPE_INFO = {
  Normal:   { ko: '노말',   ja: 'ノーマル',   en: 'Normal',   color: '#78828D' },
  Fire:     { ko: '불꽃',   ja: 'ほのお',     en: 'Fire',     color: '#EA581C' },
  Water:    { ko: '물',     ja: 'みず',       en: 'Water',    color: '#2680E0' },
  Grass:    { ko: '풀',     ja: 'くさ',       en: 'Grass',    color: '#349B42' },
  Electric: { ko: '전기',   ja: 'でんき',     en: 'Electric', color: '#E0B300' },
  Ice:      { ko: '얼음',   ja: 'こおり',     en: 'Ice',      color: '#1FA198' },
  Fighting: { ko: '격투',   ja: 'かくとう',   en: 'Fighting', color: '#D12B3B' },
  Poison:   { ko: '독',     ja: 'どく',       en: 'Poison',   color: '#9344C2' },
  Ground:   { ko: '땅',     ja: 'じめん',     en: 'Ground',   color: '#BD6C28' },
  Flying:   { ko: '비행',   ja: 'ひこう',     en: 'Flying',   color: '#6282D4' },
  Psychic:  { ko: '에스퍼', ja: 'エスパー',   en: 'Psychic',  color: '#E6427C' },
  Bug:      { ko: '벌레',   ja: 'むし',       en: 'Bug',      color: '#749E18' },
  Rock:     { ko: '바위',   ja: 'いわ',       en: 'Rock',     color: '#9A8752' },
  Ghost:    { ko: '고스트', ja: 'ゴースト',   en: 'Ghost',    color: '#6852B3' },
  Dragon:   { ko: '드래곤', ja: 'ドラゴン',   en: 'Dragon',   color: '#315AD4' },
  Dark:     { ko: '악',     ja: 'あく',       en: 'Dark',     color: '#594F68' },
  Steel:    { ko: '강철',   ja: 'はがね',     en: 'Steel',    color: '#4B8BA3' },
  Fairy:    { ko: '페어리', ja: 'フェアリー', en: 'Fairy',    color: '#D652B8' }
};

const STAT_KEYS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
const STAT_LABELS = {
  hp:  { ko: 'HP',     ja: 'HP',       short: 'H', en: 'HP' },
  atk: { ko: '공격',   ja: 'こうげき', short: 'A', en: 'Atk' },
  def: { ko: '방어',   ja: 'ぼうぎょ', short: 'B', en: 'Def' },
  spa: { ko: '특공',   ja: 'とくこう', short: 'C', en: 'SpA' },
  spd: { ko: '특방',   ja: 'とくぼう', short: 'D', en: 'SpD' },
  spe: { ko: '스피드', ja: 'すばやさ', short: 'S', en: 'Spe' }
};

const NATURES = {
  Adamant: { ko: '고집',       ja: 'いじっぱり', en: 'Adamant', plus: 'atk', minus: 'spa' },
  Brave:   { ko: '용감',       ja: 'ゆうかん',   en: 'Brave',   plus: 'atk', minus: 'spe' },
  Lonely:  { ko: '외로움',     ja: 'さみしがり', en: 'Lonely',  plus: 'atk', minus: 'def' },
  Naughty: { ko: '개구쟁이',   ja: 'やんちゃ',   en: 'Naughty', plus: 'atk', minus: 'spd' },
  Bold:    { ko: '대담',       ja: 'ずぶとい',   en: 'Bold',    plus: 'def', minus: 'atk' },
  Relaxed: { ko: '무사태평',   ja: 'のんき',     en: 'Relaxed', plus: 'def', minus: 'spe' },
  Impish:  { ko: '장난꾸러기', ja: 'わんぱく',   en: 'Impish',  plus: 'def', minus: 'spa' },
  Lax:     { ko: '촐랑',       ja: 'のうてんき', en: 'Lax',     plus: 'def', minus: 'spd' },
  Modest:  { ko: '조심',       ja: 'ひかえめ',   en: 'Modest',  plus: 'spa', minus: 'atk' },
  Quiet:   { ko: '냉정',       ja: 'れいせい',   en: 'Quiet',   plus: 'spa', minus: 'spe' },
  Mild:    { ko: '의젓',       ja: 'おっとり',   en: 'Mild',    plus: 'spa', minus: 'def' },
  Rash:    { ko: '덜렁',       ja: 'うっかりや', en: 'Rash',    plus: 'spa', minus: 'spd' },
  Calm:    { ko: '차분',       ja: 'おだやか',   en: 'Calm',    plus: 'spd', minus: 'atk' },
  Sassy:   { ko: '건방',       ja: 'なまいき',   en: 'Sassy',   plus: 'spd', minus: 'spe' },
  Careful: { ko: '신중',       ja: 'しんちょう', en: 'Careful', plus: 'spd', minus: 'spa' },
  Gentle:  { ko: '얌전',       ja: 'おとなしい', en: 'Gentle',  plus: 'spd', minus: 'def' },
  Timid:   { ko: '겁쟁이',     ja: 'おくびょう', en: 'Timid',   plus: 'spe', minus: 'atk' },
  Jolly:   { ko: '명랑',       ja: 'ようき',     en: 'Jolly',   plus: 'spe', minus: 'spa' },
  Hasty:   { ko: '성급',       ja: 'せっかち',   en: 'Hasty',   plus: 'spe', minus: 'def' },
  Naive:   { ko: '천진난만',   ja: 'むじゃき',   en: 'Naive',   plus: 'spe', minus: 'spd' },
  Hardy:   { ko: '노력',       ja: 'がんばりや', en: 'Hardy',   plus: null,  minus: null },
  Docile:  { ko: '온순',       ja: 'すなお',     en: 'Docile',  plus: null,  minus: null },
  Serious: { ko: '성실',       ja: 'まじめ',     en: 'Serious', plus: null,  minus: null },
  Bashful: { ko: '수줍음',     ja: 'てれや',     en: 'Bashful', plus: null,  minus: null },
  Quirky:  { ko: '변덕',       ja: 'きまぐれ',   en: 'Quirky',  plus: null,  minus: null }
};
if (typeof window !== 'undefined') window.NATURES = NATURES;

const D = window.POKEMON_DATA || { dex: {}, moves: {}, items: {}, abilities: {} };
const LOOKUP = { dex: {}, items: {}, moves: {}, abilities: {}, natures: {} };

function toKey(s) {
  return String(s || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^a-z0-9가-힣\u3040-\u309f\u30a0-\u30ff\u4e00-\u9faf♀♂]/g, '');
}
function toEnKey(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }

(function buildLookups() {
  for (const [k, v] of Object.entries(D.dex)) {
    if (v.base && D.dex[v.base]) {
      const base = D.dex[v.base];
      if (!v.bs && base.bs) v.bs = base.bs;
      if ((!v.types || !v.types.length) && base.types) v.types = base.types;
      if ((!v.ab || !v.ab.length) && base.ab) v.ab = base.ab;
      if (!v.num && base.num) v.num = base.num;
      if (!v.gender && base.gender) v.gender = base.gender;
    }
    LOOKUP.dex[k] = k;
    LOOKUP.dex[toEnKey(v.name)] = k;
    LOOKUP.dex[toKey(v.ko)] = k;
    if (v.ja) LOOKUP.dex[toKey(v.ja)] = k;
    const baseKo = toKey(v.ko.replace(/\([^)]+\)/g, ''));
    if (!LOOKUP.dex[baseKo]) LOOKUP.dex[baseKo] = k;
    if (v.ja) {
      const baseJa = toKey(v.ja.replace(/\([^)]+\)/g, ''));
      if (!LOOKUP.dex[baseJa]) LOOKUP.dex[baseJa] = k;
    }
    // Register explicit Male (-M / ♂) aliases for dimorphic male base forms (e.g. Basculegion, Indeedee, Meowstic, Oinkologne)
    if (v.gender === 'M' && D.dex[`${k}f`]) {
      LOOKUP.dex[`${k}m`] = k;
      LOOKUP.dex[toEnKey(`${v.name}-M`)] = k;
      LOOKUP.dex[toKey(`${v.ko}(♂)`)] = k;
      if (v.ja) LOOKUP.dex[toKey(`${v.ja}(♂)`)] = k;
    }
  }
  for (const [k, v] of Object.entries(D.items)) {
    LOOKUP.items[k] = k;
    LOOKUP.items[toEnKey(v.name)] = k;
    LOOKUP.items[toKey(v.ko)] = k;
    if (v.ja) LOOKUP.items[toKey(v.ja)] = k;
  }
  for (const [k, v] of Object.entries(D.moves)) {
    LOOKUP.moves[k] = k;
    LOOKUP.moves[toEnKey(v.name)] = k;
    LOOKUP.moves[toKey(v.ko)] = k;
    if (v.ja) LOOKUP.moves[toKey(v.ja)] = k;
  }
  const LEGACY_KO_MOVE_ALIASES = {
    '깨뜨리다': 'brickbreak',
    '얼다바람': 'icywind',
    '속이다': 'fakeout',
    '탐내다': 'covet',
    '두번치기': 'doublekick',
    '머드숏': 'mudshot',
    '메탈크로우': 'metalclaw',
    '섀도크루': 'shadowclaw',
    '락블레스트': 'rockblast',
    '뒀다쓰기': 'lastresort',
    '라스트버지': 'lusterpurge',
    '기관총': 'bulletseed',
    '뛰어오르다': 'bounce',
    '벌레먹음': 'bugbite',
    '메지컬리프': 'magicalleaf',
    '블러스트번': 'blastburn',
    '가로챔': 'snatch',
    '멀리짖음': 'howl',
    '태만함': 'slackoff',
    '배껴그리기': 'doodle',
    '엑셀브레이크': 'collisioncourse',
    '퍼스트가드': 'quickguard'
  };
  for (const [aliasKo, targetId] of Object.entries(LEGACY_KO_MOVE_ALIASES)) {
    const key = toKey(aliasKo);
    if (D.moves[targetId] && !LOOKUP.moves[key]) LOOKUP.moves[key] = targetId;
  }
  for (const [k, v] of Object.entries(D.abilities)) {
    LOOKUP.abilities[k] = k;
    LOOKUP.abilities[toEnKey(v.name)] = k;
    LOOKUP.abilities[toKey(v.ko)] = k;
    if (v.ja) LOOKUP.abilities[toKey(v.ja)] = k;
  }
  for (const [k, v] of Object.entries(NATURES)) {
    LOOKUP.natures[toEnKey(k)] = k;
    LOOKUP.natures[toKey(v.ko)] = k;
    if (v.ja) LOOKUP.natures[toKey(v.ja)] = k;
  }
})();

function resolveMegaSpecies(spEntry, itemEntry) {
  if (!spEntry || !itemEntry || !itemEntry.mega) return null;
  const direct = itemEntry.mega[spEntry.name];
  if (direct && D.dex[toEnKey(direct)]) return D.dex[toEnKey(direct)];
  for (const [userSp, megaName] of Object.entries(itemEntry.mega)) {
    if (toEnKey(userSp) === spEntry.id || toEnKey(userSp).startsWith(spEntry.id)) {
      return D.dex[toEnKey(megaName)] || null;
    }
  }
  return null;
}

/**
 * Resolve displayed base/mega species and ability for a party slot.
 * Handles both `Gengar @ Gengarite` and directly pasted `Gengar-Mega @ Gengarite`.
 */
function resolveSlotDisplay(slot) {
  const spEntry = (slot && slot.speciesId && D.dex[slot.speciesId]) || D.dex.pikachu;
  const itemEntry = (slot && slot.itemId) ? (D.items[slot.itemId] || null) : null;
  const showMega = !slot || slot.showMega !== false;
  const isMegaSpecies = Boolean(spEntry && spEntry.forme && /(?:^|-)Mega(?:\b|[XYZ])/i.test(spEntry.forme));
  const parentBase = (isMegaSpecies && spEntry.base && D.dex[spEntry.base]) ? D.dex[spEntry.base] : null;

  let baseSp = spEntry;
  let megaSp = resolveMegaSpecies(spEntry, itemEntry);

  if (isMegaSpecies && !megaSp && parentBase && itemEntry) {
    const matchedMega = resolveMegaSpecies(parentBase, itemEntry);
    if (matchedMega && matchedMega.id === spEntry.id) {
      baseSp = parentBase;
      megaSp = spEntry;
    }
  }

  const isDisplayingMega = megaSp ? showMega : isMegaSpecies;
  const activeSp = (megaSp && showMega) ? megaSp : (megaSp ? baseSp : spEntry);

  const abilId = slot ? slot.abilityId : '';
  const baseAbil = D.abilities[abilId] || { name: abilId || '-', ko: abilId || '-', ja: abilId || '-' };
  let shownAbil = baseAbil;

  if (isDisplayingMega && activeSp.ab && activeSp.ab.length) {
    const matchesMegaPool = activeSp.ab.some(a => toEnKey(a) === abilId);
    if (!matchesMegaPool) {
      const megaAbilRaw = activeSp.ab[0];
      shownAbil = D.abilities[toEnKey(megaAbilRaw)] || { name: megaAbilRaw, ko: megaAbilRaw, ja: megaAbilRaw };
    }
  }

  return { baseSp, itemEntry, megaSp, activeSp, baseAbil, shownAbil };
}

function findDedicatedMegaStones(spEntry) {
  if (!spEntry) return [];
  const targetId = spEntry.base || spEntry.id;
  const out = [];
  for (const it of Object.values(D.items)) {
    if (!it.mega) continue;
    for (const k of Object.keys(it.mega)) {
      const kId = toEnKey(k);
      if (kId === spEntry.id || kId === targetId || kId.startsWith(targetId)) {
        out.push(it);
        break;
      }
    }
  }
  return out;
}

function calcChampionsStats(baseStats, sp, natureName, speciesId) {
  const nat = NATURES[natureName] || NATURES.Serious;
  const spEntry = speciesId ? D.dex[speciesId] : null;
  const resolvedBs = baseStats || (spEntry && (spEntry.bs || (spEntry.base && D.dex[spEntry.base] && D.dex[spEntry.base].bs)));
  const res = {};
  for (const k of STAT_KEYS) {
    const base = resolvedBs ? (resolvedBs[k] || 80) : 80;
    const pts = Number(sp ? (sp[k] || 0) : 0);
    if (k === 'hp') {
      res.hp = speciesId === 'shedinja' ? 1 : (base + pts + 75);
    } else {
      const mult = nat.plus === k ? 1.1 : (nat.minus === k ? 0.9 : 1.0);
      res[k] = Math.floor((base + pts + 20) * mult);
    }
  }
  return res;
}

function parseShowdownPaste(rawText, defaultShowMega, opts = {}) {
  const blocks = String(rawText || '').trim().split(/\r?\n\s*\r?\n/).map(b => b.trim()).filter(Boolean);
  const party = [];
  let convertedFrom252 = false;

  for (let i = 0; i < Math.min(6, blocks.length); i++) {
    const lines = blocks[i].split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (!lines.length) continue;

    const first = lines[0];
    const atPos = first.lastIndexOf('@');
    let left = atPos !== -1 ? first.slice(0, atPos).trim() : first.trim();
    const itemRaw = atPos !== -1 ? first.slice(atPos + 1).trim() : '';

    let gender = '';
    if (/\(\s*M\s*\)$/i.test(left)) { gender = 'M'; left = left.replace(/\s*\(\s*M\s*\)$/i, '').trim(); }
    else if (/\(\s*F\s*\)$/i.test(left)) { gender = 'F'; left = left.replace(/\s*\(\s*F\s*\)$/i, '').trim(); }

    let spRaw = left;
    const paren = left.match(/^(.+)\(([^)]+)\)$/);
    if (paren && (LOOKUP.dex[toEnKey(paren[2])] || LOOKUP.dex[toKey(paren[2])])) {
      spRaw = paren[2].trim();
    }

    let spId = LOOKUP.dex[toEnKey(spRaw)] || LOOKUP.dex[toKey(spRaw)];
    if (!spId || !D.dex[spId]) continue;

    // Resolve dimorphic gender forms: e.g. "Basculegion (F)" -> basculegionf; "Basculegion" (without -F / (F)) -> male basculegion
    if (gender === 'F' && D.dex[`${spId}f`] && D.dex[spId].gender === 'M') {
      spId = `${spId}f`;
    } else if (gender === 'M' && D.dex[spId].forme === 'F' && D.dex[spId].base && D.dex[D.dex[spId].base]) {
      spId = D.dex[spId].base;
    }

    const spEntry = D.dex[spId];
    const resolvedGender = (spEntry.gender === 'M' || spEntry.gender === 'F') ? spEntry.gender : (gender || spEntry.gender || '');
    const itemId = LOOKUP.items[toEnKey(itemRaw)] || LOOKUP.items[toKey(itemRaw)] || '';
    let abilityRaw = spEntry.ab ? (spEntry.ab[0] || '') : '';
    let nature = 'Serious';
    const sp = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    const moves = [];

    for (let l = 1; l < lines.length; l++) {
      const line = lines[l];
      if (/^(Ability|특성|特性|とくせい)\s*[:：]/i.test(line)) {
        abilityRaw = line.replace(/^(Ability|특성|特性|とくせい)\s*[:：]\s*/i, '').trim();
      } else if (/^(EVs|SPs|SP|노력치|능력포인트|努力値|ステータスポイント)\s*[:：]/i.test(line)) {
        const parts = line.replace(/^(EVs|SPs|SP|노력치|능력포인트|努力値|ステータスポイント)\s*[:：]\s*/i, '').split(/[\/／]/);
        const mapU = {
          hp: 'hp', h: 'hp', '체력': 'hp', '体力': 'hp', 'ｈｐ': 'hp',
          atk: 'atk', a: 'atk', '공격': 'atk', 'こうげき': 'atk', '攻撃': 'atk',
          def: 'def', b: 'def', '방어': 'def', 'ぼうぎょ': 'def', '防御': 'def',
          spa: 'spa', c: 'spa', '특공': 'spa', 'とくこう': 'spa', '特攻': 'spa',
          spd: 'spd', d: 'spd', '특방': 'spd', 'とくぼう': 'spd', '特防': 'spd',
          spe: 'spe', s: 'spe', '스피드': 'spe', 'すばやさ': 'spe', '素早さ': 'spe'
        };
        for (const p of parts) {
          const item = p.trim();
          const m = item.match(/^(\d+)\s*(HP|Atk|Def|SpA|SpD|Spe|체력|공격|방어|특공|특방|스피드|こうげき|ぼうぎょ|とくこう|とくぼう|すばやさ|体力|攻撃|防御|特攻|特防|素早さ|H|A|B|C|D|S)$/i)
            || item.match(/^(HP|Atk|Def|SpA|SpD|Spe|체력|공격|방어|특공|특방|스피드|こうげき|ぼうぎょ|とくこう|とくぼう|すばやさ|体力|攻撃|防御|特攻|特防|素早さ|H|A|B|C|D|S)\s*(\d+)$/i);
          if (!m) continue;
          const isNumFirst = /^\d+$/.test(m[1]);
          const val = parseInt(isNumFirst ? m[1] : m[2], 10);
          const statKey = mapU[(isNumFirst ? m[2] : m[1]).toLowerCase()];
          if (statKey) sp[statKey] = val;
        }
      } else if (/Nature$/i.test(line) || /^(성격|性格|せいかく)\s*[:：]/i.test(line)) {
        const nStr = line.replace(/Nature$/i, '').replace(/^(성격|性格|せいかく)\s*[:：]\s*/i, '').trim();
        nature = LOOKUP.natures[toEnKey(nStr)] || LOOKUP.natures[toKey(nStr)] || 'Serious';
      } else if (/^[-*~•・]\s*/.test(line)) {
        const mvRaw = line.replace(/^[-*~•・]\s*/, '').trim();
        if (mvRaw && moves.length < 4) moves.push(LOOKUP.moves[toEnKey(mvRaw)] || LOOKUP.moves[toKey(mvRaw)] || mvRaw);
      }
    }

    const total = STAT_KEYS.reduce((a, k) => a + sp[k], 0);
    if (!opts.skipEvConversion && (Math.max(...Object.values(sp)) > 32 || total > 66)) {
      convertedFrom252 = true;
      for (const k of STAT_KEYS) {
        if (sp[k] > 0) sp[k] = Math.min(32, Math.floor((sp[k] + 4) / 8));
      }
    }
    while (moves.length < 4) moves.push('');

    party.push({
      speciesId: spId,
      gender: resolvedGender,
      itemId,
      abilityId: LOOKUP.abilities[toEnKey(abilityRaw)] || LOOKUP.abilities[toKey(abilityRaw)] || abilityRaw,
      nature,
      sp,
      moves,
      showMega: defaultShowMega !== false
    });
  }

  return { party, convertedFrom252 };
}

function exportToShowdownPaste(party) {
  const lbl = { hp: 'HP', atk: 'Atk', def: 'Def', spa: 'SpA', spd: 'SpD', spe: 'Spe' };
  return party.map(slot => {
    const sp = D.dex[slot.speciesId] || D.dex.pikachu;
    const it = D.items[slot.itemId];
    const ab = D.abilities[slot.abilityId];
    const gStr = slot.gender === 'M' ? ' (M)' : (slot.gender === 'F' ? ' (F)' : '');
    const iStr = it ? ` @ ${it.name}` : '';
    const out = [`${sp.name}${gStr}${iStr}`, `Ability: ${ab ? ab.name : slot.abilityId}`];
    const evs = STAT_KEYS.filter(k => slot.sp[k] > 0).map(k => `${slot.sp[k]} ${lbl[k]}`);
    if (evs.length) out.push(`EVs: ${evs.join(' / ')}`);
    out.push(`${slot.nature || 'Serious'} Nature`);
    slot.moves.filter(Boolean).forEach(m => out.push(`- ${D.moves[m] ? D.moves[m].name : m}`));
    return out.join('\n');
  }).join('\n\n');
}
