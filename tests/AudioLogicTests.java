package com.docdoc.app;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.util.Random;

// ============================================================================
// AudioLogicTests.java
//
// Kiểm thử phần LOGIC ÂM THANH THUẦN JAVA (không phụ thuộc Android):
//   - WavPcmConverter: đổi tần số lấy mẫu / số kênh PCM 16-bit
//   - SoftwareSpeed:   đọc/ghi WAV, đo thời lượng có tiếng, đổi tốc độ WSOLA
//
// Không dùng JUnit để chạy được ở mọi nơi chỉ với JDK:
//   javac -d build/test native-plugin/WavPcmConverter.java native-plugin/SoftwareSpeed.java tests/AudioLogicTests.java
//   java  -cp build/test com.docdoc.app.AudioLogicTests
// Thoát với mã 1 nếu có test hỏng (để CI báo đỏ).
// ============================================================================
public final class AudioLogicTests {

    private static int passed = 0;
    private static int failed = 0;

    private interface Body {
        void run() throws Exception;
    }

    // ---- Đo độ đều nhịp: tín hiệu giống tiếng nói (âm tiết lặp mỗi periodMs) -> khoảng cách giữa các đỉnh ----
    private static short[] syllables(int rate, double seconds, double periodMs) {
        int n = (int) (seconds * rate);
        short[] s = new short[n];
        double start = 0.05;
        while (start < seconds - 0.2) {
            double len = periodMs / 1000.0 * 0.65;
            int from = (int) (start * rate);
            int to = Math.min(n, (int) ((start + len) * rate));
            for (int i = from; i < to; i++) {
                double x = (i / (double) rate - start) / len;
                double env = Math.sin(Math.PI * x);
                s[i] = (short) (9000 * env * env * Math.sin(2 * Math.PI * 150 * i / rate)
                        + 3000 * env * Math.sin(2 * Math.PI * 1200 * i / rate));
            }
            start += periodMs / 1000.0;
        }
        return s;
    }

    // Đo theo ĐIỂM BẮT ĐẦU từng âm tiết (không đo theo đỉnh: khi làm chậm, đường bao âm lượng có thể gợn
    // thành 2 đỉnh trong cùng một âm tiết, làm phép đo đỉnh báo lệch dù nhịp thật vẫn đều).
    private static java.util.List<Double> peakGapsSeconds(short[] s, int rate) {
        int win = rate / 200;
        java.util.List<Double> e = new java.util.ArrayList<>();
        double max = 0;
        for (int i = 0; i + win < s.length; i += win) {
            double a = 0;
            for (int j = 0; j < win; j++) {
                a += (double) s[i + j] * s[i + j];
            }
            double v = Math.sqrt(a / win);
            e.add(v);
            max = Math.max(max, v);
        }
        java.util.List<Integer> onsets = new java.util.ArrayList<>();
        boolean quiet = true;
        for (int i = 0; i < e.size(); i++) {
            if (quiet && e.get(i) > max * 0.15) {
                onsets.add(i);
                quiet = false;
            } else if (!quiet && e.get(i) < max * 0.03 && i - onsets.get(onsets.size() - 1) > 3) {
                quiet = true;
            }
        }
        java.util.List<Double> gaps = new java.util.ArrayList<>();
        for (int i = 1; i < onsets.size(); i++) {
            gaps.add((onsets.get(i) - onsets.get(i - 1)) * 0.005);
        }
        return gaps;
    }

    private static void test(String name, Body body) {
        try {
            body.run();
            passed++;
            System.out.println("  OK   " + name);
        } catch (Throwable t) {
            failed++;
            System.out.println("  FAIL " + name + "  ->  " + t);
            StackTraceElement[] st = t.getStackTrace();
            for (int i = 0; i < Math.min(4, st.length); i++) {
                System.out.println("         at " + st[i]);
            }
        }
    }

    private static void check(boolean cond, String msg) {
        if (!cond) {
            throw new AssertionError(msg);
        }
    }

    private static void eq(long expected, long actual, String msg) {
        if (expected != actual) {
            throw new AssertionError(msg + " (mong đợi " + expected + ", thực tế " + actual + ")");
        }
    }

