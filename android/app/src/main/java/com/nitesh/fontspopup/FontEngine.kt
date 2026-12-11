package com.nitesh.fontspopup

data class FontStyle(
    val id: String,
    val cat: String,
    val name: String,
    val prefix: String = "",
    val suffix: String = "",
    val transform: (String) -> String
)

object FontEngine {
    private val PRESERVE_RE = Regex("(https?://\\S+|t\\.me/\\S+|@[a-zA-Z0-9_]{3,32}|#[a-zA-Z0-9_]+)")

    private fun cp(codePoint: Int): String = String(Character.toChars(codePoint))

    private fun mapOffset(
        str: String,
        upperStart: Int?,
        lowerStart: Int?,
        digitStart: Int? = null,
        overrides: Map<Char, String> = emptyMap()
    ): String {
        val sb = StringBuilder(str.length * 2)
        for (ch in str) {
            val ov = overrides[ch]; if (ov != null) { sb.append(ov); continue }
            val code = ch.code
            when {
                upperStart != null && code in 65..90 -> sb.append(cp(upperStart + (code - 65)))
                lowerStart != null && code in 97..122 -> sb.append(cp(lowerStart + (code - 97)))
                digitStart != null && code in 48..57 -> sb.append(cp(digitStart + (code - 48)))
                else -> sb.append(ch)
            }
        }
        return sb.toString()
    }

    private fun mapTable(str: String, table: Map<Char, String>, lower: Boolean = false): String {
        val sb = StringBuilder(str.length * 2)
        for (ch in str) {
            val key = if (lower) ch.lowercaseChar() else ch
            sb.append(table[key] ?: ch.toString())
        }
        return sb.toString()
    }

    private fun mapFullwidth(str: String): String {
        val sb = StringBuilder(str.length * 2)
        for (ch in str) {
            val c = ch.code
            when {
                c in 33..126 -> sb.append(cp(c + 0xFEE0))
                ch == ' ' -> sb.append('\u3000')
                else -> sb.append(ch)
            }
        }
        return sb.toString()
    }

    private fun mapUpperBlock(str: String, base: Int): String {
        val sb = StringBuilder(str.length * 2)
        for (ch in str) {
            val c = ch.uppercaseChar().code
            if (c in 65..90) sb.append(cp(base + (c - 65))) else sb.append(ch)
        }
        return sb.toString()
    }

    private fun mapRegionalBlue(str: String, withKeycapDigits: Boolean = false): String {
        val sb = StringBuilder(str.length * 3)
        for (ch in str) {
            val c = ch.uppercaseChar().code
            when {
                c in 65..90 -> sb.append(cp(0x1F1E6 + (c - 65))).append('\u200B')
                withKeycapDigits && ch.code in 48..57 -> sb.append(ch).append("\uFE0F\u20E3")
                ch == ' ' -> sb.append("  ")
                else -> sb.append(ch)
            }
        }
        return sb.toString().trim()
    }

    private val EMOJI_MAP = mapOf(
        'A' to "\uD83C\uDD70\uFE0F",
        'B' to "\uD83C\uDD71\uFE0F",
        'O' to "\uD83C\uDD7E\uFE0F",
        'P' to "\uD83C\uDD7F\uFE0F",
        'I' to "\u2139\uFE0F",
        'M' to "\u24C2\uFE0F",
        'X' to "\u274C",
        '!' to "\u2757",
        '?' to "\u2753"
    )

    private fun mapEmojiMix(str: String): String {
        val sb = StringBuilder(str.length * 3)
        for (ch in str) {
            val up = ch.uppercaseChar()
            val em = EMOJI_MAP[up]; if (em != null) { sb.append(em); continue }
            if (ch.code in 48..57) {
                sb.append(ch).append("\uFE0F\u20E3")
                continue
            }
            val uc = up.code
            when {
                uc in 65..90 -> sb.append(cp(0x1F1E6 + (uc - 65))).append('\u200B')
                ch == ' ' -> sb.append("  ")
                else -> sb.append(ch)
            }
        }
        return sb.toString().trim()
    }

