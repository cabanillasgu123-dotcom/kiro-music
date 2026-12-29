package com.kiromusic.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import android.widget.RemoteViews;

/** Cuadro de musica de la pantalla de inicio. */
public class KiroWidget extends AppWidgetProvider {

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        update(c, "Kiro Music", "Toca para abrir", false, "");
    }

    @Override
    public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if (a != null && a.startsWith("kiro.")) {
            if (!KiroLibraryPlugin.widgetAction(a.substring(5))) {
                Intent open = new Intent(c, MainActivity.class);
                open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try {
                    c.startActivity(open);
                } catch (Exception ignored) {
                    // el sistema no dejo abrir la app
                }
            }
            return;
        }
        super.onReceive(c, i);
    }

    private static Bitmap round(Bitmap src) {
        int n = Math.min(src.getWidth(), src.getHeight());
        Bitmap sq = Bitmap.createBitmap(src, (src.getWidth() - n) / 2, (src.getHeight() - n) / 2, n, n);
        Bitmap small = Bitmap.createScaledBitmap(sq, 300, 300, true);
        Bitmap out = Bitmap.createBitmap(300, 300, Bitmap.Config.ARGB_8888);
        android.graphics.Paint p = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
        p.setShader(new android.graphics.BitmapShader(small,
            android.graphics.Shader.TileMode.CLAMP, android.graphics.Shader.TileMode.CLAMP));
        new android.graphics.Canvas(out).drawRoundRect(new android.graphics.RectF(0, 0, 300, 300), 48, 48, p);
        return out;
    }

    private static PendingIntent button(Context c, String action) {
        Intent i = new Intent(c, KiroWidget.class).setAction("kiro." + action);
        return PendingIntent.getBroadcast(c, 0, i,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void update(Context c, String title, String artist, boolean playing, String art) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.kiro_widget);
        v.setTextViewText(R.id.w_title, title);
        v.setTextViewText(R.id.w_artist, artist);
        v.setImageViewResource(R.id.w_play,
            playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play);
        v.setImageViewResource(R.id.w_art, R.mipmap.ic_launcher);
        if (art != null && art.length() > 0) {
            byte[] b = Base64.decode(art, Base64.DEFAULT);
            Bitmap bmp = BitmapFactory.decodeByteArray(b, 0, b.length);
            if (bmp != null) {
                v.setImageViewBitmap(R.id.w_art, round(bmp));
            }
        }
        v.setOnClickPendingIntent(R.id.w_prev, button(c, "prev"));
        v.setOnClickPendingIntent(R.id.w_play, button(c, "play"));
        v.setOnClickPendingIntent(R.id.w_next, button(c, "next"));
        v.setOnClickPendingIntent(R.id.w_art, PendingIntent.getActivity(c, 0,
            new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE));
        AppWidgetManager.getInstance(c).updateAppWidget(new ComponentName(c, KiroWidget.class), v);
    }
}
