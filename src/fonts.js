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

function mapKeycapDigits(ch) {
  const c = ch.codePointAt(0);
  if (c >= 48 && c <= 57) return ch + "\uFE0F\u20E3";
  return null;
}

function mapRegionalBlue(str, withKeycapDigits = false) {
  let out = "";
  for (const ch of str) {
    const c = ch.toUpperCase().codePointAt(0);
    if (c >= 65 && c <= 90) {
      out += String.fromCodePoint(0x1f1e6 + (c - 65)) + "\u200B";
    } else if (withKeycapDigits && c >= 48 && c <= 57) {
      out += ch + "\uFE0F\u20E3";
    } else if (ch === " ") {
      out += "  ";
    } else {
      out += ch;
    }
  }
  return out.trim();
}

const EMOJI_LETTER_MAP = {
  A: "\uD83C\uDD70\uFE0F",
  B: "\uD83C\uDD71\uFE0F",
  O: "\uD83C\uDD7E\uFE0F",
  P: "\uD83C\uDD7F\uFE0F",
  I: "\u2139\uFE0F",
  M: "\u24C2\uFE0F",
  X: "\u274C",
  "!": "\u2757",
  "?": "\u2753",
};

function mapEmojiMix(str) {
  let out = "";
  for (const ch of str) {
    const up = ch.toUpperCase();
    if (EMOJI_LETTER_MAP[up]) {
      out += EMOJI_LETTER_MAP[up];
      continue;
    }
    const keycap = mapKeycapDigits(ch);
    if (keycap) {
      out += keycap;
      continue;
    }
    const c = up.codePointAt(0);
    if (c >= 65 && c <= 90) {
      out += String.fromCodePoint(0x1f1e6 + (c - 65)) + "\u200B";
    } else if (ch === " ") {
      out += "  ";
    } else {
      out += ch;
    }
  }
  return out.trim();
}

function addCombining(str, mark) {
  let out = "";
  for (const ch of str) out += /\s/.test(ch) ? ch : ch + mark;
  return out;
}

function framed(prefix, innerFn, suffix) {
  return {
    fn: (s) => `${prefix}${innerFn(s)}${suffix}`,
    prefix,
    innerFn,
    suffix,
  };
}

