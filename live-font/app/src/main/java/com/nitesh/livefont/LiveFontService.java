package com.nitesh.livefont;

import android.accessibilityservice.AccessibilityService;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

public class LiveFontService extends AccessibilityService {

    private String lastSetText = "";
    private long lastSetTime = 0L;

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (event == null || event.getEventType() != AccessibilityEvent.TYPE_VIEW_TEXT_CHANGED) {
            return;
        }

        // Only convert when characters are added (keeps backspace smooth & avoids hint glitches on clear)
        if (event.getAddedCount() <= 0) {
            return;
        }

        SharedPreferences prefs = getSharedPreferences("lf", MODE_PRIVATE);
        if (!prefs.getBoolean("on", false)) {
            return;
        }

        String fontId = prefs.getString("font", "normal");
        if ("normal".equals(fontId)) {
            return;
        }

        CharSequence pkg = event.getPackageName();
        if (pkg != null && getPackageName().equals(pkg.toString())) {
            return;
        }

        AccessibilityNodeInfo node = event.getSource();
        if (node == null) {
            return;
        }

        try {
            if (!node.isEditable() || node.isPassword()) {
                return;
            }

            // Skip placeholder/hint text like Telegram's "Message"
            if (Build.VERSION.SDK_INT >= 26 && node.isShowingHintText()) {
                return;
            }

            CharSequence textCs = node.getText();
            if (textCs == null || textCs.length() == 0) {
                return;
            }

            String current = textCs.toString();
            if (Build.VERSION.SDK_INT >= 26) {
                CharSequence hint = node.getHintText();
                if (hint != null && current.equals(hint.toString())) {
                    return;
                }
            }

            long now = SystemClock.uptimeMillis();
            if (current.equals(lastSetText) && (now - lastSetTime) < 600L) {
                return;
            }

            String converted = MiniFonts.convert(fontId, current);
            if (converted.equals(current)) {
                return;
            }

            lastSetText = converted;
            lastSetTime = now;

            Bundle setArgs = new Bundle();
            setArgs.putCharSequence(
                AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE,
                converted
            );
            node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, setArgs);

            int cursor = MiniFonts.cursorIndex(fontId, converted);
            Bundle selArgs = new Bundle();
            selArgs.putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_START_INT, cursor);
            selArgs.putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_END_INT, cursor);
            node.performAction(AccessibilityNodeInfo.ACTION_SET_SELECTION, selArgs);
        } finally {
            node.recycle();
        }
    }

    @Override
    public void onInterrupt() {
        // No-op
    }
}
