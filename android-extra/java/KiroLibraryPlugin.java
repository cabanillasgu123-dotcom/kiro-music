package com.kiromusic.app;

import android.Manifest;
import android.content.ContentUris;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.content.Intent;
import android.graphics.BitmapFactory;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Size;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.ByteArrayOutputStream;

/**
 * Lee la musica del telefono (MediaStore) para Kiro Music.
 * Metodos: getSongs(), getArt({id}), askNotifications().
 */
@CapacitorPlugin(
    name = "KiroLibrary",
    permissions = {
        @Permission(alias = "audio", strings = { Manifest.permission.READ_MEDIA_AUDIO }),
        @Permission(alias = "storage", strings = { Manifest.permission.READ_EXTERNAL_STORAGE }),
        @Permission(alias = "notif", strings = { Manifest.permission.POST_NOTIFICATIONS })
    }
)
public class KiroLibraryPlugin extends Plugin {

    private static KiroLibraryPlugin instance;

    @Override
    public void load() {
        instance = this;
    }

    static boolean widgetAction(String action) {
        if (instance == null) {
            return false;
        }
        JSObject o = new JSObject();
        o.put("action", action);
        instance.notifyListeners("widget", o);
        return true;
    }

    @PluginMethod
    public void setWidget(PluginCall call) {
        KiroWidget.update(getContext(), call.getString("title"), call.getString("artist"),
            Boolean.TRUE.equals(call.getBoolean("playing", false)), call.getString("art", ""));
        call.resolve();
    }

    private String musicAlias() {
        return Build.VERSION.SDK_INT >= 33 ? "audio" : "storage";
    }

