package com.nitesh.livefont;

import android.app.Activity;
import android.content.ComponentName;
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
import android.widget.BaseAdapter;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;

public class MainActivity extends Activity {

    private static final int BG_DARK = Color.parseColor("#0D1117");
    private static final int BG_CARD = Color.parseColor("#161B22");
    private static final int BG_ACTIVE = Color.parseColor("#132A1E");
    private static final int BORDER_MUTED = Color.parseColor("#30363D");
    private static final int GREEN = Color.parseColor("#2EA043");
    private static final int RED = Color.parseColor("#DA3633");
    private static final int TEXT_MAIN = Color.parseColor("#E6EDF3");
    private static final int TEXT_SUB = Color.parseColor("#8B949E");

    private SharedPreferences prefs;
    private TextView statusLabel;
    private Button enableBtn;
    private Switch toggleSwitch;
    private EditText previewInput;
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

        // Title
        TextView title = new TextView(this);
        title.setText("\u2728 Live Font Micro");
        title.setTextColor(TEXT_MAIN);
        title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        title.setTypeface(null, Typeface.BOLD);
        root.addView(title);

        TextView sub = new TextView(this);
        sub.setText("Default font chuno \u2192 chat box me live change hoga (Quick Tile se 1-tap ON/OFF)");
        sub.setTextColor(TEXT_SUB);
        sub.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        sub.setPadding(0, dp(2), 0, dp(10));
        root.addView(sub);

        // Accessibility status card
        LinearLayout statusCard = new LinearLayout(this);
        statusCard.setOrientation(LinearLayout.HORIZONTAL);
        statusCard.setGravity(Gravity.CENTER_VERTICAL);
        statusCard.setPadding(dp(12), dp(10), dp(12), dp(10));
        statusCard.setBackground(roundRect(BG_CARD, BORDER_MUTED, 10));
        LinearLayout.LayoutParams cardLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        );
        cardLp.bottomMargin = dp(10);
        statusCard.setLayoutParams(cardLp);

        statusLabel = new TextView(this);
        statusLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        statusLabel.setTypeface(null, Typeface.BOLD);
        statusLabel.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        statusCard.addView(statusLabel);

        enableBtn = new Button(this);
        enableBtn.setText("Enable");
        enableBtn.setTextColor(Color.WHITE);
        enableBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
        enableBtn.setAllCaps(false);
        enableBtn.setPadding(dp(12), dp(4), dp(12), dp(4));
        enableBtn.setBackground(roundRect(GREEN, GREEN, 8));
        enableBtn.setOnClickListener(v -> {
            startActivity(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS));
        });
        statusCard.addView(enableBtn);
        root.addView(statusCard);

        // Master ON/OFF toggle row
        LinearLayout toggleRow = new LinearLayout(this);
        toggleRow.setOrientation(LinearLayout.HORIZONTAL);
        toggleRow.setGravity(Gravity.CENTER_VERTICAL);
        toggleRow.setPadding(dp(12), dp(8), dp(12), dp(8));
        toggleRow.setBackground(roundRect(BG_CARD, BORDER_MUTED, 10));
        LinearLayout.LayoutParams toggleLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        );
        toggleLp.bottomMargin = dp(10);
        toggleRow.setLayoutParams(toggleLp);

        TextView toggleLabel = new TextView(this);
        toggleLabel.setText("Live Auto-Convert");
        toggleLabel.setTextColor(TEXT_MAIN);
        toggleLabel.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        toggleLabel.setTypeface(null, Typeface.BOLD);
        toggleLabel.setLayoutParams(new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
        toggleRow.addView(toggleLabel);

        toggleSwitch = new Switch(this);
        toggleSwitch.setOnCheckedChangeListener((btn, checked) -> {
            String curFont = prefs.getString("font", "special_blue");
            if (checked && "normal".equals(curFont)) {
                curFont = "special_blue";
            }
            prefs.edit()
                .putBoolean("on", checked)
                .putString("font", curFont)
                .apply();
            if (adapter != null) adapter.notifyDataSetChanged();
        });
        toggleRow.addView(toggleSwitch);
        root.addView(toggleRow);

        // Live preview EditText
        previewInput = new EditText(this);
        previewInput.setText(sampleText);
        previewInput.setHint("Preview text likho...");
        previewInput.setHintTextColor(TEXT_SUB);
        previewInput.setTextColor(TEXT_MAIN);
        previewInput.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        previewInput.setSingleLine(true);
        previewInput.setPadding(dp(12), dp(10), dp(12), dp(10));
        previewInput.setBackground(roundRect(BG_CARD, BORDER_MUTED, 10));
        LinearLayout.LayoutParams inputLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
        );
        inputLp.bottomMargin = dp(10);
        previewInput.setLayoutParams(inputLp);
        previewInput.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence s, int start, int before, int count) {}
            @Override public void afterTextChanged(Editable s) {
                sampleText = (s == null || s.length() == 0) ? "Hello Bhai" : s.toString();
                if (adapter != null) adapter.notifyDataSetChanged();
            }
        });
        root.addView(previewInput);

        // Styles list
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
            boolean turnOn = !"normal".equals(chosen.id);
            prefs.edit()
                .putString("font", chosen.id)
                .putBoolean("on", turnOn)
                .apply();
            toggleSwitch.setChecked(turnOn);
            adapter.notifyDataSetChanged();
            Toast.makeText(
                this,
                turnOn ? ("Default set: " + chosen.name) : "Live Font OFF",
                Toast.LENGTH_SHORT
            ).show();
        });
        root.addView(list);

        setContentView(root);
    }

    @Override
    protected void onResume() {
        super.onResume();
        boolean active = isAccessibilityEnabled();
        statusLabel.setText(active ? "\u25CF Service Active" : "\u25CF Accessibility OFF");
        statusLabel.setTextColor(active ? GREEN : RED);
        enableBtn.setText(active ? "Settings" : "Enable");
        enableBtn.setBackground(roundRect(active ? BORDER_MUTED : GREEN, active ? BORDER_MUTED : GREEN, 8));

        toggleSwitch.setChecked(prefs.getBoolean("on", false));
        if (adapter != null) adapter.notifyDataSetChanged();
    }

    private boolean isAccessibilityEnabled() {
        String enabled = Settings.Secure.getString(
            getContentResolver(),
            Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        );
        if (enabled == null || enabled.isEmpty()) return false;
        ComponentName target = new ComponentName(this, LiveFontService.class);
        String full = target.flattenToString();
        String shortName = target.flattenToShortString();
        return enabled.contains(full) || enabled.contains(shortName);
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
            String activeId = prefs.getString("font", "normal");
            boolean isOn = prefs.getBoolean("on", false);
            boolean selected = style.id.equals(activeId) && (isOn || "normal".equals(style.id));

            previewTv.setText(MiniFonts.convert(style.id, sampleText));
            nameTv.setText(selected ? ("\u2713 DEFAULT \u2022 " + style.name) : style.name);
            nameTv.setTextColor(selected ? GREEN : TEXT_SUB);
            row.setBackground(roundRect(selected ? BG_ACTIVE : BG_CARD, selected ? GREEN : BORDER_MUTED, 10));

            return row;
        }
    }
}
