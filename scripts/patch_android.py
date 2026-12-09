#!/usr/bin/env python3
"""Vá project Android do `npx cap add android` sinh ra, rồi chép plugin native vào.

Thay cho chuỗi lệnh `sed` trong workflow. Khác biệt quan trọng: MỌI bước vá đều kiểm tra
điểm neo (anchor) có thật trong file hay không. Nếu template của Capacitor đổi cấu trúc
(ví dụ sau khi nâng phiên bản) thì script DỪNG VÀ BÁO LỖI RÕ RÀNG, thay vì âm thầm bỏ qua
như `sed` rồi build ra một app thiếu quyền/thiếu plugin mà không ai hay biết.

Chạy lại nhiều lần vẫn an toàn (idempotent): phần nào đã vá thì bỏ qua.

Cách dùng (từ thư mục gốc dự án, sau `npx cap add android`):
    python3 scripts/patch_android.py --version-code 12 --version-name 1.0.12
"""

import argparse
import json
import os
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

# Phiên bản Kotlin Gradle Plugin. Đã đối chiếu bảng tương thích chính thức của Kotlin:
# KGP 2.4.20-2.4.21 hỗ trợ Gradle 7.6.3-9.7.0 và AGP 8.5.2-9.3.1 -> bao trọn template
# Capacitor 8.x (AGP 8.13.0, Gradle 8.14.3).
KOTLIN_VERSION = "2.4.21"

# minSdkVersion: bản này chỉ hỗ trợ Android 10 (API 29) trở lên (xem TtsFileSaverPlugin.kt).
MIN_SDK = 29

# Màu nền giao diện (phải khớp --bg-main trong www/index.html). Dùng cho windowBackground để
# dải dưới thanh trạng thái/thanh điều hướng không bị trắng/xám lệch màu với app.
APP_BACKGROUND = "#0A0E17"

SERVICE_CLASS = "TtsKeepAliveService"

ANDROID_NS = "http://schemas.android.com/apk/res/android"

PERMISSIONS = [
    # Giữ CPU thức trong phiên đọc dài (quyền "normal", không cần xin lúc chạy).
    "android.permission.WAKE_LOCK",
    # Dịch vụ nền giữ app sống khi khóa màn hình lúc đang đọc (Android 14+ cần khai báo cả
    # quyền chung lẫn quyền theo loại mediaPlayback).
    "android.permission.FOREGROUND_SERVICE",
    "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
    # Android 13+: để thông báo "Đang đọc văn bản" hiện được. Từ chối quyền này KHÔNG làm
    # dịch vụ nền ngừng chạy, chỉ là thông báo bị ẩn.
    "android.permission.POST_NOTIFICATIONS",
]


class PatchError(Exception):
    pass


def read(path: Path) -> str:
    if not path.is_file():
        raise PatchError(f"Không tìm thấy file cần vá: {path}")
    return path.read_text(encoding="utf-8")


def write(path: Path, text: str) -> None:
    path.write_text(text, encoding="utf-8", newline="\n")


def say(msg: str) -> None:
    print(f"  - {msg}")


# --------------------------------------------------------------------------- variables.gradle
def patch_variables(android: Path) -> None:
    path = android / "variables.gradle"
    text = read(path)
    pattern = re.compile(r"(minSdkVersion\s*=\s*)\d+")
    matches = pattern.findall(text)
    if len(matches) != 1:
        raise PatchError(
            f"variables.gradle: mong đợi đúng 1 dòng 'minSdkVersion = <số>', tìm thấy {len(matches)}."
        )
    new_text = pattern.sub(rf"\g<1>{MIN_SDK}", text, count=1)
    if new_text != text:
        write(path, new_text)
        say(f"variables.gradle: minSdkVersion = {MIN_SDK}")
    else:
        say(f"variables.gradle: minSdkVersion đã là {MIN_SDK}, bỏ qua")


