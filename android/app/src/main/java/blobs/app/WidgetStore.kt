package blobs.app

import android.content.Context
import android.content.SharedPreferences
import android.graphics.Color
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKeys
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

data class WidgetBlob(val id: String, val name: String, val color: Int)

object WidgetStore {
    private const val NAME = "blobs_widget"
    private const val TOKEN = "token"
    private const val API = "api"
    private const val THEME = "theme"
    private const val BLOBS = "blobs"
    private const val FILE_NAME = "fileName"
    private const val FILE_TYPE = "fileType"
    private const val ATTACH = "widget-attach.bin"

    private fun prefs(context: Context): SharedPreferences {
        return try {
            val alias = MasterKeys.getOrCreate(MasterKeys.AES256_GCM_SPEC)
            EncryptedSharedPreferences.create(
                NAME,
                alias,
                context.applicationContext,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        } catch (_: Exception) {
            context.applicationContext.getSharedPreferences(NAME + "_plain", Context.MODE_PRIVATE)
        }
    }

    fun loggedIn(context: Context): Boolean = token(context).isNotBlank()

    fun token(context: Context): String = prefs(context).getString(TOKEN, "").orEmpty()

    fun apiBase(context: Context): String = prefs(context).getString(API, "").orEmpty()

    fun theme(context: Context): String = prefs(context).getString(THEME, "dark").orEmpty()

    fun blobs(context: Context): List<WidgetBlob> {
        val raw = prefs(context).getString(BLOBS, "[]").orEmpty()
        val list = ArrayList<WidgetBlob>()
        try {
            val arr = JSONArray(raw)
            for (i in 0 until arr.length()) {
                val item = arr.optJSONObject(i) ?: continue
                val id = item.optString("id")
                val name = item.optString("name")
                if (id.isBlank() || name.isBlank()) continue
                list.add(WidgetBlob(id, name, parseColor(item.optString("color"))))
            }
        } catch (_: Exception) {
        }
        return list
    }

    fun save(context: Context, token: String, apiBase: String, theme: String, blobs: JSONArray) {
        prefs(context).edit()
            .putString(TOKEN, token.trim())
            .putString(API, apiBase.trim())
            .putString(THEME, theme.ifBlank { "dark" })
            .putString(BLOBS, blobs.toString())
            .apply()
    }

    fun clear(context: Context) {
        prefs(context).edit().clear().apply()
        attachFile(context).delete()
    }

    fun saveAttachment(context: Context, name: String, type: String, bytes: ByteArray) {
        attachFile(context).writeBytes(bytes)
        prefs(context).edit()
            .putString(FILE_NAME, name.ifBlank { "файл" })
            .putString(FILE_TYPE, type.ifBlank { "application/octet-stream" })
            .apply()
    }

    fun hasAttachment(context: Context): Boolean = attachFile(context).isFile && attachFile(context).length() > 0

    fun takeAttachment(context: Context): JSONObject? {
        val file = attachFile(context)
        if (!file.isFile || file.length() <= 0 || file.length() > 8L * 1024L * 1024L) {
            file.delete()
            return null
        }
        val prefs = prefs(context)
        val obj = JSONObject()
        obj.put("name", prefs.getString(FILE_NAME, "файл"))
        obj.put("mediaType", prefs.getString(FILE_TYPE, "application/octet-stream"))
        obj.put("base64", android.util.Base64.encodeToString(file.readBytes(), android.util.Base64.NO_WRAP))
        file.delete()
        prefs.edit().remove(FILE_NAME).remove(FILE_TYPE).apply()
        return obj
    }

    private fun attachFile(context: Context): File = File(context.applicationContext.cacheDir, ATTACH)

    private fun parseColor(raw: String): Int {
        return try {
            Color.parseColor(if (raw.startsWith("#")) raw else "#$raw")
        } catch (_: Exception) {
            Color.WHITE
        }
    }
}
