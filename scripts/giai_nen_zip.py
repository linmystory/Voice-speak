#!/usr/bin/env python3
"""Giải nén file .zip tải lên repo GitHub, dọn dẹp và đồng bộ repo cho khớp với .zip.

Được gọi bởi .github/workflows/giai-nen-zip.yml (file workflow đó cố ý NGẮN để dán được trên điện
thoại; toàn bộ logic nằm ở ĐÂY và được cập nhật cùng các file .zip dự án). Đọc cấu hình từ biến môi
trường (INPUT_*, REPO_PAT) và ghi kết quả vào $GITHUB_OUTPUT / $GITHUB_STEP_SUMMARY.

============================================================================
CÁCH DÙNG (làm được hoàn toàn trên điện thoại)
  1. Đặt file workflow vào repo:  .github/workflows/giai-nen-zip.yml
       (GitHub > Add file > Create new file > gõ đúng tên file > dán nội dung > Commit changes)
  2. Tải file .zip dự án lên THƯ MỤC GỐC của repo:
       GitHub > Add file > Upload files > chọn .zip
       > chọn "Commit directly to the main branch" > Commit changes
  3. Workflow tự chạy (tab Actions): giải nén vào repo, XOÁ file .zip đó và mọi file .zip cũ còn sót ở
     thư mục gốc, XOÁ các file DƯ trong repo so với .zip (xem mục ĐỒNG BỘ), commit lại, rồi chạy
     "Build Android APK".
  Lần ĐẦU tiên (repo chưa có file script này): workflow tự lấy script từ chính file .zip, nên .zip phải
  chứa scripts/giai_nen_zip.py.

CÓ THỂ CHẠY TAY: tab Actions > "Giải nén file .zip" > Run workflow (nhập đường dẫn .zip nếu nó không
  nằm ở thư mục gốc; có công tắc riêng cho việc xoá .zip vừa giải nén, xoá .zip cũ và xử lý file dư).

VỀ VIỆC XOÁ FILE .ZIP
  - Xoá file .zip VỪA giải nén: mặc định BẬT. Chỉ xoá khi giải nén thành công; nếu có lỗi thì giữ nguyên
    mọi file để bạn xem lại.
  - Xoá các file .zip CŨ khác còn nằm ở thư mục gốc (của các lần tải trước): mặc định BẬT, cũng chỉ làm
    khi giải nén thành công.
  - Muốn GIỮ một file .zip: đặt tên bắt đầu bằng  giu-  (ví dụ giu-ban-sao-luu.zip) hoặc để trong thư
    mục con. File  giu-*.zip  không bao giờ bị giải nén hay bị xoá. .zip trong thư mục con không bao
    giờ bị xoá.
  - "Xoá" nghĩa là xoá khỏi nhánh hiện tại của repo. File vẫn còn trong LỊCH SỬ git (xem/khôi phục ở tab
    Commits); không thể xoá lịch sử bằng cách này.

VỀ FILE TRONG .github/workflows/ (QUAN TRỌNG)
  GitHub KHÔNG cho GITHUB_TOKEN mặc định tạo/sửa file trong .github/workflows/ (báo "refusing to allow
  a GitHub App to create or update workflow ... without `workflows` permission"). Vì vậy:
  - KHÔNG có REPO_PAT: giải nén MỌI file KHÁC. Các file workflow có nội dung khác bản trong repo thì
    CHƯA ghi đè được; bản mới của chúng được lưu ở  .github/workflows-pending/  (thư mục này
    GITHUB_TOKEN được phép ghi) để bạn mở ra sao chép ngay trên GitHub — không cần mở file .zip. Cách
    làm được ghi trong phần Summary của lần chạy (tab Actions > lần chạy > Summary): chép nội dung rồi
    dán vào file cùng tên trong .github/workflows/ > Commit changes. Lần đó workflow KHÔNG tự chạy build
    (vì build sẽ dùng workflow cũ); bạn commit xong thì GitHub tự chạy build.
  - CÓ REPO_PAT (làm 1 lần, về sau mọi thứ tự động kể cả file workflow):
      a. GitHub > ảnh đại diện > Settings > Developer settings >
         Personal access tokens > Fine-grained tokens > Generate new token
      b. Repository access: Only select repositories > chọn repo này
      c. Repository permissions: Contents = Read and write, Workflows = Read and write
         > Generate token > sao chép token
      d. Mở repo > Settings > Secrets and variables > Actions >
         New repository secret > Name: REPO_PAT > dán token > Add secret
    (Tên mục có thể khác đôi chút tuỳ giao diện GitHub. Token có hạn dùng: hết hạn thì tạo token mới
     và cập nhật lại secret.)

LƯU Ý
  - Repo tạo bằng Fork: vào tab Actions và bấm bật workflow trước.
  - Repo trống: tạo file workflow TRƯỚC (bước 1) rồi mới tải .zip (bước 2).
  - Nhánh bật bảo vệ (branch protection) có thể chặn bot đẩy commit.
  - .zip chỉ có MỘT thư mục ngoài cùng (ví dụ my-app/...): nếu repo CHƯA có thư mục đó thì nó được coi
    là vỏ bọc và bị bỏ đi; nếu repo ĐÃ có thì giữ nguyên (vì đó là thư mục dự án thật). Chạy tay có
    thể ép bằng strip_top_folder.

ĐỒNG BỘ: XOÁ FILE DƯ (có trong repo nhưng KHÔNG có trong .zip mới)
  Mặc định BẬT: sau khi giải nén, repo được làm cho GIỐNG .zip bằng cách xoá các file dư (ví dụ file đã
  bị bỏ ở phiên bản mới). Các lớp an toàn:
  - KHÔNG BAO GIỜ tự xoá: mọi file .zip; mọi file trong .github/workflows/ và .github/workflows-pending/
    (kể cả workflow giải nén này); chính file scripts/giai_nen_zip.py; README*, LICENSE*, LICENCE*,
    COPYING* ở thư mục gốc; và file .giu-lai.
  - Tự bảo vệ thêm: tạo file  .giu-lai  ở thư mục gốc, mỗi dòng một mẫu (dòng bắt đầu bằng # là chú
    thích). Ví dụ:
        docs/          <- cả thư mục docs
        *.md           <- mọi file .md ở bất kỳ đâu
        ghi-chu.txt    <- file tên này (ở bất kỳ đâu)
  - CHẶN XOÁ HÀNG LOẠT: nếu số file dư > 3 và nhiều hơn MỘT NỬA số file đang có (hoặc > 200 file) thì
    KHÔNG xoá gì (vẫn giải nén bình thường) và báo trong Summary — thường do .zip chỉ chứa MỘT PHẦN dự
    án. Nếu đúng ý bạn: chạy tay, chọn sync_mode = xoa và bật force_delete.
  - Lần này chỉ muốn thêm/ghi đè, không xoá gì: đặt tên .zip bắt đầu bằng  them-
    (ví dụ them-ban-cap-nhat.zip).
  - Chạy tay có sync_mode:  xoa (mặc định) | xem-truoc (chỉ liệt kê file dư trong Summary, chưa xoá gì
    — nên dùng thử lần đầu) | khong (không đụng tới file dư).
  - File bị xoá vẫn còn trong LỊCH SỬ git (khôi phục ở tab Commits).

ĐIỀU SCRIPT NÀY KHÔNG LÀM
  - Không tự giải nén .zip nằm trong thư mục con khi kích hoạt tự động (chỉ .zip ở thư mục gốc); muốn
    xử lý .zip trong thư mục con hãy chạy tay.
============================================================================
"""