# --------------------------------------------------------------------------- AndroidManifest.xml
def patch_manifest(android: Path, app_id: str) -> None:
    path = android / "app" / "src" / "main" / "AndroidManifest.xml"
    text = read(path)
    changed = False

    # 1) Quyền + <queries>: chèn ngay sau thẻ <manifest ...> mở đầu (làm anh em với <application>).
    open_tag = re.search(r"<manifest\b[^>]*>", text, re.S)
    if not open_tag or open_tag.group(0).endswith("/>"):
        raise PatchError("AndroidManifest.xml: không tìm thấy thẻ mở <manifest ...>.")

    block = []
    for perm in PERMISSIONS:
        if f'"{perm}"' not in text:
            block.append(f'    <uses-permission android:name="{perm}" />')
    if "android.intent.action.TTS_SERVICE" not in text:
        # Từ Android 11, nếu thiếu <queries> thì getEngines() chỉ thấy bộ đọc mặc định của
        # hệ thống và app "không lấy được hết giọng đọc đã cài trên máy".
        block += [
            "    <queries>",
            "        <intent>",
            '            <action android:name="android.intent.action.TTS_SERVICE" />',
            "        </intent>",
            "    </queries>",
        ]
    if block:
        insert_at = open_tag.end()
        text = text[:insert_at] + "\n" + "\n".join(block) + text[insert_at:]
        changed = True

    # 2) <service> dịch vụ nền: chèn ngay trước </application>.
    if SERVICE_CLASS not in text:
        closing = list(re.finditer(r"</application>", text))
        if len(closing) != 1:
            raise PatchError(
                f"AndroidManifest.xml: mong đợi đúng 1 thẻ </application>, tìm thấy {len(closing)}."
            )
        service = (
            "        <!-- Dịch vụ nền giữ app sống khi khóa màn hình lúc đang đọc (mediaPlayback). -->\n"
            "        <service\n"
            f'            android:name="{app_id}.{SERVICE_CLASS}"\n'
            '            android:exported="false"\n'
            '            android:foregroundServiceType="mediaPlayback" />\n'
        )
        pos = closing[0].start()
        # chèn trước thụt lề của </application> để giữ đẹp file
        line_start = text.rfind("\n", 0, pos) + 1
        text = text[:line_start] + service + text[line_start:]
        changed = True

    if "android.intent.action.SEND" not in text:
        if "</activity>" not in text:
            raise PatchError("AndroidManifest.xml: không tìm thấy </activity>.")
        share = ('    <intent-filter>\n'
                 '                <action android:name="android.intent.action.SEND" />\n'
                 '                <category android:name="android.intent.category.DEFAULT" />\n'
                 '                <data android:mimeType="text/plain" />\n'
                 '            </intent-filter>\n        ')
        text = text.replace("</activity>", share + "</activity>", 1)
        changed = True

    if changed:
        write(path, text)
        say("AndroidManifest.xml: đã thêm quyền WAKE_LOCK/FOREGROUND_SERVICE*/POST_NOTIFICATIONS, <queries> TTS, <service>")
    else:
        say("AndroidManifest.xml: đã vá sẵn, bỏ qua")

    verify_manifest(path, app_id)


def verify_manifest(path: Path, app_id: str) -> None:
    """Đọc lại bằng bộ phân tích XML thật và kiểm tra đủ mọi phần tử cần thiết."""
    try:
        root = ET.parse(path).getroot()
    except ET.ParseError as e:
        raise PatchError(f"AndroidManifest.xml sau khi vá KHÔNG hợp lệ XML: {e}")

    name_attr = f"{{{ANDROID_NS}}}name"
    perms = {el.get(name_attr) for el in root.findall("uses-permission")}
    for perm in PERMISSIONS:
        if perm not in perms:
            raise PatchError(f"AndroidManifest.xml thiếu quyền {perm} sau khi vá.")

    tts_actions = [
        a.get(name_attr)
        for a in root.findall("./queries/intent/action")
    ]
    if "android.intent.action.TTS_SERVICE" not in tts_actions:
        raise PatchError("AndroidManifest.xml thiếu <queries> cho TTS_SERVICE sau khi vá.")

    app = root.find("application")
    if app is None:
        raise PatchError("AndroidManifest.xml không có thẻ <application>.")
    services = [s for s in app.findall("service") if s.get(name_attr, "").endswith(SERVICE_CLASS)]
    if len(services) != 1:
        raise PatchError(f"AndroidManifest.xml: mong đợi đúng 1 <service> {SERVICE_CLASS}, có {len(services)}.")
    svc = services[0]
    if svc.get(f"{{{ANDROID_NS}}}foregroundServiceType") != "mediaPlayback":
        raise PatchError("<service> thiếu android:foregroundServiceType=\"mediaPlayback\".")
    if svc.get(f"{{{ANDROID_NS}}}exported") != "false":
        raise PatchError("<service> phải có android:exported=\"false\".")
    if svc.get(name_attr) != f"{app_id}.{SERVICE_CLASS}":
        raise PatchError(f"<service> android:name sai: {svc.get(name_attr)}")