    private fun addCombining(str: String, mark: String): String {
        val sb = StringBuilder(str.length * 2)
        for (ch in str) {
            sb.append(ch)
            if (!ch.isWhitespace()) sb.append(mark)
        }
        return sb.toString()
    }

    private val SCRIPT_OV = mapOf(
        'B' to "\u212C", 'E' to "\u2130", 'F' to "\u2131", 'H' to "\u210B",
        'I' to "\u2110", 'L' to "\u2112", 'M' to "\u2133", 'R' to "\u211B",
        'e' to "\u212F", 'g' to "\u210A", 'o' to "\u2134"
    )
    private val FRAKTUR_OV = mapOf(
        'C' to "\u212D", 'H' to "\u210C", 'I' to "\u2111", 'R' to "\u211C", 'Z' to "\u2128"
    )
    private val DOUBLE_OV = mapOf(
        'C' to "\u2102", 'H' to "\u210D", 'N' to "\u2115", 'P' to "\u2119",
        'Q' to "\u211A", 'R' to "\u211D", 'Z' to "\u2124"
    )

    private fun pairs(keys: String, values: List<String>): Map<Char, String> =
        keys.indices.associate { keys[it] to values[it] }

    private val SMALL_CAPS = pairs(
        "abcdefghijklmnopqrstuvwxyz",
        listOf("ᴀ","ʙ","ᴄ","ᴅ","ᴇ","ꜰ","ɢ","ʜ","ɪ","ᴊ","ᴋ","ʟ","ᴍ","ɴ","ᴏ","ᴘ","ǫ","ʀ","ꜱ","ᴛ","ᴜ","ᴠ","ᴡ","x","ʏ","ᴢ")
    )
    private val SUPERSCRIPT = pairs(
        "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789",
        listOf(
            "ᵃ","ᵇ","ᶜ","ᵈ","ᵉ","ᶠ","ᵍ","ʰ","ⁱ","ʲ","ᵏ","ˡ","ᵐ","ⁿ","ᵒ","ᵖ","ᵠ","ʳ","ˢ","ᵗ","ᵘ","ᵛ","ʷ","ˣ","ʸ","ᶻ",
            "ᴬ","ᴮ","ᶜ","ᴰ","ᴱ","ᶠ","ᴳ","ᴴ","ᴵ","ᴶ","ᴷ","ᴸ","ᴹ","ᴺ","ᴼ","ᴾ","ᵠ","ᴿ","ˢ","ᵀ","ᵁ","ⱽ","ᵂ","ˣ","ʸ","ᶻ",
            "⁰","¹","²","³","⁴","⁵","⁶","⁷","⁸","⁹"
        )
    )
    private val ANDALUSIA = pairs(
        "abcdefghijklmnopqrstuvwxyz",
        listOf("α","в","¢","∂","є","ƒ","g","н","ι","נ","к","ℓ","м","η","σ","ρ","q","я","ѕ","т","υ","ν","ω","χ","у","z")
    )
    private val MANGA = pairs(
        "abcdefghijklmnopqrstuvwxyz",
        listOf("卂","乃","匚","ᗪ","乇","千","Ꮆ","卄","丨","ﾌ","Ҝ","ㄥ","爪","几","ㄖ","卩","Ɋ","尺","丂","ㄒ","ㄩ","ᐯ","山","乂","ㄚ","乙")
    )
    private val RUNES = pairs(
        "abcdefghijklmnopqrstuvwxyz",
        listOf("ል","ጌ","ር","ዕ","ቿ","ቻ","ኗ","ዘ","ጎ","ጋ","ጕ","ረ","ጠ","ክ","ዐ","የ","Ɋ","ዪ","ነ","ፕ","ሀ","ሀ","ሠ","ሸ","ሃ","ጊ")
    )
    private val LADYBUG = pairs(
        "abcdefghijklmnopqrstuvwxyz",
        listOf("ꍏ","ꌃ","ꏳ","ꀷ","ꏂ","ꎇ","ꁅ","ꀍ","ꀤ","ꀭ","ꀘ","꒒","ꂵ","ꈤ","ꂦ","ꉣ","ꆰ","ꋪ","ꌚ","꓄","ꀎ","ꃴ","ꅐ","ꉧ","ꌩ","ꁴ")
    )
    private val CUTE = pairs(
        "abcdefghijklmnopqrstuvwxyz",
        listOf("ค","๒","ς","๔","є","Ŧ","ɠ","ђ","เ","ן","к","ɭ","๓","ภ","๏","ק","ợ","г","ร","Շ","ย","ש","ฬ","א","ץ","չ")
    )
    private val GREEK_CHIC = pairs(
        "abcdefghijklmnopqrstuvwxyz",
        listOf("ǟ","ɮ","ƈ","ɖ","ɛ","ʄ","ɢ","ɦ","ɨ","ʝ","ӄ","ʟ","ʍ","ռ","օ","ք","զ","ʀ","ֆ","ȶ","ʊ","ʋ","ա","Ӽ","ʏ","ʐ")
    )
    private val PAREN = pairs(
        "abcdefghijklmnopqrstuvwxyz",
        listOf("⒜","⒝","⒞","⒟","⒠","⒡","⒢","⒣","⒤","⒥","⒦","⒧","⒨","⒩","⒪","⒫","⒬","⒭","⒮","⒯","⒰","⒱","⒲","⒳","⒴","⒵")
    )
    private val UPSIDE = pairs(
        "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ!?.,()[]",
        listOf(
            "ɐ","q","ɔ","p","ǝ","ɟ","ƃ","ɥ","ᴉ","ɾ","ʞ","ן","ɯ","u","o","d","b","ɹ","s","ʇ","n","ʌ","ʍ","x","ʎ","z",
            "∀","𐐒","Ɔ","ᗡ","Ǝ","Ⅎ","⅁","H","I","ſ","⋊","˥","W","N","O","Ԁ","Ό","ᴚ","S","⊥","∩","Λ","M","X","⅄","Z",
            "¡","¿","˙","'",")","(","]","["
        )
    )

