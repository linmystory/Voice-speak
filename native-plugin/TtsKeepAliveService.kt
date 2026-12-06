package com.docdoc.app

// ============================================================================
// TtsKeepAliveService.kt
//
// Dịch vụ nền (foreground service) loại "mediaPlayback". Nó KHÔNG tự đọc gì cả:
// việc đọc vẫn do TtsFileSaverPlugin làm. Dịch vụ này chỉ để hệ thống biết "app đang
// phát âm thanh cho người dùng", nhờ đó KHÔNG đóng băng/dừng tiến trình app khi người
// dùng khóa màn hình hoặc chuyển sang app khác lúc đang đọc dài.
//
// Vì sao không chỉ dựa vào WakeLock: WakeLock chỉ giữ CPU thức, không cho hệ thống biết app
// đang phát âm thanh cho người dùng. Tiến trình đã ra nền không có dịch vụ nền có thể bị
// Android hạn chế (đóng băng, Doze, App Standby, ROM tiết kiệm pin...) -> luồng đọc đứng chờ
// callback bị treo và âm thanh ngắt giữa chừng. Tài liệu Android (Foreground service types)
// dành riêng loại mediaPlayback cho việc phát âm thanh ở nền; khai báo kèm quyền
// FOREGROUND_SERVICE_MEDIA_PLAYBACK. (Hiệu quả thực tế trên từng ROM cần thử trên thiết bị.)
//
// Thiết kế để KHÔNG BAO GIỜ làm app sập:
//   - Luôn gọi startForeground() NGAY ở onStartCommand (hợp đồng của startForegroundService).
//     Nếu startForeground() lỗi thì tự dừng ngay, không để hệ thống báo "did not call
//     startForeground()".
//   - Không bao giờ gọi stopService() từ ngoài (dễ gây lỗi đua với startForeground);
//     việc dừng do chính dịch vụ tự làm (stopSelf) theo cờ `wanted`.
//   - start() chỉ được gọi khi app đang ở foreground (người dùng vừa bấm Phát). Nếu hệ
//     thống từ chối (app ở nền) thì start() trả false và việc đọc vẫn chạy như cũ.
//   - Thiếu quyền POST_NOTIFICATIONS (Android 13+) thì dịch vụ vẫn chạy bình thường,
//     chỉ là thông báo không hiện trong ngăn thông báo.
// ============================================================================

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.drawable.Icon
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Log

class TtsKeepAliveService : Service() {

    companion object {
        private const val TAG = "TtsKeepAliveService"
        private const val CHANNEL_ID = "doc_van_ban_dang_doc"
        private const val NOTIFICATION_ID = 7101
        private const val ACTION_START = "com.docdoc.app.action.KEEP_ALIVE_START"
        private const val ACTION_STOP_READING = "com.docdoc.app.action.STOP_READING"

        // Plugin gán hàm này để nút "Dừng" trên thông báo dừng được việc đọc (cùng tiến trình).
        @Volatile
        var onStopRequested: (() -> Unit)? = null

        // true = phiên đọc đang chạy và cần dịch vụ sống. Là nguồn sự thật duy nhất về việc
        // có nên tiếp tục chạy hay không (xem onStartCommand / shutdownIfNotWanted).
        @Volatile
        private var wanted = false

        @Volatile
        private var instance: TtsKeepAliveService? = null

        private val mainHandler = Handler(Looper.getMainLooper())

        // Bật dịch vụ nền. Trả false nếu hệ thống từ chối (ví dụ app đang ở nền) — khi đó việc
        // đọc vẫn chạy được, chỉ kém bền khi khóa màn hình.
        fun start(context: Context): Boolean {
            wanted = true
            return try {
                val appContext = context.applicationContext
                val intent = Intent(appContext, TtsKeepAliveService::class.java).setAction(ACTION_START)
                appContext.startForegroundService(intent)
                true
            } catch (t: Throwable) {
                wanted = false
                Log.w(TAG, "Không khởi động được dịch vụ nền: ${t.javaClass.simpleName}: ${t.message}")
                false
            }
        }

        // Yêu cầu dừng. Không gọi stopService(): chỉ hạ cờ rồi nhờ chính dịch vụ tự tắt trên luồng
        // chính (nếu nó chưa kịp chạy onStartCommand thì onStartCommand sẽ tự tắt ngay sau khi
        // đã gọi startForeground()).
        fun stop() {
            wanted = false
            val service = instance ?: return
            mainHandler.post { service.shutdownIfNotWanted() }
        }
    }

    // true sau khi startForeground() thành công; shutdown chỉ được phép chạy sau mốc này.
    @Volatile
    private var foregroundStarted = false

