package com.docdoc.app

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.security.KeyStore
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

// Mã hóa bí mật (khóa API) bằng AES-256-GCM với khóa nằm trong Android Keystore: khóa mã hóa không rời khỏi
// phần cứng/hệ thống, nên chép bộ nhớ của app ra ngoài cũng không đọc được khóa API.
// encrypt/decrypt nhận SecretKey từ ngoài để kiểm thử được trên JVM thường.
object SecureStore {
    private const val ALIAS = "docvanban_secure_v1"
    private const val TRANSFORM = "AES/GCM/NoPadding"
    private const val IV_BYTES = 12
    private val NAME = Regex("^[a-z0-9_]{1,40}$")

    fun validName(name: String?): Boolean = name != null && NAME.matches(name)

    fun encrypt(key: SecretKey, plain: String): String {
        val c = Cipher.getInstance(TRANSFORM)
        c.init(Cipher.ENCRYPT_MODE, key)
        val ct = c.doFinal(plain.toByteArray(Charsets.UTF_8))
        return Base64.getEncoder().encodeToString(c.iv + ct) // iv ngẫu nhiên mỗi lần, ghép trước bản mã
    }

    /** Trả null nếu dữ liệu hỏng, bị sửa (GCM phát hiện) hoặc sai khóa. */
    fun decrypt(key: SecretKey, data: String): String? = try {
        val raw = Base64.getDecoder().decode(data)
        if (raw.size <= IV_BYTES + 16) null else {
            val c = Cipher.getInstance(TRANSFORM)
            c.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, raw, 0, IV_BYTES))
            String(c.doFinal(raw, IV_BYTES, raw.size - IV_BYTES), Charsets.UTF_8)
        }
    } catch (_: Exception) { null }

    /** Khóa AES trong Android Keystore (tạo lần đầu, các lần sau lấy lại). */
    fun androidKey(): SecretKey {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (ks.getKey(ALIAS, null) as? SecretKey)?.let { return it }
        val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        gen.init(
            KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build()
        )
        return gen.generateKey()
    }
}
