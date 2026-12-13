package com.sipp.hydration.widget

import android.graphics.*
import java.util.Locale
import kotlin.math.*

internal object SippWidgetCanvasRenderer {
    private val blue = Color.rgb(53, 131, 176)
    private val ink = Color.rgb(22, 43, 56)

    private fun waves(c: Canvas, level: Float, p: Paint) {
        val w = c.width.toFloat()
        val h = c.height.toFloat()
        val y = h * (1 - level)
        val amplitude = min(h * .085f, min(y, h - y))
        for (layer in 0..1) {
            val path = Path().apply {
                moveTo(0f, h)
                for (step in 0..96) {
                    val f = step / 96f
                    lineTo(w * f, y + amplitude * sin(2 * PI * f + PI * layer).toFloat())
                }
                lineTo(w, h)
                close()
            }
            p.shader = LinearGradient(0f, max(0f, y - amplitude), 0f, h + 1f,
                if (layer == 0) Color.rgb(137, 201, 223) else Color.argb(223, 79, 158, 195),
                blue, Shader.TileMode.CLAMP)
            c.drawPath(path, p)
        }
        p.shader = null
    }

    fun banner(s: WidgetState, density: Float): Bitmap {
        val w = (320 * density).roundToInt().coerceIn(320, 780)
        return Bitmap.createBitmap(w, w / 3, Bitmap.Config.ARGB_8888).also {
            val c = Canvas(it)
            val p = Paint(Paint.ANTI_ALIAS_FLAG)
            c.drawColor(Color.rgb(217, 239, 246))
            waves(c, s.progress, p)
            if (s.progress >= .25f) {
                p.shader = LinearGradient(0f, c.height * .18f, 0f, c.height.toFloat(),
                    Color.TRANSPARENT, Color.argb(187, 18, 76, 108), Shader.TileMode.CLAMP)
                c.drawPaint(p)
            }
        }
    }

    fun ring(s: WidgetState, density: Float, small: Boolean): Bitmap {
        val size = ((if (small) 58 else 120) * density).roundToInt().coerceIn(80, 360)
        val mid = size / 2f
        return Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888).also {
            val c = Canvas(it)
            val p = Paint(Paint.ANTI_ALIAS_FLAG)
            c.save()
            c.clipPath(Path().apply { addCircle(mid, mid, mid * .79f, Path.Direction.CW) })
            c.drawColor(Color.rgb(217, 239, 246))
            if (s.total > 0) waves(c, .105f + .79f * s.progress, p)
            c.restore()
            p.style = Paint.Style.STROKE
            p.strokeWidth = mid * .15f
            p.strokeCap = Paint.Cap.ROUND
            p.color = Color.rgb(199, 220, 229)
            c.drawCircle(mid, mid, mid * .91f, p)
            p.color = blue
            if (s.total > 0) c.drawArc(RectF(.09f * mid, .09f * mid, 1.91f * mid, 1.91f * mid),
                -90f, 360f * s.progress, false, p)
            p.style = Paint.Style.FILL
            p.textAlign = Paint.Align.CENTER
            p.typeface = Typeface.DEFAULT_BOLD
            p.textSize = mid * (if (s.total >= 10000) .39f else .47f)
            p.color = ink
            fun liters(ml: Int) = String.format(Locale.US, "%.1fL", ml / 1000f)
            c.drawText(liters(s.total), mid, mid * (if (small) 1.16f else .98f), p)
            if (!small) {
                p.typeface = Typeface.DEFAULT
                p.textSize = mid * .26f
                c.drawText("/ " + liters(s.goal), mid, mid * 1.34f, p)
            }
        }
    }
}