    override fun onCreate() {
        super.onCreate()
        instance = this
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP_READING) {
            // Người dùng bấm "Dừng" trên thông báo.
            try {
                onStopRequested?.invoke()
            } catch (t: Throwable) {
                Log.w(TAG, "Lỗi khi xử lý nút Dừng: ${t.message}")
            }
            // Nếu dịch vụ chưa ở trạng thái foreground (thông báo cũ còn sót) thì đây chỉ là một
            // lần khởi động thừa: tự tắt luôn. Còn nếu đang chạy, vòng đọc sẽ kết thúc và gọi
            // stop() như bình thường.
            if (!foregroundStarted) stopSelf()
            return START_NOT_STICKY
        }

        // Hợp đồng của startForegroundService(): phải gọi startForeground() ngay.
        if (!ensureForeground()) return START_NOT_STICKY

        // Phiên đọc đã kết thúc ngay trước khi dịch vụ kịp khởi động -> tắt luôn.
        if (!wanted) {
            shutdown()
        }
        return START_NOT_STICKY
    }

    // Người dùng vuốt app khỏi danh sách gần đây: dừng việc đọc và tắt dịch vụ.
    override fun onTaskRemoved(rootIntent: Intent?) {
        super.onTaskRemoved(rootIntent)
        try {
            onStopRequested?.invoke()
        } catch (t: Throwable) {
            Log.w(TAG, "Lỗi khi dừng đọc lúc đóng app: ${t.message}")
        }
        wanted = false
        if (foregroundStarted) shutdown() else stopSelf()
    }

    override fun onDestroy() {
        foregroundStarted = false
        if (instance === this) instance = null
        super.onDestroy()
    }

    private fun shutdownIfNotWanted() {
        if (!wanted && foregroundStarted) shutdown()
    }

    private fun shutdown() {
        try {
            stopForeground(STOP_FOREGROUND_REMOVE)
        } catch (t: Throwable) {
            Log.w(TAG, "stopForeground lỗi: ${t.message}")
        }
        foregroundStarted = false
        stopSelf()
    }

    private fun ensureForeground(): Boolean {
        if (foregroundStarted) return true
        return try {
            ensureChannel()
            startForeground(
                NOTIFICATION_ID,
                buildNotification(),
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            )
            foregroundStarted = true
            true
        } catch (t: Throwable) {
            // Không vào được trạng thái foreground (ví dụ app đang ở nền, thiếu quyền...).
            // Tự dừng NGAY để hệ thống không báo lỗi "did not call startForeground()".
            Log.w(TAG, "startForeground thất bại, tự dừng: ${t.javaClass.simpleName}: ${t.message}")
            wanted = false
            try {
                stopSelf()
            } catch (_: Throwable) {
            }
            false
        }
    }

    private fun ensureChannel() {
        val manager = getSystemService(NotificationManager::class.java) ?: return
        if (manager.getNotificationChannel(CHANNEL_ID) == null) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Đang đọc văn bản",
                NotificationManager.IMPORTANCE_LOW
            )
            channel.description = "Hiển thị khi ứng dụng đang đọc to văn bản ở chế độ nền."
            channel.setShowBadge(false)
            manager.createNotificationChannel(channel)
        }
    }

    private fun buildNotification(): Notification {
        val flags = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT

        // Chạm vào thông báo -> mở lại app.
        val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
        val openPending = launchIntent?.let {
            it.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            PendingIntent.getActivity(this, 0, it, flags)
        }

        // Nút "Dừng" -> gửi lại cho chính dịch vụ này (xử lý ở onStartCommand).
        val stopIntent = Intent(this, TtsKeepAliveService::class.java).setAction(ACTION_STOP_READING)
        val stopPending = PendingIntent.getService(this, 1, stopIntent, flags)
        val stopAction = Notification.Action.Builder(
            Icon.createWithResource(this, android.R.drawable.ic_media_pause),
            "Dừng",
            stopPending
        ).build()

        val appName = try {
            applicationInfo.loadLabel(packageManager).toString()
        } catch (_: Throwable) {
            "Đọc Văn Bản"
        }

        val builder = Notification.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_lock_silent_mode_off)
            .setContentTitle(appName)
            .setContentText("Đang đọc to văn bản. Chạm để mở ứng dụng.")
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(Notification.CATEGORY_SERVICE)
            .addAction(stopAction)
        if (openPending != null) builder.setContentIntent(openPending)
        // Android 12+: hiện thông báo ngay thay vì trễ ~10 giây.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
        }
        return builder.build()
    }
}
