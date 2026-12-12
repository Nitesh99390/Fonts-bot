package com.nitesh.livefont;

import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.inputmethodservice.InputMethodService;
import android.os.Handler;
import android.os.Looper;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputConnection;
import android.view.inputmethod.InputMethodManager;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.TextView;

import java.util.ArrayList;
import java.util.List;

public class FontImeService extends InputMethodService {

    private static final int BG_KB = Color.parseColor("#0D1117");
    private static final int BG_KEY = Color.parseColor("#21262D");
    private static final int BG_KEY_ALT = Color.parseColor("#30363D");
    private static final int BG_ENTER = Color.parseColor("#1F6FEB");
    private static final int GREEN = Color.parseColor("#2EA043");
    private static final int TEXT_MAIN = Color.parseColor("#E6EDF3");
    private static final int TEXT_SUB = Color.parseColor("#8B949E");

    private static final String[] ROW_NUM = {"1","2","3","4","5","6","7","8","9","0"};
    private static final String[] ROW1_ABC = {"q","w","e","r","t","y","u","i","o","p"};
    private static final String[] ROW2_ABC = {"a","s","d","f","g","h","j","k","l"};
    private static final String[] ROW3_ABC = {"z","x","c","v","b","n","m"};

    private static final String[] ROW1_SYM = {"@","#","\u20B9","_","&","-","+","(",")","/"};
    private static final String[] ROW2_SYM = {"*","\"","'",":",";","!","?","~","\\"};
    private static final String[] ROW3_SYM = {",",".","=","<",">","[","]"};

    private SharedPreferences prefs;
    private String activeFontId = "special_blue";
    private boolean isShifted = false;
    private boolean isCapsLock = false;
    private boolean isSymbols = false;
    private boolean isPasswordField = false;
    private long lastShiftTap = 0L;

    private final List<TextView> letterKeys = new ArrayList<>();
    private final List<TextView> fontPills = new ArrayList<>();
    private TextView shiftKey;
    private TextView modeKey;
    private TextView spaceKey;

    private final Handler repeatHandler = new Handler(Looper.getMainLooper());
    private final Runnable backspaceRunnable = new Runnable() {
        @Override
        public void run() {
            deleteOneGrapheme();
            repeatHandler.postDelayed(this, 55L);
        }
    };

    @Override
    public View onCreateInputView() {
        prefs = getSharedPreferences("lf", MODE_PRIVATE);
        activeFontId = prefs.getString("font", "special_blue");

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(BG_KB);
        root.setPadding(dp(4), dp(6), dp(4), dp(10));

        // 1. Scrollable Font Selector Strip
        HorizontalScrollView stripScroll = new HorizontalScrollView(this);
        stripScroll.setHorizontalScrollBarEnabled(false);
        LinearLayout strip = new LinearLayout(this);
        strip.setOrientation(LinearLayout.HORIZONTAL);
        strip.setPadding(dp(2), dp(0), dp(2), dp(6));

        fontPills.clear();
        for (MiniFonts.Style style : MiniFonts.STYLES) {
            TextView pill = new TextView(this);
            pill.setText(style.name);
            pill.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
            pill.setTypeface(null, Typeface.BOLD);
            pill.setGravity(Gravity.CENTER);
            pill.setPadding(dp(11), dp(6), dp(11), dp(6));
            pill.setTag(style.id);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT
            );
            lp.rightMargin = dp(6);
            pill.setLayoutParams(lp);
            pill.setOnClickListener(v -> {
                activeFontId = style.id;
                prefs.edit().putString("font", activeFontId).apply();
                refreshFontBar();
                refreshKeyLabels();
            });
            fontPills.add(pill);
            strip.addView(pill);
        }
        stripScroll.addView(strip);
        root.addView(stripScroll);

        letterKeys.clear();

        // 2. Number Row
        root.addView(buildNumberRow());

