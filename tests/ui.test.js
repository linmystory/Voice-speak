'use strict';
// ============================================================================
// ui.test.js — kiểm thử GIAO DIỆN bằng jsdom.
//
// Nạp nguyên văn www/index.html (chạy cả script của trang), giả lập:
//   - window.Capacitor + plugin native TtsFileSaver (khi mô phỏng chạy trong APK)
//   - window.speechSynthesis (Web Speech API)
// rồi mô phỏng thao tác người dùng và kiểm tra kết quả trên DOM / lời gọi plugin.
//
// Chạy:  npm run test:ui     (hoặc: node tests/ui.test.js)
// Thoát với mã 1 nếu có test hỏng.
// ============================================================================

const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');

// INDEX_HTML cho phép chạy cùng bộ test trên một bản index.html khác (ví dụ bản cũ để kiểm tra test có bắt được lỗi).
const HTML = fs.readFileSync(process.env.INDEX_HTML || path.join(__dirname, '..', 'www', 'index.html'), 'utf8');

let passed = 0;
let failed = 0;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function until(fn, what, timeout = 5000) {
  const start = Date.now();
  for (;;) {
    let v;
    try {
      v = fn();
    } catch (e) {
      v = false;
    }
    if (v) return v;
    if (Date.now() - start > timeout) throw new Error('Quá thời gian chờ: ' + what);
    await sleep(15);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function eq(actual, expected, msg) {
  if (actual !== expected) {
    throw new Error(`${msg} (mong đợi ${JSON.stringify(expected)}, thực tế ${JSON.stringify(actual)})`);
  }
}

// ---------------------------------------------------------------- dữ liệu giả
function vnVoice(name, extra) {
  return Object.assign({ name, lang: 'vi-VN', installed: true, network: false }, extra || {});
}

const ENGINES = () => [
  {
    name: 'com.google.android.tts',
    label: 'Google Text-to-speech Engine',
    voices: [
      vnVoice('vi-vn-x-gft-local'),
      vnVoice('vi-vn-x-vic-network', { network: true }),
      vnVoice('vi-vn-x-missing-local', { installed: false }),
      { name: 'en-us-x-iom-local', lang: 'en-US', installed: true, network: false },
    ],
  },
  {
    name: 'com.samsung.SMT',
    label: 'Samsung text-to-speech engine',
    voices: [vnVoice('vi-VN-SMTl05')],
  },
];

const WEB_VOICES = () => [
  { name: 'Vietnamese (Vietnam)', lang: 'vi-VN', voiceURI: 'vi-vn-web', localService: true, default: false },
  { name: 'English (United States)', lang: 'en-US', voiceURI: 'en-us-web', localService: true, default: true },
];

function makePlugin(overrides) {
  const state = { calls: [], listeners: {}, resolveSpeak: null };
  const plugin = {
    state,
    async getEngineStatus() {
      state.calls.push(['getEngineStatus']);
      return { status: 'ready', message: '' };
    },
    async getEnginesWithVoices() {
      state.calls.push(['getEnginesWithVoices']);
      return { engines: ENGINES(), activeEngine: 'com.google.android.tts' };
    },
    async getVoices() {
      state.calls.push(['getVoices']);
      return { voices: ENGINES()[0].voices };
    },
    async setEngine(opts) {
      state.calls.push(['setEngine', opts]);
    },
    speak(opts) {
      state.calls.push(['speak', opts]);
      return new Promise((resolve) => {
        state.resolveSpeak = resolve;
      });
    },
    async stopSpeaking() {
      state.calls.push(['stopSpeaking']);
    },
    async synthesizeToFile(opts) {
      state.calls.push(['synthesizeToFile', opts]);
      return { uri: 'content://media/external_primary/audio/media/1', fileName: 'x.wav' };
    },
    async shareFile(opts) {
      state.calls.push(['shareFile', opts]);
    },
    addListener(name, cb) {
      state.listeners[name] = cb;
      return { remove() {} };
    },
  };
  return Object.assign(plugin, overrides || {});
}

// ---------------------------------------------------------------- khởi động trang
async function boot(opts) {
  opts = opts || {};
  const timeouts = [];
  const speechLog = { getVoices: 0, speak: [], cancel: 0 };
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => errors.push(String(e && e.message ? e.message : e)));

  const plugin = opts.capacitor ? makePlugin(opts.plugin) : null;

  const dom = new JSDOM(HTML, {
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    url: 'https://localhost/',
    virtualConsole: vc,
    beforeParse(window) {
      if (opts.storage) Object.entries(opts.storage).forEach(([k, v]) => window.localStorage.setItem(k, v));
      // ghi lại độ trễ mọi setTimeout (để kiểm tra thời lượng thông báo)
      const realSetTimeout = window.setTimeout.bind(window);
      window.setTimeout = function (fn, ms) {
        timeouts.push(ms);
        return realSetTimeout(fn, ms);
      };
      if (opts.webVoices !== null) {
        const voices = opts.webVoices || [];
        window.SpeechSynthesisUtterance = function (text) {
          this.text = text;
        };
        window.speechSynthesis = {
          onvoiceschanged: null,
          getVoices() {
            speechLog.getVoices++;
            return voices;
          },
          speak(u) {
            speechLog.speak.push(u);
          },
          cancel() {
            speechLog.cancel++;
          },
          pause() {},
          resume() {},
        };
      }
      if (plugin) {
        window.Capacitor = {
          isNativePlatform: () => true,
          Plugins: { TtsFileSaver: plugin },
        };
      }
    },
  });

  // Chờ trang nạp xong: init() chạy ở DOMContentLoaded (bất đồng bộ sau khi parse xong). Nếu không
  // chờ, test sẽ thấy trạng thái ban đầu "Sẵn sàng" của HTML và tưởng trang đã khởi động xong.
  await new Promise((resolve) => {
    if (dom.window.document.readyState === 'complete') resolve();
    else dom.window.addEventListener('load', () => resolve());
  });
  await sleep(0);

  const d = dom.window.document;
  return {
    window: dom.window,
    document: d,
    plugin,
    speechLog,
    timeouts,
    errors,
    $: (id) => d.getElementById(id),
    engineValues() {
      return [...d.getElementById('engineSelect').options].map((o) => o.value);
    },
    voiceTexts() {
      return [...d.getElementById('voiceSelect').options].map((o) => o.textContent);
    },
    voiceValues() {
      return [...d.getElementById('voiceSelect').options].map((o) => o.value);
    },
    type(text) {
      const t = d.getElementById('textInput');
      t.value = text;
      t.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    },
    close() {
      dom.window.close();
    },
  };
}

async function ready(p) {
  await until(() => p.$('statusText').textContent === 'Sẵn sàng' && !p.$('btnSpeak').disabled, 'trang sẵn sàng');
}

async function test(name, body) {
  try {
    await body();
    passed++;
    console.log('  OK   ' + name);
  } catch (e) {
    failed++;
    console.log('  FAIL ' + name + '  ->  ' + (e && e.message ? e.message : e));
  }
}

// ---------------------------------------------------------------- các ca kiểm thử
async function main() {
  console.log('== Khởi động ==');

  await test('Trong APK: dùng native làm đường chính, KHÔNG gọi Web Speech dù WebView có giọng', async () => {
    const p = await boot({ capacitor: true, webVoices: WEB_VOICES() });
    await ready(p);
    const names = p.plugin.state.calls.map((c) => c[0]);
    assert(names.includes('getEnginesWithVoices'), 'phải gọi getEnginesWithVoices');
    eq(p.speechLog.getVoices, 0, 'số lần gọi speechSynthesis.getVoices');
    const labels = [...p.$('engineSelect').options].map((o) => o.textContent);
    assert(labels.some((l) => l.includes('Google Text-to-speech Engine')), 'phải liệt kê bộ đọc native: ' + labels);
    assert(p.errors.length === 0, 'không được có lỗi script: ' + p.errors.join('; '));
    p.close();
  });

  await test('Trong APK nhưng WebView KHÔNG có speechSynthesis: vẫn dùng native', async () => {
    const p = await boot({ capacitor: true, webVoices: null });
    await ready(p);
    assert(p.engineValues().includes('com.samsung.SMT'), 'phải có bộ đọc Samsung');
    p.close();
  });

  await test('Bộ đọc có giọng Việt được xếp trước; bộ đọc đầu tiên được chọn', async () => {
    const p = await boot({ capacitor: true, webVoices: WEB_VOICES() });
    await ready(p);
    eq(p.$('engineSelect').value, 'com.google.android.tts', 'bộ đọc đang chọn');
    p.close();
  });

  await test('Nhớ lựa chọn: mở lại app vẫn dùng bộ đọc, giọng, tốc độ, cao độ đã chọn', async () => {
    const p = await boot({ capacitor: true, webVoices: null, storage: { pref_engine: 'com.samsung.SMT', 'pref_voice:com.samsung.SMT': 'vi-VN-SMTl05', pref_rate: '1.5', pref_pitch: '1.25' } });
    await ready(p);
    eq(p.$('engineSelect').value, 'com.samsung.SMT', 'bộ đọc đã lưu');
    eq(p.$('voiceSelect').value, 'vi-VN-SMTl05', 'giọng đã lưu');
    eq(p.$('rateSelect').value, '1.5', 'tốc độ đã lưu');
    eq(p.$('pitchSelect').value, '1.25', 'cao độ đã lưu');
    assert(p.plugin.state.calls.some((c) => c[0] === 'setEngine' && c[1].engineName === 'com.samsung.SMT'), 'phải chuyển plugin sang bộ đọc đã lưu');
    p.close();
  });

  await test('Bộ đọc đã lưu không còn trên máy: rơi về bộ đọc mặc định, không lỗi', async () => {
    const p = await boot({ capacitor: true, webVoices: null, storage: { pref_engine: 'com.cai.da.go', pref_rate: '9.9' } });
    await ready(p);
    eq(p.$('engineSelect').value, 'com.google.android.tts', 'bộ đọc mặc định');
    eq(p.$('rateSelect').value, '1.0', 'tốc độ giá trị lạ bị bỏ qua');
    assert(p.errors.length === 0, 'không được có lỗi script: ' + p.errors.join('; '));
    p.close();
  });

  await test('Đổi bộ đọc, giọng, tốc độ, cao độ thì được lưu lại', async () => {
    const p = await boot({ capacitor: true, webVoices: null });
    await ready(p);
    const ls = p.window.localStorage;
    p.$('engineSelect').value = 'com.samsung.SMT'; p.$('engineSelect').dispatchEvent(new p.window.Event('change'));
    p.$('rateSelect').value = '2.0'; p.$('rateSelect').dispatchEvent(new p.window.Event('change'));
    p.$('pitchSelect').value = '0.75'; p.$('pitchSelect').dispatchEvent(new p.window.Event('change'));
    p.$('voiceSelect').dispatchEvent(new p.window.Event('change'));
    eq(ls.getItem('pref_engine'), 'com.samsung.SMT', 'lưu bộ đọc');
    eq(ls.getItem('pref_rate'), '2.0', 'lưu tốc độ');
    eq(ls.getItem('pref_pitch'), '0.75', 'lưu cao độ');
    assert(ls.getItem('pref_voice:com.samsung.SMT'), 'lưu giọng theo bộ đọc');
    p.close();
  });

  await test('Giọng CHƯA CÀI bị ẩn; giọng cần mạng được đánh dấu ☁', async () => {
    const p = await boot({ capacitor: true, webVoices: null });
    await ready(p);
    const values = p.voiceValues();
    assert(!values.includes('vi-vn-x-missing-local'), 'giọng chưa cài không được hiện: ' + values);
    assert(values.includes('vi-vn-x-gft-local'), 'giọng đã cài phải hiện');
    const netText = p.voiceTexts().find((t) => t.includes('vi-vn-x-vic-network'));
    assert(netText && netText.includes('☁ cần mạng'), 'giọng cần mạng phải có nhãn: ' + netText);
    const localText = p.voiceTexts().find((t) => t.includes('vi-vn-x-gft-local'));
    assert(localText && !localText.includes('☁'), 'giọng offline không được có nhãn mạng');
    p.close();
  });

  await test('Bộ đọc mà TẤT CẢ giọng đều báo "chưa cài" vẫn được giữ (phòng engine khai báo sai cờ)', async () => {
    const p = await boot({
      capacitor: true,
      webVoices: null,
      plugin: {
        async getEnginesWithVoices() {
          return {
            engines: [{ name: 'x.tts', label: 'X TTS', voices: [vnVoice('v1', { installed: false }), vnVoice('v2', { installed: false })] }],
            activeEngine: 'x.tts',
          };
        },
      },
    });
    await ready(p);
    eq(p.voiceValues().length, 2, 'số giọng được giữ');
    p.close();
  });

  await test('Plugin cũ không có getEnginesWithVoices: rơi về getVoices và vẫn lọc giọng chưa cài', async () => {
    const p = await boot({
      capacitor: true,
      webVoices: null,
      plugin: { getEnginesWithVoices: undefined },
    });
    await ready(p);
    assert(p.plugin.state.calls.some((c) => c[0] === 'getVoices'), 'phải gọi getVoices');
    assert(!p.voiceValues().includes('vi-vn-x-missing-local'), 'vẫn phải ẩn giọng chưa cài');
    p.close();
  });

  await test('Native lỗi + Web Speech có giọng: rơi về Web Speech, nút bật, bấm Phát gọi speechSynthesis.speak', async () => {
    const p = await boot({
      capacitor: true,
      webVoices: WEB_VOICES(),
      plugin: {
        async getEnginesWithVoices() {
          throw new Error('hỏng');
        },
        async getVoices() {
          throw new Error('hỏng nốt');
        },
      },
    });
    await ready(p);
    assert(p.speechLog.getVoices > 0, 'phải gọi speechSynthesis.getVoices làm dự phòng');
    assert(p.engineValues().length > 0, 'dropdown bộ đọc phải có dữ liệu từ Web Speech');
    eq(p.$('toast').classList.contains('show'), false, 'không được hiện toast lỗi khi đã có phương án dự phòng');
    p.type('Xin chào các bạn. Hôm nay trời đẹp.');
    p.$('btnSpeak').click();
    await until(() => p.speechLog.speak.length > 0, 'speechSynthesis.speak được gọi');
    p.close();
  });

  await test('Native lỗi + Web Speech KHÔNG có giọng: báo đúng lý do của native và khóa nút', async () => {
    const p = await boot({
      capacitor: true,
      webVoices: [],
      plugin: {
        async getEnginesWithVoices() {
          return { engines: [], activeEngine: '' };
        },
        async getVoices() {
          throw new Error('x');
        },
      },
    });
    await until(() => p.$('statusText').textContent === 'Không có giọng đọc', 'trạng thái lỗi', 6000);
    eq(p.$('btnSpeak').disabled, true, 'nút Phát phải bị khóa');
    assert(p.$('toast').classList.contains('error') && p.$('toast').classList.contains('show'), 'phải hiện toast lỗi');
    assert(p.$('toast').textContent.includes('Không lấy được danh sách giọng đọc') || p.$('toast').textContent.includes('Không tìm thấy giọng đọc'),
      'toast phải nêu lý do: ' + p.$('toast').textContent);
    p.close();
  });

  await test('Native báo engine lỗi, KHÔNG có Web Speech: báo lỗi của engine ngay', async () => {
    const p = await boot({
      capacitor: true,
      webVoices: null,
      plugin: {
        async getEngineStatus() {
          return { status: 'error', message: 'Máy chưa cài bộ đọc nào.' };
        },
      },
    });
    await until(() => p.$('statusText').textContent === 'Không có bộ đọc khả dụng', 'trạng thái lỗi engine');
    eq(p.$('btnSpeak').disabled, true, 'nút Phát phải bị khóa');
    assert(p.$('toast').textContent.includes('Máy chưa cài bộ đọc nào.'), 'toast: ' + p.$('toast').textContent);
    p.close();
  });

  await test('Trình duyệt thường (không Capacitor): giữ nguyên đường Web Speech cũ', async () => {
    const p = await boot({ capacitor: false, webVoices: WEB_VOICES() });
    await until(() => p.engineValues().length > 0, 'dropdown có dữ liệu');
    assert(p.speechLog.getVoices > 0, 'phải dùng speechSynthesis.getVoices');
    eq(p.$('btnSpeak').disabled, false, 'nút Phát bật');
    p.type('Một hai ba. Bốn năm sáu.');
    p.$('btnSpeak').click();
    await until(() => p.speechLog.speak.length > 0, 'speechSynthesis.speak được gọi');
    p.close();
  });

  console.log('== Đổi bộ đọc ==');

  await test('Đổi bộ đọc thành công: gọi setEngine và cập nhật danh sách giọng', async () => {
    const p = await boot({ capacitor: true, webVoices: null });
    await ready(p);
    p.$('engineSelect').value = 'com.samsung.SMT';
    p.$('engineSelect').dispatchEvent(new p.window.Event('change'));
    await until(() => p.plugin.state.calls.some((c) => c[0] === 'setEngine' && c[1].engineName === 'com.samsung.SMT'), 'setEngine Samsung');
    await until(() => p.$('statusText').textContent === 'Sẵn sàng', 'xong đổi');
    eq(p.voiceValues().join(','), 'vi-VN-SMTl05', 'danh sách giọng của Samsung');
    p.close();
  });

  await test('Đổi bộ đọc THẤT BẠI: dropdown được hoàn tác về bộ đọc đang thật sự hoạt động', async () => {
    const p = await boot({
      capacitor: true,
      webVoices: null,
      plugin: {
        async setEngine(opts) {
          this.state.calls.push(['setEngine', opts]);
          if (opts.engineName === 'com.samsung.SMT') throw new Error('không bind được');
        },
      },
    });
    await ready(p);
    p.$('engineSelect').value = 'com.samsung.SMT';
    p.$('engineSelect').dispatchEvent(new p.window.Event('change'));
    await until(() => p.$('toast').classList.contains('error'), 'toast lỗi');
    await until(() => !p.$('engineSelect').disabled, 'mở khóa dropdown');
    eq(p.$('engineSelect').value, 'com.google.android.tts', 'dropdown phải về bộ đọc cũ');
    assert(p.voiceValues().includes('vi-vn-x-gft-local'), 'danh sách giọng phải là của Google: ' + p.voiceValues());
    assert(!p.voiceValues().includes('vi-VN-SMTl05'), 'không được còn giọng Samsung');
    p.close();
  });

  await test('Đổi thành công sang Samsung rồi đổi lại Google thất bại: hoàn tác về Samsung (không về lựa chọn đầu tiên)', async () => {
    const p = await boot({
      capacitor: true,
      webVoices: null,
      plugin: {
        async setEngine(opts) {
          this.state.calls.push(['setEngine', opts]);
          if (opts.engineName === 'com.google.android.tts') throw new Error('lỗi');
        },
      },
    });
    await ready(p);
    p.$('engineSelect').value = 'com.samsung.SMT';
    p.$('engineSelect').dispatchEvent(new p.window.Event('change'));
    await until(() => p.$('statusText').textContent === 'Sẵn sàng' && p.voiceValues().join(',') === 'vi-VN-SMTl05', 'đã sang Samsung');
    p.$('engineSelect').value = 'com.google.android.tts';
    p.$('engineSelect').dispatchEvent(new p.window.Event('change'));
    await until(() => p.$('toast').classList.contains('error'), 'toast lỗi');
    await until(() => !p.$('engineSelect').disabled, 'mở khóa dropdown');
    eq(p.$('engineSelect').value, 'com.samsung.SMT', 'phải hoàn tác về Samsung');
    p.close();
  });

  console.log('== Đọc / Dừng ==');

  await test('Bấm Phát: gọi plugin.speak với đúng tham số', async () => {
    const p = await boot({ capacitor: true, webVoices: null });
    await ready(p);
    p.type('Xin chào các bạn. Hôm nay trời đẹp.');
    p.$('btnSpeak').click();
    await until(() => p.plugin.state.calls.some((c) => c[0] === 'speak'), 'speak được gọi');
    const opts = p.plugin.state.calls.find((c) => c[0] === 'speak')[1];
    assert(Array.isArray(opts.chunks) && opts.chunks.length >= 1, 'chunks phải là mảng');
    eq(opts.startIndex, 0, 'startIndex');
    eq(opts.voiceName, 'vi-vn-x-gft-local', 'voiceName (giọng đã cài đứng đầu)');
    eq(opts.lang, 'vi-VN', 'lang');
    eq(typeof opts.rate, 'number', 'kiểu rate');
    eq(opts.warmup, true, 'warmup');
    eq(p.$('btnSpeakLabel').textContent, 'DỪNG ĐỌC', 'nhãn nút khi đang đọc');
    p.close();
  });

  await test('Đọc xong tự nhiên: trạng thái "Đã đọc xong", nhãn nút về "ĐỌC VĂN BẢN"', async () => {
    const p = await boot({ capacitor: true, webVoices: null });
    await ready(p);
    p.type('Câu một. Câu hai.');
    p.$('btnSpeak').click();
    await until(() => p.plugin.state.resolveSpeak, 'speak đang chờ');
    p.plugin.state.resolveSpeak({ finished: true, cancelled: false, failed: false, failReason: '', lastIndex: 1 });
    await until(() => p.$('statusText').textContent === 'Đã đọc xong', 'đã đọc xong');
    eq(p.$('btnSpeakLabel').textContent, 'ĐỌC VĂN BẢN', 'nhãn nút');
    p.close();
  });

  await test('Từ điển phát âm: thay nguyên từ, không phân biệt hoa thường, không đụng chữ khác', async () => {
    const p = await boot({ capacitor: true, webVoices: null, storage: { pronDict: JSON.stringify([['TP.HCM', 'Thành phố Hồ Chí Minh'], ['ts', 'Tiến sĩ']]) } });
    await ready(p);
    p.type('Tôi ở tp.hcm. Ts Nam gặp tôi, tsunami.');
    p.$('btnSpeak').click();
    await until(() => p.plugin.state.calls.some((c) => c[0] === 'speak'), 'speak được gọi');
    const said = p.plugin.state.calls.find((c) => c[0] === 'speak')[1].chunks.join(' ');
    assert(said.includes('Thành phố Hồ Chí Minh') && said.includes('Tiến sĩ Nam'), 'đã thay: ' + said);
    assert(said.includes('tsunami'), 'không thay giữa chữ khác: ' + said);
    p.close();
  });

  await test('Chọn giọng theo ngôn ngữ: đổi sang giọng tiếng Anh, báo false khi thiếu, restoreVoice trả giọng cũ', async () => {
    const p = await boot({ capacitor: true, webVoices: null });
    await ready(p);
    const before = p.$('voiceSelect').value;
    eq(p.window.TTSApp.useVoiceLang('vi'), true, 'đang là giọng Việt thì giữ nguyên');
    eq(p.$('voiceSelect').value, before, 'không đổi giọng khi đã đúng ngôn ngữ');
    eq(p.window.TTSApp.useVoiceLang('zz'), false, 'không có giọng ngôn ngữ lạ');
    eq(p.window.TTSApp.useVoiceLang('en'), true, 'có giọng tiếng Anh');
    assert(/^en/i.test(p.$('voiceSelect').selectedOptions[0].textContent) || p.$('voiceSelect').value !== before, 'đã đổi sang giọng khác');
    p.window.TTSApp.restoreVoice();
    eq(p.$('voiceSelect').value, before, 'trả về giọng đã chọn trước đó');
    p.close();
  });

  await test('Nhiều chương trong MỘT hàng đợi: chương không bị gộp, tự báo khi sang chương kế, ô nhập giữ nguyên', async () => {
    const p = await boot({ capacitor: true, webVoices: null });
    await ready(p);
    const seen = [];
    p.type('chữ của tôi');
    p.window.TTSApp.setSegments([{ title: 'A', text: 'Cuối chương một.' }, { title: 'B', text: 'Đầu chương hai.' }, { title: 'C', text: 'Chương ba.' }], (k) => seen.push(k));
    p.$('btnSpeak').click();
    await until(() => p.plugin.state.resolveSpeak, 'speak đang chờ');
    const chunks = p.plugin.state.calls.find((c) => c[0] === 'speak')[1].chunks;
    eq(JSON.stringify(chunks), JSON.stringify(['Cuối chương một.', 'Đầu chương hai.', 'Chương ba.']), 'mỗi chương tách đoạn riêng, không dính nhau');
    p.plugin.state.listeners.speakProgress({ index: 0 });
    p.plugin.state.listeners.speakProgress({ index: 1 });
    p.plugin.state.listeners.speakProgress({ index: 2 });
    eq(JSON.stringify(seen), JSON.stringify([0, 1, 2]), 'báo từng chương một lần');
    eq(p.$('textInput').value, 'chữ của tôi', 'ô nhập của người dùng không bị đổi');
    p.close();
  });

  await test('Dừng từ BÊN NGOÀI (nút Dừng trên thông báo): hiện "Đã dừng (đoạn x / n)" và cho phép tiếp tục', async () => {
    const p = await boot({ capacitor: true, webVoices: null });
    await ready(p);
    // 3 câu dài ~100 ký tự: bộ tách đoạn của trang gộp câu tới 180 ký tự nên đây là 3 đoạn riêng.
    const sentence = (w) => 'Đây là câu ' + w + ' ' + 'chữ '.repeat(20).trim() + '.';
    p.type([sentence('một'), sentence('hai'), sentence('ba')].join(' '));
    p.$('btnSpeak').click();
    await until(() => p.plugin.state.resolveSpeak, 'speak đang chờ');
    const chunkCount = p.plugin.state.calls.find((c) => c[0] === 'speak')[1].chunks.length;
    eq(chunkCount, 3, 'số đoạn của hàng đợi');
    // plugin báo tiến độ tới đoạn thứ 2 (chỉ số 1) rồi bị dừng từ bên ngoài
    p.plugin.state.listeners.speakProgress({ index: 1 });
    p.plugin.state.resolveSpeak({ finished: false, cancelled: true, failed: false, failReason: '', lastIndex: 1 });
    await until(() => p.$('statusText').textContent === 'Đã dừng (đoạn 2 / 3)', 'trạng thái đã dừng');
    eq(p.$('btnSpeakLabel').textContent, 'TIẾP TỤC ĐỌC', 'nhãn nút phải cho phép tiếp tục');
    // bấm lần nữa -> đọc tiếp đúng từ đoạn đang dở
    p.plugin.state.resolveSpeak = null;
    p.$('btnSpeak').click();
    await until(() => p.plugin.state.calls.filter((c) => c[0] === 'speak').length === 2, 'speak lần 2');
    const second = p.plugin.state.calls.filter((c) => c[0] === 'speak')[1][1];
    eq(second.startIndex, 1, 'phải đọc tiếp từ đoạn 1');
    p.close();
  });

  await test('Dừng bằng nút trong app: gọi stopSpeaking, KHÔNG bị ghi đè trạng thái bởi kết quả muộn của speak', async () => {
    const p = await boot({ capacitor: true, webVoices: null });
    await ready(p);
    p.type('Câu một. Câu hai.');
    p.$('btnSpeak').click();
    await until(() => p.plugin.state.resolveSpeak, 'speak đang chờ');
    const pendingResolve = p.plugin.state.resolveSpeak;
    p.$('btnSpeak').click(); // Dừng
    await until(() => p.plugin.state.calls.some((c) => c[0] === 'stopSpeaking'), 'stopSpeaking');
    await until(() => /^Đã dừng \(đoạn/.test(p.$('statusText').textContent), 'trạng thái đã dừng');
    const before = p.$('statusText').textContent;
    pendingResolve({ finished: false, cancelled: true, failed: false, failReason: '', lastIndex: 0 });
    await sleep(60);
    eq(p.$('statusText').textContent, before, 'kết quả muộn không được ghi đè trạng thái');
    p.close();
  });

  await test('Lỗi do bộ đọc bận quá lâu (preempted): hiện thông báo hướng dẫn đổi bộ đọc', async () => {
    const p = await boot({ capacitor: true, webVoices: null });
    await ready(p);
    p.type('Câu một. Câu hai.');
    p.$('btnSpeak').click();
    await until(() => p.plugin.state.resolveSpeak, 'speak đang chờ');
    p.plugin.state.resolveSpeak({ finished: false, cancelled: false, failed: true, failReason: 'preempted', lastIndex: 0 });
    await until(() => p.$('statusText').textContent === 'Đã dừng do lỗi', 'trạng thái lỗi');
    assert(p.$('toast').textContent.includes('TalkBack'), 'toast phải nhắc TalkBack');
    p.close();
  });

  console.log('== Thông báo (toast) ==');

  await test('Thông báo ngắn ẩn sau >= 3 giây; thông báo dài ở lâu hơn (tối đa 9 giây)', async () => {
    const p = await boot({ capacitor: true, webVoices: null });
    await ready(p);
    // thông báo ngắn: bấm Phát khi ô văn bản rỗng
    p.timeouts.length = 0;
    p.$('btnSpeak').click();
    await until(() => p.$('toast').classList.contains('show'), 'toast ngắn');
    const shortText = p.$('toast').textContent;
    const shortExpected = Math.max(3000, Math.min(9000, 2000 + shortText.length * 50));
    assert(shortExpected >= 3000 && shortExpected < 9000, 'thông báo ngắn không được chạm trần 9 giây: ' + shortText);
    assert(p.timeouts.includes(shortExpected), 'toast ngắn phải ở ' + shortExpected + ' ms, các độ trễ ghi nhận: ' + p.timeouts.join(','));
    // thông báo dài: speak ném lỗi với thông điệp ~200 ký tự
    p.plugin.speak = function () {
      return Promise.reject(new Error('x'.repeat(200)));
    };
    p.type('Câu một. Câu hai.');
    p.timeouts.length = 0;
    p.$('btnSpeak').click();
    await until(() => p.$('toast').textContent.length > 150, 'toast dài');
    assert(p.timeouts.includes(9000), 'toast dài phải ở 9000 ms, các độ trễ ghi nhận: ' + p.timeouts.join(','));
    p.close();
  });

  console.log();
  console.log(`Kết quả: ${passed} đạt, ${failed} hỏng`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
