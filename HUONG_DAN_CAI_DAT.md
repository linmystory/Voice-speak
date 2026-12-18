# Hướng dẫn cài đặt & build ứng dụng "Đọc Văn Bản" (TTS)

> **Cập nhật v2.8.1 — công cụ giải nén .zip ngay trên GitHub (ứng dụng KHÔNG đổi so với v2.8):**
>
> - Thêm `.github/workflows/giai-nen-zip.yml` (**cố ý ngắn, ~7 KB**) và `scripts/giai_nen_zip.py` (toàn bộ
>   logic). Lý do tách: bản workflow đầy đủ dài ~34 KB, khi dán trên điện thoại đã bị **cắt cụt ở ~22 KB**
>   (file trên repo dừng giữa chừng) nên workflow không chạy, file `.zip` không được giải nén, rồi bước
>   `npm ci` của "Build Android APK" báo lỗi vì repo thiếu `package-lock.json`. Logic nay nằm trong file
>   script đi cùng `.zip`, không còn phải dán tay.
> - Xem mục **"Giải nén .zip ngay trên GitHub"** bên dưới. Từ nay cập nhật logic giải nén chỉ cần tải `.zip`
>   mới lên; không cần sửa workflow nữa.
> - Mọi file khác (kể cả `build.yml` và toàn bộ mã ứng dụng) giữ nguyên từng byte so với v2.8.
>
> **Cập nhật v2.8 — rà soát lần 3: sửa lỗi còn tồn đọng + nâng công nghệ (đối chiếu nguồn chính thức ngày 29/11/2026):**
>
> **Lỗi đã sửa**
> - **Trong APK, app giờ dùng đường đọc native làm đường chính.** Bản cũ thử Web Speech API của
>   WebView trước và chỉ chuyển sang native khi WebView không có giọng nào. Trên máy mà WebView có
>   giọng, toàn bộ tính năng native (chỉnh tốc độ bằng phần mềm cho bộ đọc không phải Google, chống
>   TalkBack chen ngang, chọn đúng bộ đọc, dịch vụ nền) không bao giờ được dùng tới — đây là nguyên
>   nhân khả dĩ của lỗi "tốc độ chỉ đổi với bộ đọc Google (sau v2.7 vẫn vậy)". Test giao diện chạy
>   trên mã cũ xác nhận app vẫn đi đường Web Speech và không hề gọi plugin native; **chưa thử trên
>   thiết bị thật** nên chưa khẳng định đây là nguyên nhân duy nhất. Web Speech nay chỉ còn là phương
>   án dự phòng (và là đường duy nhất khi mở `www/index.html` bằng trình duyệt thường).
> - **Lưu file lỗi giờ báo đúng nguyên nhân.** Bản cũ nuốt mọi lỗi khi ghi file rồi chỉ hiện "Không
>   thể lưu file âm thanh..." nên các thông báo chi tiết đã viết sẵn (định dạng đoạn không đổi được,
>   hết bộ nhớ...) không bao giờ hiện ra. Việc kiểm tra định dạng nay làm **trước** khi tạo bản ghi
>   trong thư viện âm thanh; ghi hỏng thì bản ghi dở dang được dọn đi.
> - **Khóa màn hình khi đang đọc:** thêm dịch vụ nền (foreground service) loại `mediaPlayback` —
>   file mới `native-plugin/TtsKeepAliveService.kt` — kèm thông báo "Đang đọc văn bản" có nút
>   **Dừng**. WakeLock chỉ giữ CPU thức, không cho hệ thống biết app đang phát âm thanh cho người
>   dùng, nên tiến trình đã ra nền có thể bị Android hạn chế; Android dành loại dịch vụ nền
>   `mediaPlayback` cho việc phát âm thanh ở nền. Android 13+ có thể hỏi
>   quyền **Thông báo** lần đầu: từ chối cũng được, dịch vụ vẫn chạy (chỉ là thông báo bị ẩn). Nếu
>   hệ thống từ chối bật dịch vụ, việc đọc vẫn chạy như cũ. Muốn tắt hẳn: đặt
>   `KEEP_ALIVE_SERVICE_ENABLED = false` trong `TtsFileSaverPlugin.kt`. **Khi đăng lên Google Play:
>   xem mục "Khai báo dịch vụ nền trong Play Console" ở phần Ghi chú quan trọng.**
> - **Giọng chưa tải về máy** (engine có liệt kê nhưng chưa có dữ liệu) không còn hiện trong danh
>   sách vì chọn nhầm sẽ đọc im lặng hoặc báo lỗi; giọng cần Internet được đánh dấu "☁ cần mạng".
>   Khi chọn giọng theo ngôn ngữ (không có tên giọng cụ thể), app ưu tiên giọng đã cài, chạy offline
>   và đúng vùng thay vì lấy giọng đầu tiên cùng ngôn ngữ.
> - **Đổi bộ đọc thất bại** → danh sách tự hoàn tác về bộ đọc đang thật sự hoạt động (trước đây
>   hiện giọng của bộ đọc mới nhưng vẫn đọc bằng bộ đọc cũ).
> - Bấm **Dừng** từ thông báo cập nhật đúng trạng thái trong app ("Đã dừng (đoạn x / n)" và nút cho
>   phép tiếp tục); toast dài ở lại 3–9 giây thay vì cố định 3 giây; tôn trọng "Giảm chuyển động" của
>   hệ thống; không cắt đôi emoji khi tách đoạn; tên file tạm không phụ thuộc ngôn ngữ hệ thống;
>   `shareFile` chỉ nhận Uri do chính app tạo (`content://media`); đặt `@Volatile` cho `tts` (được truy
>   cập từ nhiều luồng); bỏ API `Locale(String, String)` đã deprecated.
> - **Giao diện thanh hệ thống:** dải dưới thanh trạng thái/điều hướng có màu khớp nền app và biểu
>   tượng thanh hệ thống luôn sáng trên nền tối. Theo mã nguồn Capacitor 8.6.3, dải đó lấy màu
>   `windowBackground` của theme (mặc định sáng ở chế độ sáng) nên trước đây có thể lệch với giao diện
>   tối. Đây là kết luận từ đọc mã, **chưa nhìn thấy trên thiết bị thật**.
> - Thêm `.gitignore` (trước đó chưa có; đã kiểm chứng không bỏ sót thư mục `tests/shadow/android`).
>
> **Công nghệ đã nâng (đối chiếu npm registry, GitHub releases, tài liệu Kotlin/Android/Node chính thức)**
>
> | Thành phần | Trước | Nay | Ghi chú |
> |---|---|---|---|
> | Capacitor (core/android/cli) | 8.5.2 | **8.6.3** | Bản ổn định mới nhất; Capacitor 9 mới ở mức RC nên chưa dùng. Template `android/` của 8.5.2 và 8.6.3 giống hệt nhau; 8.6.x sửa xử lý bàn phím/insets của SystemBars. |
> | Kotlin | 2.2.20 | **2.4.21** | Bảng tương thích chính thức: Kotlin 2.2.20 chỉ hỗ trợ AGP tới 8.11.1 trong khi Capacitor dùng AGP 8.13.0; 2.4.20–2.4.21 hỗ trợ AGP 8.5.2–9.3.1 và Gradle 7.6.3–9.7.0. Mã plugin đã biên dịch sạch (cảnh báo = lỗi) với kotlinc 2.4.21 và Android API 36. |
> | Node.js (CI) | 22 | **26** | Active LTS từ 28/10/2026 (22 và 24 đang ở Maintenance). Đã chạy thử đủ chuỗi cài + `cap add` + `cap sync` trên Node 24 và 26. |
> | actions/checkout | v5 | **v7** | |
> | actions/setup-node | v6 | **v7** | |
> | actions/setup-java | v5 | **v6** | |
> | actions/upload-artifact | v6 | **v7** | |
> | Cài gói npm | `npm install` | `npm ci` + `package-lock.json` | Build lặp lại được, không âm thầm kéo bản mới. |
> | Vá project Android | chuỗi `sed` | `scripts/patch_android.py` | `sed` không khớp thì im lặng bỏ qua → build ra app thiếu quyền/plugin; script mới dừng với thông báo rõ. |
> | Cập nhật tự động | không | `.github/dependabot.yml` | Mở PR hàng tuần cho Actions và npm (Capacitor luôn nâng chung; không tự mở PR nâng major). |
>
> Giữ nguyên theo template Capacitor 8.6.3: Gradle 8.14.3, Android Gradle Plugin 8.13.0, Java 21,
> compileSdk/targetSdk 36 (đáp ứng yêu cầu targetSdk 36 của Google Play từ 31/8/2026), minSdk 29 (do app đặt).
> **Chưa** chuyển sang AGP 9 vì Capacitor 8.x vẫn dùng AGP 8.13.0 (từ AGP 9 plugin `kotlin-android` không
> còn được áp dụng — `patch_android.py` sẽ dừng và báo rõ nếu gặp template như vậy).
>
> **Kiểm thử mới (chạy bằng `npm test`, và tự chạy trong CI trước khi build):** 25 test thuật toán âm
> thanh (WSOLA, đọc/ghi WAV, đổi tần số — gồm fuzz 3.000 tổ hợp không tràn mảng) + 19 test giao diện nạp
> nguyên `www/index.html` trong jsdom. Ngoài ra có bộ 22 test hành vi Kotlin (`tests/run-plugin-logic-tests.sh`,
> cần `kotlinc`, chạy khi phát triển, không chạy trong CI).
>
> **Những gì CHƯA được kiểm tra trên thiết bị thật (xin thử khi cài bản này):** (1) build Gradle/APK thật —
> môi trường rà soát không có Gradle/Maven nên bước này chỉ chạy được trên GitHub Actions; (2) dịch vụ nền,
> thông báo và nút Dừng trên Android 13–16; (3) màu dải thanh hệ thống; (4) đường native-trước trên máy
> mà WebView có giọng; (5) ký bản release bằng `-Pandroid.injected.signing.*` (giữ nguyên như cũ, chưa chạy lại).

