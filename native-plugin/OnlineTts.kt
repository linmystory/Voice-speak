package com.docdoc.app

import android.util.Base64
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.security.MessageDigest
import java.text.Normalizer

// Gọi giọng đọc ONLINE (Google Cloud Text-to-Speech, Azure Speech) và ghi ra file WAV PCM 24 kHz.
// Cách gọi theo tài liệu chính thức:
//  - Google: POST https://texttospeech.googleapis.com/v1/text:synthesize?key=KEY, audioEncoding LINEAR16
//    (audioContent là base64 và đã có header WAV).
//  - Azure : POST https://{vùng}.tts.speech.microsoft.com/cognitiveservices/v1, SSML,
//    X-Microsoft-OutputFormat riff-24khz-16bit-mono-pcm.
// Khóa API do người dùng nhập, chỉ gửi tới đúng nhà cung cấp, không ghi log.
object OnlineTts {
    class Config(val provider: String, val key: String, val region: String, val voice: String, val lang: String, val cacheMb: Int = 200)

    private const val MAX_BYTES = 40 * 1024 * 1024

    fun fromJson(o: JSONObject?): Config? {
        if (o == null) return null
        val provider = o.optString("provider")
        val key = o.optString("key")
        val voice = o.optString("voice")
        val region = o.optString("region").ifBlank { "southeastasia" }
        if ((provider != "google" && provider != "azure") || key.isBlank() || voice.isBlank()) return null
        val lang = o.optString("lang").ifBlank { "vi-VN" }
        if (!Regex("^[a-z0-9]+$").matches(region)) return null // chỉ chữ thường/số: tránh chèn vào tên miền
        if (!Regex("^[A-Za-z0-9_.-]{1,80}$").matches(voice)) return null // tên giọng đi vào SSML
        if (!Regex("^[a-z]{2,3}-[A-Z]{2}$").matches(lang)) return null
        val cacheMb = o.optInt("cacheMb", 200).coerceIn(20, 2000)
        return Config(provider, key.trim(), region, voice, lang, cacheMb)
    }

    // ---------------- Bộ nhớ đệm âm thanh ----------------
    // Mỗi đoạn văn bản + cấu hình giọng -> một tệp <sha256>.wav. Chỉ dùng lại khi KHỚP ĐÚNG nguyên văn đoạn
    // (sau khi gộp khoảng trắng thừa) và cùng cấu hình; không dùng chéo giữa các đoạn khác nhau.
    // Tốc độ phát (kéo giãn bằng phần mềm) áp dụng SAU bộ nhớ đệm nên không nằm trong khóa; tốc độ/cao độ gửi lên
    // dịch vụ hiện cố định (1.0 và 0) và vẫn được đưa vào khóa để sau này đổi thì không dùng nhầm tệp cũ.
    @Volatile var cacheDir: File? = null
    /** Gọi mỗi khi THỰC SỰ tốn một lượt gọi API (không gọi khi dùng lại tệp), tham số = số ký tự đã gửi. */
    @Volatile var usageListener: ((Int) -> Unit)? = null
    /** Chỉ để kiểm thử: thay thế bước gọi mạng. */
    @Volatile var fetchOverride: ((Config, String) -> ByteArray)? = null
    private const val SYNTH_RATE = "1.0"
    private const val SYNTH_PITCH = "0"
    private const val FORMAT = "wav-pcm16-24000-mono"
    private const val KEY_VERSION = "v1"

    fun normalizeText(text: String): String = Normalizer.normalize(text, Normalizer.Form.NFC).replace(Regex("\\s+"), " ").trim()

