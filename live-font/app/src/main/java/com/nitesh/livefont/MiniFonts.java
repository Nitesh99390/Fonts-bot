package com.nitesh.livefont;

public final class MiniFonts {

    public static final class Style {
        public final String id;
        public final String name;
        public final String prefix;
        public final String suffix;

        Style(String id, String name, String prefix, String suffix) {
            this.id = id;
            this.name = name;
            this.prefix = prefix;
            this.suffix = suffix;
        }
    }

    public static final Style[] STYLES = new Style[] {
        new Style("normal", "Normal (OFF)", "", ""),
        new Style("special_blue", "Special Blue", "", ""),
        new Style("emoji_mix", "Emoji Mix", "", ""),
        new Style("red_neon", "Red Neon", "\uD83D\uDD34 ", " \uD83D\uDD34"),
        new Style("blue_glow", "Blue Glow", "\uD83D\uDD35 ", " \uD83D\uDD35"),
        new Style("matrix_green", "Matrix Green", "\uD83D\uDFE2 ", " \uD83D\uDFE2"),
        new Style("rainbow_aura", "Rainbow Aura", "\uD83C\uDF08 ", " \uD83C\uDF08"),
        new Style("gold_vip", "Gold VIP", "\u2728 ", " \u2728"),
        new Style("fire_hot", "Fire Bold", "\uD83D\uDD25 ", " \uD83D\uDD25"),
        new Style("script_bold", "Script Bold", "", ""),
        new Style("script_light", "Script Light", "", ""),
        new Style("sans_bold", "Sans Bold", "", ""),
        new Style("sans_bold_ital", "Sans Bold Ital", "", ""),
        new Style("sans_ital", "Sans Italic", "", ""),
        new Style("serif_bold", "Serif Bold", "", ""),
        new Style("gothic_bold", "Gothic Bold", "", ""),
        new Style("double_struck", "Double Struck", "", ""),
        new Style("typewriter", "Typewriter", "", ""),
        new Style("small_caps", "Small Caps", "", ""),
        new Style("wide", "Wide Full", "", ""),
        new Style("circle", "Circle", "", ""),
        new Style("bubble_dark", "Bubble Dark", "", ""),
        new Style("square_color", "Square Color", "", ""),
        new Style("cute_swirl", "Cute Swirl", "", "")
    };

    private static final String[] EMOJI_ALPHA = {
        "\uD83C\uDD70\uFE0F", "\uD83C\uDD71\uFE0F", "\uD83C\uDDE8\u200B", "\uD83C\uDDE9\u200B",
        "\uD83C\uDDEA\u200B", "\uD83C\uDDEB\u200B", "\uD83C\uDDEC\u200B", "\uD83C\uDDED\u200B",
        "\u2139\uFE0F", "\uD83C\uDDEF\u200B", "\uD83C\uDDF0\u200B", "\uD83C\uDDF1\u200B",
        "\u24C2\uFE0F", "\uD83C\uDDF3\u200B", "\uD83C\uDD7E\uFE0F", "\uD83C\uDD7F\uFE0F",
        "\uD83C\uDDF6\u200B", "\uD83C\uDDF7\u200B", "\uD83C\uDDF8\u200B", "\uD83C\uDDF9\u200B",
        "\uD83C\uDDFA\u200B", "\uD83C\uDDFB\u200B", "\uD83C\uDDFC\u200B", "\u274C",
        "\uD83C\uDDFE\u200B", "\uD83C\uDDFF\u200B"
    };

    private static final String SMALL_CAPS =
        "\u1D00\u0299\u1D04\u1D05\u1D07\uA730\u0262\u029C\u026A\u1D0A\u1D0B\u029F\u1D0D" +
        "\u0274\u1D0F\u1D18\u01EB\u0280s\u1D1B\u1D1C\u1D20\u1D21x\u028F\u1D22";