> **Cập nhật v2.7 — chỉnh tốc độ giờ có tác dụng với MỌI bộ đọc (không chỉ Google):**
> - **Nguyên nhân:** app chỉ "nhờ" bộ đọc đổi tốc độ qua `setSpeechRate()` của Android. Đây
>   chỉ là một yêu cầu — bộ đọc Google làm đúng, còn nhiều bộ đọc khác bỏ qua hoặc chỉ làm
>   một phần, nên chỉnh tốc độ trong app "không có tác dụng gì". (Không phải lỗi mã nguồn
>   của app; mọi lần gọi `setSpeechRate()` đều đúng.)
> - **Cách sửa:** app tự **đo** — tổng hợp một câu mẫu ở tốc độ 1.0 và ở tốc độ bạn chọn
>   rồi so thời lượng (~1–2 giây, chỉ ở lần đầu cho mỗi bộ đọc/giọng/tốc độ). Bộ đọc làm
>   đúng (Google) thì **giữ nguyên** cách đọc cũ. Bộ đọc không làm đúng thì app tự đổi tốc
>   độ bằng phần mềm (thuật toán WSOLA, **giữ nguyên cao độ**) cho cả **đọc trực tiếp** lẫn
>   **lưu file WAV**, và hiện thông báo "app điều chỉnh bằng phần mềm (×…)".
> - Các file mới trong `native-plugin/`: `SoftwareSpeed.java` (thuật toán + đọc/ghi WAV) và
>   `SpeedAudioPlayer.java` (phát bằng AudioTrack, nối liền các đoạn). Workflow tự copy; nếu
>   build thủ công hãy copy đủ **5 file** trong `native-plugin/`.
> - Nếu tốc độ phần mềm trục trặc trên một máy cụ thể (không phát được, rè...), app tự quay
>   về cách đọc cũ và báo rõ. Muốn tắt hẳn: đổi `SOFTWARE_SPEED_ENABLED = true` thành `false`
>   trong `TtsFileSaverPlugin.kt` rồi build lại.
> - Lưu ý: chỉ **tốc độ** được xử lý bằng phần mềm; **cao độ** vẫn do bộ đọc tự thực hiện
>   nên cũng có thể không có tác dụng với các bộ đọc bỏ qua `setPitch()`.
>
> **Cập nhật v2.6 — rà soát lần 2, sửa các lỗi còn tồn đọng:**
> - **Đọc nối liền, hết "khựng" giữa các đoạn:** bản cũ chỉ gửi đoạn kế sau khi
>   đoạn trước báo xong nên hàng đợi của engine luôn rỗng một khoảng ngắn giữa 2
>   đoạn (rõ hơn ở tốc độ cao). Nay đoạn kế được xếp sẵn vào hàng đợi trong lúc
>   đoạn hiện tại đang phát; lỗi/bị TalkBack chen ngang thì tự xếp lại đúng thứ
>   tự. **Nếu một bộ đọc lạ bị đọc lặp/lệch**, mở `native-plugin/TtsFileSaverPlugin.kt`,
>   đổi `SPEAK_PREFETCH_NEXT = true` thành `false` rồi build lại để quay về cách cũ.
> - **Đọc xong rồi bấm Phát lại** giờ đọc lại từ ĐẦU (bản cũ chỉ đọc lại đúng đoạn
>   cuối và nhãn nút hiện nhầm "TIẾP TỤC ĐỌC").
> - **Chạm đúp nút Phát / Lưu** không còn đọc trùng 2 lần hay xuất 2 file giống nhau.
> - **Đoạn chỉ gồm dấu câu/ký hiệu** (ví dụ `-----`, `***`) không còn làm cả bài
>   đứng chờ rồi dừng với lỗi (engine không gọi callback cho đoạn không có chữ).
> - **Bài đọc dài hơn 10 phút khi khóa màn hình:** WakeLock tự hết hạn sau 10
>   phút nên CPU có thể bị Doze làm treo; nay được gia hạn mỗi ~1 phút.
> - **Ghép WAV giữ đúng loại định dạng** (PCM / số thực...) thay vì luôn gắn nhãn PCM.
> - **Giao diện:** vùng an toàn (safe area) theo đúng khuyến nghị Capacitor 8 để
>   nút Cài đặt/Lưu không nằm dưới thanh trạng thái trên Android 15+ (WebView < 140
>   trả sai `env()`); cho phép phóng to màn hình; TalkBack đọc được thông báo
>   (toast); ô nhập có nhãn; nút Lưu giữ đúng nhãn gốc; khoá ô chọn bộ đọc trong
>   lúc đang xuất file.
> - **`build.yml`:** `versionCode`/`versionName` tự tăng theo số lần chạy workflow
>   (trước đây luôn là 1 nên Google Play chỉ nhận được đúng 1 lần tải lên);
>   giới hạn 45 phút/lần chạy.
>
> **Cập nhật v2.5 — sửa lỗi điều chỉnh tốc độ âm thanh + rà soát lỗi chung:**
> - **Đổi Tốc độ / Cao độ / Giọng đọc khi ĐANG đọc giờ có tác dụng ngay:** trước
>   đây 3 ô chọn này không có bộ lắng nghe nào — app chỉ gửi giá trị cho bộ đọc
>   đúng 1 lần lúc bấm Phát, nên đổi giữa chừng "không thấy gì xảy ra" cho tới
>   khi tự bấm Dừng rồi Phát lại. Nay app tự dừng và đọc tiếp **đúng từ đoạn đang
>   dở** (không đọc lại từ đầu) với thiết lập mới; đổi liên tiếp nhiều lần được
>   gộp thành 1 lần; bấm Dừng ngay sau khi đổi sẽ không tự đọc lại.
> - **File WAV ghép từ nhiều đoạn không còn đoạn nào bị nhanh/chậm bất thường:**
>   header WAV chỉ ghi được 1 tần số lấy mẫu (của đoạn đầu). Bản cũ gặp đoạn có
>   tần số khác (ví dụ 22050 Hz so với 24000 Hz) chỉ ghi cảnh báo rồi vẫn nối
>   thẳng, nên đoạn đó phát lại nhanh hơn/chậm hơn và đổi cao độ mà không báo lỗi.
>   Nay đoạn lệch được đổi về đúng định dạng đoạn đầu bằng file mới
>   `native-plugin/WavPcmConverter.java` (nội suy tuyến tính, PCM 16-bit
>   mono/stereo); định dạng không đổi được thì báo lỗi rõ ràng thay vì ghi sai.
> - **Chờ kết quả khi xuất file co giãn theo tốc độ:** tốc độ chậm làm âm thanh
>   mỗi đoạn dài hơn nên mức chờ tối đa được nới tương ứng (không còn báo "không
>   phản hồi" oan với engine tổng hợp gần theo thời gian thực).
> - **Số và dấu chấm:** "1.000.000", "3.14" không còn bị tách thành "1. 000. 000"
>   rồi đọc sai; chỉ coi dấu chấm là hết câu khi theo sau là khoảng trắng/hết dòng.
> - **Lệnh Dừng không còn bị "nuốt":** nếu bấm Dừng/Lưu file trước khi lệnh đọc
>   đang xếp hàng kịp chạy thì lệnh đọc đó bị hủy đúng (bản cũ vẫn đọc hết văn bản).
> - **Nhả AudioFocus khi đọc xong tự nhiên** (bản cũ chỉ nhả khi bấm Dừng nên
>   nhạc/podcast của app khác bị tạm dừng mãi); nút Phát bị khoá trong lúc đang
>   tạo file; `init()` chỉ chạy 1 lần; sự kiện `voiceschanged` đến muộn không
>   ghi đè danh sách bộ đọc native; nhánh dự phòng `setLanguage` giờ chạy thật
>   khi `setVoice()` thất bại (bản cũ luôn coi là thành công).
> - **Sửa `.github/workflows/build.yml` (quan trọng):** bản cũ dùng
>   `if: ${{ secrets.KEYSTORE_BASE64 != '' }}` — GitHub **không cho** dùng ngữ
>   cảnh `secrets` trong `if:` của step (báo `Unrecognized named-value:
>   'secrets'`, workflow không chạy được). Nay secret đi qua một bước kiểm tra
>   riêng, kiểm tra đủ cả 4 secret; mật khẩu ký truyền qua biến môi trường; keystore
>   giải mã vào thư mục tạm của runner; `GITHUB_TOKEN` chỉ còn quyền đọc.
> - **Nhớ build lại APK** sau khi cập nhật — bản vá chỉ có hiệu lực từ lần build mới.
>   Workflow tự copy thêm `WavPcmConverter.java`; nếu build thủ công (Cách 2) hãy
>   copy đủ **cả 5 file** trong `native-plugin/`.

> **Cập nhật v2.4 — sửa xung đột TalkBack, tăng tốc lưu file, sửa lỗi không dừng khi xoá văn bản:**
> - **Xung đột với TalkBack (hoặc bất kỳ app nào dùng chung 1 bộ đọc):** khi 2 ứng
>   dụng cùng dùng chung một engine TTS, TalkBack giành quyền nói bằng cách xoá
>   sạch hàng đợi của engine đó (`QUEUE_DESTROY`) — Android báo việc này qua
>   `onStop()`, một callback mà bản cũ **không hề xử lý**, nên cứ đứng im chờ hết
>   giờ (30 giây khi đọc, còn khi lưu file thì báo lỗi ngay) thay vì đọc/lưu tiếp.
>   Dùng bộ đọc RIÊNG (khác bộ đọc TalkBack đang dùng) thì không đụng hàng đợi
>   nên vẫn bình thường — đúng như hiện tượng đã mô tả. Đã vá: coi `onStop()`
>   không phải do chính mình gây ra là "bị chen ngang", tự động xếp lại đúng
>   câu/đoạn đó sau một khoảng nghỉ ngắn, cả khi đọc qua loa lẫn khi xuất file.
> - **Lưu âm thanh quá lâu:** 2 nguyên nhân được tìm thấy và sửa — (1) nếu đang
>   đọc dở qua loa mà bấm Lưu, việc lưu file phải xếp hàng chờ đọc xong toàn bộ
>   văn bản mới bắt đầu (nay tự động dừng đọc trước); (2) mỗi đoạn văn bản trước
>   đây phải xong hẳn rồi mới gửi đoạn kế cho engine (nay xếp sẵn nhiều đoạn theo
>   kiểu "băng chuyền", engine luôn có việc để làm ngay), và bỏ hẳn bước ghép file
>   trung gian (ghi thẳng vào bộ nhớ máy). Có thêm thanh tiến độ "Đang tạo file...
>   x/y đoạn" để biết app vẫn đang chạy, không phải bị treo.
> - **Xoá văn bản trong lúc đang đọc nhưng app vẫn tiếp tục đọc:** nay hễ ô nhập
>   văn bản trở nên rỗng (xoá tay hoặc bấm "Xoá nhanh") trong lúc đang đọc, app
>   tự động dừng ngay lập tức.
> - Thêm `aria-label`/`aria-live` cho các nút và vùng trạng thái để tương thích
>   tốt hơn khi chính người dùng TalkBack điều khiển app này.

> **Cập nhật v2.3 — sửa lỗi âm thanh + giao diện gọn hơn:**
> - **Sửa mất tiếng đầu câu / ngắt quãng giữa chừng khi đọc dài:** nguyên nhân do đọc từng câu qua nhiều lệnh gọi riêng lẻ (round-trip JS↔Kotlin) khiến audio route bị đóng/mở lại liên tục. Đã gộp lại thành **1 lệnh đọc liên tục duy nhất** cho toàn bộ đoạn văn bản, chỉ báo tiến độ qua sự kiện (không cắt luồng phát).
> - Xin `AudioFocus` tường minh và cấu hình `AudioAttributes` đồng bộ giữa việc "giữ loa" và engine TTS thật sự phát ra — tránh xung đột thiết bị đầu ra.
> - Thêm `WakeLock` (giữ CPU thức) trong lúc đọc/xuất file dài — tránh Android đưa app vào chế độ tiết kiệm pin (Doze) làm treo audio khi khóa màn hình giữa chừng. **Yêu cầu quyền `WAKE_LOCK`** (quyền thường, không cần xin lúc chạy) — xem bước vá `AndroidManifest.xml` ở cả 2 cách build bên dưới.
> - **Giao diện thiết kế lại:** gộp nút Phát và Dừng thành 1 nút duy nhất; thêm menu **⚙️ Cài đặt** (góc trên-trái) gom 4 mục Danh sách bộ đọc / Danh sách giọng đọc / Tốc độ đọc / Cao độ giọng nói vào một chỗ, ẩn cho tới khi bấm; nút **💾 Lưu âm thanh** chuyển sang góc trên-phải; đã **bỏ hẳn** 2 nút Tua lùi/Tua tới để màn hình gọn hơn.

> **Cập nhật v2.2 — nâng cấp lên Capacitor 8 (công nghệ mới nhất hiện tại):**
> - Nâng `@capacitor/core`, `@capacitor/android`, `@capacitor/cli` từ `6.1.2` (đã cũ 2 major version) lên **`8.5.2`** (đồng bộ cả 3 gói, đúng khuyến nghị chính thức của Capacitor) — bản ổn định mới nhất tại thời điểm cập nhật.
> - **Lý do bắt buộc:** từ 31/8/2026, Google Play yêu cầu mọi app mới/bản cập nhật phải target Android 16 (API 36). Capacitor 6 mặc định chỉ target API 34 → sẽ bị Google Play từ chối. Capacitor 8 mặc định target đúng API 36, không cần vá thêm.
> - Nâng Kotlin `1.9.24` → `2.2.20`, JDK `17` → `21`, Node.js `20` → `22` trong CI, đúng theo yêu cầu chính thức của Capacitor 8.
> - **Đã build thành công thực tế qua GitHub Actions** (dấu tích xanh, artifact `app-debug-apk` được tạo) — lo ngại trước đây về việc AGP 8.13.0 chưa được hỗ trợ chính thức (ionic-team/capacitor#8292) **không chặn build dòng lệnh** `./gradlew assembleDebug` trong CI như đã lo ngại ban đầu; cảnh báo đó (nếu còn) chỉ xuất hiện khi mở project bằng Android Studio GUI.

> **Cập nhật v2.1:**
> - Bổ sung `getEnginesWithVoices()` trong plugin native: lấy **toàn bộ bộ đọc (TTS engine)** cài trên máy (Google TTS, Samsung TTS, v.v.) kèm **toàn bộ giọng đọc trong từng bộ đọc** — trước đây chỉ lấy giọng của engine mặc định. Dropdown "Bộ đọc" ở chế độ native giờ liệt kê đầy đủ như chế độ Web Speech API.
> - Bổ sung `setEngine()`: khi người dùng đổi bộ đọc trong dropdown, app chuyển đúng engine Android thật sự dùng để đọc/lưu file, không chỉ đổi giao diện.

> **Lưu ý phạm vi:** bản này CHỈ HỖ TRỢ ANDROID 10 (API 29) TRỞ LÊN.
> Toàn bộ code xử lý quyền lưu trữ runtime kiểu cũ (`WRITE_EXTERNAL_STORAGE`)
> và khai báo `FileProvider` cho Android 9 trở xuống đã được **loại bỏ** để
> gọn nhẹ hơn. Tính năng "Lưu âm thanh (file WAV)" dùng MediaStore/scoped
> storage của Android 10+, không cần xin quyền lúc chạy.

Ứng dụng chạy trên nền [Capacitor](https://capacitorjs.com/) (WebView + plugin
native Kotlin). Có 2 cách để có file APK: **build tự động qua GitHub Actions**
(khuyên dùng, không cần cài Android Studio) hoặc **build thủ công trên máy**.

---

## Giải nén .zip ngay trên GitHub (không cần máy tính)

Dùng khi bạn chỉ có điện thoại: tải `.zip` lên repo là GitHub tự giải nén.

1. **Một lần duy nhất:** tạo file `.github/workflows/giai-nen-zip.yml` (GitHub > Add file > Create new file >
   gõ đúng tên file > dán nội dung > Commit changes). File này ngắn (~7 KB). Nếu repo đã có file này nhưng
   bị dán thiếu, hãy mở nó (biểu tượng bút chì), xoá hết và dán lại bản đầy đủ. Kiểm tra cuối file phải là
   dòng `echo "Repo chưa có .github/workflows/build.yml nên không có build để chạy."` rồi `fi`.
2. Tải `.zip` dự án lên **thư mục gốc** repo (Add file > Upload files > chọn `.zip` > chọn *Commit directly
   to the main branch* > Commit changes). Workflow tự chạy ở tab Actions: giải nén, xoá `.zip`, xoá file dư,
   commit và chạy "Build Android APK".
3. Lần đầu (repo chưa có `scripts/giai_nen_zip.py`) workflow tự lấy script từ chính file `.zip`, nên `.zip`
   phải là bản **v2.8.1 trở lên** (có thư mục `scripts/` kèm file đó).

Chạy tay: tab Actions > "Giải nén file .zip" > Run workflow. Các tuỳ chọn (xoá `.zip`, dọn `.zip` cũ,
`sync_mode`, `force_delete`, bỏ thư mục bọc) và các lớp an toàn khi xoá file dư (`.giu-lai`, tiền tố `giu-` /
`them-`, chặn xoá hàng loạt, `REPO_PAT` để cập nhật cả file workflow) được mô tả đầy đủ ở đầu file
`scripts/giai_nen_zip.py`.

**Nếu bước giải nén báo lỗi hoặc không chạy:** (a) mở tab Actions xem lần chạy "Giải nén file .zip" và
phần Summary; (b) kiểm tra file `.github/workflows/giai-nen-zip.yml` trên repo có đủ ~154 dòng không;
(c) nếu "Build Android APK" báo lỗi ở `npm ci` thì gần như chắc chắn repo **chưa được giải nén** (thiếu
`package-lock.json`, `scripts/`, `tests/`) — hãy giải nén xong rồi chạy lại build.

---

## Cách 1 — Build tự động bằng GitHub Actions (khuyên dùng)

1. Tạo một repository GitHub mới (public hoặc private đều được), rồi đẩy toàn
   bộ thư mục này lên:
   ```bash
   git init
   git add .
   git commit -m "Init TTS app"
   git branch -M main
   git remote add origin <URL_repo_cua_ban>
   git push -u origin main
   ```
2. Vào tab **Actions** trên GitHub, workflow "Build Android APK" sẽ tự chạy
   ngay sau khi push (hoặc bấm **Run workflow** để chạy thủ công).
3. Chờ vài phút cho tới khi job "build" chạy xong (dấu tích xanh).
4. Mở job đó ra, kéo xuống mục **Artifacts**, tải file `app-debug-apk` về máy
   (đây là file `.apk` nén trong `.zip`, giải nén ra là cài được).
5. Copy file `.apk` vào điện thoại Android 15 trở lên, mở lên để cài (cần bật
   "Cho phép cài từ nguồn không xác định" trong Cài đặt nếu máy hỏi).

Workflow đã tự động thực hiện toàn bộ các bước sau, bạn **không cần làm gì
thêm**:
- Cài đúng các phiên bản đã khóa trong `package-lock.json` (`npm ci`)
- **Chạy kiểm thử** (thuật toán âm thanh + giao diện) — test hỏng thì dừng, không build
- Tạo project Android từ Capacitor (`npx cap add android`)
- Chạy `scripts/patch_android.py` (kiểm tra từng điểm neo, dừng với thông báo rõ nếu template
  Capacitor đổi cấu trúc): đặt `minSdkVersion = 35`; thêm `<queries>` TTS_SERVICE (để thấy hết mọi
  bộ đọc đã cài, bắt buộc từ Android 11+), quyền `WAKE_LOCK`, quyền dịch vụ nền và khai báo
  `<service>` `TtsKeepAliveService`; bật Kotlin; đặt `versionCode`/`versionName`; đặt màu nền cửa
  sổ; copy toàn bộ file trong `native-plugin/` vào đúng vị trí
- Build file APK bản debug (luôn chạy) + APK/AAB bản release đã ký (chỉ chạy
  nếu đã cấu hình đủ 4 secret ở mục ngay dưới đây — nếu chưa, workflow tự bỏ
  qua các bước này, không làm hỏng bản debug)

### (Tùy chọn) Bật build bản release đã ký — để đăng lên Google Play

Bản debug ở trên đủ để cài thử trên điện thoại, nhưng Google Play **bắt buộc**
phải là bản đã ký bằng khóa riêng (keystore) của bạn và ở định dạng `.aab`
(Android App Bundle). Làm 1 lần duy nhất:

**Bước 1 — Tạo keystore** (bỏ qua nếu đã có sẵn 1 file `.jks`/`.keystore` từ
trước — dùng lại đúng file đó, **không tạo mới**, vì mỗi lần cập nhật app lên
Play sau này đều phải ký bằng đúng 1 keystore duy nhất, làm mất là không thể
cập nhật app cũ được nữa):
```bash
keytool -genkeypair -v -keystore release-keystore.jks -alias doc-van-ban \
  -keyalg RSA -keysize 2048 -validity 10000
```
Lệnh sẽ hỏi vài thông tin (tên, tổ chức...) rồi hỏi 2 mật khẩu — **ghi nhớ
thật kỹ, mất là không khôi phục được**.

**Bước 2 — Mã hóa keystore thành base64** (để dán vào GitHub Secret dạng chữ):
```bash
base64 -w0 release-keystore.jks > keystore.b64.txt
```
Mở file `keystore.b64.txt`, copy toàn bộ nội dung (1 chuỗi ký tự rất dài).

**Bước 3 — Thêm 4 Secret vào GitHub:** vào repo → **Settings** → **Secrets
and variables** → **Actions** → **New repository secret**, tạo lần lượt:

| Tên secret          | Giá trị                                              |
|---------------------|-------------------------------------------------------|
| `KEYSTORE_BASE64`   | Toàn bộ nội dung file `keystore.b64.txt` ở Bước 2      |
| `KEYSTORE_PASSWORD` | Mật khẩu keystore đã đặt ở Bước 1                      |
| `KEY_ALIAS`         | `doc-van-ban` (hoặc alias bạn đã đặt ở Bước 1)         |
| `KEY_PASSWORD`      | Mật khẩu key đã đặt ở Bước 1                           |

Chạy lại workflow (push code mới hoặc bấm **Run workflow**) — job sẽ xuất
hiện thêm artifact **`app-release-signed`** chứa cả `.apk` và `.aab` đã ký
sẵn, tải `.aab` lên Google Play Console để đăng app.

⚠️ **Không bao giờ** commit file `.jks`/`.keystore` hay dán mật khẩu thẳng
vào code — chỉ đưa qua GitHub Secrets như trên. Log của Actions tự động che
(`***`) mọi giá trị secret nên không lộ ra dù build lỗi.

## Cách 2 — Build thủ công trên máy tính (cần Android Studio / Android SDK)

Yêu cầu: Node.js 22 trở lên (khuyên dùng 26 — bản LTS hiện hành), JDK 21, Python 3.10+,
Android SDK (thông qua Android Studio).

```bash
npm ci                       # cài đúng phiên bản đã khóa trong package-lock.json
npm test                     # (khuyên dùng) kiểm thử logic âm thanh + giao diện
npx cap add android

# MỘT lệnh làm toàn bộ việc vá (minSdk 35, <queries> TTS, quyền WAKE_LOCK + dịch vụ nền,
# bật Kotlin, versionCode/versionName, màu nền cửa sổ) và copy mọi file trong native-plugin/.
# Script kiểm tra từng bước: template đổi cấu trúc thì nó dừng và báo rõ thay vì bỏ qua âm thầm.
# Thiếu bước này app vẫn build được nhưng sẽ dính lại các lỗi đã biết (không thấy hết bộ đọc,
# dễ ngắt quãng khi khóa máy, không có plugin native).
python3 scripts/patch_android.py --version-code 1 --version-name 1.0.0

npx cap sync android
cd android
./gradlew assembleDebug
```

File APK sẽ nằm ở `android/app/build/outputs/apk/debug/app-debug.apk`.

---

## Kiểm thử

```bash
npm ci
npm test            # = npm run test:java + npm run test:ui
```

- `npm run test:java` — biên dịch (cảnh báo = lỗi) và chạy `tests/AudioLogicTests.java`: 25 test cho
  `WavPcmConverter` và `SoftwareSpeed` (đọc/ghi WAV kể cả định dạng EXTENSIBLE, đo thời lượng có
  tiếng, co giãn tốc độ WSOLA giữ nguyên cao độ, fuzz 3.000 tổ hợp). Chỉ cần JDK 21.
- `npm run test:ui` — `tests/ui.test.js`: nạp nguyên `www/index.html` trong jsdom với plugin native giả
  và Web Speech giả, kiểm tra 19 tình huống (khởi động native/web/cả hai thất bại, đổi bộ đọc thành
  công/thất bại, lọc giọng chưa cài, đọc/dừng/dừng từ bên ngoài, thời lượng toast...). Đặt biến môi
  trường `INDEX_HTML=<đường dẫn>` để chạy cùng bộ test trên một bản `index.html` khác.
- (Trên Windows hãy chạy các lệnh `npm test` trong Git Bash hoặc WSL vì script dùng `bash`.)
- `bash tests/run-plugin-logic-tests.sh` — **chỉ khi phát triển**: biên dịch plugin Java + Kotlin bằng
  `kotlinc -Werror` với `android.jar` rồi chạy 22 test hành vi cho các hàm thuần logic của
  `TtsFileSaverPlugin.kt` (tách đoạn, ghép WAV, chọn giọng...). Cần `kotlinc` 2.4.x, `android.jar`
  API 29+ và `org.json` thật — xem chú thích đầu file để đặt các biến `ANDROID_JAR`, `ORG_JSON_JAR`.

Các test này **không thay thế** việc thử trên thiết bị thật: phần gọi trực tiếp Android (TextToSpeech,
AudioTrack, MediaStore, dịch vụ nền) không chạy được ngoài Android.

---

## Ghi chú quan trọng

- Ứng dụng hoạt động **hoàn toàn ngoại tuyến**, dùng giọng đọc có sẵn trên máy
  (Google TTS / Samsung TTS / v.v. tùy máy). Nếu máy chưa cài giọng tiếng
  Việt, vào **Cài đặt > Ngôn ngữ & nhập > Chuyển văn bản thành giọng nói** để
  tải thêm giọng.
- Tính năng **"Lưu âm thanh (file WAV)"** chỉ hoạt động trong bản APK đã cài
  đặt, **không hoạt động** khi mở `www/index.html` trực tiếp bằng trình duyệt
  máy tính/điện thoại — vì nó cần plugin native Kotlin chỉ tồn tại bên trong
  ứng dụng đã đóng gói.
- Ứng dụng yêu cầu **Android 15 (API 35) trở lên**. Vì `minSdkVersion` đã đặt
  là 29, máy chạy Android 9 trở xuống sẽ **không cài được** ứng dụng (thay vì
  cài được rồi lỗi lúc dùng), tránh gây nhầm lẫn cho người dùng.
- **Thông báo "Đang đọc văn bản":** hiện trong lúc đọc (dịch vụ nền `mediaPlayback`), có nút Dừng. Trên
  Android 13+ máy có thể hỏi quyền Thông báo lần đầu; từ chối cũng không ảnh hưởng việc đọc, chỉ là
  thông báo bị ẩn (bật lại trong Cài đặt > Ứng dụng > Đọc Văn Bản > Thông báo).
- **Khai báo dịch vụ nền trong Play Console (chỉ khi đăng lên Google Play):** vì app target Android 14+
  và có dịch vụ nền, Google Play yêu cầu khai báo ở **Chính sách > Nội dung ứng dụng** (App content) →
  mục về quyền dịch vụ nền (Foreground service permissions): chọn loại **Media playback**, mô tả chức
  năng (đọc to văn bản người dùng nhập), tác động nếu bị hệ thống ngắt (việc đọc dừng giữa chừng) và dán
  link video ngắn quay thao tác bấm Phát. Bản APK cài thử trực tiếp thì không cần bước này.

---

## Khắc phục sự cố (Troubleshooting)

**App mở lên nhưng báo "Không có bộ đọc khả dụng" / "Không tìm thấy giọng đọc":**
Máy chưa cài engine Text-to-Speech nào (thường gặp trên máy Trung Quốc,
ROM tuỳ biến đã gỡ Google TTS). Vào **Cài đặt > Ngôn ngữ & nhập liệu >
Chuyển văn bản thành giọng nói (Text-to-speech)**, chọn một engine (Google
TTS hoặc Samsung TTS) và tải gói giọng tiếng Việt. Đây không phải lỗi của
ứng dụng — plugin đã được vá để phát hiện và báo đúng tình huống này thay vì
treo vô thời hạn.

**Build GitHub Actions dừng ở bước "Vá project Android và chép plugin native":**
Từ v2.8 bước này do `scripts/patch_android.py` làm và **cố ý dừng** khi một điểm neo không còn khớp
(thay vì bỏ qua âm thầm như `sed` trước đây). Dòng `::error::` trong log nói rõ đó là gì, ví dụ
"không tìm thấy khối dependencies { } trong buildscript" hay "Template dùng Android Gradle Plugin 9...".
Thường xảy ra khi nâng Capacitor lên bản mới đổi cấu trúc template. Cách xử lý:
1. Mở log của bước bị lỗi để xem script báo thiếu điểm neo nào.
2. Sinh template trên máy (`npx cap add android`), mở file tương ứng và chỉnh hàm vá trong
   `scripts/patch_android.py` cho khớp; chạy lại script để kiểm tra (nó chạy lại được nhiều lần).
3. Hoặc ghim lại phiên bản Capacitor đã biết chạy tốt trong `package.json` (nhớ chạy lại `npm install`
   để cập nhật `package-lock.json`).

**Build lỗi vì xung đột phiên bản Kotlin/AGP:**
Phiên bản Kotlin được đặt ở một nơi duy nhất: hằng số `KOTLIN_VERSION` đầu file
`scripts/patch_android.py`. Tra bảng tương thích trong tài liệu "Configure a Gradle project" của
Kotlin để chọn bản hợp với Android Gradle Plugin (AGP) mà `npx cap add android` tạo ra (xem
`android/build.gradle`); hoặc hạ `@capacitor/android` trong `package.json` xuống bản đã chạy ổn.
Lưu ý: từ AGP 9, Kotlin được tích hợp sẵn và không áp dụng plugin `kotlin-android` nữa — khi nâng
lên Capacitor 9 cần sửa lại phần Kotlin trong script (script sẽ dừng và báo nếu gặp AGP 9).

**Bấm "Lưu âm thanh" báo "hết bộ nhớ" với văn bản rất dài:**
Giảm bớt độ dài văn bản (ứng dụng đã giới hạn 25.000 ký tự ở khung nhập),
hoặc chia văn bản thành nhiều lần lưu file nhỏ hơn. Bản vá đã bắt riêng lỗi
`OutOfMemoryError` để báo rõ nguyên nhân thay vì làm ứng dụng đóng đột ngột.

**App đọc giọng bị sai ngôn ngữ / đọc bằng giọng tiếng Anh dù đã nhập tiếng
Việt:** Máy chưa cài gói giọng tiếng Việt cho engine TTS đang dùng. Plugin
đã được vá để tự động rơi về tiếng Anh (thay vì lỗi hẳn) khi ngôn ngữ yêu
cầu không có sẵn — hãy cài thêm giọng tiếng Việt theo hướng dẫn ở mục
"Không có bộ đọc khả dụng" phía trên để giọng đọc đúng như mong muốn.

**Đọc bị lặp một đoạn / lệch thứ tự ở một số bộ đọc (sau v2.6):**
1. Nguyên nhân hiếm gặp: bộ đọc làm mất callback "xong" của một đoạn trong khi
   vẫn đọc tiếp đoạn xếp sẵn. Mở `native-plugin/TtsFileSaverPlugin.kt`, đổi
   `SPEAK_PREFETCH_NEXT = true` thành `false`, build lại APK — app quay về cách
   cũ (mỗi lần chỉ 1 đoạn trong hàng đợi, có thể khựng nhẹ giữa các đoạn).

**Tốc độ chỉ đổi với bộ đọc Google, các bộ đọc khác không đổi (sau v2.7 vẫn vậy):**
1. **Từ v2.8** app trong APK dùng đường native làm đường chính — bản trước đó có thể đã đọc bằng Web
   Speech của WebView (không có tốc độ phần mềm) trên máy mà WebView có giọng. Hãy build lại APK từ v2.8.
2. Hãy chắc chắn đã build lại APK từ v2.7 trở lên. Khi đổi tốc độ lần đầu với một bộ đọc, app mất
   ~1–2 giây để đo, rồi hiện thông báo "app điều chỉnh bằng phần mềm" nếu cần.
3. Nếu thấy thông báo "Không chỉnh được tốc độ bằng phần mềm trên máy này": bộ đọc xuất âm
   thanh không phải PCM 16-bit, hoặc thiết bị không tạo được AudioTrack — hãy dùng bộ đọc Google.
4. Tốc độ phần mềm ở mức rất nhanh (2.0×) có thể nghe hơi "dẹt" hơn so với bộ đọc tự xử lý;
   đó là giới hạn của kỹ thuật co giãn thời gian. Chọn mức 1.25×–1.5× để nghe tự nhiên hơn.

**Đổi tốc độ đọc nhưng không thấy thay đổi / file lưu có đoạn nhanh-chậm lạ:**
1. Từ v2.5, đổi Tốc độ/Cao độ/Giọng khi đang đọc sẽ áp dụng ngay (có thông báo
   "Đã áp dụng thiết lập mới"), kèm khoảng lặng ngắn (~0,3 giây) lúc khởi động
   lại bộ đọc. Nếu không thấy gì, hãy chắc chắn đã **build lại APK** từ v2.5.
2. Một số engine TTS bên thứ 3 bỏ qua hoặc giới hạn hệ số tốc độ (ví dụ chỉ
   hỗ trợ tới khoảng 2x) — thử đổi sang Google TTS trong menu ⚙️ để đối chiếu.
3. Nếu app báo "Đoạn N có định dạng âm thanh khác đoạn đầu và không thể tự đổi"
   khi lưu file: engine đang xuất định dạng không phải PCM 16-bit — hãy chọn
   bộ đọc/giọng khác rồi lưu lại.

**Âm thanh vẫn mất tiếng đầu câu hoặc ngắt quãng dù đã cập nhật v2.3:**
Từ v2.3, app đã xin `AudioFocus` tường minh, giữ `WakeLock`, và đọc liên tục
trong 1 lệnh duy nhất — khắc phục nguyên nhân phổ biến nhất. Nếu vẫn còn gặp
trên một máy/engine cụ thể:
1. Kiểm tra xem có đúng đã build lại APK **sau** khi cập nhật lên v2.3 hay
   đang dùng bản APK cũ (bản vá chỉ có hiệu lực từ lần build mới).
2. Thử đổi sang bộ đọc khác trong menu ⚙️ Cài đặt — một số engine bên thứ 3
   (không phải Google TTS) có thể cần thời gian khởi động lâu hơn 300ms mà
   plugin đang chờ; nếu xác định đúng là do engine cụ thể nào, có thể tăng
   thời lượng "làm nóng" trong `TtsFileSaverPlugin.kt` (tìm `playSilentUtterance`).
3. Kiểm tra máy có đang bật chế độ tiết kiệm pin quá mạnh (một số ROM tuỳ
   biến Trung Quốc có lớp quản lý pin riêng, mạnh hơn cả Doze gốc của
   Android) — có thể cần thêm ứng dụng vào danh sách "không tối ưu hoá pin"
   trong Cài đặt hệ thống.

**Âm thanh dừng giữa chừng khi khóa màn hình (kể cả sau v2.8):**
1. Từ v2.8 app chạy dịch vụ nền `mediaPlayback` trong lúc đọc. Hãy chắc chắn đã build lại APK từ v2.8 và
   thấy thông báo "Đang đọc văn bản" khi đang đọc (Android 13+: có thể cần cấp quyền Thông báo; không
   cấp thì thông báo bị ẩn nhưng dịch vụ vẫn chạy).
2. Một số ROM (Xiaomi, Oppo, Vivo, Huawei...) có lớp quản lý pin riêng mạnh hơn Android gốc và vẫn có thể
   dừng app. Vào Cài đặt hệ thống > Pin > đặt "Đọc Văn Bản" ở chế độ **không giới hạn / không tối ưu hóa**
   và bật "Tự khởi động"/"Chạy nền" nếu có.
3. Nếu vẫn gặp trên một máy cụ thể, xem logcat với từ khóa `TtsKeepAliveService` — mọi lỗi khi bật
   dịch vụ được ghi ở đó (ví dụ hệ thống từ chối vì app đang ở nền).

**Lưu file báo lỗi (v2.8 trở đi hiện đúng nguyên nhân):**
- "Lỗi khi ghi file âm thanh: Đoạn N có định dạng âm thanh ... khác đoạn đầu ... và không thể tự đổi":
  bộ đọc xuất định dạng không phải PCM 16-bit — chọn bộ đọc/giọng khác rồi lưu lại.
- "Văn bản quá dài khiến thiết bị hết bộ nhớ khi xử lý": rút ngắn hoặc chia nhỏ văn bản.
- "Lỗi khi ghi file âm thanh: Không mở được file đích trong thư viện âm thanh.": máy từ chối ghi vào
  thư mục Music — kiểm tra dung lượng trống của máy.


## Tính năng thêm từ v2.9 (4 tab, đọc báo, PDF/ePub, chia sẻ)

- **4 tab dưới cùng:** Đọc báo · PDF/ePub · Giọng nói · Trang web. Nút ⚙️ ở trên cùng để ẩn/hiện tab.
- **Đọc báo / Trang web:** tải bằng CapacitorHttp (https), lọc nội dung bằng Readability (www/Readability.js, Apache-2.0).
- **PDF/ePub:** www/docs.js + pdf.js (cần Android System WebView 125 trở lên). PDF dùng font VNI được tự chuyển sang Unicode. Chưa hỗ trợ PDF scan (OCR) và ePub có DRM.
- **Chia sẻ:** từ trình duyệt chọn Chia sẻ → app. Link https thì đọc bài; chữ thường thì đọc luôn.
- **Danh sách báo tự cập nhật:** sửa `www/papers.json` (repo phải Public). Workflow `kiem-tra-bao.yml` chạy mỗi sáng, tự sửa link RSS hỏng và ghi kết quả vào `trang-thai/` (được bảo vệ bởi `.giu-lai`). Còn nguồn hỏng thì lần chạy báo đỏ.
- **Bộ đọc hay ngắt quãng:** ⚙️ → bật "Đoạn đọc dài".
- Test thêm: `node tests/tabs.test.js`, `node tests/docs.test.js [file.pdf]`.

## Phiên bản công nghệ (kiểm tra và nâng 10/12/2026) — chỉ hỗ trợ Android 15 trở lên

| Thành phần | Trước | Nay | Nguồn kiểm tra |
|---|---|---|---|
| Capacitor | 8.6.3 | **9.1.1** | GitHub releases (07/12/2026) |
| Android Gradle Plugin | 8.13.0 | **9.5.3** (9.6 mới là bản xem trước) | developer.android.com |
| Gradle | 8.14.3 | **9.9.4** (10/12/2026; 9.9.3 nếu muốn bản đã chín hơn) | GitHub gradle/gradle |
| compileSdk / targetSdk | 36 | **37** | template Capacitor 9.1.1 |
| minSdk | 29 | **35** (Android 15) | do app đặt |
| Kotlin | plugin 2.4.21 | **2.5.0** (02/12/2026) ghim qua classpath; AGP 9 tích hợp sẵn Kotlin | kotlinlang.org: cần AGP >= 8.8.2, Gradle >= 8.14, JDK 17+ |
| androidx (activity 1.13.0, appcompat 1.8.0, core 1.19.1, fragment 1.9.1, coordinatorlayout 1.3.0) | — | đã là bản ổn định mới nhất | developer.android.com/jetpack/androidx/versions |
| pdf.js / jszip / Readability / actions (checkout v7, setup-node v7, setup-java v6) | — | 6.5.438 / 3.10.2 / 0.6.0 / bản mới nhất của từng dòng | GitHub, npm (11/12/2026) |

- `scripts/patch_android.py` chỉ **nâng**, không hạ: template Capacitor dùng AGP 9.4.1 + Gradle 9.8.2, script nâng lên 9.5.3 + 9.9.3 (AGP 9.5 cần Gradle >= 9.6.0).
- Nếu build lỗi do bộ đôi này, đặt `AGP_VERSION = ""` và `GRADLE_VERSION = ""` ở đầu script để quay về bản của template Capacitor; đặt `KOTLIN_VERSION = ""` để dùng Kotlin mặc định của AGP.
- Mã Kotlin (`*.kt`) chép vào `app/src/main/kotlin/...`; mã Java ở `app/src/main/java/...`.
- Bản release bật R8 mặc định. Bản debug trên GitHub không dùng R8.
- **Chưa build thử**: lần build đầu trên GitHub Actions là phép thử thật. Lỗi thì gửi log bước đỏ.

## Cài đặt ⚙️ (v3.3: chia nhóm Giọng đọc · Phát âm thanh · Màn hình · Chức năng hiển thị · Khác)

- **Đoạn đọc dài:** gửi đoạn 600 ký tự thay vì 180 → ít lần gọi bộ đọc hơn, ít khựng ở chỗ nối đoạn.
- **Tạo âm thanh trước:** bộ đọc tạo sẵn các đoạn tiếp theo thành file âm thanh (xếp trước 4 đoạn) rồi app tự phát liền mạch, nên độ trễ khởi động của từng đoạn không còn lọt vào tai. Đổi lại: chờ lâu hơn một chút lúc bắt đầu và tốn pin hơn. Dùng lại đường phát "tốc độ phần mềm" đã có sẵn.
- **Giữ màn hình luôn sáng:** dùng Screen Wake Lock của WebView; tắt công tắc thì hành vi như cũ.
- Bài báo, chương sách, trang web được đọc thẳng, **không còn ghi vào ô nhập** của tab Giọng nói. Nút "Lưu âm thanh" ở trên cùng lưu đúng nội dung đang đọc.
- **Khác:** mục "Sách đã nghe" liệt kê các sách PDF/ePub đã nghe (tên, chương, vị trí; bấm ✕ để xóa từng sách hoặc xóa tất cả). **Báo, văn bản và trang web không lưu gì sau khi nghe.** "Khôi phục mặc định" đưa các công tắc, tab hiển thị, tốc độ và cao độ về mặc định.

## Giọng online Google Cloud / Azure (v3.4)

- ⚙️ → **Giọng online**: chọn Google Cloud hoặc Azure Speech, dán **khóa API của bạn** (Azure thêm vùng, ví dụ `southeastasia`), bấm **Tải danh sách giọng** để lấy các giọng tiếng Việt của chính nhà cung cấp đó (Google: Chirp 3 HD, Neural2, WaveNet…; Azure: HoaiMy, NamMinh…), rồi chọn giọng.
- App gọi dịch vụ từ Kotlin (`native-plugin/OnlineTts.kt`), nhận WAV 24 kHz rồi phát bằng đường "tạo âm thanh rồi phát" có sẵn (tạo trước 4 đoạn), nên liền mạch, tắt màn hình vẫn đọc. Tốc độ do app tự đổi theo thanh tốc độ.
- Lỗi mạng, sai khóa hoặc hết hạn mức: đoạn lỗi tự đọc bằng giọng máy và có thông báo.
- Khóa API lưu trong bộ nhớ riêng của app (chưa mã hóa bằng Keystore), không nằm trong mã hay trên GitHub. Nên **giới hạn khóa Google chỉ dùng cho Cloud Text-to-Speech API**.
- Văn bản được gửi lên Google/Microsoft; vượt hạn mức miễn phí sẽ bị tính phí. Bộ đếm ký tự trong ⚙️ chỉ là ước tính.
- Test: `node tests/online.test.js`.

- **Lưu ý Kotlin 2.5.0:** trang tương thích của Kotlin ghi Gradle được hỗ trợ đầy đủ tối đa là **9.8.1**, trong khi script đặt 9.9.4 (vượt mức đã kiểm thử, thường chỉ có cảnh báo). Nếu build lỗi: đặt `GRADLE_VERSION = "9.8.1"` hoặc `KOTLIN_VERSION = "2.4.21"` ở đầu `scripts/patch_android.py`.

## Trang cài đặt toàn màn hình (v3.7)

- Bấm ⚙️ mở trang **Cài đặt** kiểu Google/Claude: ô tìm kiếm, các nhóm bo góc, mỗi dòng có biểu tượng, tên mục và giá trị đang chọn.
- Dòng có › mở **trang con** (← hoặc nút Back của máy quay lại từng cấp): Giọng đọc (bộ đọc, giọng, tốc độ, cao độ: các ô chọn cũ được dời vào, không viết lại), Giọng online, Phát âm thanh, Chức năng hiển thị, Sách đã nghe.
- "Giữ màn hình luôn sáng" bật/tắt ngay trên dòng; đổi là áp dụng luôn, không có nút Lưu.
- Bảng nổi cũ `#settingsPanel` vẫn còn trong HTML nhưng rỗng và không còn mở.

## Nút Back và nhớ lựa chọn (v3.7.1)

- Capacitor 9 không tự xử lý nút Back nên trước đây Back thoát luôn app. Nay `MainActivity.java` hỏi trang web trước (`window.__onBack`): đang ở trang con cài đặt thì về trang chính, ở trang chính thì đóng cài đặt, còn lại mới thoát app. Nút ← trong app dùng chung hàm này.
- App nhớ **bộ đọc, giọng (theo từng bộ đọc), tốc độ, cao độ** giữa các lần mở (khóa `pref_*` trong bộ nhớ của app). Bộ đọc đã lưu mà máy không còn thì dùng bộ mặc định. "Khôi phục mặc định" xóa các lựa chọn này.

## Kiểm tra trước khi giao (v3.7.2)

Đã chạy được trên máy phát triển (JDK 21.0.13, kotlinc 2.5.0, biên dịch với **android.jar API 37** (Android 17), chạy thử với API 33, org.json thật; đặt `ANDROID_JAR` để biên dịch và `RUNTIME_ANDROID_JAR` để chạy):
- `tests/run-java-tests.sh`: 25 test âm thanh Java đạt (`-Xlint:all -Werror`).
- `tests/run-plugin-logic-tests.sh`: biên dịch **Kotlin 2.5.0 với -Werror** (TtsFileSaverPlugin, TtsKeepAliveService, OnlineTts) và `MainActivity.java` (bản stub), 25 test logic đạt, gồm kiểm tra cấu hình giọng online.
- ESLint (không lỗi) cho `tabs.js`, `docs.js`, `online.js` và script trong `index.html`; pyflakes cho `scripts/*.py`.
- Chưa thể chạy Gradle thật (cần Android SDK/Gradle tải từ máy chủ không truy cập được ở đây).

## Kiểm tra độ đều tốc độ đọc (v3.7.4)

- `tests/AudioLogicTests.java` có test **nhịp đều sau khi đổi tốc độ**: tín hiệu giả giống tiếng nói được kéo giãn ở 0.5x, 0.75x, 1.25x, 1.5x, 1.75x, 2.0x với 16/22,05/24 kHz và độ dài 1,5/4/12 giây; đo khoảng cách giữa các điểm bắt đầu âm tiết. Kết quả: lệch tốc độ trung bình < 3%, độ dao động giữa các nhịp < 5% (thực đo tối đa 1,4%).
- Đo theo **điểm bắt đầu âm tiết**, không đo theo đỉnh âm lượng: khi làm chậm, đường bao âm lượng có thể gợn thành 2 đỉnh trong một âm tiết nên phép đo đỉnh báo lệch giả.

## Sách & truyện, Thư viện mở (v3.8)

- Tab **Sách & truyện** (trước là PDF/ePub) có 4 loại: Sách PDF, Sách ePub, **Truyện .txt/.docx**, **Thư viện mở (Wikisource)**.
- **.txt/.docx**: tự nhận tiêu đề chương ("Chương 1", "Hồi", "Quyển"…), tự chuyển font VNI cũ sang Unicode, tự nhận UTF-8 / UTF-16 / Windows-1258; .docx đọc từ `word/document.xml`.
- **Thư viện mở**: tìm trên Wikisource tiếng Việt qua API MediaWiki chính thức (`vi.wikisource.org/w/api.php`), xem mục lục (các trang con "Tên/…", sắp xếp theo số), bấm chương để tải rồi đọc. Nội dung mở (CC-BY-SA / phạm vi công cộng); app ghi nguồn trong dòng trạng thái. Mục lục lấy tối đa 500 trang con. Chương chưa lưu offline.
- Chương đã nghe của cả 4 loại hiện trong Cài đặt → Sách đã nghe.
- Test: `node tests/wikisource.test.js`, `node tests/docs.test.js`.

## Gói "nghe truyện dài" (v3.9)

- **Tự chuyển chương:** khi mở một chương của sách/truyện, app gom chương đó và các chương sau (tối đa 600.000 ký tự; Wikisource: 3 chương vì phải tải) vào **một hàng đợi** gửi xuống native, nên hết chương là tự sang chương kế kể cả khi tắt màn hình. Mỗi chương được tách đoạn riêng, không dính nhau. `window.TTSApp.setSegments(segs, callback)` báo chỉ số chương mỗi khi đọc sang chương mới.
- **Nhớ đủ chương đã nghe:** mỗi sách lưu danh sách `heard`; chương đã nghe có dấu ✓, chương đang đọc được tô viền. Cài đặt → Sách đã nghe ghi "đã nghe N chương".
- **50.000 ký tự:** ô nhập và cách chia chương sách (48.000). Nút Lưu âm thanh vẫn chỉ lưu văn bản đang mở; trên 25.000 ký tự thì hỏi xác nhận kèm dung lượng ước tính (khoảng 1 MB cho mỗi 300 ký tự).

## Giọng online khi lưu, từ điển phát âm, nghe thử (v3.10)

- **Lưu âm thanh bằng giọng online:** nếu đang bật Giọng online (⚙️ → Giọng online), nút Lưu âm thanh tạo từng đoạn bằng Google/Azure rồi ghép như cũ (vẫn chỉ lưu văn bản đang mở). Đoạn nào lỗi mạng/hết hạn mức thì đoạn đó dùng giọng máy; số ký tự được cộng vào bộ đếm. Tốc độ do app tự đổi theo thanh tốc độ.
- **Từ điển phát âm:** ⚙️ → Từ điển phát âm. Mỗi mục "chữ trong văn bản" → "đọc thành", thay nguyên từ, không phân biệt hoa thường, tối đa 200 mục; áp dụng cho đọc, đọc nhiều chương và lưu âm thanh (khóa `pronDict`).
- **Nghe thử giọng online:** nút trong trang Giọng online, đọc một câu mẫu bằng giọng đang chọn.
- Chưa làm: mã hóa khóa API bằng Keystore (khóa vẫn lưu trong bộ nhớ riêng của app).

## Bộ nhớ đệm âm thanh giọng online (v3.11)

- Trước khi gọi Google/Azure cho một đoạn, app **gộp khoảng trắng thừa** (về một dấu cách, chuẩn hóa Unicode NFC) rồi tạo khóa **SHA-256** từ: phiên bản khóa, nhà cung cấp, ngôn ngữ, tên giọng, tốc độ và cao độ gửi lên dịch vụ (hiện cố định 1.0 và 0), định dạng tệp (WAV PCM 16-bit 24 kHz) và nội dung đoạn đã chuẩn hóa.
- Có tệp `<khóa>.wav` hợp lệ (đúng đầu RIFF/WAVE, lớn hơn 44 byte) thì **dùng lại ngay, không gọi API** và không tính vào hạn mức ký tự; chưa có thì gọi API, lưu tệp (ghi tạm `.part` rồi đổi tên nên không bao giờ có tệp dở) rồi phát. Chỉ dùng lại khi khớp đúng nguyên văn đoạn và cùng giọng; đổi một chữ, một dấu câu, giọng hoặc ngôn ngữ là khóa khác.
- **Tốc độ phát** do app kéo giãn bằng phần mềm SAU bộ nhớ đệm nên không nằm trong khóa: nghe lại ở tốc độ khác vẫn dùng chung tệp. Giọng máy dự phòng không được lưu vào bộ nhớ đệm.
- Lưu bền trong thư mục riêng của app (`files/online_tts_cache`). Vượt giới hạn (⚙️ → Giọng online: 100 MB, 200 MB mặc định, 500 MB, 1 GB) thì xóa tệp **dùng lâu nhất** trước, cho tới khi còn khoảng 90% giới hạn; tệp tạm quá 10 phút và tệp hỏng cũng bị dọn. Nút **Xóa bộ nhớ đệm** xóa hết.
- Bộ đếm ký tự trong ⚙️ nay chỉ cộng khi **thực sự gọi dịch vụ**.
- Kiểm thử: `tests/PluginLogicTests.kt` (khóa, dùng lại, tệp hỏng, dọn theo giới hạn), `node tests/online.test.js`.

## Thư viện mở nâng cao, Gutenberg, khóa API an toàn (v4.0)

- **Tìm theo tác giả (Wikisource):** chọn "Tìm theo tên tác giả"; app hỏi API để biết mã không gian tên "Tác giả" rồi tìm; chọn tác giả sẽ liệt kê các tác phẩm mà trang tác giả liên kết tới (chỉ trang có thật ở không gian chính, không trùng).
- **Tải về máy (offline):** nút "💾 Tải về máy" tải lần lượt mọi chương (nghỉ 0,3 giây giữa các chương, có nút Hủy) và lưu vào IndexedDB (`www/store.js`, có đường dự phòng bộ nhớ tạm). Truyện đã tải hiện ở "Đã tải về máy" ngay màn tìm kiếm, mở được khi không có mạng, xóa bằng ✕ hoặc nút "Xóa bản đã tải". Dùng chung cho Wikisource và Gutenberg.
- **Project Gutenberg:** tìm qua Gutendex (`gutendex.com`, không cần khóa), lọc theo ngôn ngữ, chỉ hiện sách có ePub https; app tải ePub nhị phân qua CapacitorHttp (`responseType: 'blob'`, base64), đọc bằng phần ePub có sẵn và **bỏ phần giấy phép** của Gutenberg (cắt từ dấu `*** END OF …`).
- **Giọng theo ngôn ngữ sách:** sách tiếng Anh tự chọn một giọng tiếng Anh đã cài của bộ đọc hiện tại; không có thì báo và không đọc (tránh đọc tiếng Anh bằng giọng Việt). Mở nguồn khác thì app trả lại giọng bạn đã chọn.
- **Khóa API được mã hóa:** `native-plugin/SecureStore.kt` dùng AES-256-GCM với khóa trong Android Keystore; khóa API (Google/Azure) lưu mã hóa trong SharedPreferences riêng, **không còn nằm trong localStorage**. Khóa cũ dạng chữ thường tự chuyển sang kho an toàn rồi xóa bản cũ. Keystore lỗi thì dùng lại cách cũ.
- Chưa làm: đọc PDF scan (OCR) và nhà cung cấp Viettel AI/Vbee (xem ghi chú cuối báo cáo).
- Test mới: `node tests/store.test.js`, `node tests/gutenberg.test.js`; `tests/PluginLogicTests.kt` có kiểm tra SecureStore.

## Sửa lỗi v4.0.1

- Dòng gợi ý của ô nhập ghi "tối đa 25.000" trong khi giới hạn đã là 50.000: đã sửa.
- Tìm Gutenberg báo "timeout": Gutendex (`gutendex.com`) thường phản hồi chậm. Nay chờ tối đa 40 giây; vẫn lỗi thì **tự chuyển sang danh mục chính thức của Gutenberg** (OPDS, `gutenberg.org/ebooks/search.opds/`) và tải ePub theo mẫu `gutenberg.org/ebooks/<số>.epub3.images`. Danh mục OPDS không lọc được ngôn ngữ, nên ngôn ngữ thật (để chọn giọng) lấy từ siêu dữ liệu `dc:language` của ePub sau khi tải.
- Thông báo lỗi mạng gọn hơn: "Hết thời gian chờ máy chủ…" thay vì "timeout".
- Lưu ý: Gutenberg dự kiến ngừng nguồn OPDS dạng XML trong năm 2027 (theo trang chính thức), khi đó cần chuyển sang OPDS2/JSON.

## Đọc PDF scan (OCR) và sửa ngắt câu (v4.1)

- **OCR:** PDF không có lớp chữ (ảnh chụp/scan) được nhận ra, app hỏi rồi nhận dạng chữ bằng **ML Kit Text Recognition** (bản dùng Google Play services, hỗ trợ chữ Latin gồm tiếng Việt). Native (`native-plugin/PdfOcr.kt`) vẽ từng trang bằng `PdfRenderer` (cạnh dài khoảng 2200 px), JS (`www/ocr.js`) nạp tệp theo mảnh 768 KB rồi gọi từng trang, có nút **Dừng OCR và dùng phần đã đọc**. PDF tối đa 60 MB. Kết quả đi qua bộ chia chương của truyện .txt; đọc xong cả tệp thì lưu lại (khóa `ocr:<tên>:<dung lượng>`) để mở lại không phải OCR.
- **Công tắc OCR:** `OCR_ENABLED` ở đầu `scripts/patch_android.py`. Đặt `False` thì không chép `PdfOcr.kt`, không thêm thư viện ML Kit và không thêm meta-data: bản build giống v4.0.1. `MainActivity` đăng ký plugin bằng reflection nên tắt OCR vẫn biên dịch được. Script thêm `implementation "com.google.android.gms:play-services-mlkit-text-recognition:19.0.1"` và meta-data `com.google.mlkit.vision.DEPENDENCIES = ocr` (để Play services tải sẵn mô hình).
- **Ngắt câu cho bảng, nhãn, thơ:** dòng PDF ngắn (tối đa 6 từ) không có dấu câu mà dòng sau cũng ngắn (tối đa 8 từ) được coi là một câu riêng, nên mỗi hàng bảng được đọc có ngắt nghỉ.
- Kiểm thử bằng tệp mẫu thật trong `tests/fixtures/` (`node tests/samples.test.js`): PDF văn bản nhiều trang, bảng, biểu mẫu, hai PDF scan.
- Lưu ý: stub ML Kit trong `tests/stubs/` do mình viết theo API đã biết để biên dịch kiểm tra `PdfOcr.kt`; chưa đối chiếu với thư viện thật.