import fnmatch, json, os, stat, subprocess, sys, zipfile
from pathlib import Path

ROOT = Path.cwd().resolve()
EVENT = os.environ.get("GITHUB_EVENT_NAME", "")
HAVE_PAT = bool(os.environ.get("REPO_PAT"))
ZIP_INPUT = os.environ.get("INPUT_ZIP_PATH", "").strip()
STRIP = (os.environ.get("INPUT_STRIP") or "auto").strip().lower()
DELETE_ZIP = (os.environ.get("INPUT_DELETE_ZIP") or "true").strip().lower() != "false"
DELETE_OLD = (os.environ.get("INPUT_DELETE_OLD") or "true").strip().lower() != "false"
KEEP_PREFIX = "giu-"  # .zip có tên bắt đầu bằng "giu-": không giải nén, không xoá
SYNC = (os.environ.get("INPUT_SYNC") or "xoa").strip().lower()
FORCE = (os.environ.get("INPUT_FORCE_DELETE") or "false").strip().lower() == "true"
ADD_ONLY_PREFIX = "them-"  # .zip tên bắt đầu bằng "them-": chỉ thêm/ghi đè, KHÔNG xoá file dư
PROTECT_FILE = ".giu-lai"  # danh sách mẫu file/thư mục không bao giờ bị xoá khi đồng bộ
PROTECT_ROOT_PREFIXES = ("readme", "license", "licence", "copying")
MAX_DELETE_ABS = 200  # xoá nhiều hơn số này trong một lần: coi là bất thường, chặn
SAFE_DELETE_FREE = 3  # xoá tới chừng này file thì luôn cho phép (dọn vài file bị bỏ ở bản mới)
MAX_TOTAL = int(os.environ.get("MAX_TOTAL_MB", "400")) * 1024 * 1024  # chống "zip bomb"
MAX_FILE = 95 * 1024 * 1024  # GitHub từ chối file lớn hơn 100 MB
WORKFLOW_DIR = ".github/workflows/"
PENDING_DIR = ".github/workflows-pending/"  # nơi lưu bản MỚI của file workflow chưa ghi đè được
SELF_PATH = WORKFLOW_DIR + "giai-nen-zip.yml"  # chính workflow này
SCRIPT_PATH = "scripts/giai_nen_zip.py"  # chính script này: không bao giờ bị xoá khi đồng bộ
_wf_ref = os.environ.get("GITHUB_WORKFLOW_REF", "")
if WORKFLOW_DIR in _wf_ref:
    SELF_PATH = WORKFLOW_DIR + _wf_ref.split(WORKFLOW_DIR, 1)[1].split("@", 1)[0]