    private static void near(double expected, double actual, double tol, String msg) {
        if (Math.abs(expected - actual) > tol) {
            throw new AssertionError(msg + " (mong đợi " + expected + " ± " + tol + ", thực tế " + actual + ")");
        }
    }

    // ---------------------------------------------------------------- tiện ích tạo dữ liệu

    private static short[] sine(int rate, int channels, double seconds, double freq, double amp) {
        int frames = (int) Math.round(rate * seconds);
        short[] s = new short[frames * channels];
        for (int i = 0; i < frames; i++) {
            short v = (short) Math.round(amp * Math.sin(2.0 * Math.PI * freq * i / rate));
            for (int c = 0; c < channels; c++) {
                s[i * channels + c] = v;
            }
        }
        return s;
    }

    private static byte[] toBytes(short[] s) {
        byte[] b = new byte[s.length * 2];
        for (int i = 0; i < s.length; i++) {
            b[2 * i] = (byte) (s[i] & 0xFF);
            b[2 * i + 1] = (byte) ((s[i] >> 8) & 0xFF);
        }
        return b;
    }

    private static short[] fromBytes(byte[] b) {
        short[] s = new short[b.length / 2];
        for (int i = 0; i < s.length; i++) {
            s[i] = (short) ((b[2 * i] & 0xFF) | (b[2 * i + 1] << 8));
        }
        return s;
    }

    // Độ lớn thành phần tần số `freq` (Goertzel) của kênh đầu.
    private static double goertzel(short[] s, int channels, int rate, double freq) {
        int n = s.length / channels;
        double w = 2.0 * Math.PI * freq / rate;
        double coeff = 2.0 * Math.cos(w);
        double s1 = 0;
        double s2 = 0;
        for (int i = 0; i < n; i++) {
            double s0 = s[i * channels] + coeff * s1 - s2;
            s2 = s1;
            s1 = s0;
        }
        double power = s1 * s1 + s2 * s2 - coeff * s1 * s2;
        return Math.sqrt(Math.max(0, power)) / n;
    }

    private static double rms(short[] s) {
        double acc = 0;
        for (short v : s) {
            acc += (double) v * v;
        }
        return Math.sqrt(acc / Math.max(1, s.length));
    }

    private static void le16(ByteArrayOutputStream o, int v) {
        o.write(v & 0xFF);
        o.write((v >> 8) & 0xFF);
    }

    private static void le32(ByteArrayOutputStream o, long v) {
        o.write((int) (v & 0xFF));
        o.write((int) ((v >> 8) & 0xFF));
        o.write((int) ((v >> 16) & 0xFF));
        o.write((int) ((v >> 24) & 0xFF));
    }

    private static void tag(ByteArrayOutputStream o, String t) {
        for (int i = 0; i < 4; i++) {
            o.write(t.charAt(i));
        }
    }

    // WAV PCM16 chuẩn với tuỳ chọn: extensible / chunk lẻ trước data / header streaming
    private static byte[] wav(short[] samples, int channels, int rate, boolean extensible, boolean oddChunk,
                              boolean streamingSize, int formatTag, int bits) {
        byte[] data = toBytes(samples);
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        tag(o, "RIFF");
        le32(o, 0); // sửa ở cuối
        tag(o, "WAVE");
        tag(o, "fmt ");
        if (extensible) {
            le32(o, 40);
            le16(o, 0xFFFE);
        } else {
            le32(o, 16);
            le16(o, formatTag);
        }
        le16(o, channels);
        le32(o, rate);
        le32(o, (long) rate * channels * bits / 8);
        le16(o, channels * bits / 8);
        le16(o, bits);
        if (extensible) {
            le16(o, 22);
            le16(o, bits);
            le32(o, 3);
            le16(o, formatTag); // SubFormat GUID: 2 byte đầu là mã định dạng thật
            for (int i = 0; i < 14; i++) {
                o.write(i == 0 ? 0 : (i == 2 ? 0x10 : 0));
            }
        }
        if (oddChunk) {
            tag(o, "LIST");
            le32(o, 3);
            o.write(1);
            o.write(2);
            o.write(3);
            o.write(0); // đệm chẵn byte
        }
        tag(o, "data");
        le32(o, streamingSize ? 0xFFFFFFFFL : data.length);
        o.write(data, 0, data.length);
        byte[] out = o.toByteArray();
        long riffSize = out.length - 8L;
        out[4] = (byte) (riffSize & 0xFF);
        out[5] = (byte) ((riffSize >> 8) & 0xFF);
        out[6] = (byte) ((riffSize >> 16) & 0xFF);
        out[7] = (byte) ((riffSize >> 24) & 0xFF);
        return out;
    }

