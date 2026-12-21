# Kiro Music - app de Android

Al abrir la app lee TODA la musica de tu celular (con titulo, artista y portada), busca las letras,
y sigue sonando con la pantalla apagada con controles en la notificacion.

## Lo que necesitas (una sola vez, en tu computadora)
1. **Node.js** (version LTS): https://nodejs.org  -> descargar e instalar.
2. **Android Studio**: https://developer.android.com/studio -> instalar y abrirlo una vez
   (te va a pedir descargar el "SDK"; aceptar todo).

## Pasos
1. Descomprime esta carpeta.
2. Doble clic en **preparar.bat**. Tarda unos minutos y necesita internet.
   Al final dice LISTO. (Si dice que algo fallo, copia el mensaje y mandamelo.)
3. Abre **Android Studio** > **Open** > elige la carpeta **android** que se creo dentro de esta carpeta.
4. Espera a que termine abajo la barra de progreso ("Gradle sync"). Si te pide instalar algo
   (SDK Platform 34, etc.) acepta con "Install". Si pregunta "Update Android Gradle Plugin", elige **Not now** / **Don't remind**.
5. Menu **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
6. Cuando termine sale un aviso abajo a la derecha: **locate**. Te lleva al archivo **app-debug.apk**.
7. Pasa ese archivo a tu celular (WhatsApp a ti mismo, Drive, cable USB...). Ábrelo en el celular e instala
   (te pedira permitir "instalar apps de origen desconocido" para ese programa).
8. Abre **Kiro Music** > permite el acceso a la musica y a las notificaciones.

Otra forma (con cable): activa "Depuracion USB" en el celular, conectalo, y en Android Studio presiona el boton verde Run.

## Cambiar la pagina despues
Edita los archivos de la carpeta **www** (index.html, style.css, app.js) y vuelve a hacer doble clic en
**preparar.bat**. Luego repite el paso 5 en Android Studio.

## Cosas importantes
- **Canciones .mpeg:** si tus canciones se llaman algo.mpeg (las que bajas de WhatsApp), Android no las cuenta
  como musica y **no van a aparecer**. Renombralas a **.mp3** desde el celular (son mp3 por dentro) y toca
  "Actualizar musica" en la app.
- La musica NO se copia a la app: se lee directo del celular. Tus favoritos y letras se guardan dentro de la app.
- El boton "Actualizar musica" busca canciones nuevas. La X de cada cancion solo la oculta de la lista
  (no borra el archivo del celular).
- Las letras necesitan internet (se buscan en lrclib.net con el titulo y el artista).
- El APK que sale es de prueba (debug), sirve para instalar en tu celular. Para publicarlo en Play Store
  haria falta firmarlo, pero eso es otro paso.
