package com.docdoc.app

import android.util.Base64
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

// Gọi giọng đọc ONLINE (Google Cloud Text-to-Speech, Azure Speech) và ghi ra file WAV PCM 24 kHz.
// Cách gọi theo tài liệu chính thức:
//  - Google: POST https://texttospeech.googleapis.com/v1/text:synthesize?key=KEY, audioEncoding LINEAR16
//    (audioContent là base64 và đã có header WAV).
//  - Azure : POST https://{vùng}.tts.speech.microsoft.com/cognitiveservices/v1, SSML,
//    X-Microsoft-OutputFormat riff-24khz-16bit-mono-pcm.
// Khóa API do người dùng nhập, chỉ gửi tới đúng nhà cung cấp, không ghi log.
object OnlineTts {
    class Config(val provider: String, val key: String, val region: String, val voice: String, val lang: String)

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
        return Config(provider, key.trim(), region, voice, lang)
    }

    fun synthesizeToWav(cfg: Config, text: String, out: File) {
        val bytes = if (cfg.provider == "google") google(cfg, text) else azure(cfg, text)
        if (bytes.size < 44 || String(bytes, 0, 4, Charsets.US_ASCII) != "RIFF") throw IOException("Âm thanh trả về không hợp lệ")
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