    private static byte[] wavPcm(short[] s, int ch, int rate) {
        return wav(s, ch, rate, false, false, false, 1, 16);
    }

    // ---------------------------------------------------------------- WavPcmConverter

    private static void converterTests() {
        test("WavPcmConverter.outputFrames: cùng tần số giữ nguyên, khác tần số làm tròn xuống, đầu vào xấu -> 0", () -> {
            eq(24000, WavPcmConverter.outputFrames(24000, 24000, 24000), "cùng tần số");
            eq(24000, WavPcmConverter.outputFrames(22050, 22050, 24000), "22050->24000");
            eq(11025, WavPcmConverter.outputFrames(22050, 22050, 11025), "22050->11025");
            eq(0, WavPcmConverter.outputFrames(0, 22050, 24000), "0 khung");
            eq(0, WavPcmConverter.outputFrames(100, 0, 24000), "srcRate 0");
            eq(0, WavPcmConverter.outputFrames(100, 22050, -1), "dstRate âm");
        });

        test("WavPcmConverter: mono->mono cùng tần số là phép đồng nhất", () -> {
            short[] in = sine(16000, 1, 0.2, 440, 12000);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            WavPcmConverter.convertPcm16(toBytes(in), in.length, 1, 16000, 1, 16000, out);
            check(java.util.Arrays.equals(toBytes(in), out.toByteArray()), "dữ liệu phải y hệt");
        });

        test("WavPcmConverter: số byte ghi ra luôn đúng outputFrames*kênh*2 (mọi tổ hợp)", () -> {
            int[] rates = {8000, 11025, 16000, 22050, 24000, 44100, 48000};
            int[] frameCounts = {1, 2, 3, 7, 100, 4095, 4096, 4097, 9999};
            for (int sr : rates) {
                for (int dr : rates) {
                    for (int sc = 1; sc <= 2; sc++) {
                        for (int dc = 1; dc <= 2; dc++) {
                            for (int n : frameCounts) {
                                short[] in = new short[n * sc];
                                for (int i = 0; i < in.length; i++) {
                                    in[i] = (short) (i * 37 - 1000);
                                }
                                ByteArrayOutputStream out = new ByteArrayOutputStream();
                                WavPcmConverter.convertPcm16(toBytes(in), n, sc, sr, dc, dr, out);
                                long expect = WavPcmConverter.outputFrames(n, sr, dr) * dc * 2L;
                                eq(expect, out.size(), "độ dài sr=" + sr + " dr=" + dr + " sc=" + sc + " dc=" + dc + " n=" + n);
                            }
                        }
                    }
                }
            }
        });

        test("WavPcmConverter: mono->stereo nhân đôi, stereo->mono lấy trung bình", () -> {
            short[] mono = {1000, -2000, 3000, -4000};
            ByteArrayOutputStream o1 = new ByteArrayOutputStream();
            WavPcmConverter.convertPcm16(toBytes(mono), 4, 1, 8000, 2, 8000, o1);
            short[] st = fromBytes(o1.toByteArray());
            eq(8, st.length, "độ dài stereo");
            for (int i = 0; i < 4; i++) {
                eq(mono[i], st[2 * i], "kênh trái " + i);
                eq(mono[i], st[2 * i + 1], "kênh phải " + i);
            }
            short[] stereo = {1000, 3000, -2000, -4000};
            ByteArrayOutputStream o2 = new ByteArrayOutputStream();
            WavPcmConverter.convertPcm16(toBytes(stereo), 2, 2, 8000, 1, 8000, o2);
            short[] mn = fromBytes(o2.toByteArray());
            eq(2, mn.length, "độ dài mono");
            eq(2000, mn[0], "trung bình 1");
            eq(-3000, mn[1], "trung bình 2");
        });

        test("WavPcmConverter: nâng tần số x2 giữ nguyên cao độ của tín hiệu sin", () -> {
            short[] in = sine(8000, 1, 1.0, 300, 10000);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            WavPcmConverter.convertPcm16(toBytes(in), in.length, 1, 8000, 1, 16000, out);
            short[] res = fromBytes(out.toByteArray());
            eq(16000, res.length, "độ dài");
            double at300 = goertzel(res, 1, 16000, 300);
            double at600 = goertzel(res, 1, 16000, 600);
            check(at300 > 3000, "phải còn thành phần 300 Hz (" + at300 + ")");
            check(at600 < at300 / 20, "không được đổi cao độ lên 600 Hz (" + at600 + ")");
        });

        test("WavPcmConverter: đầu vào sai -> IOException rõ ràng", () -> {
            byte[] b = new byte[100];
            expectIo(() -> WavPcmConverter.convertPcm16(b, 10, 3, 8000, 1, 8000, new ByteArrayOutputStream()), "kênh nguồn = 3");
            expectIo(() -> WavPcmConverter.convertPcm16(b, 10, 1, 8000, 0, 8000, new ByteArrayOutputStream()), "kênh đích = 0");
            expectIo(() -> WavPcmConverter.convertPcm16(b, 10, 1, 0, 1, 8000, new ByteArrayOutputStream()), "srcRate = 0");
            expectIo(() -> WavPcmConverter.convertPcm16(b, 10, 1, 8000, 1, -5, new ByteArrayOutputStream()), "dstRate âm");
            expectIo(() -> WavPcmConverter.convertPcm16(b, 1000, 1, 8000, 1, 16000, new ByteArrayOutputStream()), "dữ liệu thiếu");
        });

        test("WavPcmConverter: 0 khung -> không ghi gì, không lỗi", () -> {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            WavPcmConverter.convertPcm16(new byte[0], 0, 1, 8000, 1, 16000, out);
            eq(0, out.size(), "không ghi byte nào");
        });
    }