    private static final String CUTE_SWIRL =
        "\u0E04\u0E52\u03C2\u0E54\u0454\u0166\u0E27\u0452\u0E40\u05DF\u043A\u026D\u0E53" +
        "\u0E20\u0E4F\u05E7\u1EE3\u0433\u0E23\u0547\u0E22\u05E9\u0E2C\u05D0\u0E25\u0536";

    private MiniFonts() {}

    public static Style find(String id) {
        if (id != null) {
            for (Style s : STYLES) {
                if (s.id.equals(id)) return s;
            }
        }
        return STYLES[0];
    }

    public static String getName(String id) {
        return find(id).name;
    }

    public static int cursorIndex(String id, String converted) {
        Style s = find(id);
        if (!s.suffix.isEmpty() && converted.endsWith(s.suffix)) {
            return Math.max(s.prefix.length(), converted.length() - s.suffix.length());
        }
        return converted.length();
    }

    public static String convert(String id, String input) {
        if (input == null || input.isEmpty() || "normal".equals(id)) return input == null ? "" : input;
        Style s = find(id);
        String body = input;

        // Strip existing frame prefix/suffix so live typing never duplicates frames
        if (!s.prefix.isEmpty() && body.startsWith(s.prefix)) {
            body = body.substring(s.prefix.length());
        }
        if (!s.suffix.isEmpty()) {
            if (body.endsWith(s.suffix)) {
                body = body.substring(0, body.length() - s.suffix.length());
            } else {
                int idx = body.lastIndexOf(s.suffix);
                if (idx >= 0) {
                    body = body.substring(0, idx) + body.substring(idx + s.suffix.length());
                }
            }
        }

        if (body.isEmpty()) return "";

        String transformed = transformPreservingTokens(s.id, body);
        if (!s.prefix.isEmpty() || !s.suffix.isEmpty()) {
            return s.prefix + transformed + s.suffix;
        }
        return transformed;
    }

    private static String transformPreservingTokens(String id, String text) {
        StringBuilder out = new StringBuilder(text.length() * 2);
        int i = 0;
        int n = text.length();
        while (i < n) {
            char ch = text.charAt(i);
            if (Character.isWhitespace(ch)) {
                out.append(ch);
                i++;
                continue;
            }
            int start = i;
            while (i < n && !Character.isWhitespace(text.charAt(i))) {
                i++;
            }
            String token = text.substring(start, i);
            if (shouldPreserve(token)) {
                out.append(token);
            } else {
                out.append(convertToken(id, token));
            }
        }
        return out.toString();
    }

    private static boolean shouldPreserve(String token) {
        if (token.startsWith("@") || token.startsWith("#") || token.startsWith("/")) return true;
        String lower = token.toLowerCase();
        return lower.startsWith("http://") || lower.startsWith("https://") || lower.startsWith("www.");
    }

    private static String convertToken(String id, String token) {
        StringBuilder sb = new StringBuilder(token.length() * 2);
        for (int i = 0; i < token.length(); ) {
            int cp = token.codePointAt(i);
            int charCount = Character.charCount(cp);
            i += charCount;

            if (cp >= 'A' && cp <= 'Z') {
                appendMapped(sb, id, cp, true);
            } else if (cp >= 'a' && cp <= 'z') {
                appendMapped(sb, id, cp, false);
            } else if (cp >= '0' && cp <= '9') {
                appendDigit(sb, id, cp);
            } else {
                sb.appendCodePoint(cp);
            }
        }
        return sb.toString();
    }

