package com.nitesh.fontspopup

import android.content.Context

class PrefsStore(context: Context) {
    private val prefs = context.getSharedPreferences("fonts_popup_prefs", Context.MODE_PRIVATE)

    fun getFavorites(): List<String> {
        val raw = prefs.getString("favorites", "special,neon_red,script_bold") ?: ""
        return raw.split(",").map { it.trim() }.filter { it.isNotEmpty() }
    }

    fun toggleFavorite(fontId: String): Boolean {
        val list = getFavorites().toMutableList()
        val added = if (list.contains(fontId)) {
            list.remove(fontId)
            false
        } else {
            list.add(0, fontId)
            true
        }
        prefs.edit().putString("favorites", list.take(25).joinToString(",")).apply()
        return added
    }
}
