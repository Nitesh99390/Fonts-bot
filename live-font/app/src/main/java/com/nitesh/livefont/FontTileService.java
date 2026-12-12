package com.nitesh.livefont;

import android.content.SharedPreferences;
import android.os.Build;
import android.service.quicksettings.Tile;
import android.service.quicksettings.TileService;

public class FontTileService extends TileService {

    @Override
    public void onStartListening() {
        super.onStartListening();
        updateTile();
    }

    @Override
    public void onClick() {
        super.onClick();
        SharedPreferences prefs = getSharedPreferences("lf", MODE_PRIVATE);
        boolean nextOn = !prefs.getBoolean("on", false);
        String fontId = prefs.getString("font", "special_blue");
        if (nextOn && "normal".equals(fontId)) {
            fontId = "special_blue";
        }
        prefs.edit()
            .putBoolean("on", nextOn)
            .putString("font", fontId)
            .apply();
        updateTile();
    }

    private void updateTile() {
        Tile tile = getQsTile();
        if (tile == null) return;

        SharedPreferences prefs = getSharedPreferences("lf", MODE_PRIVATE);
        boolean isOn = prefs.getBoolean("on", false);
        String fontId = prefs.getString("font", "special_blue");

        tile.setState(isOn ? Tile.STATE_ACTIVE : Tile.STATE_INACTIVE);
        tile.setLabel(isOn ? "Live Font ON" : "Live Font OFF");
        if (Build.VERSION.SDK_INT >= 29) {
            tile.setSubtitle(isOn ? MiniFonts.getName(fontId) : "Paused");
        }
        tile.updateTile();
    }
}