    private interface IoBody {
        void run() throws IOException;
    }

    private static void expectIo(IoBody b, String what) {
        try {
            b.run();
        } catch (IOException expected) {
            return;
        }
        throw new AssertionError("phải ném IOException: " + what);
    }

    // ---------------------------------------------------------------- SoftwareSpeed: WAV

    private static void wavTests() {
        test("SoftwareSpeed.parsePcm16: WAV PCM16 mono chuẩn", () -> {
            short[] s = sine(22050, 1, 0.1, 440, 9000);
            SoftwareSpeed.Pcm p = SoftwareSpeed.parsePcm16(wavPcm(s, 1, 22050));
            check(p != null, "phải đọc được");
            eq(22050, p.sampleRate, "tần số");
            eq(1, p.channels, "kênh");
            check(java.util.Arrays.equals(s, p.samples), "mẫu phải y hệt");
        });

        test("SoftwareSpeed.parsePcm16: stereo + WAVE_FORMAT_EXTENSIBLE + chunk LIST lẻ byte trước data", () -> {
            short[] s = sine(24000, 2, 0.05, 300, 8000);
            SoftwareSpeed.Pcm p = SoftwareSpeed.parsePcm16(wav(s, 2, 24000, true, true, false, 1, 16));
            check(p != null, "phải đọc được extensible");
            eq(2, p.channels, "kênh");
            eq(24000, p.sampleRate, "tần số");
            check(java.util.Arrays.equals(s, p.samples), "mẫu phải y hệt");
        });

        test("SoftwareSpeed.parsePcm16: header streaming (size = 0xFFFFFFFF) lấy phần còn lại của file", () -> {
            short[] s = sine(16000, 1, 0.05, 500, 8000);
            SoftwareSpeed.Pcm p = SoftwareSpeed.parsePcm16(wav(s, 1, 16000, false, false, true, 1, 16));
            check(p != null, "phải đọc được");
            check(java.util.Arrays.equals(s, p.samples), "mẫu phải y hệt");
        });

        test("SoftwareSpeed.parsePcm16: từ chối định dạng không hỗ trợ (8-bit, số thực, 3 kênh, rác)", () -> {
            byte[] eight = wav(new short[40], 1, 16000, false, false, false, 1, 8);
            check(SoftwareSpeed.parsePcm16(eight) == null, "8-bit phải trả null");
            byte[] flt = wav(new short[40], 1, 16000, false, false, false, 3, 16);
            check(SoftwareSpeed.parsePcm16(flt) == null, "mã định dạng 3 (float) phải trả null");
            byte[] three = wav(new short[60], 3, 16000, false, false, false, 1, 16);
            check(SoftwareSpeed.parsePcm16(three) == null, "3 kênh phải trả null");
            check(SoftwareSpeed.parsePcm16(new byte[5]) == null, "quá ngắn phải trả null");
            check(SoftwareSpeed.parsePcm16("RIFFxxxxWAVEjunkjunkjunk".getBytes()) == null, "rác phải trả null");
        });

        test("SoftwareSpeed.parsePcm16: file bị cụt (data khai báo lớn hơn thực tế) vẫn đọc phần có", () -> {
            short[] s = sine(16000, 1, 0.1, 500, 8000);
            byte[] full = wavPcm(s, 1, 16000);
            byte[] cut = java.util.Arrays.copyOf(full, full.length - 400);
            SoftwareSpeed.Pcm p = SoftwareSpeed.parsePcm16(cut);
            check(p != null, "phải đọc được phần còn lại");
            eq(s.length - 200, p.samples.length, "số mẫu còn lại");
        });

        test("SoftwareSpeed.writePcm16 -> readPcm16: khứ hồi qua file thật", () -> {
            File f = File.createTempFile("tts-test", ".wav");
            try {
                short[] s = sine(22050, 2, 0.2, 700, 15000);
                SoftwareSpeed.writePcm16(f, s, 2, 22050);
                eq(44 + s.length * 2L, f.length(), "kích thước file");
                SoftwareSpeed.Pcm p = SoftwareSpeed.readPcm16(f);
                check(p != null, "đọc lại được");
                eq(22050, p.sampleRate, "tần số");
                eq(2, p.channels, "kênh");
                check(java.util.Arrays.equals(s, p.samples), "mẫu phải y hệt");
            } finally {
                f.delete();
            }
        });

        test("SoftwareSpeed.activeSeconds: im lặng = 0; bỏ khoảng lặng đầu/cuối", () -> {
            eq(0, (long) SoftwareSpeed.activeSeconds(new short[16000], 1, 16000), "toàn im lặng");
            short[] tone = sine(16000, 1, 1.0, 440, 10000);
            short[] padded = new short[16000 * 3];
            System.arraycopy(tone, 0, padded, 16000, tone.length); // 1 s lặng, 1 s tiếng, 1 s lặng
            near(1.0, SoftwareSpeed.activeSeconds(padded, 1, 16000), 0.03, "thời lượng có tiếng");
            short[] quiet = new short[16000];
            java.util.Arrays.fill(quiet, (short) 50);
            eq(0, (long) SoftwareSpeed.activeSeconds(quiet, 1, 16000), "tiếng quá nhỏ coi như lặng");
        });

        test("SoftwareSpeed.stretchFileInPlace: định dạng lạ -> false và KHÔNG đụng tới file", () -> {
            File f = File.createTempFile("tts-test", ".wav");
            try {
                byte[] flt = wav(new short[400], 1, 16000, false, false, false, 3, 16);
                Files.write(f.toPath(), flt);
                boolean r = SoftwareSpeed.stretchFileInPlace(f, 1.5);
                check(!r, "phải trả false");
                check(java.util.Arrays.equals(flt, Files.readAllBytes(f.toPath())), "file phải còn nguyên");
            } finally {
                f.delete();
            }
        });

        test("SoftwareSpeed.stretchFileInPlace: định dạng hợp lệ -> file mới ngắn hơn đúng tỉ lệ, không để lại file .tmp", () -> {
            File f = File.createTempFile("tts-test", ".wav");
            try {
                short[] s = sine(22050, 1, 1.0, 220, 12000);
                SoftwareSpeed.writePcm16(f, s, 1, 22050);
                check(SoftwareSpeed.stretchFileInPlace(f, 2.0), "phải trả true");
                SoftwareSpeed.Pcm p = SoftwareSpeed.readPcm16(f);
                check(p != null, "đọc lại được");
                near(s.length / 2.0, p.samples.length, 2, "độ dài sau khi tăng tốc x2");
                check(!new File(f.getParentFile(), f.getName() + ".speed.tmp").exists(), "không được còn file tạm");
            } finally {
                f.delete();
            }
        });
    }

