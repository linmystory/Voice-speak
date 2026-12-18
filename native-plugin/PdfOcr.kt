package com.docdoc.app

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import android.util.Base64
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.io.File
import java.io.FileOutputStream
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

// Đọc PDF scan (ảnh chụp): vẽ từng trang bằng PdfRenderer của Android rồi nhận dạng chữ bằng ML Kit Text Recognition
// (bản dùng Google Play services: nhẹ, mô hình do Play services tải; hỗ trợ bảng chữ Latin gồm tiếng Việt).
// JavaScript đưa tệp xuống theo từng mảnh (ocrBegin/ocrChunk) để không phải truyền tệp lớn qua cầu nối một lần,
// rồi gọi ocrPage lần lượt từng trang. Mọi lệnh chạy ở luồng nền của Capacitor nên được phép chờ kết quả.
@CapacitorPlugin(name = "PdfOcr")
class PdfOcr : Plugin() {
    private class Doc(val file: File) {
        var size = 0L
        var pfd: ParcelFileDescriptor? = null
        var renderer: PdfRenderer? = null
    }

    private val docs = ConcurrentHashMap<String, Doc>()
    private val recognizer by lazy { TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS) }

    private fun docOf(call: PluginCall): Doc? {
        val doc = docs[call.getString("id") ?: ""]
        if (doc == null) call.reject("Phiên OCR không tồn tại hoặc đã đóng")
        return doc
    }

    private fun closeDoc(id: String) {
        val doc = docs.remove(id) ?: return
        synchronized(doc) {
            try { doc.renderer?.close() } catch (_: Throwable) { /* bỏ qua */ }
            try { doc.pfd?.close() } catch (_: Throwable) { /* bỏ qua */ }
            doc.file.delete()
        }
    }

    @PluginMethod
    fun ocrBegin(call: PluginCall) {
        val id = UUID.randomUUID().toString()
        docs[id] = Doc(File(context.cacheDir, "ocr_$id.pdf"))
        call.resolve(JSObject().put("id", id))
    }

    @PluginMethod
    fun ocrChunk(call: PluginCall) {
        val doc = docOf(call) ?: return
        val bytes = try { Base64.decode(call.getString("data") ?: "", Base64.DEFAULT) } catch (_: IllegalArgumentException) { null }
        if (bytes == null) { call.reject("Dữ liệu không hợp lệ"); return }
        synchronized(doc) {
            if (doc.size + bytes.size > MAX_BYTES) { call.reject("PDF quá lớn để đọc bằng OCR"); return }
            FileOutputStream(doc.file, true).use { it.write(bytes) }
            doc.size += bytes.size
        }
        call.resolve()
    }

    @PluginMethod
    fun ocrOpen(call: PluginCall) {
        val doc = docOf(call) ?: return
        try {
            synchronized(doc) {
                val pfd = ParcelFileDescriptor.open(doc.file, ParcelFileDescriptor.MODE_READ_ONLY)
                doc.pfd = pfd
                val r = PdfRenderer(pfd) // ném lỗi nếu PDF có mật khẩu hoặc hỏng
                doc.renderer = r
                call.resolve(JSObject().put("pages", r.pageCount))
            }
        } catch (t: Throwable) {
            call.reject("Không mở được PDF (có thể có mật khẩu hoặc bị hỏng)")
        }
    }

    @PluginMethod
    fun ocrPage(call: PluginCall) {
        val doc = docOf(call) ?: return
        val index = call.getInt("page") ?: -1
        try {
            val text = synchronized(doc) { // PdfRenderer chỉ cho mở một trang một lúc
                val r = doc.renderer ?: throw IllegalStateException("Chưa mở PDF")
                if (index < 0 || index >= r.pageCount) throw IllegalArgumentException("Trang không hợp lệ")
                r.openPage(index).use { page ->
                    // Cạnh dài nhất khoảng 2200 px (khoảng 190 DPI với khổ A4): đủ rõ dấu tiếng Việt mà không tốn RAM
                    val scale = (MAX_SIDE / maxOf(page.width, page.height).toFloat()).coerceIn(0.5f, 4f)
                    val bmp = Bitmap.createBitmap((page.width * scale).toInt().coerceAtLeast(1), (page.height * scale).toInt().coerceAtLeast(1), Bitmap.Config.ARGB_8888)
                    try {
                        bmp.eraseColor(Color.WHITE)
                        page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                        Tasks.await(recognizer.process(InputImage.fromBitmap(bmp, 0)), 90, TimeUnit.SECONDS).text
                    } finally { bmp.recycle() }
                }
            }
            call.resolve(JSObject().put("text", text))
        } catch (t: Throwable) {
            call.reject("OCR lỗi ở trang ${index + 1}: ${t.javaClass.simpleName}")
        }
    }

    @PluginMethod
    fun ocrClose(call: PluginCall) {
        closeDoc(call.getString("id") ?: "")
        call.resolve()
    }

    override fun handleOnDestroy() {
        docs.keys.toList().forEach { closeDoc(it) }
    }

    private companion object {
        const val MAX_BYTES = 60L * 1024 * 1024
        const val MAX_SIDE = 2200f
    }
}