    fun cacheKey(cfg: Config, normalized: String): String {
        val canonical = listOf(KEY_VERSION, cfg.provider, cfg.lang, cfg.voice, SYNTH_RATE, SYNTH_PITCH, FORMAT, normalized).joinToString("\u0001")
        return MessageDigest.getInstance("SHA-256").digest(canonical.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it) }
    }

    private fun isValidWav(f: File): Boolean = f.isFile && f.length() > 44 && try {
        f.inputStream().use { ins -> val h = ByteArray(12); ins.read(h) == 12 && String(h, 0, 4, Charsets.US_ASCII) == "RIFF" && String(h, 8, 4, Charsets.US_ASCII) == "WAVE" }
    } catch (_: IOException) { false }

    private fun cachedFile(key: String): File? = cacheDir?.let { File(it, "$key.wav") }

    /** Trả tệp đã lưu nếu có và còn nguyên vẹn (đồng thời ghi nhận "vừa dùng" để dọn theo thứ tự cũ nhất). */
    fun cacheGet(key: String): File? {
        val f = cachedFile(key) ?: return null
        if (!f.exists()) return null
        if (!isValidWav(f)) { f.delete(); return null }
        f.setLastModified(System.currentTimeMillis())
        return f
    }

    fun cachePut(key: String, bytes: ByteArray, limitBytes: Long) {
        val dir = cacheDir ?: return
        try {
            dir.mkdirs()
            val tmp = File(dir, "$key.${java.util.UUID.randomUUID()}.part")
            tmp.writeBytes(bytes)
            val dest = File(dir, "$key.wav")
            if (!tmp.renameTo(dest)) { tmp.delete(); return }
            cacheTrim(limitBytes)
        } catch (_: IOException) { /* không lưu được thì thôi, vẫn phát bình thường */ }
    }

    /** Vượt giới hạn: xóa tệp cũ nhất (theo lần dùng gần nhất) cho tới khi còn <= 90% giới hạn. */
    fun cacheTrim(limitBytes: Long) {
        val files = cacheDir?.listFiles() ?: return
        files.filter { it.name.endsWith(".part") && System.currentTimeMillis() - it.lastModified() > 600_000 }.forEach { it.delete() }
        val wavs = files.filter { it.name.endsWith(".wav") }
        var total = wavs.sumOf { it.length() }
        if (total <= limitBytes) return
        val target = (limitBytes * 0.9).toLong()
        for (f in wavs.sortedBy { it.lastModified() }) {
            if (total <= target) break
            val n = f.length()
            if (f.delete()) total -= n
        }
    }

    fun cacheInfo(): Pair<Long, Int> {
        val wavs = cacheDir?.listFiles()?.filter { it.name.endsWith(".wav") } ?: return Pair(0L, 0)
        return Pair(wavs.sumOf { it.length() }, wavs.size)
    }

    fun cacheClear() { cacheDir?.listFiles()?.forEach { it.delete() } }

    fun synthesizeToWav(cfg: Config, text: String, out: File) {
        val normalized = normalizeText(text)
        if (normalized.isEmpty()) throw IOException("Đoạn văn bản rỗng")
        val key = cacheKey(cfg, normalized)
        val hit = cacheGet(key)
        if (hit != null) { hit.copyTo(out, overwrite = true); return } // dùng lại, không gọi API
        val fetch = fetchOverride
        val bytes = if (fetch != null) fetch(cfg, normalized) else if (cfg.provider == "google") google(cfg, normalized) else azure(cfg, normalized)
        if (bytes.size < 44 || String(bytes, 0, 4, Charsets.US_ASCII) != "RIFF") throw IOException("Âm thanh trả về không hợp lệ")
        usageListener?.invoke(normalized.length)
        cachePut(key, bytes, cfg.cacheMb * 1024L * 1024L)
        val tmp = File(out.parentFile, out.name + ".part")
        tmp.writeBytes(bytes)
        if (!tmp.renameTo(out)) { tmp.delete(); throw IOException("Không ghi được file âm thanh") }
    }

    private fun google(cfg: Config, text: String): ByteArray {
        val body = JSONObject()
            .put("input", JSONObject().put("text", text))
            .put("voice", JSONObject().put("languageCode", cfg.lang).put("name", cfg.voice))
            .put("audioConfig", JSONObject().put("audioEncoding", "LINEAR16").put("sampleRateHertz", 24000))
        val url = "https://texttospeech.googleapis.com/v1/text:synthesize?key=" + URLEncoder.encode(cfg.key, "UTF-8")
        val resp = post(url, mapOf("Content-Type" to "application/json; charset=utf-8"), body.toString().toByteArray(Charsets.UTF_8))
        return Base64.decode(JSONObject(String(resp, Charsets.UTF_8)).getString("audioContent"), Base64.DEFAULT)
    }

    private fun azure(cfg: Config, text: String): ByteArray {
        val safe = text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;").replace("'", "&apos;")
        val ssml = "<speak version='1.0' xml:lang='${cfg.lang}'><voice name='${cfg.voice}'>$safe</voice></speak>"
        return post(
            "https://${cfg.region}.tts.speech.microsoft.com/cognitiveservices/v1",
            mapOf(
                "Ocp-Apim-Subscription-Key" to cfg.key,
                "Content-Type" to "application/ssml+xml",
                "X-Microsoft-OutputFormat" to "riff-24khz-16bit-mono-pcm",
                "User-Agent" to "DocVanBan"
            ),
            ssml.toByteArray(Charsets.UTF_8)
        )
    }

    private fun post(url: String, headers: Map<String, String>, body: ByteArray): ByteArray {
        val c = URL(url).openConnection() as HttpURLConnection
        try {
            c.requestMethod = "POST"; c.connectTimeout = 15000; c.readTimeout = 40000; c.doOutput = true
            headers.forEach { (k, v) -> c.setRequestProperty(k, v) }
            c.outputStream.use { it.write(body) }
            val code = c.responseCode
            if (code != 200) throw IOException("HTTP $code") // không đưa nội dung lỗi (có thể chứa khóa) vào thông báo
            val out = ByteArrayOutputStream()
            c.inputStream.use { ins ->
                val buf = ByteArray(16384)
                while (true) {
                    val n = ins.read(buf); if (n < 0) break
                    out.write(buf, 0, n)
                    if (out.size() > MAX_BYTES) throw IOException("Âm thanh quá lớn")
                }
            }
            return out.toByteArray()
        } finally { c.disconnect() }
    }
}
