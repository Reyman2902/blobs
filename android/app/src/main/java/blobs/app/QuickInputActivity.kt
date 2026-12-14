package blobs.app

import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.net.Uri
import android.os.Bundle
import android.text.Editable
import android.text.TextWatcher
import android.view.View
import android.view.inputmethod.EditorInfo
import android.widget.EditText
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import java.io.ByteArrayOutputStream

class QuickInputActivity : AppCompatActivity() {
    private lateinit var segment: LinearLayout
    private lateinit var segTemp: TextView
    private lateinit var segQuick: TextView
    private lateinit var titleIcon: ImageView
    private lateinit var title: TextView
    private lateinit var who: TextView
    private lateinit var chip: LinearLayout
    private lateinit var chipMark: ImageView
    private lateinit var chipName: TextView
    private lateinit var menu: ScrollView
    private lateinit var menuList: LinearLayout
    private lateinit var attach: TextView
    private lateinit var input: EditText
    private lateinit var send: ImageButton

    private var openedAs = WidgetUpdater.MODE_QUICK
    private var mode = WidgetUpdater.MODE_QUICK
    private var blobId = ""
    private var blobName = ""
    private var blobColor = Color.WHITE
    private var fileName = ""
    private var fileType = ""
    private var fileBytes: ByteArray? = null

