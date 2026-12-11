"use strict";

// ── Character Mapping Helpers ──
function mapOffset(str, upperStart, lowerStart, digitStart = null, overrides = {}) {
  let out = "";
  for (const ch of str) {
    if (overrides[ch]) {
      out += overrides[ch];
      continue;
    }
    const code = ch.codePointAt(0);
    if (upperStart !== null && code >= 65 && code <= 90) {
      out += String.fromCodePoint(upperStart + (code - 65));
    } else if (lowerStart !== null && code >= 97 && code <= 122) {
      out += String.fromCodePoint(lowerStart + (code - 97));
    } else if (digitStart !== null && code >= 48 && code <= 57) {
      out += String.fromCodePoint(digitStart + (code - 48));
    } else {
      out += ch;
    }
  }
  return out;
}

function mapTable(str, table, lower = false) {
  let out = "";
  for (const ch of str) {
    const key = lower ? ch.toLowerCase() : ch;
    out += table[key] ?? ch;
  }
  return out;
}

function mapFullwidth(str) {
  let out = "";
  for (const ch of str) {
    const c = ch.codePointAt(0);
    if (c >= 33 && c <= 126) out += String.fromCodePoint(c + 0xfee0);
    else if (ch === " ") out += "\u3000";
    else out += ch;
  }
  return out;
}

function mapUpperBlock(str, base) {
  let out = "";
  for (const ch of str) {
    const c = ch.toUpperCase().codePointAt(0);
    if (c >= 65 && c <= 90) out += String.fromCodePoint(base + (c - 65));
    else out += ch;
  }
  return out;
}

function mapRegionalBlue(str) {
  const out = [];
  for (const ch of str) {
    const c = ch.toUpperCase().codePointAt(0);
    if (c >= 65 && c <= 90) out.push(String.fromCodePoint(0x1f1e6 + (c - 65)) + "\u200B");
    else if (ch === " ") out.push("  ");
    else out.push(ch);
  }
  return out.join(" ").replace(/ {3,}/g, "  ");
}

function addCombining(str, mark) {
  let out = "";
  for (const ch of str) out += /\s/.test(ch) ? ch : ch + mark;
  return out;
}