        // 3. Row 1 (10 keys)
        LinearLayout r1 = makeRow();
        for (int i = 0; i < ROW1_ABC.length; i++) {
            TextView k = makeCharKey(1f);
            k.setTag(new String[]{ROW1_ABC[i], ROW1_SYM[i]});
            letterKeys.add(k);
            r1.addView(k);
        }
        root.addView(r1);

        // 4. Row 2 (9 keys, slight horizontal padding)
        LinearLayout r2 = makeRow();
        r2.setPadding(dp(14), 0, dp(14), 0);
        for (int i = 0; i < ROW2_ABC.length; i++) {
            TextView k = makeCharKey(1f);
            k.setTag(new String[]{ROW2_ABC[i], ROW2_SYM[i]});
            letterKeys.add(k);
            r2.addView(k);
        }
        root.addView(r2);

        // 5. Row 3 (Shift + 7 keys + Backspace)
        LinearLayout r3 = makeRow();
        shiftKey = makeActionKey("\u21E7", 1.45f, BG_KEY_ALT);
        shiftKey.setOnClickListener(v -> {
            if (isSymbols) return;
            long now = System.currentTimeMillis();
            if (isShifted && !isCapsLock && (now - lastShiftTap) < 350L) {
                isCapsLock = true;
            } else if (isCapsLock) {
                isCapsLock = false;
                isShifted = false;
            } else {
                isShifted = !isShifted;
            }
            lastShiftTap = now;
            refreshKeyLabels();
        });
        r3.addView(shiftKey);

        for (int i = 0; i < ROW3_ABC.length; i++) {
            TextView k = makeCharKey(1f);
            k.setTag(new String[]{ROW3_ABC[i], ROW3_SYM[i]});
            letterKeys.add(k);
            r3.addView(k);
        }

        TextView delKey = makeActionKey("\u232B", 1.45f, BG_KEY_ALT);
        delKey.setOnTouchListener((v, ev) -> {
            int act = ev.getAction();
            if (act == MotionEvent.ACTION_DOWN) {
                deleteOneGrapheme();
                repeatHandler.removeCallbacks(backspaceRunnable);
                repeatHandler.postDelayed(backspaceRunnable, 360L);
                v.setAlpha(0.6f);
                return true;
            } else if (act == MotionEvent.ACTION_UP || act == MotionEvent.ACTION_CANCEL) {
                repeatHandler.removeCallbacks(backspaceRunnable);
                v.setAlpha(1f);
                return true;
            }
            return false;
        });
        r3.addView(delKey);
        root.addView(r3);

        // 6. Row 4 (?123 + Globe + Space + . + Enter)
        LinearLayout r4 = makeRow();
        modeKey = makeActionKey("?123", 1.4f, BG_KEY_ALT);
        modeKey.setOnClickListener(v -> {
            isSymbols = !isSymbols;
            refreshKeyLabels();
        });
        r4.addView(modeKey);

        TextView globeKey = makeActionKey("\uD83C\uDF10", 1.15f, BG_KEY_ALT);
        globeKey.setOnClickListener(v -> switchKeyboard());
        r4.addView(globeKey);

        spaceKey = makeActionKey("", 4.2f, BG_KEY);
        spaceKey.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        spaceKey.setTextColor(TEXT_SUB);
        spaceKey.setOnClickListener(v -> commitRaw(" "));
        r4.addView(spaceKey);

        TextView dotKey = makeActionKey(".", 1.0f, BG_KEY);
        dotKey.setOnClickListener(v -> commitRaw("."));
        r4.addView(dotKey);

        TextView enterKey = makeActionKey("\u21B5", 1.6f, BG_ENTER);
        enterKey.setOnClickListener(v -> handleEnter());
        r4.addView(enterKey);
        root.addView(r4);