# Thư mục bọc ngoài có tên thuộc danh sách này là thư mục của dự án, KHÔNG phải vỏ bọc -> không bỏ.
RESERVED_TOP = {"www", "native-plugin", "scripts", "tests", ".github", "android", "node_modules"}
JUNK = {".ds_store", "thumbs.db"}

out = open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8")
summary = open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8")


def log(msg):
    print(msg, flush=True)


def fail(msg):
    print("::error::" + msg, flush=True)
    summary.write("### Giải nén thất bại\n\n" + msg + "\n")
    summary.flush()
    sys.exit(1)


def is_zip_name(n):
    return n.lower().endswith(".zip")


def load_protect_patterns():
    """Đọc .giu-lai: mỗi dòng một mẫu; dòng trống và dòng bắt đầu bằng # bị bỏ qua."""
    p = ROOT / PROTECT_FILE
    pats = []
    if p.is_file():
        for line in p.read_text(encoding="utf-8", errors="replace").splitlines():
            line = line.strip().replace("\\", "/").lstrip("/")
            if line and not line.startswith("#"):
                pats.append(line)
    return pats


def is_protected(path, pats):
    """File KHÔNG BAO GIỜ bị xoá khi đồng bộ."""
    low = path.lower()
    if path == ".git" or path.startswith(".git/"):
        return True
    if path == SCRIPT_PATH:
        return True  # xoá script này thì lần sau không còn gì để chạy
    if path.startswith(WORKFLOW_DIR) or path.startswith(PENDING_DIR):
        return True
    if low.endswith(".zip"):
        return True  # .zip do quy tắc dọn .zip riêng (giu-, delete_old_zips) quyết định
    if "/" not in path and (low.startswith(PROTECT_ROOT_PREFIXES) or low == PROTECT_FILE):
        return True
    base = path.rsplit("/", 1)[-1]
    for pat in pats:
        if pat.endswith("/"):
            if path.startswith(pat):
                return True
        elif fnmatch.fnmatchcase(path, pat) or fnmatch.fnmatchcase(base, pat):
            return True
    return False


def tracked_paths():
    res = subprocess.run(["git", "ls-files", "-z"], capture_output=True)
    if res.returncode != 0:
        fail("Không đọc được danh sách file trong repo (git ls-files).")
    return [os.fsdecode(b) for b in res.stdout.split(b"\0") if b]


TRACKED = tracked_paths()  # các file đang được git theo dõi, lúc bắt đầu chạy


def repo_has_dir(name):
    prefix = name + "/"
    return any(p.startswith(prefix) for p in TRACKED)