// ── Smart Entity Preserver + Partial *Highlight* Support ──
const PRESERVE_RE = /(https?:\/\/\S+|t\.me\/\S+|@[a-zA-Z0-9_]{3,32}|#[a-zA-Z0-9_]+)/g;
const STAR_HIGHLIGHT_RE = /\*([^*\n]+)\*/g;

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

const sansBold = (s) => mapOffset(s, 0x1d5d4, 0x1d5ee, 0x1d7ec);
const serifBold = (s) => mapOffset(s, 0x1d400, 0x1d41a, 0x1d7ce);
const scriptBold = (s) => mapOffset(s, 0x1d4d0, 0x1d4ea);
const scriptLight = (s) => mapOffset(s, 0x1d49c, 0x1d4b6, null, SCRIPT_OV);
const sansBI = (s) => mapOffset(s, 0x1d63c, 0x1d656);
const serifBI = (s) => mapOffset(s, 0x1d468, 0x1d482);
const gothicBold = (s) => mapOffset(s, 0x1d56c, 0x1d586);
const doubleStruck = (s) => mapOffset(s, 0x1d538, 0x1d552, 0x1d7d8, DOUBLE_OV);
const monoType = (s) => mapOffset(s, 0x1d670, 0x1d68a, 0x1d7f6);

// ── 74 Curated Font Styles across 4 Categories ──
const FONTS = [
  // Classic (16)
  { id: "script_bold",  cat: "classic", label: "Script",    name: "Script Bold",     fn: scriptBold },
  { id: "script",       cat: "classic", label: "Script",    name: "Script Light",    fn: scriptLight },
  { id: "sans_bold",    cat: "classic", label: "Sans",      name: "Sans Bold",       fn: sansBold },
  { id: "sans_bi",      cat: "classic", label: "Sans",      name: "Sans Bold Ital",  fn: sansBI },
  { id: "sans_i",       cat: "classic", label: "Sans",      name: "Sans Italic",     fn: (s) => mapOffset(s, 0x1d608, 0x1d622) },
  { id: "sans_clean",   cat: "classic", label: "Clean",     name: "Sans Clean",      fn: (s) => mapOffset(s, 0x1d5a0, 0x1d5ba, 0x1d7e2) },
  { id: "serif_bold",   cat: "classic", label: "Serif",     name: "Serif Bold",      fn: serifBold },
  { id: "serif_bi",     cat: "classic", label: "Serif",     name: "Serif Bold Ital", fn: serifBI },
  { id: "serif_i",      cat: "classic", label: "Italic",    name: "Serif Italic",    fn: (s) => mapOffset(s, 0x1d434, 0x1d44e, null, { h: "\u210E" }) },
  { id: "gothic_bold",  cat: "classic", label: "Gothic",    name: "Gothic Bold",     fn: gothicBold },
  { id: "gothic",       cat: "classic", label: "Gothic",    name: "Gothic Classic",  fn: (s) => mapOffset(s, 0x1d504, 0x1d51e, null, FRAKTUR_OV) },
  { id: "double",       cat: "classic", label: "Double",    name: "Double Struck",   fn: doubleStruck },
  { id: "mono",         cat: "classic", label: "Type",      name: "Typewriter",      fn: monoType },
  { id: "small_caps",   cat: "classic", label: "Comic",     name: "Small Caps",      fn: (s) => mapTable(s, SMALL_CAPS, true) },
  { id: "tiny",         cat: "classic", label: "Tiny",      name: "Tiny Mini",       fn: (s) => mapTable(s, SUPERSCRIPT, false) },
  { id: "wide",         cat: "classic", label: "Wide",      name: "Aesthetic Wide",  fn: (s) => mapFullwidth(s) },

  // Color & Emoji (17)
  { id: "special",      cat: "color",   label: "BLUE",      name: "Special Blue",    fn: (s) => mapRegionalBlue(s, false) },
  { id: "blue_keycap",  cat: "color",   label: "CAPS",      name: "Blue Keycaps",    fn: (s) => mapRegionalBlue(s, true) },
  { id: "emoji_mix",    cat: "color",   label: "ABO",       name: "Emoji Mix",       fn: (s) => mapEmojiMix(s) },
  { id: "square_dark",  cat: "color",   label: "SQUARE",    name: "Square Color",    fn: (s) => mapUpperBlock(s, 0x1f170) },
  { id: "neon_red",     cat: "color",   label: "Red",       name: "Red Neon",        ...framed("\uD83D\uDD34 ", sansBold, " \uD83D\uDD34") },
  { id: "neon_blue",    cat: "color",   label: "Blue",      name: "Blue Glow",       ...framed("\uD83D\uDC99 ", serifBI, " \uD83D\uDC99") },
  { id: "neon_green",   cat: "color",   label: "Matrix",    name: "Matrix Green",    ...framed("\uD83D\uDFE2 ", monoType, " \uD83D\uDFE2") },
  { id: "rainbow",      cat: "color",   label: "Color",     name: "Rainbow Aura",    ...framed("\uD83C\uDF08 ", scriptBold, " \uD83C\uDF08") },
  { id: "gold_vip",     cat: "color",   label: "Gold",      name: "Gold VIP",        ...framed("\u2728\uD83D\uDC51 ", serifBold, " \uD83D\uDC51\u2728") },
  { id: "purple_aura",  cat: "color",   label: "Purple",    name: "Purple Aura",     ...framed("\uD83D\uDD2E ", scriptLight, " \uD83D\uDD2E") },
  { id: "cyber_pink",   cat: "color",   label: "Pink",      name: "Cyber Pink",      ...framed("\u26A1\uD83C\uDF38 ", sansBI, " \uD83C\uDF38\u26A1") },
  { id: "ruby_badge",   cat: "color",   label: "Ruby",      name: "Ruby Badge",      ...framed("\u2666\uFE0F ", doubleStruck, " \u2666\uFE0F") },
  { id: "check_badge",  cat: "color",   label: "Verified",  name: "Verified Badge",  ...framed("\u2705 ", sansBold, "") },
  { id: "alert_badge",  cat: "color",   label: "Alert",     name: "Breaking Alert",  ...framed("\uD83D\uDEA8 ", (s) => sansBold(s.toUpperCase()), " \uD83D\uDEA8") },
  { id: "ribbon_cute",  cat: "color",   label: "Ribbon",    name: "Emoji Ribbon",    ...framed("\u2728\uD83C\uDF80 ", serifBI, " \uD83C\uDF80\u2728") },
  { id: "music_vibe",   cat: "color",   label: "Music",     name: "Music Vibe",      ...framed("\uD83C\uDFB5 ", scriptBold, " \uD83C\uDFB6") },
  { id: "toxic_skull",  cat: "color",   label: "Skull",     name: "Dark Skull",      ...framed("\u2620\uFE0F ", gothicBold, " \u2620\uFE0F") },

  // Fancy & Aesthetic (20)
  { id: "circle",       cat: "fancy",   label: "CIRCLE",    name: "Circle Outline",  fn: (s) => mapOffset(s, 0x24b6, 0x24d0) },
  { id: "circle_dark",  cat: "fancy",   label: "CIRCLE",    name: "Circle Dark",     fn: (s) => mapUpperBlock(s, 0x1f150) },
  { id: "square",       cat: "fancy",   label: "SQUARE",    name: "Square Outline",  fn: (s) => mapUpperBlock(s, 0x1f130) },
  { id: "paren",        cat: "fancy",   label: "Paren",     name: "Parenthesized",   fn: (s) => mapTable(s, PAREN, true) },
  { id: "andalusia",    cat: "fancy",   label: "Andalusia", name: "Andalusia",       fn: (s) => mapTable(s, ANDALUSIA, true) },
  { id: "manga",        cat: "fancy",   label: "Manga",     name: "Manga Style",     fn: (s) => mapTable(s, MANGA, true) },
  { id: "ladybug",      cat: "fancy",   label: "Ladybug",   name: "Ladybug",         fn: (s) => mapTable(s, LADYBUG, true) },
  { id: "runes",        cat: "fancy",   label: "Runes",     name: "Runes",           fn: (s) => mapTable(s, RUNES, true) },
  { id: "cute",         cat: "fancy",   label: "Cute",      name: "Cute Swirl",      fn: (s) => mapTable(s, CUTE, true) },
  { id: "greek",        cat: "fancy",   label: "Greek",     name: "Greek Chic",      fn: (s) => mapTable(s, GREEK_CHIC, true) },
  { id: "vapor",        cat: "fancy",   label: "Vapor",     name: "Vaporwave Box",   ...framed("\u300E", mapFullwidth, "\u300F") },
  { id: "glitch_lite",  cat: "fancy",   label: "Glitch",    name: "Glitch Lite",     fn: (s) => addCombining(s, "\u0334") },
  { id: "stop",         cat: "fancy",   label: "Stop",      name: "Stop Sign",       fn: (s) => addCombining(s, "\u20E0") },
  { id: "frozen",       cat: "fancy",   label: "Frozen",    name: "Frozen",          fn: (s) => [...s].map((c) => (/\s/.test(c) ? c : c + "\u26B2")).join("") },
  { id: "clouds",       cat: "fancy",   label: "Clouds",    name: "Clouds",          fn: (s) => addCombining(s, "\u035C") },
  { id: "happy",        cat: "fancy",   label: "Happy",     name: "Happy",           fn: (s) => addCombining(s, "\u0306\u0308") },
  { id: "sad",          cat: "fancy",   label: "Sad",       name: "Sad Slash",       fn: (s) => addCombining(s, "\u0338") },
  { id: "underline",    cat: "fancy",   label: "Under",     name: "Underlined",      fn: (s) => addCombining(s, "\u0332") },
  { id: "strike",       cat: "fancy",   label: "Strike",    name: "Strikethrough",   fn: (s) => addCombining(s, "\u0336") },
  { id: "upside",       cat: "fancy",   label: "Flip",      name: "Upside Down",     fn: (s) => [...s].reverse().map((c) => UPSIDE[c] ?? c).join("") },

  // Bio & Decorative Frames (21)
  { id: "gaming_pro",   cat: "bio",     label: "Gamer",     name: "Pro Gamer",       ...framed("\u0F3A\u0F12 ", serifBold, " \u0F12\u0F3B") },
  { id: "arrow_tag",    cat: "bio",     label: "Arrow",     name: "Arrow Tag",       ...framed("\u27A4 ", sansBold, " \u25C4") },
  { id: "code_tag",     cat: "bio",     label: "Dev",       name: "Dev Tag",         ...framed("\u27E8 ", monoType, " \u27E9") },
  { id: "sparkle",      cat: "bio",     label: "Sparkle",   name: "Sparkle Frame",   ...framed("\u2728 ", serifBold, " \u2728") },
  { id: "brackets",     cat: "bio",     label: "Box",       name: "Bracket Frame",   ...framed("\u300E ", sansBold, " \u300F") },
  { id: "royal",        cat: "bio",     label: "Royal",     name: "Royal Wings",     ...framed("\u0F3A ", scriptBold, " \u0F3B") },
  { id: "fire",         cat: "bio",     label: "Fire",      name: "Fire Frame",      ...framed("\uD83D\uDD25 ", sansBold, " \uD83D\uDD25") },
  { id: "crown",        cat: "bio",     label: "Crown",     name: "Crown VIP",       ...framed("\uD83D\uDC51 ", serifBold, " \uD83D\uDC51") },
  { id: "bolt",         cat: "bio",     label: "Bolt",      name: "Lightning",       ...framed("\u26A1 ", sansBI, " \u26A1") },
  { id: "neon",         cat: "bio",     label: "Neon",      name: "Neon Brackets",   ...framed("\u3010 ", sansBold, " \u3011") },
  { id: "heart",        cat: "bio",     label: "Love",      name: "Heart Frame",     ...framed("\u2764\uFE0F ", scriptBold, " \u2764\uFE0F") },
  { id: "star",         cat: "bio",     label: "Star",      name: "Star Ribbon",     ...framed("\u2605\u5F61 ", serifBold, " \u5F61\u2605") },
  { id: "diamond",      cat: "bio",     label: "Diamond",   name: "Diamond Glow",    ...framed("\uD83D\uDC8E ", sansBold, " \uD83D\uDC8E") },
  { id: "bio_legend",   cat: "bio",     label: "Legend",    name: "Bio Legend",      ...framed("\u0F3A\u0FC6 ", gothicBold, " \u0FC6\u0F3B") },
  { id: "bio_king",     cat: "bio",     label: "King",      name: "Bio King",        ...framed("\u0FD0\u0FC6", serifBold, "\u0FC6\u0FD0") },
  { id: "bio_flower",   cat: "bio",     label: "Flower",    name: "Bio Blossom",     ...framed("\u25E6\u2022\u25CF\u25C9\u273F ", scriptBold, " \u273F\u25C9\u25CF\u2022\u25E6") },
  { id: "bio_wings",    cat: "bio",     label: "Wings",     name: "Angel Wings",     ...framed("\u0890 ", sansBold, " \u0891") },
  { id: "bio_cyber",    cat: "bio",     label: "Cyber",     name: "Cyber Glitch",    ...framed("\u300E\u26A1", sansBI, "\u26A1\u300F") },
  { id: "bio_star",     cat: "bio",     label: "Nova",      name: "Nova Star",       ...framed("\u2726\u2022\u2500 ", (s) => mapTable(s, SMALL_CAPS, true), " \u2500\u2022\u2726") },
  { id: "bio_wave",     cat: "bio",     label: "Wave",      name: "Aesthetic Wave",  ...framed("\u2022\u00B0\u00AF`\u2022\u2022 ", serifBI, " \u2022\u2022\u00B4\u00AF\u00B0\u2022") },
  { id: "bio_spaced",   cat: "bio",     label: "SPACE",     name: "Spaced Caps",     fn: (s) => [...s.toUpperCase()].join(" ") },
];

const CATEGORIES = [
  { id: "all",     label: "All",     tabStyle: "primary" },
  { id: "classic", label: "Classic", tabStyle: "primary" },
  { id: "color",   label: "Color",   tabStyle: "danger" },
  { id: "fancy",   label: "Fancy",   tabStyle: "success" },
  { id: "bio",     label: "Bio",     tabStyle: "primary" },
];

const FONT_MAP = new Map(FONTS.map((f) => [f.id, f]));

function renderRawFont(font, text, preserveEntities = true) {
  if (font.innerFn) {
    return `${font.prefix}${applySmart(text, font.innerFn, preserveEntities)}${font.suffix}`;
  }
  return applySmart(text, font.fn, preserveEntities);
}

/**
 * Smart renderer:
 * - If text contains *highlighted* segments (e.g., "Kal *party* hai"), styles ONLY the starred words!
 * - Otherwise styles the full text while preserving URLs, @mentions, and #hashtags.
 */
// ── Unicode De-Styler (Converts fancy Unicode back to clean ASCII) ──
const NORMALIZE_RANGES = [
  // [start, end, asciiStart]
  [0x1d400, 0x1d419, 65], [0x1d41a, 0x1d433, 97], // Serif Bold
  [0x1d434, 0x1d44d, 65], [0x1d44e, 0x1d467, 97], // Serif Italic
  [0x1d468, 0x1d481, 65], [0x1d482, 0x1d49b, 97], // Serif Bold Italic
  [0x1d49c, 0x1d4b5, 65], [0x1d4b6, 0x1d4cf, 97], // Script
  [0x1d4d0, 0x1d4e9, 65], [0x1d4ea, 0x1d503, 97], // Script Bold
  [0x1d504, 0x1d51d, 65], [0x1d51e, 0x1d537, 97], // Fraktur
  [0x1d538, 0x1d551, 65], [0x1d552, 0x1d56b, 97], // Double-Struck
  [0x1d56c, 0x1d585, 65], [0x1d586, 0x1d59f, 97], // Fraktur Bold
  [0x1d5a0, 0x1d5b9, 65], [0x1d5ba, 0x1d5d3, 97], // Sans
  [0x1d5d4, 0x1d5ed, 65], [0x1d5ee, 0x1d607, 97], // Sans Bold
  [0x1d608, 0x1d621, 65], [0x1d622, 0x1d63b, 97], // Sans Italic
  [0x1d63c, 0x1d655, 65], [0x1d656, 0x1d66f, 97], // Sans Bold Italic
  [0x1d670, 0x1d689, 65], [0x1d68a, 0x1d6a3, 97], // Monospace
  [0x1d7ce, 0x1d7d7, 48], [0x1d7d8, 0x1d7e1, 48], // Bold / Double-Struck Digits
  [0x1d7e2, 0x1d7eb, 48], [0x1d7ec, 0x1d7f5, 48], // Sans / Sans Bold Digits
  [0x1d7f6, 0x1d7ff, 48],                         // Mono Digits
  [0xff21, 0xff3a, 65],   [0xff41, 0xff5a, 97],   // Fullwidth Letters
  [0xff10, 0xff19, 48],                           // Fullwidth Digits
  [0x24b6, 0x24cf, 65],   [0x24d0, 0x24e9, 97],   // Circled Letters
  [0x1f130, 0x1f149, 65], [0x1f150, 0x1f169, 65], // Squared / Neg Circled
  [0x1f170, 0x1f189, 65], [0x1f1e6, 0x1f1ff, 65], // Neg Squared / Regional Blue
];

const NORMALIZE_EXCEPTIONS = {
  0x212c: "B", 0x2130: "E", 0x2131: "F", 0x210b: "H", 0x2110: "I",
  0x2112: "L", 0x2133: "M", 0x211b: "R", 0x212f: "e", 0x210a: "g", 0x2134: "o",
  0x2102: "C", 0x210d: "H", 0x2115: "N", 0x2119: "P", 0x211a: "Q", 0x211d: "R", 0x2124: "Z",
  0x212d: "C", 0x210c: "H", 0x2111: "I", 0x211c: "R", 0x2128: "Z",
  0x210e: "h", 0x3000: " ", 0x24ea: "0",
  // Small caps
  0x1d00: "a", 0x0299: "b", 0x1d04: "c", 0x1d05: "d", 0x1d07: "e", 0xa730: "f",
  0x0262: "g", 0x029c: "h", 0x026a: "i", 0x1d0a: "j", 0x1d0b: "k", 0x029f: "l",
  0x1d0d: "m", 0x0274: "n", 0x1d0f: "o", 0x1d18: "p", 0x01eb: "q", 0x0280: "r",
  0x1d1b: "t", 0x1d1c: "u", 0x1d20: "v", 0x1d21: "w", 0x028f: "y", 0x1d22: "z",
};

function normalizeUnicode(str) {
  let out = "";
  for (const ch of String(str || "")) {
    const cp = ch.codePointAt(0);
    if (cp === 0x200b || cp === 0xfe0f || cp === 0x20e3) continue;
    if (NORMALIZE_EXCEPTIONS[cp]) {
      out += NORMALIZE_EXCEPTIONS[cp];
      continue;
    }
    let mapped = null;
    for (let i = 0; i < NORMALIZE_RANGES.length; i++) {
      const [s, e, base] = NORMALIZE_RANGES[i];
      if (cp >= s && cp <= e) {
        mapped = String.fromCharCode(base + (cp - s));
        break;
      }
    }
    out += mapped !== null ? mapped : ch;
  }
  return out.replace(/ {2,}/g, " ").trim();
}

/**
 * Smart renderer:
 * - Auto-normalizes already-styled Unicode text before applying a new font.
 * - If text contains *highlighted* segments (e.g., "Kal *party* hai"), styles ONLY the starred words.
 * - Optionally wraps output in the user's custom signature frame (customSign: { prefix, suffix }).
 */
function renderFont(font, text, preserveEntities = true, customSign = null) {
  const raw = String(text);
  const input = /[\u1D00-\u1D7F\u24B6-\u24EA\uFF10-\uFF5A]|\uD835|\uD83C/.test(raw)
    ? normalizeUnicode(raw)
    : raw;
  let result;
  if (STAR_HIGHLIGHT_RE.test(input)) {
    STAR_HIGHLIGHT_RE.lastIndex = 0;
    result = input.replace(STAR_HIGHLIGHT_RE, (_, inner) => renderRawFont(font, inner, preserveEntities));
  } else {
    result = renderRawFont(font, input, preserveEntities);
  }
  if (customSign && (customSign.prefix || customSign.suffix)) {
    const p = customSign.prefix ? `${customSign.prefix} ` : "";
    const s = customSign.suffix ? ` ${customSign.suffix}` : "";
    return `${p}${result}${s}`;
  }
  return result;
}

function buildStyleCombos(text, preserveEntities = true) {
  const clean = normalizeUnicode(String(text || "Hello World").trim()) || "Hello World";
  const words = clean.split(/\s+/);
  const first = words[0] || clean;
  const rest = words.slice(1).join(" ");

  return [
    {
      name: "Blue Header + Script",
      styled: rest
        ? `${renderRawFont(FONT_MAP.get("special"), first, preserveEntities)}  ${renderRawFont(FONT_MAP.get("script_bold"), rest, preserveEntities)}`
        : renderRawFont(FONT_MAP.get("special"), first, preserveEntities),
    },
    {
      name: "VIP Crown + Small Caps",
      styled: rest
        ? `\uD83D\uDC51 ${renderRawFont(FONT_MAP.get("serif_bold"), first, preserveEntities)} \u2022 ${renderRawFont(FONT_MAP.get("small_caps"), rest, preserveEntities)}`
        : `\uD83D\uDC51 ${renderRawFont(FONT_MAP.get("serif_bold"), first, preserveEntities)} \uD83D\uDC51`,
    },
    {
      name: "Breaking News Banner",
      styled: `\uD83D\uDEA8 ${renderRawFont(FONT_MAP.get("sans_bold"), first.toUpperCase(), preserveEntities)}${rest ? ` \u2014 ${renderRawFont(FONT_MAP.get("serif_bi"), rest, preserveEntities)}` : ""}`,
    },
    {
      name: "Verified Pro Tag",
      styled: `\u2705 ${renderRawFont(FONT_MAP.get("sans_bold"), first, preserveEntities)}${rest ? ` | ${renderRawFont(FONT_MAP.get("mono"), rest, preserveEntities)}` : ""}`,
    },
    {
      name: "Neon Fire Combo",
      styled: `\uD83D\uDD25 ${renderRawFont(FONT_MAP.get("gothic_bold"), first, preserveEntities)}${rest ? ` \u2728 ${renderRawFont(FONT_MAP.get("sans_bi"), rest, preserveEntities)}` : ""} \uD83D\uDD25`,
    },
    {
      name: "Emoji Mix + Rainbow",
      styled: rest
        ? `${renderRawFont(FONT_MAP.get("emoji_mix"), first, preserveEntities)}  \uD83C\uDF08 ${renderRawFont(FONT_MAP.get("script_bold"), rest, preserveEntities)}`
        : renderRawFont(FONT_MAP.get("emoji_mix"), first, preserveEntities),
    },
  ];
}

function buildDecorated(text, preserveEntities = true) {
  const clean = normalizeUnicode(String(text || "Hello World").trim()) || "Hello World";
  const b = renderRawFont(FONT_MAP.get("sans_bold"), clean, preserveEntities);
  const sc = renderRawFont(FONT_MAP.get("script_bold"), clean, preserveEntities);
  const sm = renderRawFont(FONT_MAP.get("small_caps"), clean, preserveEntities);
  const g = renderRawFont(FONT_MAP.get("gothic_bold"), clean, preserveEntities);
  return [
    { name: "Royal Crown",   styled: `\uD83D\uDC51\u2500\u2726 ${b} \u2726\u2500\uD83D\uDC51` },
    { name: "Angel Wings",   styled: `\u0F3A\u2605\u5F61 ${sc} \u5F61\u2605\u0F3B` },
    { name: "Cyber Bracket", styled: `\u300E ${b} \u300F` },
    { name: "Starlight",     styled: `\u2727\uFF65\uFF9F: *\u2727 ${sm} \u2727*: \uFF65\uFF9F\u2727` },
    { name: "Flame Banner",  styled: `\uD83D\uDD25\u2501\u2501 ${g} \u2501\u2501\uD83D\uDD25` },
    { name: "Diamond VIP",   styled: `\uD83D\uDC8E \u2022 ${b} \u2022 \uD83D\uDC8E` },
    { name: "Clean Quote",   styled: `\u275D ${sc} \u275E` },
    { name: "Arrow Focus",   styled: `\u27A4 ${b} \u27A4` },
    { name: "Verified Box",  styled: `\u3010\u2705 ${b}\u3011` },
    { name: "Aesthetic Bar", styled: `\u2500\u2500\u2500 \u22C6\u22C5\u2606\u22C5\u22C6 ${sm} \u22C6\u22C5\u2606\u22C5\u22C6 \u2500\u2500\u2500` },
  ];
}

function buildCaseTools(text) {
  const plain = normalizeUnicode(String(text || "Hello World").trim()) || "Hello World";
  const title = plain.replace(/\b\w/g, (c) => c.toUpperCase());
  let alt = "";
  for (let i = 0; i < plain.length; i++) {
    alt += i % 2 === 0 ? plain[i].toLowerCase() : plain[i].toUpperCase();
  }
  return [
    { name: "Clean Plain Text", styled: plain },
    { name: "UPPERCASE",        styled: plain.toUpperCase() },
    { name: "lowercase",        styled: plain.toLowerCase() },
    { name: "Title Case",       styled: title },
    { name: "aLtErNaTiNg",      styled: alt },
    { name: "S P A C E D",      styled: [...plain.toUpperCase()].join(" ") },
    { name: "Reversed",         styled: [...plain].reverse().join("") },
  ];
}

const SYMBOLS_PACK = [
  { name: "Star Divider",     styled: "\u2500\u2500\u2500 \u22C6\u22C5\u2606\u22C5\u22C6 \u2500\u2500\u2500" },
  { name: "Minimal Line",     styled: "\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501" },
  { name: "Sparkle Divider",  styled: "\u22B9\uFF65\uFF9F:\u2727\u2500\u2500\u2500\u2500\u2727:\uFF65\uFF9F\u22B9" },
  { name: "Diamond Line",     styled: "\u25C6\u2500\u2500\u2500\u2500\u2500\u2500\u2726\u2500\u2500\u2500\u2500\u2500\u2500\u25C6" },
  { name: "Crown Pack",       styled: "\uD83D\uDC51 \u2605 \u2726 \u2727 \u2736 \u2728 \u26A1" },
  { name: "Arrow Pack",       styled: "\u27A4 \u279C \u2192 \u27B3 \u27A1\uFE0F \u00BB \u25B8" },
  { name: "Check & Badges",   styled: "\u2705 \u2714 \u2716 \u26A0\uFE0F \uD83D\uDD25 \uD83D\uDCAF \uD83D\uDC8E" },
  { name: "Aesthetic Hearts", styled: "\u2661 \u2665 \u2764\uFE0F\u200D\uD83D\uDD25 \uD83D\uDDA4 \uD83E\uDD0D \u2728" },
  { name: "Happy Hug",        styled: "(\u3065\uFF61\u25D5\u203F\u203F\u25D5\uFF61)\u3065" },
  { name: "Shrug",            styled: "\u00AF\\_(\u30C4)_/\u00AF" },
  { name: "Cool Shades",      styled: "(\u2310\u25A0_\u25A0)" },
  { name: "Table Flip",       styled: "(\u256F\u00B0\u25A1\u00B0)\u256F\uFE35 \u253B\u2501\u253B" },
  { name: "Sparkle Wink",     styled: "(\u2727\u03C9\u2727)" },
  { name: "Flex Strong",      styled: "\u1559(\u141B)\u1557" },
];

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


function safeSlice(str, maxCodePoints) {
  const chars = Array.from(String(str || ""));
  if (chars.length <= maxCodePoints) return chars.join("");
  return chars.slice(0, maxCodePoints).join("");
}

module.exports = {
  safeSlice,
  FONTS,
  FONT_MAP,
  CATEGORIES,
  SYMBOLS_PACK,
  applySmart,
  normalizeUnicode,
  renderFont,
  buildStyleCombos,
  buildDecorated,
  buildCaseTools,
  getFontsByCategory,
  searchFonts,
};