    private static void appendMapped(StringBuilder sb, String id, int cp, boolean upper) {
        int idx = upper ? (cp - 'A') : (cp - 'a');
        switch (id) {
            case "special_blue":
                sb.appendCodePoint(0x1F1E6 + idx).append('\u200B');
                return;
            case "emoji_mix":
                sb.append(EMOJI_ALPHA[idx]);
                return;
            case "red_neon":
            case "blue_glow":
            case "fire_hot":
            case "sans_bold":
                sb.appendCodePoint((upper ? 0x1D5D4 : 0x1D5EE) + idx);
                return;
            case "sans_bold_ital":
                sb.appendCodePoint((upper ? 0x1D63C : 0x1D656) + idx);
                return;
            case "sans_ital":
                sb.appendCodePoint((upper ? 0x1D608 : 0x1D622) + idx);
                return;
            case "gold_vip":
            case "serif_bold":
                sb.appendCodePoint((upper ? 0x1D400 : 0x1D41A) + idx);
                return;
            case "rainbow_aura":
            case "script_bold":
                sb.appendCodePoint((upper ? 0x1D4D0 : 0x1D4EA) + idx);
                return;
            case "script_light":
                sb.appendCodePoint(scriptLightCp(idx, upper));
                return;
            case "gothic_bold":
                sb.appendCodePoint((upper ? 0x1D56C : 0x1D586) + idx);
                return;
            case "double_struck":
                sb.appendCodePoint(doubleStruckCp(idx, upper));
                return;
            case "matrix_green":
            case "typewriter":
                sb.appendCodePoint((upper ? 0x1D670 : 0x1D68A) + idx);
                return;
            case "small_caps":
                if (upper) {
                    sb.appendCodePoint(cp);
                } else {
                    sb.append(SMALL_CAPS.charAt(idx));
                }
                return;
            case "wide":
                sb.appendCodePoint((upper ? 0xFF21 : 0xFF41) + idx);
                return;
            case "circle":
                sb.appendCodePoint((upper ? 0x24B6 : 0x24D0) + idx);
                return;
            case "bubble_dark":
                sb.appendCodePoint(0x1F150 + idx);
                return;
            case "square_color":
                sb.appendCodePoint(0x1F170 + idx);
                return;
            case "cute_swirl":
                sb.append(CUTE_SWIRL.charAt(idx));
                return;
            default:
                sb.appendCodePoint(cp);
        }
    }

    private static void appendDigit(StringBuilder sb, String id, int cp) {
        int d = cp - '0';
        switch (id) {
            case "red_neon":
            case "blue_glow":
            case "fire_hot":
            case "sans_bold":
                sb.appendCodePoint(0x1D7EC + d);
                return;
            case "gold_vip":
            case "serif_bold":
                sb.appendCodePoint(0x1D7CE + d);
                return;
            case "double_struck":
                sb.appendCodePoint(0x1D7D8 + d);
                return;
            case "matrix_green":
            case "typewriter":
                sb.appendCodePoint(0x1D7F6 + d);
                return;
            case "wide":
                sb.appendCodePoint(0xFF10 + d);
                return;
            case "circle":
                sb.appendCodePoint(d == 0 ? 0x24EA : (0x2460 + d - 1));
                return;
            case "emoji_mix":
                sb.append((char) cp).append("\uFE0F\u20E3");
                return;
            default:
                sb.appendCodePoint(cp);
        }
    }

    private static int scriptLightCp(int idx, boolean upper) {
        if (upper) {
            switch (idx) {
                case 1: return 0x212C; // B
                case 4: return 0x2130; // E
                case 5: return 0x2131; // F
                case 7: return 0x210B; // H
                case 8: return 0x2110; // I
                case 11: return 0x2112; // L
                case 12: return 0x2133; // M
                case 17: return 0x211B; // R
                default: return 0x1D49C + idx;
            }
        } else {
            switch (idx) {
                case 4: return 0x212F; // e
                case 6: return 0x210A; // g
                case 14: return 0x2134; // o
                default: return 0x1D4B6 + idx;
            }
        }
    }

    private static int doubleStruckCp(int idx, boolean upper) {
        if (upper) {
            switch (idx) {
                case 2: return 0x2102; // C
                case 7: return 0x210D; // H
                case 13: return 0x2115; // N
                case 15: return 0x2119; // P
                case 16: return 0x211A; // Q
                case 17: return 0x211D; // R
                case 25: return 0x2124; // Z
                default: return 0x1D538 + idx;
            }
        }
        return 0x1D552 + idx;
    }
}