def find_zips():
    if EVENT == "workflow_dispatch":
        if ZIP_INPUT:
            return [ZIP_INPUT]  # nhập đích danh thì xử lý, kể cả tên bắt đầu bằng giu-
        return sorted(p.name for p in ROOT.iterdir()
                      if p.is_file() and is_zip_name(p.name) and not p.name.lower().startswith(KEEP_PREFIX))
    # push: chỉ lấy .zip ở thư mục gốc được THÊM/SỬA trong lần push này (không đụng tới
    # file .zip cũ còn nằm trong repo, tránh giải nén đè lên bản bạn đã chỉnh sửa).
    try:
        with open(os.environ["GITHUB_EVENT_PATH"], encoding="utf-8") as f:
            payload = json.load(f)
    except Exception:
        payload = {}
    names = set()
    for commit in payload.get("commits", []):
        for n in list(commit.get("added", [])) + list(commit.get("modified", [])):
            if "/" not in n and is_zip_name(n) and not n.lower().startswith(KEEP_PREFIX):
                names.add(n)
    # .zip có thể đã bị xoá ở commit sau trong cùng lần push -> bỏ qua thay vì báo lỗi.
    existing = sorted(n for n in names if (ROOT / n).is_file())
    for n in sorted(set(names) - set(existing)):
        log(f"Bỏ qua {n}: file không còn trong repo (đã bị xoá trong cùng lần push).")
    return existing


def plan(zpath):
    """Đọc và KIỂM TRA toàn bộ .zip trước khi ghi bất cứ thứ gì (không giải nén dở dang)."""
    try:
        zf = zipfile.ZipFile(zpath)
    except (zipfile.BadZipFile, OSError) as e:
        fail(f"{zpath.name}: không đọc được như một file .zip hợp lệ ({e}).")
    bad = zf.testzip()
    if bad:
        fail(f"{zpath.name}: file '{bad}' bên trong bị hỏng (sai CRC). Hãy tải lại .zip rồi thử lại.")
    entries, total, skipped_links = [], 0, 0
    for info in zf.infolist():
        raw = info.filename.replace("\\", "/")
        if raw.startswith("/") or (len(raw) > 1 and raw[1] == ":"):
            fail(f"{zpath.name}: đường dẫn tuyệt đối không an toàn: {info.filename}")
        parts = [p for p in raw.split("/") if p not in ("", ".")]
        if not parts:
            continue
        if ".." in parts:
            fail(f"{zpath.name}: đường dẫn thoát ra ngoài thư mục (zip-slip): {info.filename}")
        if any(p.lower() == ".git" for p in parts):
            fail(f"{zpath.name}: không được ghi vào thư mục .git: {info.filename}")
        if parts[0] == "__MACOSX" or parts[-1].lower() in JUNK:
            continue
        mode = (info.external_attr >> 16) & 0xFFFF
        if stat.S_ISLNK(mode):
            skipped_links += 1  # liên kết tượng trưng: bỏ qua cho an toàn
            continue
        if info.is_dir():
            continue
        if info.file_size > MAX_FILE:
            fail(f"{zpath.name}: '{info.filename}' lớn hơn 95 MB, GitHub sẽ từ chối.")
        total += info.file_size
        entries.append((parts, info, mode))
    if total > MAX_TOTAL:
        fail(f"{zpath.name}: dung lượng sau khi giải nén ({total // 1048576} MB) vượt giới hạn {MAX_TOTAL // 1048576} MB.")
    if not entries:
        fail(f"{zpath.name}: file .zip rỗng (không có file nào để giải nén).")

    # Bỏ thư mục bọc ngoài duy nhất (ví dụ "my-app/...") nếu phù hợp.
    tops = {p[0] for p, _, _ in entries}
    has_root_files = any(len(p) == 1 for p, _, _ in entries)
    strip = False
    if len(tops) == 1 and not has_root_files:
        only = next(iter(tops))
        if STRIP == "yes":
            strip = True
        elif STRIP == "auto" and only.lower() not in RESERVED_TOP:
            # Nếu repo ĐÃ có thư mục cùng tên thì đó là thư mục dự án thật chứ không phải vỏ bọc
            # (bỏ đi sẽ đổ file ra thư mục gốc và khiến phần còn lại bị coi là "dư").
            if repo_has_dir(only):
                log(f"  Giữ thư mục '{only}/' vì repo đã có thư mục này (không coi là vỏ bọc).")
            else:
                strip = True
        if strip:
            log(f"  Đã bỏ thư mục bọc ngoài '{only}/' của .zip.")
    elif STRIP == "yes":
        log(f"{zpath.name}: không có đúng 1 thư mục bọc ngoài, giữ nguyên cấu trúc.")
    targets = [((p[1:] if strip else p), info, mode) for p, info, mode in entries]
    return zf, targets, strip, skipped_links


