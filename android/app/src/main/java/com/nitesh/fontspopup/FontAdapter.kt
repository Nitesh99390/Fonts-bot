package com.nitesh.fontspopup

import android.graphics.Color
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.recyclerview.widget.RecyclerView
import com.google.android.material.card.MaterialCardView

class FontAdapter(
    private val onSelect: (FontStyle, String) -> Unit,
    private val onToggleFav: (FontStyle) -> Unit
) : RecyclerView.Adapter<FontAdapter.Holder>() {

    private var items: List<FontStyle> = emptyList()
    private var favSet: Set<String> = emptySet()
    private var sampleText: String = "Hello Bhai"

    private val stripeColors = intArrayOf(
        Color.parseColor("#2563EB"),
        Color.parseColor("#16A34A"),
        Color.parseColor("#DC2626")
    )

    fun submit(newItems: List<FontStyle>, newFavs: Set<String>, text: String) {
        items = newItems
        favSet = newFavs
        sampleText = text.ifBlank { "Hello Bhai" }
        notifyDataSetChanged()
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): Holder {
        val view = LayoutInflater.from(parent.context)
            .inflate(R.layout.item_font_card, parent, false)
        return Holder(view)
    }

    override fun onBindViewHolder(holder: Holder, position: Int) {
        val font = items[position]
        val isFav = favSet.contains(font.id)
        val styled = FontEngine.render(font, sampleText, preserveLinks = true)

        holder.tvStyled.text = styled
        holder.tvName.text = if (isFav) "⭐ Pinned • ${font.name}" else font.name
        holder.btnStar.text = if (isFav) "★" else "☆"
        holder.btnStar.setTextColor(if (isFav) Color.parseColor("#EAB308") else Color.parseColor("#94A3B8"))

        val stripe = if (isFav) Color.parseColor("#16A34A") else stripeColors[position % stripeColors.size]
        holder.colorStripe.setBackgroundColor(stripe)
        holder.cardRoot.strokeColor = Color.argb(65, Color.red(stripe), Color.green(stripe), Color.blue(stripe))

        holder.cardRoot.setOnClickListener { onSelect(font, styled) }
        holder.btnStar.setOnClickListener { onToggleFav(font) }
    }

    override fun getItemCount(): Int = items.size

    class Holder(view: View) : RecyclerView.ViewHolder(view) {
        val cardRoot: MaterialCardView = view.findViewById(R.id.cardRoot)
        val colorStripe: View = view.findViewById(R.id.colorStripe)
        val tvStyled: TextView = view.findViewById(R.id.tvStyled)
        val tvName: TextView = view.findViewById(R.id.tvName)
        val btnStar: TextView = view.findViewById(R.id.btnStar)
    }
}
