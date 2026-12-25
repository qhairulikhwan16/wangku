// Menyalin aset web WangKu ke native/www dan memasang plugin sekuriti + notifikasi Android
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const nativeDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(nativeDir, '..');
const wwwDir = path.join(nativeDir, 'www');
const webOnly = process.argv.includes('--web-only');

const COPY_ITEMS = [
  'index.html', 'manifest.webmanifest', 'sw.js', 'panduan.html', 'privasi.html',
  'css', 'js', 'icons', 'apps-script',
];

fs.rmSync(wwwDir, { recursive: true, force: true });
fs.mkdirSync(wwwDir, { recursive: true });
for (const item of COPY_ITEMS) {
  const src = path.join(repoRoot, item);
  if (fs.existsSync(src)) fs.cpSync(src, path.join(wwwDir, item), { recursive: true });
}
console.log('✓ Aset web WangKu disalin ke native/www');

if (webOnly) process.exit(0);

const androidPkgDir = path.join(nativeDir, 'android', 'app', 'src', 'main', 'java', 'com', 'wangku', 'app');
if (!fs.existsSync(androidPkgDir)) {
  console.log('ℹ️ Folder android/ belum dijana. Jalankan: npx cap add android');
  process.exit(0);
}

// 1. Salin plugin Kotlin
for (const kt of ['BankNotificationListener.kt', 'WangKuSecurityPlugin.kt']) {
  fs.copyFileSync(path.join(nativeDir, 'android-plugin', kt), path.join(androidPkgDir, kt));
}
console.log('✓ Plugin Kotlin (BankNotificationListener & WangKuSecurityPlugin) dipasang');

// 2. Pastikan sokongan Kotlin + JVM 17 aktif dalam android/app/build.gradle
const appGradlePath = path.join(nativeDir, 'android', 'app', 'build.gradle');
if (fs.existsSync(appGradlePath)) {
  let g = fs.readFileSync(appGradlePath, 'utf8');
  if (!g.includes('kotlin-android')) {
    g = g.replace("apply plugin: 'com.android.application'", "apply plugin: 'com.android.application'\napply plugin: 'kotlin-android'");
  }
  if (!g.includes('kotlinOptions')) {
    g = g.replace(/android\s*\{/, "android {\n    kotlinOptions {\n        jvmTarget = '17'\n    }");
  }
  fs.writeFileSync(appGradlePath, g);
}
const rootGradlePath = path.join(nativeDir, 'android', 'build.gradle');
if (fs.existsSync(rootGradlePath)) {
  let rg = fs.readFileSync(rootGradlePath, 'utf8');
  if (!rg.includes('kotlin-gradle-plugin')) {
    rg = rg.replace(/dependencies\s*\{/, "dependencies {\n        classpath 'org.jetbrains.kotlin:kotlin-gradle-plugin:1.9.24'");
    fs.writeFileSync(rootGradlePath, rg);
  }
}

// 3. Daftar WangKuSecurityPlugin dalam MainActivity.java
const mainActPath = path.join(androidPkgDir, 'MainActivity.java');
if (fs.existsSync(mainActPath)) {
  let ma = fs.readFileSync(mainActPath, 'utf8');
  if (!ma.includes('WangKuSecurityPlugin')) {
    ma = `package com.wangku.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WangKuSecurityPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
`;
    fs.writeFileSync(mainActPath, ma);
  }
}

// 4. Daftar NotificationListenerService & kebenaran dalam AndroidManifest.xml
const manifestPath = path.join(nativeDir, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(manifestPath)) {
  let mf = fs.readFileSync(manifestPath, 'utf8');
  if (!mf.includes('USE_BIOMETRIC')) {
    mf = mf.replace('<manifest', '<manifest').replace('</manifest>', '    <uses-permission android:name="android.permission.USE_BIOMETRIC" />\n</manifest>');
  }
  if (!mf.includes('BankNotificationListener')) {
    const svc = `
        <service
            android:name=".BankNotificationListener"
            android:label="WangKu Auto Bank"
            android:permission="android.permission.BIND_NOTIFICATION_LISTENER_SERVICE"
            android:exported="true">
            <intent-filter>
                <action android:name="android.service.notification.NotificationListenerService" />
            </intent-filter>
        </service>
    </application>`;
    mf = mf.replace('</application>', svc);
  }
  fs.writeFileSync(manifestPath, mf);
}
// 5. Pasang ikon pelancar WangKu sebenar ke res/mipmap-*
const resDir = path.join(nativeDir, 'android', 'app', 'src', 'main', 'res');
const icon512 = path.join(repoRoot, 'icons', 'icon-512.png');
const icon192 = path.join(repoRoot, 'icons', 'icon-192.png');
if (fs.existsSync(resDir) && fs.existsSync(icon512)) {
  const anydpi = path.join(resDir, 'mipmap-anydpi-v26');
  if (fs.existsSync(anydpi)) fs.rmSync(anydpi, { recursive: true, force: true });
  for (const d of ['mipmap-mdpi', 'mipmap-hdpi', 'mipmap-xhdpi', 'mipmap-xxhdpi', 'mipmap-xxxhdpi']) {
    const dir = path.join(resDir, d);
    if (!fs.existsSync(dir)) continue;
    const src = (d === 'mipmap-xxxhdpi' || d === 'mipmap-xxhdpi') ? icon512 : (fs.existsSync(icon192) ? icon192 : icon512);
    fs.copyFileSync(src, path.join(dir, 'ic_launcher.png'));
    fs.copyFileSync(src, path.join(dir, 'ic_launcher_round.png'));
  }
  console.log('✓ Ikon pelancar WangKu dipasang ke res/mipmap-*');
}
console.log('✓ AndroidManifest.xml & MainActivity.java berjaya dikemas kini!');