zips = find_zips()
if not zips:
    log("Không có file .zip mới ở thư mục gốc trong lần chạy này -> không có gì để giải nén.")
    out.write("found=false\n")
    sys.exit(0)

extracted = unchanged = skipped_wf = 0
skipped_wf_list = []      # file workflow bắt buộc phải cập nhật tay (chặn tự chạy build)
optional_wf_list = []     # bản mới của chính giai-nen-zip.yml (không bắt buộc, không chặn build)
done_names = []
expected = set()  # mọi đường dẫn (sau khi bỏ thư mục bọc) mà các .zip vừa giải nén chứa
for name in zips:
    zpath = (ROOT / name).resolve()
    if ROOT not in zpath.parents or not zpath.is_file():
        fail(f"Không thấy file .zip '{name}' trong repo (đường dẫn phải nằm trong repo).")
    log(f"== {name} ==")
    zf, targets, strip, links = plan(zpath)
    if links:
        log(f"  Bỏ qua {links} liên kết tượng trưng (symlink).")
    for rel, info, mode in targets:
        rel_str = "/".join(rel)
        expected.add(rel_str)
        dest = (ROOT / Path(*rel)).resolve()
        if dest != ROOT and ROOT not in dest.parents:
            fail(f"{name}: '{rel_str}' trỏ ra ngoài thư mục repo.")
        data = zf.read(info)
        same = dest.is_file() and dest.read_bytes() == data
        if rel_str.startswith(WORKFLOW_DIR):
            pending = ROOT / PENDING_DIR / rel_str[len(WORKFLOW_DIR):]
            if not HAVE_PAT:
                # Token mặc định KHÔNG được phép đẩy file trong .github/workflows/ lên GitHub.
                if same:
                    if pending.is_file():
                        pending.unlink()
                        log(f"  Đã dọn bản chờ cập nhật (hai bản đã giống nhau): {PENDING_DIR}{rel_str[len(WORKFLOW_DIR):]}")
                    continue
                # Lưu bản mới vào thư mục chờ để người dùng sao chép được ngay trên GitHub.
                pending.parent.mkdir(parents=True, exist_ok=True)
                pending.write_bytes(data)
                if rel_str == SELF_PATH:
                    optional_wf_list.append(rel_str)
                else:
                    skipped_wf += 1
                    skipped_wf_list.append(rel_str)
                log(f"  CHƯA GHI ĐÈ ĐƯỢC (cần cập nhật tay hoặc REPO_PAT): {rel_str} -> bản mới lưu ở {PENDING_DIR}{rel_str[len(WORKFLOW_DIR):]}")
                continue
            if pending.is_file():
                pending.unlink()  # có REPO_PAT: file thật sắp được ghi đè nên bản chờ không còn cần
        if same:
            unchanged += 1
            continue
        if dest.exists() and dest.is_dir():
            fail(f"{name}: '{rel_str}' trùng tên với một thư mục đã có trong repo.")
        try:
            dest.parent.mkdir(parents=True, exist_ok=True)
        except (FileExistsError, NotADirectoryError):
            fail(f"{name}: không tạo được thư mục cho '{rel_str}' vì có một file trùng tên.")
        dest.write_bytes(data)
        os.chmod(dest, 0o755 if (mode & 0o111) else 0o644)
        extracted += 1
    zf.close()
    if DELETE_ZIP:
        zpath.unlink()
    done_names.append(name)

