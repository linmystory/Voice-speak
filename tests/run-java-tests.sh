#!/usr/bin/env bash
# Biên dịch và chạy test LOGIC ÂM THANH THUẦN JAVA (WavPcmConverter, SoftwareSpeed).
# Chỉ cần JDK 21 — không cần Android SDK, Gradle hay thiết bị. Dùng cả ở máy bạn lẫn trong CI.
# Thoát mã khác 0 nếu có lỗi biên dịch (kể cả cảnh báo) hoặc test hỏng.
set -euo pipefail
cd "$(dirname "$0")/.."

OUT="$(mktemp -d)"
trap 'rm -rf "$OUT"' EXIT

javac --release 21 -Xlint:all -Werror -encoding UTF-8 -d "$OUT" \
  native-plugin/WavPcmConverter.java \
  native-plugin/SoftwareSpeed.java \
  tests/AudioLogicTests.java

java -Dfile.encoding=UTF-8 -Dstdout.encoding=UTF-8 -cp "$OUT" com.docdoc.app.AudioLogicTests