    private val sansBold: (String) -> String = { mapOffset(it, 0x1D5D4, 0x1D5EE, 0x1D7EC) }
    private val serifBold: (String) -> String = { mapOffset(it, 0x1D400, 0x1D41A, 0x1D7CE) }
    private val scriptBold: (String) -> String = { mapOffset(it, 0x1D4D0, 0x1D4EA) }
    private val scriptLight: (String) -> String = { mapOffset(it, 0x1D49C, 0x1D4B6, null, SCRIPT_OV) }
    private val sansBI: (String) -> String = { mapOffset(it, 0x1D63C, 0x1D656) }
    private val serifBI: (String) -> String = { mapOffset(it, 0x1D468, 0x1D482) }
    private val gothicBold: (String) -> String = { mapOffset(it, 0x1D56C, 0x1D586) }
    private val doubleStruck: (String) -> String = { mapOffset(it, 0x1D538, 0x1D552, 0x1D7D8, DOUBLE_OV) }
    private val monoType: (String) -> String = { mapOffset(it, 0x1D670, 0x1D68A, 0x1D7F6) }

    val CATEGORIES = listOf(
        "all" to "All",
        "fav" to "⭐ Fav",
        "color" to "🎨 Color",
        "classic" to "Classic",
        "fancy" to "Fancy",
        "bio" to "Bio"
    )

