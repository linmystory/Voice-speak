#!/usr/bin/env python3
"""Kiểm tra RSS hằng ngày; link hỏng thì tìm link mới trên chính trang báo."""
import json, os, re, sys, time, urllib.request, xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime
from urllib.parse import urljoin, urlparse

PATH, MAX_AGE_DAYS = "www/papers.json", 7
LIVE, FIXES = "trang-thai/papers.json", "trang-thai/fixes.json"

def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "DocBao-FeedCheck/1.0"})
    with urllib.request.urlopen(req, timeout=20) as r:
        if not r.geturl().startswith("https://"):
            raise ValueError("chuyển hướng ra ngoài https")
        return r.read(3_000_000)

def alive(url):
    try:
        items = ET.fromstring(get(url).strip()).findall(".//item")
    except Exception:
        return False
    if not items:
        return False
    dates = []
    for item in items:
        try:
            raw = re.sub(r"(\+07|GMT\+7)$", "+0700", (item.findtext("pubDate") or "").strip())
            dates.append(parsedate_to_datetime(raw).timestamp())
        except Exception:
            pass
    # ngày không đọc được thì chỉ cần có bài
    return not dates or time.time() - max(dates) < MAX_AGE_DAYS * 86400

def discover(old):
    """Chỉ nhận link cùng tên miền, cùng tên chuyên mục và đang sống."""
    host = urlparse(old).netloc
    name = old.rsplit("/", 1)[-1].removesuffix(".rss")
    for page in ("/rss", "/rss.html", "/rss.htm", "/"):
        try:
            html = get(f"https://{host}{page}").decode("utf-8", "ignore")
        except Exception:
            continue
        for href in re.findall(r'href=["\']([^"\']+\.rss)["\']', html):
            url = urljoin(f"https://{host}/", href)
            same = re.fullmatch(re.escape(name) + r"(-\d+)?\.rss", url.rsplit("/", 1)[-1])
            if url != old and url.startswith(f"https://{host}/") and same and alive(url):
                return url
    return None

def read_json(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default

def write_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)

def main():
    # PATH là danh sách gốc (bạn sửa được); LIVE là bản app tải; FIXES nhớ link đã sửa
    with open(PATH, encoding="utf-8") as f:
        data = json.load(f)
    fixes = read_json(FIXES, {})
    broken = []
    for name, feeds in data["papers"]:
        for cat, original in feeds.items():
            url = fixes.get(original, original)
            if not alive(url):
                if url != original and alive(original):
                    url = original
                    del fixes[original]
                else:
                    new = discover(url)
                    if new:
                        url = fixes[original] = new
                        print("ĐÃ SỬA:", name, original, "->", new)
                    else:
                        broken.append(f"{name}: {url}")
            feeds[cat] = url
    write_json(LIVE, data)
    write_json(FIXES, fixes)
    print("CẦN XEM:", *broken, sep="\n")
    return 1 if broken else 0

if __name__ == "__main__":
    sys.exit(main())
