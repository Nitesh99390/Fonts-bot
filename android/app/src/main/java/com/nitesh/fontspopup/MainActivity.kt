package com.nitesh.fontspopup

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.Bundle
import android.text.Editable
import android.text.TextWatcher
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.google.android.material.chip.Chip
import com.google.android.material.chip.ChipGroup
import com.google.android.material.textfield.TextInputEditText

class MainActivity : AppCompatActivity() {

    private lateinit var store: PrefsStore
    private lateinit var adapter: FontAdapter
    private lateinit var etSample: TextInputEditText
    private var activeCat = "all"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        store = PrefsStore(this)
        etSample = findViewById(R.id.etSample)

        val rv = findViewById<RecyclerView>(R.id.rvMainFonts)
        rv.layoutManager = LinearLayoutManager(this)
        adapter = FontAdapter(
            onSelect = { _, styled ->
                val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("Stylish Font", styled))
                Toast.makeText(this, "✅ Copied to clipboard!", Toast.LENGTH_SHORT).show()
            },
            onToggleFav = { font ->
                val added = store.toggleFavorite(font.id)
                Toast.makeText(
                    this,
                    if (added) "⭐ ${font.name} pinned to top!" else "Unpinned ${font.name}",
                    Toast.LENGTH_SHORT
                ).show()
                refreshList()
            }
        )
        rv.adapter = adapter

        val chipGroup = findViewById<ChipGroup>(R.id.chipGroupMain)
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

        etSample.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) { refreshList() }
            override fun afterTextChanged(s: Editable?) {}
        })

        refreshList()
    }

    private fun refreshList() {
        val text = etSample.text?.toString()?.trim().orEmpty().ifBlank { "Hello Bhai" }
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
        adapter.submit(filtered, favSet, text)
    }
}
