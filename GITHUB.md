# Crear el APK sin Android Studio (con GitHub)

GitHub arma la app en sus servidores y te deja descargar el APK. Es gratis.

1. Crea una cuenta en https://github.com (puedes usar tu Gmail).
2. Arriba a la derecha toca el "+" > New repository. Nombre: kiro-music. Marca **Private**. Toca Create repository.
3. En la pagina del repositorio vacio toca el enlace "uploading an existing file".
4. Descomprime el zip y ARRASTRA a esa pagina TODO lo que hay dentro de la carpeta kiro-music-android
   (las carpetas www, tools, android-extra, icons, .github y los archivos sueltos).
   Abajo toca "Commit changes".
5. Revisa que en la lista de archivos aparezca la carpeta ".github". Si no aparece:
   Add file > Create new file, escribe como nombre:  .github/workflows/crear-apk.yml
   y pega ahi el contenido del archivo crear-apk.yml. Luego Commit.
6. Toca la pestana **Actions**. Si pide permiso, acepta ("I understand my workflows, go ahead and enable them").
   Se ejecuta sola al subir los archivos. (Si no, toca "Crear APK" > Run workflow.)
7. Espera unos 10 minutos. El circulo amarillo se vuelve una palomita verde.
   Si sale una X roja, entra y mandame una captura del error.
8. En la pagina principal del repositorio, a la derecha, toca **Releases** > la mas reciente > **Kiro-Music.apk**.
   Hazlo desde el navegador de tu celular (inicia sesion en GitHub) y se descarga directo.
9. Abre el archivo descargado e instala (permite "instalar apps de origen desconocido" si te lo pide).
10. Abre Kiro Music y permite el acceso a la musica y a las notificaciones.

Cada vez que cambies algo y lo subas, GitHub crea un APK nuevo.