    // ---------------------------------------------------------------- SoftwareSpeed: WSOLA

    private static void stretchTests() {
        test("stretchPcm16: tốc độ 1.0 / NaN / Infinity trả về bản sao y hệt", () -> {
            short[] s = sine(22050, 1, 0.5, 300, 9000);
            check(java.util.Arrays.equals(s, SoftwareSpeed.stretchPcm16(s, 1, 22050, 1.0)), "1.0");
            check(java.util.Arrays.equals(s, SoftwareSpeed.stretchPcm16(s, 1, 22050, 1.002)), "1.002 (< 0.5%)");
            check(java.util.Arrays.equals(s, SoftwareSpeed.stretchPcm16(s, 1, 22050, Double.NaN)), "NaN");
            check(java.util.Arrays.equals(s, SoftwareSpeed.stretchPcm16(s, 1, 22050, Double.POSITIVE_INFINITY)), "Inf");
            check(SoftwareSpeed.stretchPcm16(s, 1, 22050, 1.0) != s, "phải là bản sao, không phải cùng mảng");
        });

        test("stretchPcm16: đầu vào null / rỗng không ném lỗi", () -> {
            eq(0, SoftwareSpeed.stretchPcm16(null, 1, 22050, 1.5).length, "null");
            eq(0, SoftwareSpeed.stretchPcm16(new short[0], 1, 22050, 1.5).length, "rỗng");
        });

        test("stretchPcm16: độ dài ~ frames/speed và GIỮ NGUYÊN cao độ (không phải resample)", () -> {
            int rate = 22050;
            double freq = 200;
            short[] s = sine(rate, 1, 2.0, freq, 12000);
            double[] speeds = {0.5, 0.75, 1.25, 1.5, 2.0};
            for (double sp : speeds) {
                short[] r = SoftwareSpeed.stretchPcm16(s, 1, rate, sp);
                near(s.length / sp, r.length, 2, "độ dài ở " + sp + "x");
                double atF = goertzel(r, 1, rate, freq);
                double atShifted = goertzel(r, 1, rate, freq * sp); // nếu bị đổi cao độ, năng lượng sẽ nằm ở đây
                check(atF > 2500, "còn thành phần " + freq + " Hz ở " + sp + "x (" + atF + ")");
                check(atShifted < atF / 8, "không được đổi cao độ ở " + sp + "x (" + atShifted + " vs " + atF + ")");
            }
        });

        test("stretchPcm16: biên độ (RMS) được bảo toàn trong ±25% và không NaN/tràn", () -> {
            int rate = 24000;
            short[] s = sine(rate, 1, 1.5, 250, 14000);
            double base = rms(s);
            for (double sp : new double[]{0.5, 1.5, 2.0}) {
                short[] r = SoftwareSpeed.stretchPcm16(s, 1, rate, sp);
                double ratio = rms(r) / base;
                check(ratio > 0.75 && ratio < 1.25, "RMS lệch ở " + sp + "x: " + ratio);
            }
        });

        test("stretchPcm16: stereo giữ đúng số kênh và độ dài chẵn khung", () -> {
            short[] s = sine(24000, 2, 1.0, 300, 10000);
            short[] r = SoftwareSpeed.stretchPcm16(s, 2, 24000, 1.5);
            eq(0, r.length % 2, "số mẫu phải chẵn");
            near(24000 / 1.5, r.length / 2.0, 2, "số khung");
        });

        test("stretchPcm16: tín hiệu ngắn (< 90 ms) dùng nội suy, độ dài đúng", () -> {
            short[] s = sine(22050, 1, 0.05, 300, 9000);
            short[] r = SoftwareSpeed.stretchPcm16(s, 1, 22050, 2.0);
            near(s.length / 2.0, r.length, 1, "độ dài đoạn ngắn");
            short[] one = new short[]{1234};
            short[] r1 = SoftwareSpeed.stretchPcm16(one, 1, 22050, 2.0);
            check(r1.length >= 1, "1 mẫu vẫn ra ít nhất 1 mẫu");
        });

        test("stretchPcm16: tốc độ ngoài khoảng được kẹp vào [0.25, 4.0]", () -> {
            short[] s = sine(16000, 1, 2.0, 200, 9000);
            short[] fast = SoftwareSpeed.stretchPcm16(s, 1, 16000, 100.0);
            near(s.length / 4.0, fast.length, 2, "kẹp trên = 4x");
            short[] slow = SoftwareSpeed.stretchPcm16(s, 1, 16000, 0.001);
            near(s.length / 0.25, slow.length, 2, "kẹp dưới = 0.25x");
        });

        test("stretchPcm16: nhịp ĐỀU sau khi đổi tốc độ (không lúc nhanh lúc chậm) ở mọi mức 0.5x-2.0x", () -> {
            int[] rates = {16000, 22050, 24000};
            double[] speeds = {0.5, 0.75, 1.25, 1.5, 1.75, 2.0};
            double[] seconds = {1.5, 4.0, 12.0};
            double period = 220;
            for (int rate : rates) {
                for (double speed : speeds) {
                    for (double sec : seconds) {
                        short[] out = SoftwareSpeed.stretchPcm16(syllables(rate, sec, period), 1, rate, speed);
                        java.util.List<Double> g = peakGapsSeconds(out, rate);
                        check(g.size() >= 2, "quá ít nhịp để đo: " + rate + "Hz x" + speed + " " + sec + "s");
                        double mean = 0;
                        for (double x : g) mean += x;
                        mean /= g.size();
                        double var = 0;
                        for (double x : g) var += (x - mean) * (x - mean);
                        double spread = Math.sqrt(var / g.size()) / mean;
                        double expected = period / 1000.0 / speed;
                        double bias = Math.abs(mean - expected) / expected;
                        check(spread < 0.05, String.format("nhịp không đều (%.1f%%) ở %dHz x%.2f %.1fs", spread * 100, rate, speed, sec));
                        check(bias < 0.03, String.format("tốc độ trung bình lệch %.1f%% ở %dHz x%.2f %.1fs", bias * 100, rate, speed, sec));
                    }
                }
            }
        });

        test("stretchPcm16: lặng hoàn toàn -> vẫn lặng hoàn toàn (không sinh tạp âm)", () -> {
            short[] s = new short[22050];
            short[] r = SoftwareSpeed.stretchPcm16(s, 1, 22050, 1.5);
            for (short v : r) {
                if (v != 0) {
                    throw new AssertionError("xuất hiện mẫu khác 0 trong tín hiệu lặng");
                }
            }
        });

        test("stretchPcm16: FUZZ 3000 tổ hợp (tần số/kênh/độ dài/tốc độ) không tràn mảng, độ dài đúng", () -> {
            Random rnd = new Random(20261128L);
            int[] rates = {8000, 11025, 16000, 22050, 24000, 44100, 48000};
            double[] speeds = {0.25, 0.3, 0.5, 0.75, 0.9, 1.1, 1.25, 1.5, 2.0, 3.0, 4.0};
            for (int iter = 0; iter < 3000; iter++) {
                int rate = rates[rnd.nextInt(rates.length)];
                int ch = 1 + rnd.nextInt(2);
                int frames = 1 + rnd.nextInt(rate / 4 + (iter % 7 == 0 ? rate * 2 : 0));
                double sp = speeds[rnd.nextInt(speeds.length)];
                short[] s = new short[frames * ch];
                for (int i = 0; i < s.length; i++) {
                    s[i] = (short) (rnd.nextInt(65536) - 32768); // nhiễu trắng toàn dải, kiểm tra cả kẹp biên
                }
                short[] r;
                try {
                    r = SoftwareSpeed.stretchPcm16(s, ch, rate, sp);
                } catch (RuntimeException e) {
                    throw new AssertionError("ném " + e + " với rate=" + rate + " ch=" + ch + " frames=" + frames + " speed=" + sp, e);
                }
                int expected = Math.max(1, (int) Math.round(frames / sp));
                eq(expected * (long) ch, r.length, "độ dài rate=" + rate + " ch=" + ch + " frames=" + frames + " speed=" + sp);
            }
        });
    }

    public static void main(String[] args) {
        System.out.println("== WavPcmConverter ==");
        converterTests();
        System.out.println("== SoftwareSpeed: WAV ==");
        wavTests();
        System.out.println("== SoftwareSpeed: WSOLA ==");
        stretchTests();
        System.out.println();
        System.out.println("Kết quả: " + passed + " đạt, " + failed + " hỏng");
        if (failed > 0) {
            System.exit(1);
        }
    }
}