# Dọn các file .zip CŨ còn sót ở thư mục gốc. Chỉ chạy tới đây khi MỌI .zip ở trên đã giải
# nén thành công (lỗi thì đã dừng từ trước, không xoá gì). Không đụng tới: .zip vừa xử lý
# (đã quyết định riêng bởi delete_zip), file tên giu-*, và .zip trong thư mục con.
removed_old = []
if DELETE_OLD:
    for p in sorted(ROOT.iterdir()):
        if not p.is_file() or not is_zip_name(p.name):
            continue
        if p.name in done_names or p.name.lower().startswith(KEEP_PREFIX):
            continue
        p.unlink()
        removed_old.append(p.name)
        log(f"Đã xoá .zip cũ: {p.name}")

# ---- ĐỒNG BỘ: xoá file DƯ (có trong repo nhưng không có trong các .zip vừa giải nén) ----
# Chạy sau khi MỌI .zip đã giải nén thành công (lỗi thì đã dừng từ trước, không xoá gì).
# Các lớp an toàn: xem mục ĐỒNG BỘ ở đầu file workflow.
sync_mode = SYNC if SYNC in ("xoa", "xem-truoc", "khong") else "xoa"
add_only = [n for n in done_names if os.path.basename(n).lower().startswith(ADD_ONLY_PREFIX)]
if add_only:
    log(f"Tên .zip bắt đầu bằng '{ADD_ONLY_PREFIX}' ({', '.join(add_only)}) -> chỉ thêm/ghi đè, KHÔNG xoá file dư.")
    sync_mode = "khong"
deleted, surplus_preview, wf_surplus = [], [], []
sync_blocked = None  # (số file dư, số file đang có) khi bị chặn xoá hàng loạt
if sync_mode != "khong":
    protect_patterns = load_protect_patterns()
    present = [p for p in TRACKED if os.path.lexists(os.path.join(ROOT, p))]
    surplus = []
    for path in present:
        if path in expected:
            continue
        if path.startswith(WORKFLOW_DIR):
            if path != SELF_PATH:
                wf_surplus.append(path)  # file workflow dư: chỉ báo cáo, không bao giờ tự xoá
            continue
        if is_protected(path, protect_patterns):
            continue
        surplus.append(path)
    if surplus:
        too_many = len(surplus) > MAX_DELETE_ABS or (len(surplus) > SAFE_DELETE_FREE and len(surplus) * 2 > len(present))
        if sync_mode == "xem-truoc":
            surplus_preview = surplus
        elif too_many and not FORCE:
            sync_blocked = (len(surplus), len(present))
            surplus_preview = surplus
            log(f"CHẶN XOÁ HÀNG LOẠT: sẽ xoá {len(surplus)}/{len(present)} file -> không xoá gì.")
        else:
            for path in surplus:
                full = os.path.abspath(os.path.join(ROOT, path))
                if not full.startswith(str(ROOT) + os.sep):
                    fail(f"Đường dẫn file dư không hợp lệ: {path}")
                os.unlink(full)
                deleted.append(path)
                log(f"Đã xoá file dư: {path}")

log(f"Xong: ghi mới/cập nhật {extracted} file, giữ nguyên {unchanged} file, bỏ qua {skipped_wf} file workflow, xoá {len(deleted)} file dư.")
out.write("found=true\n")
out.write("zips=" + ", ".join(done_names) + "\n")
out.write(f"removed_old={len(removed_old)}\n")
out.write(f"extracted={extracted}\n")
out.write(f"deleted={len(deleted)}\n")
out.write(f"skipped_workflows={skipped_wf}\n")
out.write("have_pat=" + ("true" if HAVE_PAT else "false") + "\n")

summary.write("### Giải nén xong\n\n")
summary.write("| | |\n|---|---|\n")
summary.write("| File .zip đã giải nén | " + ", ".join(done_names) + " |\n")
if DELETE_ZIP:
    summary.write("| Đã xoá khỏi repo | " + ", ".join(done_names) + " |\n")
else:
    summary.write("| File .zip vừa giải nén | được giữ lại (delete_zip = false) |\n")
if removed_old:
    summary.write("| Đã xoá .zip cũ còn sót | " + ", ".join(removed_old) + " |\n")
summary.write(f"| Ghi mới / cập nhật | {extracted} file |\n")
summary.write(f"| Giữ nguyên (không đổi) | {unchanged} file |\n")
if sync_mode == "khong":
    summary.write("| File dư trong repo | không xử lý (sync_mode = khong hoặc .zip tên them-...) |\n")
