package blobs.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews

object WidgetUpdater {
    const val MODE_QUICK = "quick"
    const val MODE_TEMP = "temp"
    const val MODE_CHOOSE = "choose"

    fun updateAll(context: Context) {
        val manager = AppWidgetManager.getInstance(context)
        push(context, manager, BlobsWidgetLarge::class.java, large = true)
        push(context, manager, BlobsWidgetSmall::class.java, large = false)
    }

    private fun push(context: Context, manager: AppWidgetManager, cls: Class<*>, large: Boolean) {
        val ids = manager.getAppWidgetIds(ComponentName(context, cls))
        val views = if (WidgetStore.loggedIn(context)) {
            if (large) largeViews(context) else smallViews(context)
        } else {
            signedOut(context)
        }
        for (id in ids) manager.updateAppWidget(id, views)
    }

    private fun largeViews(context: Context): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.widget_large)
        views.setOnClickPendingIntent(R.id.widgetField, input(context, MODE_QUICK, 11))
        views.setOnClickPendingIntent(R.id.widgetTemp, input(context, MODE_TEMP, 12))
        views.setOnClickPendingIntent(R.id.widgetQuick, input(context, MODE_QUICK, 13))
        return views
    }

    private fun smallViews(context: Context): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.widget_small)
        views.setOnClickPendingIntent(R.id.widgetField, input(context, MODE_CHOOSE, 21))
        return views
    }

    private fun signedOut(context: Context): RemoteViews {
        val views = RemoteViews(context.packageName, R.layout.widget_signed_out)
        val open = Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        val pending = PendingIntent.getActivity(context, 31, open, flags)
        views.setOnClickPendingIntent(R.id.widgetRoot, pending)
        views.setOnClickPendingIntent(R.id.widgetSignedIcon, pending)
        views.setOnClickPendingIntent(R.id.widgetSignedText, pending)
        return views
    }

    private fun input(context: Context, mode: String, request: Int): PendingIntent {
        val intent = Intent(context, QuickInputActivity::class.java).putExtra(QuickInputActivity.EXTRA_MODE, mode)
        val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        return PendingIntent.getActivity(context, request, intent, flags)
    }
}
