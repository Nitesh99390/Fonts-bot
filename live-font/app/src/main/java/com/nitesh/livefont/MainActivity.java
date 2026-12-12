package com.nitesh.livefont;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.provider.Settings;
import android.text.Editable;
import android.text.TextWatcher;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.inputmethod.InputMethodInfo;
import android.view.inputmethod.InputMethodManager;
import android.widget.BaseAdapter;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.TextView;
import android.widget.Toast;

public class MainActivity extends Activity {

    private static final int BG_DARK = Color.parseColor("#0D1117");
    private static final int BG_CARD = Color.parseColor("#161B22");
    private static final int BG_ACTIVE = Color.parseColor("#132A1E");
    private static final int BORDER_MUTED = Color.parseColor("#30363D");
    private static final int GREEN = Color.parseColor("#2EA043");
    private static final int BLUE = Color.parseColor("#1F6FEB");
    private static final int RED = Color.parseColor("#DA3633");
    private static final int TEXT_MAIN = Color.parseColor("#E6EDF3");
    private static final int TEXT_SUB = Color.parseColor("#8B949E");

    private SharedPreferences prefs;
    private TextView statusLabel;
    private Button enableBtn;
    private StyleAdapter adapter;
    private String sampleText = "Hello Bhai";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = getSharedPreferences("lf", MODE_PRIVATE);

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(BG_DARK);
        root.setPadding(dp(14), dp(16), dp(14), dp(12));

        TextView title = new TextView(this);
        title.setText("\u2728 Live Font Keyboard");
        title.setTextColor(TEXT_MAIN);
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        title.setTypeface(null, Typeface.BOLD);
        root.addView(title);

        TextView sub = new TextView(this);
        sub.setText("Zero Accessibility \u2022 Play Protect Safe \u2022 Live Stylish Typing");
        sub.setTextColor(TEXT_SUB);
        sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        sub.setPadding(0, dp(2), 0, dp(10));
        root.addView(sub);