# --------------------------------------------------------------------------- Gradle (Kotlin)
AGP_RE = re.compile(r"""classpath\s*\(?\s*['"]com\.android\.tools\.build:gradle:(\d+)\.(\d+)[\d.]*['"]""")


def patch_root_gradle(android: Path, kotlin_version: str) -> None:
    path = android / "build.gradle"
    text = read(path)

    agp = AGP_RE.search(text)
    if not agp:
        raise PatchError("android/build.gradle: không tìm thấy dòng classpath của Android Gradle Plugin.")
    agp_major = int(agp.group(1))
    if agp_major >= 9:
        raise PatchError(
            f"Template dùng Android Gradle Plugin {agp.group(1)}.{agp.group(2)}.x (>= 9.0). Từ AGP 9, Kotlin "
            "được tích hợp sẵn và KHÔNG được áp dụng plugin 'kotlin-android' nữa nên cách vá này không còn "
            "đúng. Hãy xem lại phần 'Kotlin' trong scripts/patch_android.py trước khi nâng Capacitor."
        )

    if "kotlin-gradle-plugin" in text:
        say("android/build.gradle: đã có kotlin-gradle-plugin, bỏ qua")
        return

    build = re.search(r"buildscript\s*\{", text)
    if not build:
        raise PatchError("android/build.gradle: không tìm thấy khối buildscript { }.")
    deps = re.compile(r"dependencies\s*\{").search(text, build.end())
    if not deps:
        raise PatchError("android/build.gradle: không tìm thấy khối dependencies { } trong buildscript.")
    line = f'\n        classpath "org.jetbrains.kotlin:kotlin-gradle-plugin:{kotlin_version}"'
    write(path, text[: deps.end()] + line + text[deps.end():])
    say(f"android/build.gradle: thêm kotlin-gradle-plugin:{kotlin_version}")


def patch_app_gradle(android: Path, kotlin_version: str, version_code: int, version_name: str) -> None:
    path = android / "app" / "build.gradle"
    text = read(path)
    original = text

    # Plugin kotlin-android ngay sau plugin com.android.application.
    apply_android = "apply plugin: 'com.android.application'"
    if "apply plugin: 'kotlin-android'" not in text:
        if text.count(apply_android) != 1:
            raise PatchError("app/build.gradle: không tìm thấy dòng \"apply plugin: 'com.android.application'\".")
        text = text.replace(apply_android, apply_android + "\napply plugin: 'kotlin-android'", 1)

    # kotlin-stdlib vào khối dependencies { } đầu tiên.
    if "org.jetbrains.kotlin:kotlin-stdlib" not in text:
        deps = re.search(r"dependencies\s*\{", text)
        if not deps:
            raise PatchError("app/build.gradle: không tìm thấy khối dependencies { }.")
        line = f'\n    implementation "org.jetbrains.kotlin:kotlin-stdlib:{kotlin_version}"'
        text = text[: deps.end()] + line + text[deps.end():]

    # versionCode / versionName: Google Play từ chối AAB có versionCode không lớn hơn bản đã tải
    # lên trước đó, mà template luôn đặt 1. Giữ nguyên cú pháp (có/không dấu "=") của dòng gốc.
    code_re = re.compile(r"(versionCode\s*=?\s*)\d+")
    name_re = re.compile(r'(versionName\s*=?\s*)"[^"]*"')
    if len(code_re.findall(text)) != 1:
        raise PatchError("app/build.gradle: mong đợi đúng 1 dòng versionCode.")
    if len(name_re.findall(text)) != 1:
        raise PatchError("app/build.gradle: mong đợi đúng 1 dòng versionName.")
    text = code_re.sub(rf"\g<1>{version_code}", text, count=1)
    text = name_re.sub(rf'\g<1>"{version_name}"', text, count=1)

    if text != original:
        write(path, text)
    say(f"app/build.gradle: kotlin-android + kotlin-stdlib:{kotlin_version}, versionCode={version_code}, versionName={version_name}")


