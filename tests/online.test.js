const { JSDOM } = require('jsdom'), fs = require('fs'), assert = require('assert');
const html = fs.readFileSync('www/index.html', 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
const { window: w } = new JSDOM(html, { url: 'https://localhost', runScripts: 'outside-only' });
const calls = [], nativeCalls = [], vault = new Map();
w.Capacitor = { Plugins: { TtsFileSaver: { secureSet: async ({ name, value }) => { value ? vault.set(name, value) : vault.delete(name); }, secureGet: async ({ name }) => ({ value: vault.get(name) || '' }), onlineCacheInfo: async () => { nativeCalls.push('info'); return { bytes: 3 * 1048576, files: 7 }; }, onlineCacheClear: async () => { nativeCalls.push('clear'); } }, CapacitorHttp: { get: async ({ url, headers }) => {
  calls.push({ url, headers });
  if (url.includes('texttospeech.googleapis.com')) return { status: 200, data: { voices: [
    { name: 'vi-VN-Wavenet-A', ssmlGender: 'FEMALE' }, { name: 'vi-VN-Chirp3-HD-Kore', ssmlGender: 'FEMALE' }, { name: 'vi-VN-Neural2-D', ssmlGender: 'MALE' }] } };
  if (url.includes('tts.speech.microsoft.com')) return { status: 200, data: [
    { ShortName: 'vi-VN-HoaiMyNeural', LocalName: 'Hoài My', Gender: 'Female', Locale: 'vi-VN' },
    { ShortName: 'en-US-JennyNeural', DisplayName: 'Jenny', Gender: 'Female', Locale: 'en-US' },
    { ShortName: 'vi-VN-NamMinhNeural', LocalName: 'Nam Minh', Gender: 'Male', Locale: 'vi-VN' }] };
  return { status: 404, data: '' };
} } } };
['online.js', 'tabs.js'].forEach(f => w.eval(fs.readFileSync('www/' + f, 'utf8')));
const d = w.document, tick = () => new Promise(r => setTimeout(r, 50));
const q = s => d.querySelector('.oline ' + s), setv = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('change')); };
(async () => {
  assert.strictEqual(w.OnlineVoice.config(), null, 'mặc định tắt');
  const testBtn = [...d.querySelectorAll('.oline .sbtn')].find(b => b.textContent.includes('Nghe thử'));
  assert(testBtn.hidden, 'tắt thì không hiện nút nghe thử');
  setv(q('select'), 'google'); setv(q('input[type=password]'), ' KEY123 ');
  [...d.querySelectorAll('.oline .sbtn')][0].click(); await tick();
  const g = [...d.querySelectorAll('.oline select')][1];
  assert.deepStrictEqual([...g.options].map(o => o.value), ['vi-VN-Chirp3-HD-Kore', 'vi-VN-Neural2-D', 'vi-VN-Wavenet-A'], 'Chirp 3 HD trước, rồi Neural2, WaveNet');
  assert(calls[0].url.includes('languageCode=vi-VN') && calls[0].url.includes('key=KEY123'));
  assert.strictEqual(JSON.stringify(w.OnlineVoice.config()), JSON.stringify({ provider: 'google', key: 'KEY123', region: 'southeastasia', voice: 'vi-VN-Chirp3-HD-Kore', lang: 'vi-VN', cacheMb: 200 }));
  setv(q('select'), 'azure'); setv(d.querySelector('.oline input:not([type=password])'), 'EastUS'); setv(q('input[type=password]'), 'AZKEY');
  [...d.querySelectorAll('.oline .sbtn')][0].click(); await tick();
  const a = [...d.querySelectorAll('.oline select')][1];
  assert.deepStrictEqual([...a.options].map(o => o.value), ['vi-VN-HoaiMyNeural', 'vi-VN-NamMinhNeural'], 'chỉ giọng vi-VN');
  assert.strictEqual(calls[1].url, 'https://eastus.tts.speech.microsoft.com/cognitiveservices/voices/list');
  assert.strictEqual(calls[1].headers['Ocp-Apim-Subscription-Key'], 'AZKEY');
  assert.strictEqual(w.OnlineVoice.config().provider, 'azure');
  await tick();
  assert.strictEqual(vault.get('key_azure'), 'AZKEY', 'khóa nằm trong kho an toàn');
  assert.strictEqual(vault.get('key_google'), 'KEY123');
  assert(!w.localStorage.getItem('onlineCfg').includes('AZKEY') && !w.localStorage.getItem('onlineCfg').includes('KEY123'), 'localStorage không chứa khóa');
  w.OnlineVoice.addChars(1200); w.OnlineVoice.addChars(300);
  assert(JSON.parse(w.localStorage.getItem('onlineCfg')).usage.chars === 1500);
  assert(!testBtn.hidden, 'chọn nhà cung cấp thì hiện nút nghe thử');
  // Bộ nhớ đệm: hiện dung lượng, chọn giới hạn đi vào cấu hình, xóa gọi native
  await tick();
  assert(d.querySelector('.oline').textContent.includes('3.0 MB, 7 đoạn'), 'hiện dung lượng bộ nhớ đệm');
  const limitSel = [...d.querySelectorAll('.oline select')].find(x => [...x.options].some(o => o.textContent.includes('Giới hạn')));
  setv(limitSel, '500'); assert.strictEqual(w.OnlineVoice.config().cacheMb, 500, 'giới hạn đi vào cấu hình gửi native');
  [...d.querySelectorAll('.oline .sbtn')].find(b => b.textContent.includes('Xóa bộ nhớ đệm')).click(); await tick();
  assert(nativeCalls.includes('clear'), 'nút xóa gọi native');
  setv(q('select'), 'off'); assert.strictEqual(w.OnlineVoice.config(), null, 'tắt thì về giọng máy');
  w.close();
  // Khóa cũ lưu dạng chữ thường được chuyển sang kho an toàn rồi xóa khỏi localStorage
  const old = new JSDOM(html, { url: 'https://localhost', runScripts: 'outside-only' }).window, v2 = new Map();
  old.Capacitor = { Plugins: { TtsFileSaver: { secureSet: async ({ name, value }) => { v2.set(name, value); }, secureGet: async ({ name }) => ({ value: v2.get(name) || '' }) } } };
  old.localStorage.setItem('onlineCfg', JSON.stringify({ provider: 'azure', azure: { key: 'KHOA-CU', voice: 'vi-VN-HoaiMyNeural', region: 'eastus' } }));
  ['online.js'].forEach(f => old.eval(fs.readFileSync('www/' + f, 'utf8')));
  await tick(); await tick();
  assert.strictEqual(v2.get('key_azure'), 'KHOA-CU', 'đã chuyển sang kho an toàn');
  assert(!old.localStorage.getItem('onlineCfg').includes('KHOA-CU'), 'đã xóa bản chữ thường');
  assert.strictEqual(old.OnlineVoice.config().key, 'KHOA-CU', 'vẫn dùng được ngay');
  old.close();
  console.log('online test: OK');
})().catch(e => { console.error(e); process.exit(1); });