elif sync_blocked:
    summary.write(f"| File dư trong repo | **BỊ CHẶN**: sẽ xoá {sync_blocked[0]}/{sync_blocked[1]} file |\n")
elif sync_mode == "xem-truoc":
    summary.write(f"| File dư trong repo | {len(surplus_preview)} file (xem trước, chưa xoá) |\n")
else:
    summary.write(f"| Đã xoá file dư | {len(deleted)} file |\n")
if skipped_wf_list or optional_wf_list:
    summary.write(f"| File workflow chưa ghi đè được | {skipped_wf + len(optional_wf_list)} file |\n\n")
if skipped_wf_list:
    summary.write("**Cần cập nhật TAY các file workflow sau** (GITHUB_TOKEN không được phép sửa thư mục "
                  "`.github/workflows/`). Bản MỚI NHẤT đã được lưu sẵn trong repo ở `.github/workflows-pending/` "
                  "để bạn sao chép:\n\n")
    for item in skipped_wf_list:
        summary.write(f"- `{item}` ← bản mới: `{PENDING_DIR}{item[len(WORKFLOW_DIR):]}`\n")
    summary.write("\nCách làm trên điện thoại:\n\n"
                  "1. Mở file bản mới trong `.github/workflows-pending/` rồi chép toàn bộ nội dung (nút Copy raw file).\n"
                  "2. Mở file cùng tên trong `.github/workflows/` > biểu tượng bút chì > dán đè > Commit changes. "
                  "Nếu file đó chưa có: Add file > Create new file > gõ đúng đường dẫn "
                  "`.github/workflows/<tên file>` > dán > Commit changes.\n"
                  "3. Commit xong GitHub sẽ tự chạy build (workflow build có trigger push). Bản trong "
                  "`workflows-pending` tự được dọn ở lần giải nén kế tiếp, khi hai bản đã giống nhau.\n\n"
                  "Hoặc thêm secret `REPO_PAT` (xem hướng dẫn đầu file scripts/giai_nen_zip.py) để lần sau mọi thứ tự động.\n\n"
                  "Vì có file workflow chưa được cập nhật nên lần này workflow **không** tự chạy build.\n")
if optional_wf_list:
    summary.write("\nCó bản mới của chính workflow giải nén (không bắt buộc cập nhật): "
                  + ", ".join(f"`{PENDING_DIR}{x[len(WORKFLOW_DIR):]}`" for x in optional_wf_list) + "\n")
def write_list(title, items, limit=40):
    summary.write(f"\n**{title}**\n\n")
    for it in items[:limit]:
        summary.write(f"- `{it}`\n")
    if len(items) > limit:
        summary.write(f"- … và {len(items) - limit} file khác\n")


if deleted:
    write_list(f"File dư đã xoá ({len(deleted)})", deleted)
if sync_blocked:
    write_list("File dư lẽ ra bị xoá nhưng đã bị CHẶN", surplus_preview)
    summary.write("\nVì sao bị chặn: số file dư quá lớn so với repo — thường do file .zip chỉ chứa MỘT PHẦN dự án. "
                  "Việc giải nén vẫn diễn ra bình thường, chỉ việc xoá bị bỏ qua. Nếu đúng ý bạn: tab Actions > "
                  "Giải nén file .zip > Run workflow > chọn sync_mode = xoa và bật force_delete. Muốn giữ riêng "
                  "một số file: ghi chúng vào file `.giu-lai`. Muốn lần sau chỉ thêm/ghi đè: đặt tên .zip bắt đầu bằng `them-`.\n")
elif sync_mode == "xem-truoc" and surplus_preview:
    write_list(f"File dư (xem trước, CHƯA xoá) ({len(surplus_preview)})", surplus_preview)
if wf_surplus:
    write_list("File workflow có trong repo nhưng không có trong .zip (không bao giờ tự xoá; hãy xoá tay nếu không cần)", wf_surplus)
if deleted:
    summary.write("\nFile dư đã xoá vẫn còn trong **lịch sử git** (tab Commits) nên khôi phục được.\n")
if DELETE_ZIP or removed_old:
    summary.write("\nCác file .zip đã xoá vẫn còn trong **lịch sử git** (tab Commits) nên khôi phục được.\n")
summary.flush()