    private Uri audioCollection() {
        if (Build.VERSION.SDK_INT >= 29) {
            return MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL);
        }
        return MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;
    }

    /* ---------- Biblioteca ---------- */

    @PluginMethod
    public void getSongs(PluginCall call) {
        if (getPermissionState(musicAlias()) != PermissionState.GRANTED) {
            requestPermissionForAlias(musicAlias(), call, "musicPermissionResult");
            return;
        }
        loadSongs(call);
    }

    @PermissionCallback
    private void musicPermissionResult(PluginCall call) {
        if (getPermissionState(musicAlias()) == PermissionState.GRANTED) {
            loadSongs(call);
        } else {
            call.reject("permiso_denegado");
        }
    }

    private void loadSongs(PluginCall call) {
        try {
            Uri collection = audioCollection();
            String[] projection = {
                MediaStore.Audio.Media._ID,
                MediaStore.Audio.Media.TITLE,
                MediaStore.Audio.Media.ARTIST,
                MediaStore.Audio.Media.ALBUM,
                MediaStore.Audio.Media.ALBUM_ID,
                MediaStore.Audio.Media.DURATION,
                MediaStore.Audio.Media.DISPLAY_NAME
            };
            // Quita tonos, notificaciones, alarmas y audios muy cortos (menos de 30 s)
            String selection = MediaStore.Audio.Media.DURATION + " >= 30000"
                + " AND " + MediaStore.Audio.Media.IS_RINGTONE + " = 0"
                + " AND " + MediaStore.Audio.Media.IS_NOTIFICATION + " = 0"
                + " AND " + MediaStore.Audio.Media.IS_ALARM + " = 0";
            if (Build.VERSION.SDK_INT >= 29) {
                // Quita notas de voz y grabaciones
                selection += " AND (" + MediaStore.MediaColumns.RELATIVE_PATH + " IS NULL OR ("
                    + MediaStore.MediaColumns.RELATIVE_PATH + " NOT LIKE '%Voice Notes%' AND "
                    + MediaStore.MediaColumns.RELATIVE_PATH + " NOT LIKE '%Recordings%'))";
                // Quita los audios de WhatsApp (solo se ocultan, no se borran)
                selection += " AND (" + MediaStore.MediaColumns.RELATIVE_PATH + " IS NULL OR "
                    + MediaStore.MediaColumns.RELATIVE_PATH + " NOT LIKE '%WhatsApp%')"
                    + " AND " + MediaStore.Audio.Media.DISPLAY_NAME + " NOT LIKE 'AUD-%-WA%'"
                    + " AND " + MediaStore.Audio.Media.DISPLAY_NAME + " NOT LIKE 'PTT-%-WA%'";
            }
            JSArray songs = new JSArray();
            try (Cursor c = getContext().getContentResolver().query(
                collection, projection, selection, null,
                MediaStore.Audio.Media.TITLE + " COLLATE NOCASE ASC")) {
                if (c != null) {
                    int iId = c.getColumnIndexOrThrow(MediaStore.Audio.Media._ID);
                    int iTitle = c.getColumnIndexOrThrow(MediaStore.Audio.Media.TITLE);
                    int iArtist = c.getColumnIndexOrThrow(MediaStore.Audio.Media.ARTIST);
                    int iAlbum = c.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM);
                    int iAlbumId = c.getColumnIndexOrThrow(MediaStore.Audio.Media.ALBUM_ID);
                    int iDur = c.getColumnIndexOrThrow(MediaStore.Audio.Media.DURATION);
                    int iName = c.getColumnIndexOrThrow(MediaStore.Audio.Media.DISPLAY_NAME);
                    while (c.moveToNext()) {
                        long id = c.getLong(iId);
                        JSObject o = new JSObject();
                        o.put("id", String.valueOf(id));
                        o.put("title", c.getString(iTitle));
                        o.put("artist", c.getString(iArtist));
                        o.put("album", c.getString(iAlbum));
                        o.put("albumId", String.valueOf(c.getLong(iAlbumId)));
                        o.put("duration", c.getLong(iDur));
                        o.put("displayName", c.getString(iName));
                        o.put("uri", ContentUris.withAppendedId(collection, id).toString());
                        songs.put(o);
                    }
                }
            }
            JSObject res = new JSObject();
            res.put("songs", songs);
            call.resolve(res);
        } catch (Exception e) {
            call.reject("No pude leer tu biblioteca: " + e.getMessage(), e);
        }
    }

    /* ---------- Portadas ---------- */

    @PluginMethod
    public void getArt(PluginCall call) {
        String id = call.getString("id");
        JSObject res = new JSObject();
        if (id == null) {
            call.resolve(res);
            return;
        }
        try {
            Uri uri = ContentUris.withAppendedId(audioCollection(), Long.parseLong(id));
            Bitmap bmp = null;
            if (Build.VERSION.SDK_INT >= 29) {
                try {
                    bmp = getContext().getContentResolver().loadThumbnail(uri, new Size(256, 256), null);
                } catch (Exception ignored) {
                    bmp = null;
                }
            }
            if (bmp == null) {
                bmp = embeddedArt(uri);
            }
            if (bmp != null) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                bmp.compress(Bitmap.CompressFormat.JPEG, 80, out);
                res.put("data", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP));
            }
        } catch (Exception ignored) {
            // sin portada
        }
        call.resolve(res);
    }

    private Bitmap embeddedArt(Uri uri) {
        MediaMetadataRetriever r = new MediaMetadataRetriever();
        try {
            r.setDataSource(getContext(), uri);
            byte[] pic = r.getEmbeddedPicture();
            if (pic == null) {
                return null;
            }
            BitmapFactory.Options bounds = new BitmapFactory.Options();
            bounds.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(pic, 0, pic.length, bounds);
            int sample = 1;
            while (bounds.outWidth / (sample * 2) >= 256 && bounds.outHeight / (sample * 2) >= 256) {
                sample *= 2;
            }
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = sample;
            return BitmapFactory.decodeByteArray(pic, 0, pic.length, opts);
        } catch (Exception e) {
            return null;
        } finally {
            try {
                r.release();
            } catch (Exception ignored) {
                // nada
            }
        }
    }

    /* ---------- Abrir audios desde otras apps (Abrir con / Compartir) ---------- */
    private String uriFrom(Intent i) {
        if (i == null) {
            return null;
        }
        Uri u = null;
        String act = i.getAction();
        if (Intent.ACTION_VIEW.equals(act)) {
            u = i.getData();
        } else if (Intent.ACTION_SEND.equals(act)) {
            u = (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM);
        }
        return u == null ? null : u.toString();
    }
    @PluginMethod
    public void getOpenedUri(PluginCall call) {
        JSObject res = new JSObject();
        try {
            Intent i = getActivity().getIntent();
            String u = uriFrom(i);
            if (u != null) {
                res.put("uri", u);
                i.setAction(Intent.ACTION_MAIN);
            }
        } catch (Exception ignored) {
            // nada
        }
        call.resolve(res);
    }
    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        String u = uriFrom(intent);
        if (u != null) {
            JSObject r = new JSObject();
            r.put("uri", u);
            notifyListeners("openAudio", r, true);
        }
    }
    /* ---------- Permiso de notificaciones (Android 13+) ---------- */

    @PluginMethod
    public void askNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notif") == PermissionState.GRANTED) {
            call.resolve();
            return;
        }
        requestPermissionForAlias("notif", call, "notifPermissionResult");
    }

    @PermissionCallback
    private void notifPermissionResult(PluginCall call) {
        call.resolve();
    }
}