# --------------------------------------------------------------------------- styles.xml
def patch_styles(android: Path) -> None:
    path = android / "app" / "src" / "main" / "res" / "values" / "styles.xml"
    text = read(path)
    style = re.search(
        r'(<style\s+name="AppTheme\.NoActionBar"[^>]*>)(.*?)(</style>)', text, re.S
    )
    if not style:
        raise PatchError('styles.xml: không tìm thấy <style name="AppTheme.NoActionBar">.')
    if "android:windowBackground" in style.group(2):
        say("styles.xml: AppTheme.NoActionBar đã có windowBackground, bỏ qua")
        return
    item = f'        <item name="android:windowBackground">{APP_BACKGROUND}</item>\n    '
    body = style.group(2)
    # chèn ngay trước </style>, giữ thụt lề
    new_body = body.rstrip() + "\n" + item if body.strip() else "\n" + item
    new_text = text[: style.start(2)] + new_body + text[style.end(2):]
    write(path, new_text)
    try:
        ET.fromstring(new_text)
    except ET.ParseError as e:
        raise PatchError(f"styles.xml sau khi vá KHÔNG hợp lệ XML: {e}")
    say(f"styles.xml: windowBackground = {APP_BACKGROUND} (dải dưới thanh hệ thống khớp màu app)")


# --------------------------------------------------------------------------- chép plugin native
def copy_sources(root: Path, android: Path, sources: Path, app_id: str) -> None:
    files = sorted(list(sources.glob("*.kt")) + list(sources.glob("*.java")))
    if not files:
        raise PatchError(f"Không có file .kt/.java nào trong {sources}.")
    dest = android / "app" / "src" / "main" / "java" / Path(*app_id.split("."))
    dest.mkdir(parents=True, exist_ok=True)
    required = {"TtsFileSaverPlugin.kt", f"{SERVICE_CLASS}.kt", "MainActivity.java"}
    missing = required - {f.name for f in files}
    if missing:
        raise PatchError(f"Thiếu file bắt buộc trong {sources}: {', '.join(sorted(missing))}")
    for f in files:
        text = f.read_text(encoding="utf-8")
        pkg = re.search(r"^\s*package\s+([\w.]+)", text, re.M)
        if not pkg or pkg.group(1) != app_id:
            raise PatchError(
                f"{f.name}: package '{pkg.group(1) if pkg else '?'}' không khớp appId '{app_id}' trong capacitor.config.json."
            )
        (dest / f.name).write_text(text, encoding="utf-8", newline="\n")
    say(f"đã chép {len(files)} file native vào {dest.relative_to(root)}: " + ", ".join(f.name for f in files))


# --------------------------------------------------------------------------- main
def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--root", default=".", help="thư mục gốc dự án (mặc định: thư mục hiện tại)")
    ap.add_argument("--android-dir", default="android")
    ap.add_argument("--sources", default="native-plugin")
    ap.add_argument("--config", default="capacitor.config.json")
    ap.add_argument("--version-code", type=int, default=1)
    ap.add_argument("--version-name", default="1.0.0")
    ap.add_argument("--kotlin-version", default=KOTLIN_VERSION)
    args = ap.parse_args()

    root = Path(args.root).resolve()
    android = root / args.android_dir
    if not android.is_dir():
        print(f"::error::Chưa có thư mục {android}. Hãy chạy 'npx cap add android' trước.")
        return 1
    if args.version_code < 1:
        print("::error::--version-code phải >= 1")
        return 1
    if not re.fullmatch(r"[0-9A-Za-z.+-]+", args.version_name):
        print("::error::--version-name chứa ký tự không hợp lệ")
        return 1

    try:
        cfg = json.loads(read(root / args.config))
        app_id = cfg["appId"]
        if not re.fullmatch(r"[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+", app_id):
            raise PatchError(f"appId không hợp lệ: {app_id}")

        print("Vá project Android:")
        patch_variables(android)
        patch_manifest(android, app_id)
        patch_root_gradle(android, args.kotlin_version)
        patch_app_gradle(android, args.kotlin_version, args.version_code, args.version_name)
        patch_styles(android)
        copy_sources(root, android, root / args.sources, app_id)
        # Địa chỉ danh sách báo của chính repo này (cap sync sẽ chép vào APK)
        repo = os.environ.get("GITHUB_REPOSITORY")
        if repo:
            branch = os.environ.get("GITHUB_REF_NAME", "main")
            write(root / "www" / "papers-url.txt",
                  f"https://raw.githubusercontent.com/{repo}/{branch}/trang-thai/papers.json")
    except (PatchError, KeyError, json.JSONDecodeError) as e:
        print(f"::error::Vá project Android thất bại: {e}")
        return 1

    print("Hoàn tất: mọi bước vá đều đã được kiểm tra lại.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