    private val picker = registerForActivityResult(ActivityResultContracts.GetContent()) { uri ->
        if (uri == null) return@registerForActivityResult
        Thread {
            try {
                val name = queryName(uri)
                val type = contentResolver.getType(uri) ?: "application/octet-stream"
                val bytes = contentResolver.openInputStream(uri)?.use { stream ->
                    val out = ByteArrayOutputStream()
                    val buf = ByteArray(65536)
                    var n = stream.read(buf)
                    var total = 0
                    while (n >= 0) {
                        if (n > 0) {
                            total += n
                            if (total > 8 * 1024 * 1024) throw IllegalStateException("Файл больше 8 МБ.")
                            out.write(buf, 0, n)
                        }
                        n = stream.read(buf)
                    }
                    out.toByteArray()
                } ?: throw IllegalStateException("Файл не прочитан.")
                runOnUiThread {
                    fileName = name
                    fileType = type
                    fileBytes = bytes
                    attach.text = name
                    attach.visibility = View.VISIBLE
                    refreshSend()
                }
            } catch (ex: Exception) {
                runOnUiThread { Toast.makeText(this, ex.message ?: "Файл не прочитан.", Toast.LENGTH_SHORT).show() }
            }
        }.start()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_quick_input)
        WindowCompat.setDecorFitsSystemWindows(window, true)
        openedAs = intent.getStringExtra(EXTRA_MODE) ?: WidgetUpdater.MODE_QUICK
        mode = if (openedAs == WidgetUpdater.MODE_TEMP) WidgetUpdater.MODE_TEMP else WidgetUpdater.MODE_QUICK
        segment = findViewById(R.id.quickSegment)
        segTemp = findViewById(R.id.quickSegTemp)
        segQuick = findViewById(R.id.quickSegQuick)
        titleIcon = findViewById(R.id.quickTitleIcon)
        title = findViewById(R.id.quickTitle)
        who = findViewById(R.id.quickWho)
        chip = findViewById(R.id.quickChip)
        chipMark = findViewById(R.id.quickChipMark)
        chipName = findViewById(R.id.quickChipName)
        menu = findViewById(R.id.quickMenu)
        menuList = findViewById(R.id.quickMenuList)
        attach = findViewById(R.id.quickAttach)
        input = findViewById(R.id.quickInput)
        send = findViewById(R.id.quickSend)
        findViewById<View>(R.id.quickDim).setOnClickListener { finish() }
        findViewById<View>(R.id.quickClose).setOnClickListener { finish() }
        findViewById<View>(R.id.quickClip).setOnClickListener { picker.launch("*/*") }
        attach.setOnClickListener {
            fileBytes = null
            fileName = ""
            attach.visibility = View.GONE
            refreshSend()
        }
        segTemp.setOnClickListener { setMode(WidgetUpdater.MODE_TEMP) }
        segQuick.setOnClickListener { setMode(WidgetUpdater.MODE_QUICK) }
        chip.setOnClickListener { toggleMenu() }
        send.setOnClickListener { submit() }
        input.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
            override fun afterTextChanged(s: Editable?) { refreshSend() }
        })
        input.setOnEditorActionListener { _, action, _ ->
            if (action == EditorInfo.IME_ACTION_SEND) { submit(); true } else false
        }
        onBackPressedDispatcher.addCallback(this, object : androidx.activity.OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { finish() }
        })
        paintChip()
        paintMode()
        fillMenu()
    }

    override fun onResume() {
        super.onResume()
        input.requestFocus()
        input.postDelayed({
            WindowInsetsControllerCompat(window, input).show(WindowInsetsCompat.Type.ime())
        }, 100)
    }

    private fun setMode(next: String) {
        mode = next
        menu.visibility = View.GONE
        paintMode()
    }

    private fun paintMode() {
        val choosing = openedAs == WidgetUpdater.MODE_CHOOSE
        val quick = mode == WidgetUpdater.MODE_QUICK
        segment.visibility = if (choosing) View.VISIBLE else View.GONE
        titleIcon.visibility = if (choosing) View.GONE else View.VISIBLE
        title.visibility = if (choosing) View.GONE else View.VISIBLE
        who.visibility = if (choosing && quick) View.VISIBLE else View.GONE
        chip.visibility = if (quick) View.VISIBLE else View.GONE
        titleIcon.setImageResource(if (quick) R.drawable.ic_widget_quick else R.drawable.ic_widget_temp)
        title.setText(if (quick) R.string.widget_quick else R.string.widget_temp)
        input.setHint(if (quick) R.string.widget_ask else R.string.widget_temp_hint)
        paintSegment(segTemp, !quick)
        paintSegment(segQuick, quick)
    }

    private fun paintSegment(view: TextView, on: Boolean) {
        view.setBackgroundResource(if (on) R.drawable.bg_widget_send else 0)
        view.setTextColor(getColor(if (on) R.color.widget_send_icon else R.color.widget_muted))
    }

    private fun toggleMenu() {
        menu.visibility = if (menu.visibility == View.VISIBLE) View.GONE else View.VISIBLE
    }

    private fun fillMenu() {
        menuList.removeAllViews()
        addChoice("", getString(R.string.widget_auto), Color.WHITE, outline = true)
        for (blob in WidgetStore.blobs(this)) addChoice(blob.id, blob.name, blob.color, outline = false)
    }

    private fun addChoice(id: String, name: String, color: Int, outline: Boolean) {
        val row = LinearLayout(this)
        row.orientation = LinearLayout.HORIZONTAL
        row.gravity = android.view.Gravity.CENTER_VERTICAL
        row.setPadding(dp(8), dp(6), dp(8), dp(6))
        val mark = ImageView(this)
        val markSize = dp(26)
        mark.layoutParams = LinearLayout.LayoutParams(markSize, markSize)
        mark.setImageBitmap(blobBitmap(color, markSize, outline))
        val label = TextView(this)
        label.text = name
        label.setTextColor(getColor(R.color.widget_text))
        label.textSize = 14f
        label.layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply { marginStart = dp(8) }
        row.addView(mark)
        row.addView(label)
        row.setOnClickListener {
            blobId = id
            blobName = name
            blobColor = color
            paintChip()
            menu.visibility = View.GONE
            input.requestFocus()
        }
        menuList.addView(row)
    }

    private fun paintChip() {
        val auto = blobId.isBlank()
        chipName.text = if (auto) getString(R.string.widget_auto) else blobName
        chipMark.setImageBitmap(blobBitmap(if (auto) Color.WHITE else blobColor, dp(22), auto))
    }

    private fun refreshSend() {
        val ready = input.text.toString().trim().isNotEmpty() || fileBytes != null
        send.isEnabled = ready
        send.alpha = if (ready) 1f else 0.35f
    }

    private fun submit() {
        val text = input.text.toString().trim()
        val bytes = fileBytes
        if (text.isEmpty() && bytes == null) return
        if (bytes != null) WidgetStore.saveAttachment(this, fileName, fileType, bytes)
        val builder = if (mode == WidgetUpdater.MODE_TEMP) {
            Uri.parse("blobs://temp").buildUpon()
        } else if (blobId.isBlank()) {
            Uri.parse("blobs://chat").buildUpon().appendQueryParameter("mode", "auto")
        } else {
            Uri.parse("blobs://chat").buildUpon().appendQueryParameter("blobId", blobId)
        }
        if (text.isNotEmpty()) builder.appendQueryParameter("prompt", text.take(4000))
        if (bytes != null) builder.appendQueryParameter("file", "1")
        builder.appendQueryParameter("n", System.currentTimeMillis().toString())
        val open = Intent(this, MainActivity::class.java).apply {
            action = Intent.ACTION_VIEW
            data = builder.build()
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        startActivity(open)
        finish()
    }

    private fun queryName(uri: Uri): String {
        contentResolver.query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) {
                val i = cursor.getColumnIndex(android.provider.OpenableColumns.DISPLAY_NAME)
                if (i >= 0) return cursor.getString(i) ?: "файл"
            }
        }
        return "файл"
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private fun blobBitmap(color: Int, size: Int, outline: Boolean): Bitmap {
        val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        val body = RectF(size * 0.08f, size * 0.1f, size * 0.92f, size * 0.9f)
        if (outline) {
            paint.style = Paint.Style.STROKE
            paint.strokeWidth = size * 0.07f
            paint.color = getColor(R.color.widget_muted)
            canvas.drawOval(body, paint)
            paint.style = Paint.Style.FILL
        } else {
            paint.style = Paint.Style.FILL
            paint.color = color
            canvas.drawOval(body, paint)
            paint.color = if (isLight(color)) Color.BLACK else Color.WHITE
        }
        canvas.drawCircle(size * 0.38f, size * 0.46f, size * 0.055f, paint)
        canvas.drawCircle(size * 0.62f, size * 0.46f, size * 0.055f, paint)
        return bmp
    }

    private fun isLight(color: Int): Boolean {
        val r = Color.red(color)
        val g = Color.green(color)
        val b = Color.blue(color)
        return (r * 299 + g * 587 + b * 114) / 1000 > 180
    }

    companion object {
        const val EXTRA_MODE = "mode"
    }
}
