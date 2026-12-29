/* Prepara el proyecto de Android de Kiro Music.
   Se puede ejecutar varias veces: crea lo que falte y sincroniza los cambios de la carpeta www. */
const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const root = path.join(__dirname, '..');
process.chdir(root);
const run = (c) => cp.execSync(c, { stdio: 'inherit', shell: true });

if (parseInt(process.versions.node, 10) < 18) {
  console.error('Necesitas Node.js 18 o mas nuevo. Instala la version LTS desde https://nodejs.org');
  process.exit(1);
}

const androidDir = path.join(root, 'android');
if (!fs.existsSync(androidDir)) {
  console.log('\n[1/4] Creando el proyecto de Android...');
  run('npx cap add android');
} else {
  console.log('\n[1/4] El proyecto de Android ya existe, solo lo actualizo.');
}

console.log('\n[2/4] Copiando el codigo que lee tu musica...');
const javaDir = path.join(androidDir, 'app', 'src', 'main', 'java', 'com', 'kiromusic', 'app');
fs.mkdirSync(javaDir, { recursive: true });
for (const f of fs.readdirSync(path.join(root, 'android-extra', 'java'))) {
  fs.copyFileSync(path.join(root, 'android-extra', 'java', f), path.join(javaDir, f));
}

console.log('\n[3/4] Agregando permisos e iconos...');
const manifest = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');
let xml = fs.readFileSync(manifest, 'utf8');
if (!xml.includes('READ_MEDIA_AUDIO')) {
  const perms = [
    '<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />',
    '<uses-permission android:name="android.permission.READ_MEDIA_AUDIO" />',
    '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />',
    '<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />',
    '<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />',
    '<uses-permission android:name="android.permission.WAKE_LOCK" />'
  ].map((p) => '    ' + p).join('\n');
  const re = /(<uses-permission android:name="android\.permission\.INTERNET"\s*\/>)/;
  if (!re.test(xml)) {
    console.error('No encontre el permiso INTERNET en AndroidManifest.xml, no pude agregar los permisos.');
    process.exit(1);
  }
  xml = xml.replace(re, '$1\n' + perms);
  fs.writeFileSync(manifest, xml);
}
if (!xml.includes('android.intent.action.VIEW')) {
  const filters = `
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="audio/*" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="audio/*" />
            </intent-filter>`;
  if (!xml.includes('</intent-filter>')) {
    console.error('No encontre el intent-filter de la actividad principal.');
    process.exit(1);
  }
  xml = xml.replace('</intent-filter>', '</intent-filter>' + filters);
  fs.writeFileSync(manifest, xml);
}
const resDir = path.join(androidDir, 'app', 'src', 'main', 'res');
fs.rmSync(path.join(resDir, 'mipmap-anydpi-v26'), { recursive: true, force: true });
for (const d of fs.readdirSync(path.join(root, 'icons'))) {
  const to = path.join(resDir, d);
  fs.mkdirSync(to, { recursive: true });
  for (const f of fs.readdirSync(path.join(root, 'icons', d))) {
    fs.copyFileSync(path.join(root, 'icons', d, f), path.join(to, f));
  }
}

console.log('\n[4/4] Sincronizando la pagina con la app...');
fs.cpSync(path.join(root, 'android-extra', 'res'), resDir, { recursive: true });
let man = fs.readFileSync(manifest, 'utf8');
if (!man.includes('KiroWidget')) {
  man = man.replace('</application>', `    <receiver android:name=".KiroWidget" android:exported="true" android:label="Kiro Music">
            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/kiro_widget_info" />
        </receiver>
    </application>`);
  fs.writeFileSync(manifest, man);
}
run('npx cap sync android');
console.log('\nListo. Ahora abre la carpeta "android" con Android Studio.');