        refreshFontBar();
        refreshKeyLabels();
        return root;
    }

    @Override
    public void onStartInputView(EditorInfo info, boolean restarting) {
        super.onStartInputView(info, restarting);
        if (prefs == null) prefs = getSharedPreferences("lf", MODE_PRIVATE);
        activeFontId = prefs.getString("font", "special_blue");
        isPasswordField = isPasswordInput(info);
        isSymbols = false;
        refreshFontBar();
        refreshKeyLabels();
    }

    private LinearLayout buildNumberRow() {
        LinearLayout row = makeRow();
        for (String d : ROW_NUM) {
            TextView k = new TextView(this);
            k.setText(d);
            k.setTextColor(TEXT_MAIN);
            k.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
            k.setGravity(Gravity.CENTER);
            k.setBackground(keyBg(BG_KEY));
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(36), 1f);
            lp.setMargins(dp(2), dp(2), dp(2), dp(3));
            k.setLayoutParams(lp);
            k.setOnClickListener(v -> commitTypedChar(d.charAt(0)));
            row.addView(k);
        }
        return row;
    }

    private LinearLayout makeRow() {
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER);
        row.setLayoutParams(new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        ));
        return row;
    }

    private TextView makeCharKey(float weight) {
        TextView k = new TextView(this);
        k.setTextColor(TEXT_MAIN);
        k.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        k.setGravity(Gravity.CENTER);
        k.setBackground(keyBg(BG_KEY));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(44), weight);
        lp.setMargins(dp(2), dp(3), dp(2), dp(3));
        k.setLayoutParams(lp);
        k.setOnClickListener(v -> {
            String[] pair = (String[]) v.getTag();
            String raw = isSymbols ? pair[1] : pair[0];
            char ch = raw.charAt(0);
            if (!isSymbols && (isShifted || isCapsLock)) {
                ch = Character.toUpperCase(ch);
            }
            commitTypedChar(ch);
            if (isShifted && !isCapsLock) {
                isShifted = false;
                refreshKeyLabels();
            }
        });
        return k;
    }

    private TextView makeActionKey(String label, float weight, int bgColor) {
        TextView k = new TextView(this);
        k.setText(label);
        k.setTextColor(TEXT_MAIN);
        k.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        k.setTypeface(null, Typeface.BOLD);
        k.setGravity(Gravity.CENTER);
        k.setBackground(keyBg(bgColor));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, dp(44), weight);
        lp.setMargins(dp(2), dp(3), dp(2), dp(3));
        k.setLayoutParams(lp);
        return k;
    }

    private void commitTypedChar(char ch) {
        InputConnection ic = getCurrentInputConnection();
        if (ic == null) return;

        if (isPasswordField || "normal".equals(activeFontId)) {
            ic.commitText(String.valueOf(ch), 1);
            return;
        }

        MiniFonts.Style style = MiniFonts.find(activeFontId);
        String out = MiniFonts.convertChar(style.id, ch);

        if (!style.prefix.isEmpty() && !style.suffix.isEmpty()) {
            CharSequence before = ic.getTextBeforeCursor(2, 0);
            CharSequence after = ic.getTextAfterCursor(style.suffix.length() + 2, 0);
            boolean atEmptyStart = (before == null || before.length() == 0);
            boolean hasSuffixAhead = (after != null && after.toString().startsWith(style.suffix));
            if (atEmptyStart && !hasSuffixAhead) {
                ic.commitText(style.prefix + out, 1);
                ic.commitText(style.suffix, 0);
                return;
            }
        }
        ic.commitText(out, 1);
    }

    private void commitRaw(String text) {
        InputConnection ic = getCurrentInputConnection();
        if (ic != null) ic.commitText(text, 1);
    }

    private void deleteOneGrapheme() {
        InputConnection ic = getCurrentInputConnection();
        if (ic == null) return;

        CharSequence selected = ic.getSelectedText(0);
        if (selected != null && selected.length() > 0) {
            ic.commitText("", 1);
            return;
        }

        CharSequence before = ic.getTextBeforeCursor(6, 0);
        if (before == null || before.length() == 0) return;

        int end = before.length();
        int idx = end - 1;

        // Skip trailing zero-width space, keycap combining mark, or variation selector
        while (idx > 0) {
            char c = before.charAt(idx);
            if (c == '\u200B' || c == '\uFE0F' || c == '\u20E3') {
                idx--;
            } else {
                break;
            }
        }
        // If current char is a low surrogate, include its preceding high surrogate
        if (idx > 0 && Character.isLowSurrogate(before.charAt(idx))) {
            idx--;
        }
        int deleteLen = end - idx;
        ic.deleteSurroundingText(Math.max(1, deleteLen), 0);
    }

    private void handleEnter() {
        InputConnection ic = getCurrentInputConnection();
        if (ic == null) return;
        EditorInfo info = getCurrentInputEditorInfo();
        if (info != null && (info.imeOptions & EditorInfo.IME_FLAG_NO_ENTER_ACTION) == 0) {
            int action = info.imeOptions & EditorInfo.IME_MASK_ACTION;
            if (action == EditorInfo.IME_ACTION_SEND
                    || action == EditorInfo.IME_ACTION_SEARCH
                    || action == EditorInfo.IME_ACTION_GO
                    || action == EditorInfo.IME_ACTION_DONE
                    || action == EditorInfo.IME_ACTION_NEXT) {
                ic.performEditorAction(action);
                return;
            }
        }
        ic.commitText("\n", 1);
    }

    private void switchKeyboard() {
        boolean switched = switchToNextInputMethod(false);
        if (!switched) {
            InputMethodManager imm = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
            if (imm != null) imm.showInputMethodPicker();
        }
    }

    private void refreshFontBar() {
        for (TextView pill : fontPills) {
            String id = (String) pill.getTag();
            boolean active = id.equals(activeFontId);
            pill.setBackground(pillBg(active ? GREEN : BG_KEY, active ? GREEN : BG_KEY_ALT));
            pill.setTextColor(active ? Color.WHITE : TEXT_MAIN);
        }
        if (spaceKey != null) {
            String label = isPasswordField
                ? "Normal (Password Safe)"
                : MiniFonts.find(activeFontId).name;
            spaceKey.setText(label);
        }
    }

    private void refreshKeyLabels() {
        for (TextView k : letterKeys) {
            String[] pair = (String[]) k.getTag();
            String raw = isSymbols ? pair[1] : pair[0];
            if (!isSymbols && (isShifted || isCapsLock)) {
                raw = raw.toUpperCase();
            }
            k.setText(raw);
        }
        if (shiftKey != null) {
            shiftKey.setText(isCapsLock ? "\u21EA" : "\u21E7");
            shiftKey.setBackground(keyBg((isShifted || isCapsLock) && !isSymbols ? GREEN : BG_KEY_ALT));
        }
        if (modeKey != null) {
            modeKey.setText(isSymbols ? "ABC" : "?123");
        }
    }

    private boolean isPasswordInput(EditorInfo info) {
        if (info == null) return false;
        int cls = info.inputType & InputType.TYPE_MASK_CLASS;
        int var = info.inputType & InputType.TYPE_MASK_VARIATION;
        if (cls == InputType.TYPE_CLASS_TEXT) {
            return var == InputType.TYPE_TEXT_VARIATION_PASSWORD
                || var == InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD
                || var == InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD;
        }
        if (cls == InputType.TYPE_CLASS_NUMBER) {
            return var == InputType.TYPE_NUMBER_VARIATION_PASSWORD;
        }
        return false;
    }

    private GradientDrawable keyBg(int color) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(color);
        gd.setCornerRadius(dp(6));
        return gd;
    }

    private GradientDrawable pillBg(int fill, int stroke) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(fill);
        gd.setCornerRadius(dp(16));
        gd.setStroke(dp(1), stroke);
        return gd;
    }

    private int dp(int v) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()
        ));
    }
}
