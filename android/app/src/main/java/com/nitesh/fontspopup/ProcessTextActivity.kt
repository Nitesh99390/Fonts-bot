package com.nitesh.fontspopup

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.chip.Chip
import com.google.android.material.chip.ChipGroup

class ProcessTextActivity : AppCompatActivity() {

    private lateinit var store: PrefsStore
    private lateinit var adapter: FontAdapter
    private var activeCat = "all"
    private var selectedText = ""
    private var isReadOnly = false
    private var dialog: BottomSheetDialog? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        store = PrefsStore(this)
        handleIntent(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIntent(intent)
    }

    private fun handleIntent(intent: Intent) {
        selectedText = intent.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT)?.toString()?.trim() ?: ""
        isReadOnly = intent.getBooleanExtra(Intent.EXTRA_PROCESS_TEXT_READONLY, false)

        if (selectedText.isEmpty()) {
            finish()
            return
        }
        showHalfScreenSheet()
    }

    private fun showHalfScreenSheet() {
        dialog?.dismiss()
        val sheet = BottomSheetDialog(this, R.style.FontsBottomSheetDialog)
        val view = layoutInflater.inflate(R.layout.sheet_fonts_popup, null)
        sheet.setContentView(view)

        val tvBadge = view.findViewById<TextView>(R.id.tvModeBadge)
        tvBadge.text = if (isReadOnly) "📋 1-Tap Copy" else "⚡ 1-Tap Replace"

        val rv = view.findViewById<RecyclerView>(R.id.rvFonts)
        rv.layoutManager = LinearLayoutManager(this)
        adapter = FontAdapter(
            onSelect = { _, styled -> applyResult(styled) },
            onToggleFav = { font ->
                val added = store.toggleFavorite(font.id)
                Toast.makeText(
                    this,
                    if (added) "⭐ ${font.name} pinned!" else "Unpinned ${font.name}",
                    Toast.LENGTH_SHORT
                ).show()
                refreshList()
            }
        )
        rv.adapter = adapter

        val chipGroup = view.findViewById<ChipGroup>(R.id.chipGroupCats)
        for ((id, label) in FontEngine.CATEGORIES) {
            val chip = Chip(this).apply {
                text = label
                isCheckable = true
                isChecked = id == activeCat
                setOnClickListener {
                    activeCat = id
                    refreshList()
                }
            }
            chipGroup.addView(chip)
        }

        refreshList()

        sheet.setOnDismissListener {
            if (!isFinishing) finish()
        }
        dialog = sheet
        sheet.show()
    }

    private fun refreshList() {
        val favs = store.getFavorites()
        val favSet = favs.toSet()
        val pinned = favs.mapNotNull { id -> FontEngine.FONTS.find { it.id == id } }
        val rest = FontEngine.FONTS.filterNot { favSet.contains(it.id) }
        val ordered = pinned + rest

        val filtered = when (activeCat) {
            "all" -> ordered
            "fav" -> if (pinned.isNotEmpty()) pinned else ordered
            else -> ordered.filter { it.cat == activeCat }
        }
        adapter.submit(filtered, favSet, selectedText)
    }

    private fun applyResult(styled: String) {
        if (isReadOnly) {
            val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            cm.setPrimaryClip(ClipData.newPlainText("Stylish Font", styled))
            Toast.makeText(this, "✅ Copied!", Toast.LENGTH_SHORT).show()
        } else {
            val resultIntent = Intent().putExtra(Intent.EXTRA_PROCESS_TEXT, styled)
            setResult(Activity.RESULT_OK, resultIntent)
        }
        dialog?.dismiss()
        finish()
    }
}
