package blobs.app

import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONArray

@CapacitorPlugin(name = "WidgetBridge")
class WidgetBridgePlugin : Plugin() {
    @PluginMethod
    fun sync(call: PluginCall) {
        val token = call.getString("token").orEmpty()
        val api = call.getString("apiBase").orEmpty()
        val theme = call.getString("theme").orEmpty()
        val blobs = call.getArray("blobs") ?: JSONArray()
        val app = context
        WidgetStore.save(app, token, api, theme, blobs)
        WidgetUpdater.updateAll(app)
        call.resolve()
    }

    @PluginMethod
    fun clear(call: PluginCall) {
        val app = context
        WidgetStore.clear(app)
        WidgetUpdater.updateAll(app)
        call.resolve()
    }

    @PluginMethod
    fun takeFile(call: PluginCall) {
        val file = WidgetStore.takeAttachment(context)
        if (file == null) {
            call.reject("Файл не приложен.")
            return
        }
        val result = JSObject()
        result.put("name", file.optString("name"))
        result.put("mediaType", file.optString("mediaType"))
        result.put("base64", file.optString("base64"))
        call.resolve(result)
    }
}
