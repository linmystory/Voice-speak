package com.docdoc.app

import android.speech.tts.Voice
import com.getcapacitor.JSObject
import com.getcapacitor.PluginCall
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.lang.reflect.InvocationTargetException
import java.util.Locale
import kotlin.system.exitProcess

// ============================================================================
// PluginLogicTests.kt
//
// Kiểm thử HÀNH VI các hàm THUẦN LOGIC (không đụng tới Android runtime) của
// TtsFileSaverPlugin bằng cách chạy trên JVM thường và gọi các hàm private qua reflection.
//
// Đây là kiểm tra khi PHÁT TRIỂN (cần kotlinc + android.jar + org.json), KHÔNG chạy trong
// GitHub Actions. Cách chạy: xem tests/run-plugin-logic-tests.sh.
//
// Lưu ý: android.util.Log và android.speech.tts.Voice được thay bằng lớp giả trong
// tests/shadow (android.jar thật chỉ chứa stub ném "Stub!").
// ============================================================================

private var passed = 0
private var failed = 0

private fun test(name: String, body: () -> Unit) {
    try {
        body()
        passed++
        println("  OK   $name")
    } catch (t: Throwable) {
        failed++
        println("  FAIL $name  ->  $t")
        t.stackTrace.take(4).forEach { println("         at $it") }
    }
}

private fun check(cond: Boolean, msg: String) {
    if (!cond) throw AssertionError(msg)
}

private fun <T> eq(expected: T, actual: T, msg: String) {
    if (expected != actual) throw AssertionError("$msg (mong đợi $expected, thực tế $actual)")
}

private val plugin = TtsFileSaverPlugin()

// Gọi hàm private của plugin; trả lại đúng ngoại lệ gốc (bỏ lớp InvocationTargetException).
private fun callPrivate(name: String, vararg args: Any?): Any? {
    val m = TtsFileSaverPlugin::class.java.declaredMethods.first { it.name == name && it.parameterCount == args.size }
    m.isAccessible = true
    try {
        return m.invoke(plugin, *args)
    } catch (e: InvocationTargetException) {
        throw e.targetException
    }
}

private fun voice(name: String, tag: String, network: Boolean, installed: Boolean): Voice {
    val features: Set<String>? = if (installed) setOf("networkTimeoutMs") else setOf("notInstalled")
    return Voice(name, Locale.forLanguageTag(tag), 400, 200, network, features)
}

@Suppress("UNCHECKED_CAST")
private fun split(text: String, maxLen: Int): List<String> = callPrivate("splitIntoChunks", text, maxLen) as List<String>

private fun tempWav(samples: ShortArray, channels: Int, rate: Int): File {
    val f = File.createTempFile("plugin-test", ".wav")
    f.deleteOnExit()
    SoftwareSpeed.writePcm16(f, samples, channels, rate)
    return f
}

private fun sine(rate: Int, channels: Int, seconds: Double, freq: Double): ShortArray {
    val frames = Math.round(rate * seconds).toInt()
    val s = ShortArray(frames * channels)
    for (i in 0 until frames) {
        val v = Math.round(9000 * Math.sin(2 * Math.PI * freq * i / rate)).toInt().toShort()
        for (c in 0 until channels) s[i * channels + c] = v
    }
    return s
}

private fun readInfos(files: List<File>): List<Any?> = files.map { callPrivate("readWavInfo", it) }

private fun merge(files: List<File>): ByteArray {
    val infos = readInfos(files)
    val out = ByteArrayOutputStream()
    callPrivate("writeMergedWav", files, infos, out)
    return out.toByteArray()
}

