package com.reyman2902.blobs;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;

@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {
    @PluginMethod
    public void install(PluginCall call) {
        String url = call.getString("url");
        String sha256 = call.getString("sha256", "");
        if (url == null || url.isBlank()) {
            call.reject("Нет адреса пакета.");
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getContext().getPackageManager().canRequestPackageInstalls()) {
            Intent settings = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            settings.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(settings);
            call.reject("Разрешите установку приложений и нажмите «Обновить» ещё раз.");
            return;
        }
        getBridge().execute(() -> {
            try {
                File file = new File(getContext().getCacheDir(), "blobs-update.apk");
                String hash = download(url, file);
                if (sha256 != null && !sha256.isBlank() && !hash.equalsIgnoreCase(sha256.trim())) {
                    file.delete();
                    call.reject("Хеш пакета обновления не совпал.");
                    return;
                }
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
                Intent view = new Intent(Intent.ACTION_VIEW);
                view.setDataAndType(uri, "application/vnd.android.package-archive");
                view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                Runnable open = () -> getContext().startActivity(view);
                if (getActivity() != null) getActivity().runOnUiThread(open);
                else open.run();
                call.resolve(new JSObject());
            } catch (Exception ex) {
                call.reject(ex.getMessage() == null ? "Не удалось скачать обновление." : ex.getMessage());
            }
        });
    }

    private static String download(String address, File destination) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        connection.setInstanceFollowRedirects(true);
        connection.setConnectTimeout(20000);
        connection.setReadTimeout(120000);
        connection.connect();
        int status = connection.getResponseCode();
        if (status < 200 || status >= 300) {
            throw new Exception("Сервер отдал код " + status + ".");
        }
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream input = connection.getInputStream(); FileOutputStream output = new FileOutputStream(destination)) {
            byte[] buffer = new byte[65536];
            int read;
            while ((read = input.read(buffer)) >= 0) {
                if (read == 0) continue;
                output.write(buffer, 0, read);
                digest.update(buffer, 0, read);
            }
        } finally {
            connection.disconnect();
        }
        byte[] raw = digest.digest();
        StringBuilder hex = new StringBuilder(raw.length * 2);
        for (byte value : raw) {
            hex.append(String.format(Locale.US, "%02X", value));
        }
        return hex.toString();
    }
}
