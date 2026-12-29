#!/usr/bin/env bash
# Готує Android-проєкт Capacitor: іконка Styna, дозвіл на геолокацію, номер версії.
set -euo pipefail
cd "$(dirname "$0")"
RES=android/app/src/main/res
ICON=../assets/icon-512.png
for d in mdpi:48 hdpi:72 xhdpi:96 xxhdpi:144 xxxhdpi:192; do
  dir="$RES/mipmap-${d%%:*}"; px="${d##*:}"
  mkdir -p "$dir"
  convert "$ICON" -resize "${px}x${px}" "$dir/ic_launcher.png"
  convert "$ICON" -resize "${px}x${px}" "$dir/ic_launcher_round.png"
  convert "$ICON" -resize "${px}x${px}" "$dir/ic_launcher_foreground.png"
done
# Без адаптивної іконки Android бере звичайну PNG
rm -rf "$RES/mipmap-anydpi-v26"
MAN=android/app/src/main/AndroidManifest.xml
grep -q ACCESS_FINE_LOCATION "$MAN" || sed -i 's#<uses-permission android:name="android.permission.INTERNET" />#<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />\n    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />#' "$MAN"
# Повернення з входу через Google: браузер відкриває com.bilanfreelance.styna://auth, і Android віддає це посилання застосунку
grep -q 'android:scheme="com.bilanfreelance.styna"' "$MAN" || sed -i '0,/<\/intent-filter>/s##</intent-filter>\n            <intent-filter android:autoVerify="false">\n                <action android:name="android.intent.action.VIEW" />\n                <category android:name="android.intent.category.DEFAULT" />\n                <category android:name="android.intent.category.BROWSABLE" />\n                <data android:scheme="com.bilanfreelance.styna" android:host="auth" />\n            </intent-filter>#' "$MAN"
grep -q 'android:scheme="com.bilanfreelance.styna"' "$MAN" || { echo "Не вдалося додати посилання для входу в AndroidManifest" >&2; exit 1; }
GRADLE=android/app/build.gradle
sed -i "s/versionCode 1$/versionCode ${VERSION_CODE:-1}/" "$GRADLE"
sed -i "s/versionName \"1.0\"/versionName \"${VERSION_NAME:-1.0.0}\"/" "$GRADLE"