    val FONTS: List<FontStyle> = listOf(
        // Classic (16)
        FontStyle("script_bold", "classic", "Script Bold", transform = scriptBold),
        FontStyle("script", "classic", "Script Light", transform = scriptLight),
        FontStyle("sans_bold", "classic", "Sans Bold", transform = sansBold),
        FontStyle("sans_bi", "classic", "Sans Bold Ital", transform = sansBI),
        FontStyle("sans_i", "classic", "Sans Italic") { mapOffset(it, 0x1D608, 0x1D622) },
        FontStyle("sans_clean", "classic", "Sans Clean") { mapOffset(it, 0x1D5A0, 0x1D5BA, 0x1D7E2) },
        FontStyle("serif_bold", "classic", "Serif Bold", transform = serifBold),
        FontStyle("serif_bi", "classic", "Serif Bold Ital", transform = serifBI),
        FontStyle("serif_i", "classic", "Serif Italic") { mapOffset(it, 0x1D434, 0x1D44E, null, mapOf('h' to "\u210E")) },
        FontStyle("gothic_bold", "classic", "Gothic Bold", transform = gothicBold),
        FontStyle("gothic", "classic", "Gothic Classic") { mapOffset(it, 0x1D504, 0x1D51E, null, FRAKTUR_OV) },
        FontStyle("double", "classic", "Double Struck", transform = doubleStruck),
        FontStyle("mono", "classic", "Typewriter", transform = monoType),
        FontStyle("small_caps", "classic", "Small Caps") { mapTable(it, SMALL_CAPS, true) },
        FontStyle("tiny", "classic", "Tiny Mini") { mapTable(it, SUPERSCRIPT, false) },
        FontStyle("wide", "classic", "Aesthetic Wide") { mapFullwidth(it) },

        // Color & Emoji (12)
        FontStyle("special", "color", "Special Blue") { mapRegionalBlue(it, false) },
        FontStyle("blue_keycap", "color", "Blue Keycaps") { mapRegionalBlue(it, true) },
        FontStyle("emoji_mix", "color", "Emoji Mix") { mapEmojiMix(it) },
        FontStyle("square_dark", "color", "Square Color") { mapUpperBlock(it, 0x1F170) },
        FontStyle("neon_red", "color", "Red Neon", "\uD83D\uDD34 ", " \uD83D\uDD34", sansBold),
        FontStyle("neon_blue", "color", "Blue Glow", "\uD83D\uDC99 ", " \uD83D\uDC99", serifBI),
        FontStyle("neon_green", "color", "Matrix Green", "\uD83D\uDFE2 ", " \uD83D\uDFE2", monoType),
        FontStyle("rainbow", "color", "Rainbow Aura", "\uD83C\uDF08 ", " \uD83C\uDF08", scriptBold),
        FontStyle("gold_vip", "color", "Gold VIP", "\u2728\uD83D\uDC51 ", " \uD83D\uDC51\u2728", serifBold),
        FontStyle("purple_aura", "color", "Purple Aura", "\uD83D\uDD2E ", " \uD83D\uDD2E", scriptLight),
        FontStyle("cyber_pink", "color", "Cyber Pink", "\u26A1\uD83C\uDF38 ", " \uD83C\uDF38\u26A1", sansBI),
        FontStyle("ruby_badge", "color", "Ruby Badge", "\u2666\uFE0F ", " \u2666\uFE0F", doubleStruck),

        // Fancy & Aesthetic (18)
        FontStyle("circle", "fancy", "Circle Outline") { mapOffset(it, 0x24B6, 0x24D0) },
        FontStyle("circle_dark", "fancy", "Circle Dark") { mapUpperBlock(it, 0x1F150) },
        FontStyle("square", "fancy", "Square Outline") { mapUpperBlock(it, 0x1F130) },
        FontStyle("paren", "fancy", "Parenthesized") { mapTable(it, PAREN, true) },
        FontStyle("andalusia", "fancy", "Andalusia") { mapTable(it, ANDALUSIA, true) },
        FontStyle("manga", "fancy", "Manga Style") { mapTable(it, MANGA, true) },
        FontStyle("ladybug", "fancy", "Ladybug") { mapTable(it, LADYBUG, true) },
        FontStyle("runes", "fancy", "Runes") { mapTable(it, RUNES, true) },
        FontStyle("cute", "fancy", "Cute Swirl") { mapTable(it, CUTE, true) },
        FontStyle("greek", "fancy", "Greek Chic") { mapTable(it, GREEK_CHIC, true) },
        FontStyle("stop", "fancy", "Stop Sign") { addCombining(it, "\u20E0") },
        FontStyle("frozen", "fancy", "Frozen") { addCombining(it, "\u26B2") },
        FontStyle("clouds", "fancy", "Clouds") { addCombining(it, "\u035C") },
        FontStyle("happy", "fancy", "Happy") { addCombining(it, "\u0306\u0308") },
        FontStyle("sad", "fancy", "Sad Slash") { addCombining(it, "\u0338") },
        FontStyle("underline", "fancy", "Underlined") { addCombining(it, "\u0332") },
        FontStyle("strike", "fancy", "Strikethrough") { addCombining(it, "\u0336") },
        FontStyle("upside", "fancy", "Upside Down") { it.reversed().map { c -> UPSIDE[c] ?: c.toString() }.joinToString("") },

        // Bio & Frames (18)
        FontStyle("sparkle", "bio", "Sparkle Frame", "\u2728 ", " \u2728", serifBold),
        FontStyle("brackets", "bio", "Bracket Frame", "\u300E ", " \u300F", sansBold),
        FontStyle("royal", "bio", "Royal Wings", "\u0F3A ", " \u0F3B", scriptBold),
        FontStyle("fire", "bio", "Fire Frame", "\uD83D\uDD25 ", " \uD83D\uDD25", sansBold),
        FontStyle("crown", "bio", "Crown VIP", "\uD83D\uDC51 ", " \uD83D\uDC51", serifBold),
        FontStyle("bolt", "bio", "Lightning", "\u26A1 ", " \u26A1", sansBI),
        FontStyle("neon", "bio", "Neon Brackets", "\u3010 ", " \u3011", sansBold),
        FontStyle("heart", "bio", "Heart Frame", "\u2764\uFE0F ", " \u2764\uFE0F", scriptBold),
        FontStyle("star", "bio", "Star Ribbon", "\u2605\u5F61 ", " \u5F61\u2605", serifBold),
        FontStyle("diamond", "bio", "Diamond Glow", "\uD83D\uDC8E ", " \uD83D\uDC8E", sansBold),
        FontStyle("bio_legend", "bio", "Bio Legend", "\u0F3A\u0FC6 ", " \u0FC6\u0F3B", gothicBold),
        FontStyle("bio_king", "bio", "Bio King", "\u0FD0\u0FC6", "\u0FC6\u0FD0", serifBold),
        FontStyle("bio_flower", "bio", "Bio Blossom", "\u25E6\u2022\u25CF\u25C9\u273F ", " \u273F\u25C9\u25CF\u2022\u25E6", scriptBold),
        FontStyle("bio_wings", "bio", "Angel Wings", "\u0890 ", " \u0891", sansBold),
        FontStyle("bio_cyber", "bio", "Cyber Glitch", "\u300E\u26A1", "\u26A1\u300F", sansBI),
        FontStyle("bio_star", "bio", "Nova Star", "\u2726\u2022\u2500 ", " \u2500\u2022\u2726") { mapTable(it, SMALL_CAPS, true) },
        FontStyle("bio_wave", "bio", "Aesthetic Wave", "\u2022\u00B0\u00AF`\u2022\u2022 ", " \u2022\u2022\u00B4\u00AF\u00B0\u2022", serifBI),
        FontStyle("bio_spaced", "bio", "Spaced Caps") { it.uppercase().toCharArray().joinToString(" ") }
    )

    fun render(font: FontStyle, text: String, preserveLinks: Boolean = true): String {
        val inner = if (!preserveLinks) {
            font.transform(text)
        } else {
            val sb = StringBuilder()
            var last = 0
            for (m in PRESERVE_RE.findAll(text)) {
                if (m.range.first > last) sb.append(font.transform(text.substring(last, m.range.first)))
                sb.append(m.value)
                last = m.range.last + 1
            }
            if (last < text.length) sb.append(font.transform(text.substring(last)))
            sb.toString()
        }
        return "${font.prefix}$inner${font.suffix}"
    }
}
