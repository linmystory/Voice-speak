#!/usr/bin/env bash
# Biên dịch plugin native (Java + Kotlin, cảnh báo = lỗi) rồi chạy test HÀNH VI các hàm thuần
# logic của TtsFileSaverPlugin.kt trên JVM thường (không cần thiết bị/emulator/Gradle).
#
# ĐÂY LÀ KIỂM TRA KHI PHÁT TRIỂN, không chạy trong GitHub Actions (runner không có sẵn kotlinc).
#
# Yêu cầu:
#   - JDK 21
#   - kotlinc 2.5.x           (https://github.com/JetBrains/kotlin/releases)
#   - android.jar API >= 29   (ví dụ $ANDROID_HOME/platforms/android-36/android.jar)
#   - org.json THẬT           (android.jar chỉ chứa stub ném "Stub!"; Ubuntu: apt install libandroid-json-org-java)
#   - đã chạy `npm ci`        (để lấy mã Java thật của Capacitor trong node_modules)
#
# Biến môi trường:
#   KOTLINC=/đường/dẫn/kotlinc        (mặc định: kotlinc trong PATH)
#   ANDROID_JAR=/đường/dẫn/android.jar            (dùng để BIÊN DỊCH, nên là API mới nhất, ví dụ 37)
#   RUNTIME_ANDROID_JAR=/đường/dẫn/android.jar    (tùy chọn: để CHẠY test; android.jar kiểu "không có mã" của một số nguồn
#                                                   không nạp được vào JVM, khi đó dùng bản stub-throw như API 33)
#   ORG_JSON_JAR=/usr/share/java/json-android.jar
set -euo pipefail
cd "$(dirname "$0")/.."

KOTLINC="${KOTLINC:-kotlinc}"
: "${ANDROID_JAR:?Hãy đặt ANDROID_JAR trỏ tới android.jar (API >= 29)}"
: "${ORG_JSON_JAR:?Hãy đặt ORG_JSON_JAR trỏ tới bản org.json thật}"
KOTLIN_STDLIB="${KOTLIN_STDLIB:-$(dirname "$(readlink -f "$(command -v "$KOTLINC")")")/../lib/kotlin-stdlib.jar}"
CAP_SRC="node_modules/@capacitor/android/capacitor/src/main/java/com/getcapacitor"
[ -d "$CAP_SRC" ] || { echo "Không thấy $CAP_SRC — hãy chạy 'npm ci' trước."; exit 1; }

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
mkdir -p "$WORK"/{stubsrc,stubs,java,kt,shadow,ktest}

echo "== 1/5 Dựng stub: mã Capacitor THẬT (JSObject, JSArray, PluginCall...) + stub tối thiểu =="
cp -r tests/stubs/. "$WORK/stubsrc/"
mkdir -p "$WORK/stubsrc/com/getcapacitor/annotation"
for f in JSObject JSArray PluginCall PluginMethod Logger PluginResult; do cp "$CAP_SRC/$f.java" "$WORK/stubsrc/com/getcapacitor/"; done
cp "$CAP_SRC/annotation/CapacitorPlugin.java" "$CAP_SRC/annotation/Permission.java" "$WORK/stubsrc/com/getcapacitor/annotation/"
javac --release 21 -nowarn -encoding UTF-8 -d "$WORK/stubs" -cp "$ANDROID_JAR" $(find "$WORK/stubsrc" -name '*.java')
STUBS="$WORK/stubs"

echo "== 2/5 javac: Java thuần + SpeedAudioPlayer (-Xlint:all) =="
javac --release 21 -Xlint:all -encoding UTF-8 -d "$WORK/java" -cp "$ANDROID_JAR:$STUBS" \
  native-plugin/WavPcmConverter.java native-plugin/SoftwareSpeed.java native-plugin/SpeedAudioPlayer.java

echo "== 3/5 kotlinc -Werror: TtsFileSaverPlugin + TtsKeepAliveService =="
"$KOTLINC" -jvm-target 21 -Werror -cp "$ANDROID_JAR:$STUBS:$WORK/java" -d "$WORK/kt" \
  native-plugin/TtsFileSaverPlugin.kt native-plugin/TtsKeepAliveService.kt native-plugin/OnlineTts.kt native-plugin/SecureStore.kt native-plugin/PdfOcr.kt
javac --release 21 -encoding UTF-8 -d "$WORK/kt" -cp "$ANDROID_JAR:$STUBS:$WORK/java:$WORK/kt" native-plugin/MainActivity.java

echo "== 4/5 Biên dịch test (lớp giả cho android.util.Log / Voice) =="
javac --release 21 -encoding UTF-8 -d "$WORK/shadow" $(find tests/shadow -name '*.java')
"$KOTLINC" -jvm-target 21 -cp "$WORK/shadow:$ORG_JSON_JAR:$WORK/kt:$WORK/java:$STUBS:$ANDROID_JAR" -d "$WORK/ktest" tests/PluginLogicTests.kt

echo "== 5/5 Chạy test =="
# Thứ tự classpath quan trọng: lớp giả và org.json thật phải đứng TRƯỚC android.jar để che stub.
java -Dfile.encoding=UTF-8 -Dstdout.encoding=UTF-8 \
  -cp "$WORK/shadow:$ORG_JSON_JAR:$WORK/ktest:$WORK/kt:$WORK/java:$STUBS:${RUNTIME_ANDROID_JAR:-$ANDROID_JAR}:$KOTLIN_STDLIB" \
  com.docdoc.app.PluginLogicTestsKt