        // Setup bar (Step 1 Enable + Step 2 Switch)
        LinearLayout setupCard = new LinearLayout(this);
        setupCard.setOrientation(LinearLayout.VERTICAL);
        setupCard.setPadding(dp(12), dp(10), dp(12), dp(10));
        setupCard.setBackground(roundRect(BG_CARD, BORDER_MUTED, 10));
        LinearLayout.LayoutParams cardLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        );
        cardLp.bottomMargin = dp(10);
        setupCard.setLayoutParams(cardLp);

        statusLabel = new TextView(this);
        statusLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        statusLabel.setTypeface(null, Typeface.BOLD);
        statusLabel.setPadding(0, 0, 0, dp(8));
        setupCard.addView(statusLabel);

        LinearLayout btnRow = new LinearLayout(this);
        btnRow.setOrientation(LinearLayout.HORIZONTAL);

        enableBtn = makeBtn("1. Enable Keyboard", GREEN);
        enableBtn.setOnClickListener(v ->
            startActivity(new Intent(Settings.ACTION_INPUT_METHOD_SETTINGS))
        );
        LinearLayout.LayoutParams b1 = new LinearLayout.LayoutParams(0, dp(38), 1f);
        b1.rightMargin = dp(8);
        enableBtn.setLayoutParams(b1);
        btnRow.addView(enableBtn);

        Button switchBtn = makeBtn("2. Switch Keyboard", BLUE);
        switchBtn.setOnClickListener(v -> {
            InputMethodManager imm = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
            if (imm != null) imm.showInputMethodPicker();
        });
        switchBtn.setLayoutParams(new LinearLayout.LayoutParams(0, dp(38), 1f));
        btnRow.addView(switchBtn);

        setupCard.addView(btnRow);
        root.addView(setupCard);

        // Live test EditText
        EditText testInput = new EditText(this);
        testInput.setHint("Yahan tap karke Live Font Keyboard test karo...");
        testInput.setHintTextColor(TEXT_SUB);
        testInput.setTextColor(TEXT_MAIN);
        testInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        testInput.setSingleLine(true);
        testInput.setPadding(dp(12), dp(10), dp(12), dp(10));
        testInput.setBackground(roundRect(BG_CARD, BORDER_MUTED, 10));
        LinearLayout.LayoutParams inputLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        );
        inputLp.bottomMargin = dp(10);
        testInput.setLayoutParams(inputLp);
        testInput.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int st, int c, int a) {}
            @Override public void onTextChanged(CharSequence s, int st, int b, int c) {}
            @Override public void afterTextChanged(Editable s) {
                sampleText = (s == null || s.length() == 0) ? "Hello Bhai" : s.toString();
                if (adapter != null) adapter.notifyDataSetChanged();
            }
        });
        root.addView(testInput);

        // 24 Styles default picker
        ListView list = new ListView(this);
        list.setDivider(null);
        list.setDividerHeight(dp(8));
        list.setLayoutParams(new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f
        ));
        adapter = new StyleAdapter();
        list.setAdapter(adapter);
        list.setOnItemClickListener((parent, view, pos, id) -> {
            MiniFonts.Style chosen = MiniFonts.STYLES[pos];
            prefs.edit().putString("font", chosen.id).apply();
            adapter.notifyDataSetChanged();
            Toast.makeText(this, "Default Font: " + chosen.name, Toast.LENGTH_SHORT).show();
        });
        root.addView(list);

        setContentView(root);
    }

    @Override
    protected void onResume() {
        super.onResume();
        boolean enabled = isKeyboardEnabled();
        statusLabel.setText(enabled
            ? "\u25CF Keyboard Enabled \u2014 Tap '2. Switch Keyboard' to use"
            : "\u25CF Keyboard OFF \u2014 Tap '1. Enable Keyboard' first");
        statusLabel.setTextColor(enabled ? GREEN : RED);
        enableBtn.setBackground(roundRect(enabled ? BORDER_MUTED : GREEN, enabled ? BORDER_MUTED : GREEN, 8));
        if (adapter != null) adapter.notifyDataSetChanged();
    }

    private boolean isKeyboardEnabled() {
        InputMethodManager imm = (InputMethodManager) getSystemService(INPUT_METHOD_SERVICE);
        if (imm == null) return false;
        String pkg = getPackageName();
        for (InputMethodInfo info : imm.getEnabledInputMethodList()) {
            if (pkg.equals(info.getPackageName())) return true;
        }
        return false;
    }

    private Button makeBtn(String text, int color) {
        Button b = new Button(this);
        b.setText(text);
        b.setTextColor(Color.WHITE);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        b.setAllCaps(false);
        b.setGravity(Gravity.CENTER);
        b.setBackground(roundRect(color, color, 8));
        return b;
    }

    private GradientDrawable roundRect(int fill, int stroke, int radiusDp) {
        GradientDrawable gd = new GradientDrawable();
        gd.setColor(fill);
        gd.setCornerRadius(dp(radiusDp));
        gd.setStroke(dp(1), stroke);
        return gd;
    }

    private int dp(int v) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()
        ));
    }

    private final class StyleAdapter extends BaseAdapter {
        @Override public int getCount() { return MiniFonts.STYLES.length; }
        @Override public Object getItem(int pos) { return MiniFonts.STYLES[pos]; }
        @Override public long getItemId(int pos) { return pos; }

        @Override
        public View getView(int pos, View convertView, ViewGroup parent) {
            LinearLayout row;
            TextView previewTv;
            TextView nameTv;

            if (convertView == null) {
                row = new LinearLayout(MainActivity.this);
                row.setOrientation(LinearLayout.VERTICAL);
                row.setPadding(dp(12), dp(10), dp(12), dp(10));

                previewTv = new TextView(MainActivity.this);
                previewTv.setTextColor(TEXT_MAIN);
                previewTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
                row.addView(previewTv);

                nameTv = new TextView(MainActivity.this);
                nameTv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
                nameTv.setPadding(0, dp(3), 0, 0);
                row.addView(nameTv);

                row.setTag(new TextView[] { previewTv, nameTv });
            } else {
                row = (LinearLayout) convertView;
                TextView[] holder = (TextView[]) row.getTag();
                previewTv = holder[0];
                nameTv = holder[1];
            }

            MiniFonts.Style style = MiniFonts.STYLES[pos];
            String activeId = prefs.getString("font", "special_blue");
            boolean selected = style.id.equals(activeId);

            previewTv.setText(MiniFonts.convert(style.id, sampleText));
            nameTv.setText(selected ? ("\u2713 DEFAULT \u2022 " + style.name) : style.name);
            nameTv.setTextColor(selected ? GREEN : TEXT_SUB);
            row.setBackground(roundRect(selected ? BG_ACTIVE : BG_CARD, selected ? GREEN : BORDER_MUTED, 10));

            return row;
        }
    }
}