fun main() {
    println("== splitIntoChunks ==")
    test("rỗng / toàn khoảng trắng -> danh sách rỗng") {
        eq(0, split("", 100).size, "rỗng")
        eq(0, split("   \n  ", 100).size, "khoảng trắng")
    }
    test("câu ngắn gộp vào cùng 1 đoạn nếu vừa maxLen") {
        val r = split("Xin chào. Tôi là Claude! Bạn khỏe không?", 100)
        eq(1, r.size, "số đoạn")
    }
    test("maxLen nhỏ -> tách đúng theo câu") {
        val r = split("Xin chào. Tôi là Claude! Bạn khỏe không?", 20)
        eq(listOf("Xin chào.", "Tôi là Claude!", "Bạn khỏe không?"), r, "các đoạn")
    }
    test("số thập phân / dấu chấm giữa số không bị tách") {
        val r = split("Giá là 3.14 đồng và 1.000.000 đồng.", 10)
        check(r.none { it.endsWith("3.") || it.endsWith("1.") }, "không được cắt ngay sau '3.' hoặc '1.': $r")
        eq("Giá là 3.14 đồng và 1.000.000 đồng.".replace(" ", ""), r.joinToString("").replace(" ", ""), "đủ nội dung")
    }
    test("câu rất dài không có dấu câu: mọi đoạn <= maxLen, không mất chữ") {
        val text = "abc ".repeat(500).trim()
        val r = split(text, 180)
        check(r.all { it.length <= 180 && it.isNotEmpty() }, "độ dài đoạn")
        eq(text.replace(" ", ""), r.joinToString("").replace(" ", ""), "đủ nội dung")
    }
    test("chuỗi dài không có khoảng trắng bị cắt cứng nhưng không mất chữ") {
        val text = "x".repeat(1000)
        val r = split(text, 180)
        check(r.all { it.length <= 180 }, "độ dài đoạn")
        eq(1000, r.sumOf { it.length }, "tổng ký tự")
    }
    test("KHÔNG cắt giữa cặp surrogate (emoji)") {
        val text = "😀".repeat(200) // mỗi emoji = 2 đơn vị UTF-16, không có khoảng trắng
        val r = split(text, 181)  // 181 lẻ: nếu cắt cứng sẽ rơi giữa 1 cặp surrogate
        for (chunk in r) {
            check(!Character.isLowSurrogate(chunk.first()), "đoạn bắt đầu bằng nửa sau của cặp surrogate")
            check(!Character.isHighSurrogate(chunk.last()), "đoạn kết thúc bằng nửa đầu của cặp surrogate")
        }
        eq(400, r.sumOf { it.length }, "tổng đơn vị UTF-16")
    }
    test("ngẫu nhiên 500 lần: bảo toàn toàn bộ ký tự không-khoảng-trắng theo đúng thứ tự") {
        val rnd = java.util.Random(7)
        val words = listOf("xin", "chào", "bạn", "3.14", "ok.", "hết!", "sao?", "…", "a", "dài-dài-dài-dài")
        repeat(500) {
            val n = 1 + rnd.nextInt(80)
            val text = (0 until n).joinToString(if (rnd.nextBoolean()) " " else "\n") { words[rnd.nextInt(words.size)] }
            val maxLen = 10 + rnd.nextInt(200)
            val r = split(text, maxLen)
            check(r.all { it.length <= maxLen }, "đoạn vượt maxLen=$maxLen: $r")
            eq(text.filter { !it.isWhitespace() }, r.joinToString("").filter { !it.isWhitespace() }, "nội dung")
        }
    }

    println("== ghép WAV (readWavInfo / validateMergeable / writeMergedWav) ==")
    test("3 đoạn cùng định dạng: file ghép đúng header và đúng từng mẫu") {
        val a = sine(22050, 1, 0.20, 300.0)
        val b = sine(22050, 1, 0.30, 500.0)
        val c = sine(22050, 1, 0.10, 700.0)
        val files = listOf(tempWav(a, 1, 22050), tempWav(b, 1, 22050), tempWav(c, 1, 22050))
        val merged = merge(files)
        val parsed = SoftwareSpeed.parsePcm16(merged)
        check(parsed != null, "đọc lại được file ghép")
        eq(22050, parsed!!.sampleRate, "tần số")
        eq(1, parsed.channels, "kênh")
        check(parsed.samples.contentEquals(a + b + c), "mẫu phải đúng bằng a+b+c")
        eq(44 + (a.size + b.size + c.size) * 2, merged.size, "tổng kích thước")
    }
    test("đoạn lệch tần số/kênh (24000Hz stereo) được đổi về định dạng đoạn đầu (22050Hz mono)") {
        val a = sine(22050, 1, 0.5, 300.0)
        val b = sine(24000, 2, 0.5, 300.0)
        val merged = merge(listOf(tempWav(a, 1, 22050), tempWav(b, 2, 24000)))
        val parsed = SoftwareSpeed.parsePcm16(merged)!!
        eq(22050, parsed.sampleRate, "tần số")
        eq(1, parsed.channels, "kênh")
        // outputFrames trả Long; ép về Int để so sánh cùng kiểu với samples.size.
        val expectedB = WavPcmConverter.outputFrames(12000, 24000, 22050).toInt()
        eq(a.size + expectedB, parsed.samples.size, "số mẫu")
    }
    test("đoạn khác định dạng KHÔNG đổi được (8-bit) -> IOException nêu đúng số đoạn") {
        val a = tempWav(sine(22050, 1, 0.1, 300.0), 1, 22050)
        // Tự dựng WAV 8-bit để mô phỏng engine xuất định dạng lạ.
        val bytes = ByteArrayOutputStream()
        fun w16(v: Int) { bytes.write(v and 0xFF); bytes.write((v shr 8) and 0xFF) }
        fun w32(v: Int) { w16(v and 0xFFFF); w16((v shr 16) and 0xFFFF) }
        bytes.write("RIFF".toByteArray()); w32(36 + 100); bytes.write("WAVE".toByteArray())
        bytes.write("fmt ".toByteArray()); w32(16); w16(1); w16(1); w32(22050); w32(22050); w16(1); w16(8)
        bytes.write("data".toByteArray()); w32(100); bytes.write(ByteArray(100))
        val b = File.createTempFile("plugin-test-8bit", ".wav"); b.deleteOnExit(); b.writeBytes(bytes.toByteArray())
        val files = listOf(a, b)
        val infos = readInfos(files)
        try {
            callPrivate("validateMergeable", infos)
            throw AssertionError("phải ném IOException")
        } catch (e: IOException) {
            check(e.message!!.contains("Đoạn 2"), "thông điệp phải nêu 'Đoạn 2': ${e.message}")
            check(e.message!!.contains("không thể tự đổi"), "thông điệp phải giải thích: ${e.message}")
        }
        // Và writeMergedWav (gọi validate bên trong) cũng phải ném lỗi y như vậy, không ghi dở.
        try {
            callPrivate("writeMergedWav", files, infos, ByteArrayOutputStream())
            throw AssertionError("writeMergedWav phải ném IOException")
        } catch (e: IOException) {
            check(e.message!!.contains("Đoạn 2"), "thông điệp: ${e.message}")
        }
    }
    test("danh sách rỗng -> IOException 'Không có đoạn âm thanh nào để ghép'") {
        try {
            callPrivate("validateMergeable", emptyList<Any>())
            throw AssertionError("phải ném IOException")
        } catch (e: IOException) {
            check(e.message!!.contains("Không có đoạn"), "thông điệp: ${e.message}")
        }
    }
    test("file WAV rác -> readWavInfo ném IOException (không trả kết quả sai)") {
        val f = File.createTempFile("plugin-test-bad", ".wav"); f.deleteOnExit(); f.writeBytes(ByteArray(64) { 7 })
        try {
            callPrivate("readWavInfo", f)
            throw AssertionError("phải ném IOException")
        } catch (_: IOException) {
        }
    }

    println("== chọn giọng (pickVoiceByLocale / isVoiceInstalled / voiceToJson) ==")
    test("ưu tiên giọng ĐÃ cài hơn giọng chưa tải về dù giọng chưa tải đứng trước") {
        val voices = listOf(voice("vi-notinstalled", "vi-VN", false, false), voice("vi-ok", "vi-VN", false, true))
        val v = callPrivate("pickVoiceByLocale", voices, Locale.forLanguageTag("vi-VN")) as Voice
        eq("vi-ok", v.name, "giọng được chọn")
    }
    test("giọng đã cài + offline thắng giọng đã cài + cần mạng") {
        val voices = listOf(voice("vi-net", "vi-VN", true, true), voice("vi-local", "vi-VN", false, true))
        val v = callPrivate("pickVoiceByLocale", voices, Locale.forLanguageTag("vi-VN")) as Voice
        eq("vi-local", v.name, "giọng được chọn")
    }
    test("đã cài (cần mạng) vẫn thắng chưa cài (offline)") {
        val voices = listOf(voice("vi-local-missing", "vi-VN", false, false), voice("vi-net-ok", "vi-VN", true, true))
        val v = callPrivate("pickVoiceByLocale", voices, Locale.forLanguageTag("vi-VN")) as Voice
        eq("vi-net-ok", v.name, "giọng được chọn")
    }
    test("không có giọng cùng ngôn ngữ -> null") {
        val voices = listOf(voice("en", "en-US", false, true))
        check(callPrivate("pickVoiceByLocale", voices, Locale.forLanguageTag("vi-VN")) == null, "phải null")
    }
    test("cùng ngôn ngữ khác vùng vẫn được chọn khi không có vùng khớp; vùng khớp thì ưu tiên") {
        val onlyUs = listOf(voice("en-gb", "en-GB", false, true))
        eq("en-gb", (callPrivate("pickVoiceByLocale", onlyUs, Locale.forLanguageTag("en-US")) as Voice).name, "khác vùng")
        val both = listOf(voice("en-gb", "en-GB", false, true), voice("en-us", "en-US", false, true))
        eq("en-us", (callPrivate("pickVoiceByLocale", both, Locale.forLanguageTag("en-US")) as Voice).name, "khớp vùng")
    }
    test("isVoiceInstalled: features null -> coi là đã cài; có 'notInstalled' -> chưa cài") {
        val nullFeatures = Voice("x", Locale.US, 400, 200, false, null)
        eq(true, callPrivate("isVoiceInstalled", nullFeatures) as Boolean, "features null")
        eq(false, callPrivate("isVoiceInstalled", voice("y", "vi-VN", false, false)) as Boolean, "notInstalled")
        eq(true, callPrivate("isVoiceInstalled", voice("z", "vi-VN", false, true)) as Boolean, "đã cài")
    }
    test("voiceToJson có đủ name/lang/installed/network") {
        val j = callPrivate("voiceToJson", voice("vi-x", "vi-VN", true, false)) as JSObject
        eq("vi-x", j.getString("name"), "name")
        eq("vi-VN", j.getString("lang"), "lang")
        eq(false, j.getBoolean("installed"), "installed")
        eq(true, j.getBoolean("network"), "network")
    }

    println("== tham số & ngôn ngữ ==")
    test("readFloatParam: Int/Double/chuỗi/NaN/thiếu") {
        fun callWith(configure: (JSObject) -> Unit): Float {
            val data = JSObject(); configure(data)
            val call = PluginCall(null, "pid", "cid", "speak", data)
            return callPrivate("readFloatParam", call, "rate", 1.0f) as Float
        }
        eq(2.0f, callWith { it.put("rate", 2) }, "Int 2")
        eq(1.5f, callWith { it.put("rate", 1.5) }, "Double 1.5")
        eq(0.75f, callWith { it.put("rate", " 0.75 ") }, "chuỗi")
        eq(1.0f, callWith { it.put("rate", "NaN") }, "NaN -> mặc định")
        eq(1.0f, callWith { it.put("rate", "abc") }, "rác -> mặc định")
        eq(1.0f, callWith { }, "thiếu -> mặc định")
    }
    test("parseLocale: hợp lệ giữ nguyên, rỗng/rác về vi-VN") {
        eq("vi-VN", (callPrivate("parseLocale", "vi-VN") as Locale).toLanguageTag(), "vi-VN")
        eq("en-US", (callPrivate("parseLocale", "en-US") as Locale).toLanguageTag(), "en-US")
        eq("vi-VN", (callPrivate("parseLocale", "") as Locale).toLanguageTag(), "rỗng")
        eq("vi-VN", (callPrivate("parseLocale", "!!!") as Locale).toLanguageTag(), "rác")
    }

    println("== giọng online (OnlineTts.fromJson) ==")
    fun cfg(json: String) = OnlineTts.fromJson(org.json.JSONObject(json))
    test("fromJson hợp lệ: Google và Azure giữ đủ trường, cắt khoảng trắng của khóa") {
        val g = cfg("""{"provider":"google","key":" K1 ","voice":"vi-VN-Chirp3-HD-Kore"}""")
        check(g != null && g.key == "K1" && g.lang == "vi-VN" && g.region == "southeastasia", "google")
        val a = cfg("""{"provider":"azure","key":"K2","region":"eastus","voice":"vi-VN-HoaiMyNeural","lang":"vi-VN"}""")
        check(a != null && a.region == "eastus" && a.voice == "vi-VN-HoaiMyNeural", "azure")
    }
    test("fromJson từ chối: thiếu khóa/giọng, nhà cung cấp lạ, null") {
        check(cfg("""{"provider":"google","voice":"v"}""") == null, "thiếu khóa")
        check(cfg("""{"provider":"google","key":"k"}""") == null, "thiếu giọng")
        check(cfg("""{"provider":"off","key":"k","voice":"v"}""") == null, "nhà cung cấp tắt")
        check(OnlineTts.fromJson(null) == null, "null")
    }
    test("fromJson chặn vùng, tên giọng, ngôn ngữ có ký tự nguy hiểm (chèn vào tên miền/SSML)") {
        check(cfg("""{"provider":"azure","key":"k","region":"evil.com/x","voice":"v"}""") == null, "vùng có dấu chấm")
        check(cfg("""{"provider":"azure","key":"k","voice":"x'><break/>"}""") == null, "giọng có ký tự SSML")
        check(cfg("""{"provider":"azure","key":"k","voice":"vi-VN-HoaiMyNeural","lang":"vi'-VN"}""") == null, "ngôn ngữ lạ")
    }

    println("== bộ nhớ đệm âm thanh giọng online ==")
    fun cfgOf(voice: String = "vi-VN-Chirp3-HD-Kore", lang: String = "vi-VN") =
        OnlineTts.fromJson(org.json.JSONObject("""{"provider":"google","key":"k","voice":"$voice","lang":"$lang"}"""))!!
    fun fakeWav(n: Int = 2000): ByteArray = ByteArray(n).also { "RIFF".toByteArray().copyInto(it); "WAVE".toByteArray().copyInto(it, 8) }
    fun tmpDir(): java.io.File = java.io.File(System.getProperty("java.io.tmpdir"), "otts_" + System.nanoTime()).apply { mkdirs() }
    test("khóa: gộp khoảng trắng thừa; khác văn bản, giọng, ngôn ngữ thì khác khóa") {
        val c = cfgOf()
        check(OnlineTts.normalizeText("  Xin   chào \n bạn.\t") == "Xin chào bạn.", "chuẩn hóa")
        val k = OnlineTts.cacheKey(c, "Xin chào bạn.")
        check(k.length == 64 && k == OnlineTts.cacheKey(c, "Xin chào bạn."), "SHA-256 ổn định")
        check(k != OnlineTts.cacheKey(c, "Xin chào bạn"), "khác văn bản")
        check(k != OnlineTts.cacheKey(cfgOf(voice = "vi-VN-Wavenet-A"), "Xin chào bạn."), "khác giọng")
        check(k != OnlineTts.cacheKey(cfgOf(lang = "en-US"), "Xin chào bạn."), "khác ngôn ngữ")
    }
    test("lần đầu gọi API, lần sau (thừa khoảng trắng) dùng lại tệp, khác văn bản/giọng thì gọi lại") {
        val dir = tmpDir(); OnlineTts.cacheDir = dir
        var calls = 0; var billed = 0
        OnlineTts.fetchOverride = { _, _ -> calls++; fakeWav() }
        OnlineTts.usageListener = { n -> billed += n }
        val c = cfgOf(); val o1 = java.io.File(dir, "o1.out"); val o2 = java.io.File(dir, "o2.out")
        OnlineTts.synthesizeToWav(c, "Xin  chào\n bạn.", o1)
        check(calls == 1 && o1.length() == 2000L, "lần 1 gọi API")
        OnlineTts.synthesizeToWav(c, " Xin chào bạn. ", o2)
        check(calls == 1 && o2.length() == 2000L, "lần 2 dùng lại, không gọi API")
        check(billed == "Xin chào bạn.".length, "chỉ tính ký tự của lần gọi thật")
        OnlineTts.synthesizeToWav(c, "Xin chào bạn!", o2); check(calls == 2, "khác văn bản phải gọi lại")
        OnlineTts.synthesizeToWav(cfgOf(voice = "vi-VN-Wavenet-A"), "Xin chào bạn.", o2); check(calls == 3, "khác giọng phải gọi lại")
        val (bytes, files) = OnlineTts.cacheInfo(); check(files == 3 && bytes == 6000L, "đếm bộ nhớ đệm")
        OnlineTts.fetchOverride = null; OnlineTts.usageListener = null
    }
    test("tệp đệm hỏng bị bỏ và tạo lại") {
        val dir = tmpDir(); OnlineTts.cacheDir = dir
        var calls = 0
        OnlineTts.fetchOverride = { _, _ -> calls++; fakeWav() }
        val c = cfgOf(); val out = java.io.File(dir, "o.out")
        OnlineTts.synthesizeToWav(c, "Đoạn một.", out)
        java.io.File(dir, OnlineTts.cacheKey(c, "Đoạn một.") + ".wav").writeBytes(ByteArray(10))
        OnlineTts.synthesizeToWav(c, "Đoạn một.", out)
        check(calls == 2 && out.length() == 2000L, "tệp hỏng phải tạo lại")
        OnlineTts.fetchOverride = null
    }
    test("vượt giới hạn: dọn tệp cũ nhất trước, giữ tệp mới dùng; cacheClear xóa hết") {
        val dir = tmpDir(); OnlineTts.cacheDir = dir
        val c = cfgOf()
        val names = listOf("a", "b", "c").map { OnlineTts.cacheKey(c, it) }
        names.forEachIndexed { i, k -> OnlineTts.cachePut(k, fakeWav(400_000), 100L * 1024 * 1024); java.io.File(dir, "$k.wav").setLastModified(1_000_000L + i * 1000L) }
        OnlineTts.cacheTrim(900_000L)
        check(!java.io.File(dir, names[0] + ".wav").exists(), "tệp cũ nhất bị xóa")
        check(java.io.File(dir, names[1] + ".wav").exists() && java.io.File(dir, names[2] + ".wav").exists(), "tệp mới được giữ")
        OnlineTts.cacheClear(); check(OnlineTts.cacheInfo().second == 0, "xóa sạch")
    }

    println("== SecureStore (AES-GCM) ==")
    fun aes(): javax.crypto.SecretKey = javax.crypto.KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()
    test("mã hóa rồi giải mã đúng; mỗi lần mã hóa ra chuỗi khác nhau (IV ngẫu nhiên)") {
        val k = aes()
        val a = SecureStore.encrypt(k, "AIzaSy-khoa-bi-mat"); val b = SecureStore.encrypt(k, "AIzaSy-khoa-bi-mat")
        check(SecureStore.decrypt(k, a) == "AIzaSy-khoa-bi-mat" && a != b, "round-trip và IV khác nhau")
        check(!a.contains("AIzaSy"), "bản mã không chứa chữ gốc")
    }
    test("dữ liệu bị sửa, sai khóa hoặc rỗng thì giải mã trả null") {
        val k = aes(); val enc = SecureStore.encrypt(k, "bí mật")
        val bytes = java.util.Base64.getDecoder().decode(enc); bytes[bytes.size - 1] = (bytes[bytes.size - 1].toInt() xor 1).toByte()
        check(SecureStore.decrypt(k, java.util.Base64.getEncoder().encodeToString(bytes)) == null, "bị sửa")
        check(SecureStore.decrypt(aes(), enc) == null, "sai khóa")
        check(SecureStore.decrypt(k, "") == null && SecureStore.decrypt(k, "không-phải-base64!") == null, "rác")
    }
    test("tên khóa lưu chỉ gồm chữ thường, số, gạch dưới") {
        check(SecureStore.validName("key_google") && !SecureStore.validName("../x") && !SecureStore.validName("") && !SecureStore.validName(null), "validName")
    }

    println()
    println("Kết quả: $passed đạt, $failed hỏng")
    exitProcess(if (failed > 0) 1 else 0)
}