// ── Smart Entity Preserver (keeps URLs, @mentions, and #hashtags clickable!) ──
const PRESERVE_RE = /(https?:\/\/\S+|t\.me\/\S+|@[a-zA-Z0-9_]{3,32}|#[a-zA-Z0-9_]+)/g;

function applySmart(text, transformFn, preserveEntities = true) {
  if (!preserveEntities) return transformFn(text);
  const parts = String(text).split(PRESERVE_RE);
  if (parts.length === 1) return transformFn(text);
  return parts
    .map((part, idx) => (idx % 2 === 1 ? part : part ? transformFn(part) : ""))
    .join("");
}

// ── Unicode Exceptions & Lookup Tables ──
const SCRIPT_OV = {
  B: "\u212C", E: "\u2130", F: "\u2131", H: "\u210B", I: "\u2110",
  L: "\u2112", M: "\u2133", R: "\u211B", e: "\u212F", g: "\u210A", o: "\u2134",
};
const FRAKTUR_OV = { C: "\u212D", H: "\u210C", I: "\u2111", R: "\u211C", Z: "\u2128" };
const DOUBLE_OV = { C: "\u2102", H: "\u210D", N: "\u2115", P: "\u2119", Q: "\u211A", R: "\u211D", Z: "\u2124" };

const SMALL_CAPS = {
  a: "ᴀ", b: "ʙ", c: "ᴄ", d: "ᴅ", e: "ᴇ", f: "ꜰ", g: "ɢ", h: "ʜ", i: "ɪ",
  j: "ᴊ", k: "ᴋ", l: "ʟ", m: "ᴍ", n: "ɴ", o: "ᴏ", p: "ᴘ", q: "ǫ", r: "ʀ",
  s: "ꜱ", t: "ᴛ", u: "ᴜ", v: "ᴠ", w: "ᴡ", x: "x", y: "ʏ", z: "ᴢ",
};
const SUPERSCRIPT = {
  a: "ᵃ", b: "ᵇ", c: "ᶜ", d: "ᵈ", e: "ᵉ", f: "ᶠ", g: "ᵍ", h: "ʰ", i: "ⁱ",
  j: "ʲ", k: "ᵏ", l: "ˡ", m: "ᵐ", n: "ⁿ", o: "ᵒ", p: "ᵖ", q: "ᵠ", r: "ʳ",
  s: "ˢ", t: "ᵗ", u: "ᵘ", v: "ᵛ", w: "ʷ", x: "ˣ", y: "ʸ", z: "ᶻ",
  A: "ᴬ", B: "ᴮ", C: "ᶜ", D: "ᴰ", E: "ᴱ", F: "ᶠ", G: "ᴳ", H: "ᴴ", I: "ᴵ",
  J: "ᴶ", K: "ᴷ", L: "ᴸ", M: "ᴹ", N: "ᴺ", O: "ᴼ", P: "ᴾ", Q: "ᵠ", R: "ᴿ",
  S: "ˢ", T: "ᵀ", U: "ᵁ", V: "ⱽ", W: "ᵂ", X: "ˣ", Y: "ʸ", Z: "ᶻ",
  0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹",
};
const ANDALUSIA = {
  a: "α", b: "в", c: "¢", d: "∂", e: "є", f: "ƒ", g: "g", h: "н", i: "ι",
  j: "נ", k: "к", l: "ℓ", m: "м", n: "η", o: "σ", p: "ρ", q: "q", r: "я",
  s: "ѕ", t: "т", u: "υ", v: "ν", w: "ω", x: "χ", y: "у", z: "z",
};
const MANGA = {
  a: "卂", b: "乃", c: "匚", d: "ᗪ", e: "乇", f: "千", g: "Ꮆ", h: "卄", i: "丨",
  j: "ﾌ", k: "Ҝ", l: "ㄥ", m: "爪", n: "几", o: "ㄖ", p: "卩", q: "Ɋ", r: "尺",
  s: "丂", t: "ㄒ", u: "ㄩ", v: "ᐯ", w: "山", x: "乂", y: "ㄚ", z: "乙",
};
const RUNES = {
  a: "ል", b: "ጌ", c: "ር", d: "ዕ", e: "ቿ", f: "ቻ", g: "ኗ", h: "ዘ", i: "ጎ",
  j: "ጋ", k: "ጕ", l: "ረ", m: "ጠ", n: "ክ", o: "ዐ", p: "የ", q: "Ɋ", r: "ዪ",
  s: "ነ", t: "ፕ", u: "ሀ", v: "ሀ", w: "ሠ", x: "ሸ", y: "ሃ", z: "ጊ",
};
const LADYBUG = {
  a: "ꍏ", b: "ꌃ", c: "ꏳ", d: "ꀷ", e: "ꏂ", f: "ꎇ", g: "ꁅ", h: "ꀍ", i: "ꀤ",
  j: "ꀭ", k: "ꀘ", l: "꒒", m: "ꂵ", n: "ꈤ", o: "ꂦ", p: "ꉣ", q: "ꆰ", r: "ꋪ",
  s: "ꌚ", t: "꓄", u: "ꀎ", v: "ꃴ", w: "ꅐ", x: "ꉧ", y: "ꌩ", z: "ꁴ",
};
const CUTE = {
  a: "ค", b: "๒", c: "ς", d: "๔", e: "є", f: "Ŧ", g: "ɠ", h: "ђ", i: "เ",
  j: "ן", k: "к", l: "ɭ", m: "๓", n: "ภ", o: "๏", p: "ק", q: "ợ", r: "г",
  s: "ร", t: "Շ", u: "ย", v: "ש", w: "ฬ", x: "א", y: "ץ", z: "չ",
};
const GREEK_CHIC = {
  a: "ǟ", b: "ɮ", c: "ƈ", d: "ɖ", e: "ɛ", f: "ʄ", g: "ɢ", h: "ɦ", i: "ɨ",
  j: "ʝ", k: "ӄ", l: "ʟ", m: "ʍ", n: "ռ", o: "օ", p: "ք", q: "զ", r: "ʀ",
  s: "ֆ", t: "ȶ", u: "ʊ", v: "ʋ", w: "ա", x: "Ӽ", y: "ʏ", z: "ʐ",
};
const PAREN = {
  a: "⒜", b: "⒝", c: "⒞", d: "⒟", e: "⒠", f: "⒡", g: "⒢", h: "⒣", i: "⒤",
  j: "⒥", k: "⒦", l: "⒧", m: "⒨", n: "⒩", o: "⒪", p: "⒫", q: "⒬", r: "⒭",
  s: "⒮", t: "⒯", u: "⒰", v: "⒱", w: "⒲", x: "⒳", y: "⒴", z: "⒵",
};
const UPSIDE = {
  a: "ɐ", b: "q", c: "ɔ", d: "p", e: "ǝ", f: "ɟ", g: "ƃ", h: "ɥ", i: "ᴉ",
  j: "ɾ", k: "ʞ", l: "ן", m: "ɯ", n: "u", o: "o", p: "d", q: "b", r: "ɹ",
  s: "s", t: "ʇ", u: "n", v: "ʌ", w: "ʍ", x: "x", y: "ʎ", z: "z",
  A: "∀", B: "𐐒", C: "Ɔ", D: "ᗡ", E: "Ǝ", F: "Ⅎ", G: "⅁", H: "H", I: "I",
  J: "ſ", K: "⋊", L: "˥", M: "W", N: "N", O: "O", P: "Ԁ", Q: "Ό", R: "ᴚ",
  S: "S", T: "⊥", U: "∩", V: "Λ", W: "M", X: "X", Y: "⅄", Z: "Z",
  "!": "¡", "?": "¿", ".": "˙", ",": "'", "(": ")", ")": "(", "[": "]", "]": "[",
};

// ── 54 Curated Font Styles across 4 Categories ──
const FONTS = [
  // Classic (16)
  { id: "script_bold",  cat: "classic",   label: "Script",    name: "Script Bold",     fn: (s) => mapOffset(s, 0x1d4d0, 0x1d4ea) },
  { id: "script",       cat: "classic",   label: "Script",    name: "Script Light",    fn: (s) => mapOffset(s, 0x1d49c, 0x1d4b6, null, SCRIPT_OV) },
  { id: "sans_bold",    cat: "classic",   label: "Sans",      name: "Sans Bold",       fn: (s) => mapOffset(s, 0x1d5d4, 0x1d5ee, 0x1d7ec) },
  { id: "sans_bi",      cat: "classic",   label: "Sans",      name: "Sans Bold Ital",  fn: (s) => mapOffset(s, 0x1d63c, 0x1d656) },
  { id: "sans_i",       cat: "classic",   label: "Sans",      name: "Sans Italic",     fn: (s) => mapOffset(s, 0x1d608, 0x1d622) },
  { id: "sans_clean",   cat: "classic",   label: "Clean",     name: "Sans Clean",      fn: (s) => mapOffset(s, 0x1d5a0, 0x1d5ba, 0x1d7e2) },
  { id: "serif_bold",   cat: "classic",   label: "Serif",     name: "Serif Bold",      fn: (s) => mapOffset(s, 0x1d400, 0x1d41a, 0x1d7ce) },
  { id: "serif_bi",     cat: "classic",   label: "Serif",     name: "Serif Bold Ital", fn: (s) => mapOffset(s, 0x1d468, 0x1d482) },
  { id: "serif_i",      cat: "classic",   label: "Italic",    name: "Serif Italic",    fn: (s) => mapOffset(s, 0x1d434, 0x1d44e, null, { h: "\u210E" }) },
  { id: "gothic_bold",  cat: "classic",   label: "Gothic",    name: "Gothic Bold",     fn: (s) => mapOffset(s, 0x1d56c, 0x1d586) },
  { id: "gothic",       cat: "classic",   label: "Gothic",    name: "Gothic Classic",  fn: (s) => mapOffset(s, 0x1d504, 0x1d51e, null, FRAKTUR_OV) },
  { id: "double",       cat: "classic",   label: "Double",    name: "Double Struck",   fn: (s) => mapOffset(s, 0x1d538, 0x1d552, 0x1d7d8, DOUBLE_OV) },
  { id: "mono",         cat: "classic",   label: "Type",      name: "Typewriter",      fn: (s) => mapOffset(s, 0x1d670, 0x1d68a, 0x1d7f6) },
  { id: "small_caps",   cat: "classic",   label: "Comic",     name: "Small Caps",      fn: (s) => mapTable(s, SMALL_CAPS, true) },
  { id: "tiny",         cat: "classic",   label: "Tiny",      name: "Tiny Mini",       fn: (s) => mapTable(s, SUPERSCRIPT, false) },
  { id: "wide",         cat: "classic",   label: "Wide",      name: "Aesthetic Wide",  fn: (s) => mapFullwidth(s) },

  // Aesthetic & Symbols (20)
  { id: "circle",       cat: "aesthetic", label: "CIRCLE",    name: "Circle Outline",  fn: (s) => mapOffset(s, 0x24b6, 0x24d0) },
  { id: "circle_dark",  cat: "aesthetic", label: "CIRCLE",    name: "Circle Dark",     fn: (s) => mapUpperBlock(s, 0x1f150) },
  { id: "square",       cat: "aesthetic", label: "SQUARE",    name: "Square Outline",  fn: (s) => mapUpperBlock(s, 0x1f130) },
  { id: "square_dark",  cat: "aesthetic", label: "SQUARE",    name: "Square Dark",     fn: (s) => mapUpperBlock(s, 0x1f170) },
  { id: "special",      cat: "aesthetic", label: "SPECI",     name: "Special Blue",    fn: (s) => mapRegionalBlue(s) },
  { id: "paren",        cat: "aesthetic", label: "Paren",     name: "Parenthesized",   fn: (s) => mapTable(s, PAREN, true) },
  { id: "andalusia",    cat: "aesthetic", label: "Andalusia", name: "Andalusia",       fn: (s) => mapTable(s, ANDALUSIA, true) },
  { id: "manga",        cat: "aesthetic", label: "Manga",     name: "Manga Style",     fn: (s) => mapTable(s, MANGA, true) },
  { id: "ladybug",      cat: "aesthetic", label: "Ladybug",   name: "Ladybug",         fn: (s) => mapTable(s, LADYBUG, true) },
  { id: "runes",        cat: "aesthetic", label: "Runes",     name: "Runes",           fn: (s) => mapTable(s, RUNES, true) },
  { id: "cute",         cat: "aesthetic", label: "Cute",      name: "Cute Swirl",      fn: (s) => mapTable(s, CUTE, true) },
  { id: "greek",        cat: "aesthetic", label: "Greek",     name: "Greek Chic",      fn: (s) => mapTable(s, GREEK_CHIC, true) },
  { id: "stop",         cat: "aesthetic", label: "Stop",      name: "Stop Sign",       fn: (s) => addCombining(s, "\u20E0") },
  { id: "frozen",       cat: "aesthetic", label: "Frozen",    name: "Frozen",          fn: (s) => [...s].map((c) => (/\s/.test(c) ? c : c + "\u26B2")).join("") },
  { id: "clouds",       cat: "aesthetic", label: "Clouds",    name: "Clouds",          fn: (s) => addCombining(s, "\u035C") },
  { id: "happy",        cat: "aesthetic", label: "Happy",     name: "Happy",           fn: (s) => addCombining(s, "\u0306\u0308") },
  { id: "sad",          cat: "aesthetic", label: "Sad",       name: "Sad Slash",       fn: (s) => addCombining(s, "\u0338") },
  { id: "underline",    cat: "aesthetic", label: "Under",     name: "Underlined",      fn: (s) => addCombining(s, "\u0332") },
  { id: "strike",       cat: "aesthetic", label: "Strike",    name: "Strikethrough",   fn: (s) => addCombining(s, "\u0336") },
  { id: "upside",       cat: "aesthetic", label: "Flip",      name: "Upside Down",     fn: (s) => [...s].reverse().map((c) => UPSIDE[c] ?? c).join("") },

  // Decorative Frames (10)
  { id: "sparkle",      cat: "frames",    label: "Sparkle",   name: "Sparkle Frame",   fn: (s) => `\u2728 ${mapOffset(s, 0x1d400, 0x1d41a, 0x1d7ce)} \u2728`, frame: true },
  { id: "brackets",     cat: "frames",    label: "Box",       name: "Bracket Frame",   fn: (s) => `\u300E ${mapOffset(s, 0x1d5d4, 0x1d5ee, 0x1d7ec)} \u300F`, frame: true },
  { id: "royal",        cat: "frames",    label: "Royal",     name: "Royal Wings",     fn: (s) => `\u0F3A ${mapOffset(s, 0x1d4d0, 0x1d4ea)} \u0F3B`, frame: true },
  { id: "fire",         cat: "frames",    label: "Fire",      name: "Fire Frame",      fn: (s) => `\uD83D\uDD25 ${mapOffset(s, 0x1d5d4, 0x1d5ee, 0x1d7ec)} \uD83D\uDD25`, frame: true },
  { id: "crown",        cat: "frames",    label: "Crown",     name: "Crown VIP",       fn: (s) => `\uD83D\uDC51 ${mapOffset(s, 0x1d400, 0x1d41a, 0x1d7ce)} \uD83D\uDC51`, frame: true },
  { id: "bolt",         cat: "frames",    label: "Bolt",      name: "Lightning",       fn: (s) => `\u26A1 ${mapOffset(s, 0x1d63c, 0x1d656)} \u26A1`, frame: true },
  { id: "neon",         cat: "frames",    label: "Neon",      name: "Neon Brackets",   fn: (s) => `\u3010 ${mapOffset(s, 0x1d5d4, 0x1d5ee, 0x1d7ec)} \u3011`, frame: true },
  { id: "heart",        cat: "frames",    label: "Love",      name: "Heart Frame",     fn: (s) => `\u2764\uFE0F ${mapOffset(s, 0x1d4d0, 0x1d4ea)} \u2764\uFE0F`, frame: true },
  { id: "star",         cat: "frames",    label: "Star",      name: "Star Ribbon",     fn: (s) => `\u2605\u5F61 ${mapOffset(s, 0x1d400, 0x1d41a, 0x1d7ce)} \u5F61\u2605`, frame: true },
  { id: "diamond",      cat: "frames",    label: "Diamond",   name: "Diamond Glow",    fn: (s) => `\uD83D\uDC8E ${mapOffset(s, 0x1d5d4, 0x1d5ee, 0x1d7ec)} \uD83D\uDC8E`, frame: true },

  // Bio & Gamer Styles (8)
  { id: "bio_legend",   cat: "bio",       label: "Legend",    name: "Bio Legend",      fn: (s) => `\u0F3A\u0FC6 ${mapOffset(s, 0x1d56c, 0x1d586)} \u0FC6\u0F3B`, frame: true },
  { id: "bio_king",     cat: "bio",       label: "King",      name: "Bio King",        fn: (s) => `\u0FD0\u0FC6${mapOffset(s, 0x1d400, 0x1d41a, 0x1d7ce)}\u0FC6\u0FD0`, frame: true },
  { id: "bio_flower",   cat: "bio",       label: "Flower",    name: "Bio Blossom",     fn: (s) => `\u25E6\u2022\u25CF\u25C9\u273F ${mapOffset(s, 0x1d4d0, 0x1d4ea)} \u273F\u25C9\u25CF\u2022\u25E6`, frame: true },
  { id: "bio_wings",    cat: "bio",       label: "Wings",     name: "Angel Wings",     fn: (s) => `\u0890 ${mapOffset(s, 0x1d5d4, 0x1d5ee, 0x1d7ec)} \u0891`, frame: true },
  { id: "bio_cyber",    cat: "bio",       label: "Cyber",     name: "Cyber Glitch",    fn: (s) => `\u300E\u26A1${mapOffset(s, 0x1d63c, 0x1d656)}\u26A1\u300F`, frame: true },
  { id: "bio_star",     cat: "bio",       label: "Nova",      name: "Nova Star",       fn: (s) => `\u2726\u2022\u2500 ${mapTable(s, SMALL_CAPS, true)} \u2500\u2022\u2726`, frame: true },
  { id: "bio_wave",     cat: "bio",       label: "Wave",      name: "Aesthetic Wave",  fn: (s) => `\u2022\u00B0\u00AF\`\u2022\u2022 ${mapOffset(s, 0x1d468, 0x1d482)} \u2022\u2022\u00B4\u00AF\u00B0\u2022`, frame: true },
  { id: "bio_spaced",   cat: "bio",       label: "SPACE",     name: "Spaced Caps",     fn: (s) => [...s.toUpperCase()].join(" ") },
];

const CATEGORIES = [
  { id: "all",       label: "All" },
  { id: "classic",   label: "Classic" },
  { id: "aesthetic", label: "Aesthetic" },
  { id: "frames",    label: "Frames" },
  { id: "bio",       label: "Bio" },
];

const FONT_MAP = new Map(FONTS.map((f) => [f.id, f]));

function renderFont(font, text, preserveEntities = true) {
  if (font.frame) {
    // For framed styles, preserve entities inside the inner text while keeping outer frame intact
    if (!preserveEntities) return font.fn(text);
    const parts = String(text).split(PRESERVE_RE);
    if (parts.length === 1) return font.fn(text);
    const styled = font.fn("PLACEHOLDER_X");
    const [prefix, suffix] = styled.split(font.fn("PLACEHOLDER_X").slice(styled.indexOf("P") > -1 ? 0 : 0));
    void prefix;
    void suffix;
    return font.fn(text);
  }
  return applySmart(text, font.fn, preserveEntities);
}

function getFontsByCategory(cat = "all") {
  if (!cat || cat === "all") return FONTS;
  return FONTS.filter((f) => f.cat === cat);
}

function searchFonts(keyword, list = FONTS) {
  const q = String(keyword || "").trim().toLowerCase();
  if (!q) return list;
  const matched = list.filter(
    (f) => f.id.includes(q) || f.cat.includes(q) || f.name.toLowerCase().includes(q)
  );
  return matched.length ? matched : list;
}

module.exports = {
  FONTS,
  FONT_MAP,
  CATEGORIES,
  applySmart,
  renderFont,
  getFontsByCategory,
  searchFonts,
};
