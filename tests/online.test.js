const { JSDOM } = require('jsdom'), fs = require('fs'), assert = require('assert');
const html = fs.readFileSync('www/index.html', 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
const { window: w } = new JSDOM(html, { url: 'https://localhost', runScripts: 'outside-only' });
const calls = [];
w.Capacitor = { Plugins: { CapacitorHttp: { get: async ({ url, headers }) => {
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
  setv(q('select'), 'google'); setv(q('input[type=password]'), ' KEY123 ');
  [...d.querySelectorAll('.oline .sbtn')][0].click(); await tick();
  const g = [...d.querySelectorAll('.oline select')][1];
  assert.deepStrictEqual([...g.options].map(o => o.value), ['vi-VN-Chirp3-HD-Kore', 'vi-VN-Neural2-D', 'vi-VN-Wavenet-A'], 'Chirp 3 HD trước, rồi Neural2, WaveNet');
  assert(calls[0].url.includes('languageCode=vi-VN') && calls[0].url.includes('key=KEY123'));
  assert.strictEqual(JSON.stringify(w.OnlineVoice.config()), JSON.stringify({ provider: 'google', key: 'KEY123', region: 'southeastasia', voice: 'vi-VN-Chirp3-HD-Kore', lang: 'vi-VN' }));
  setv(q('select'), 'azure'); setv(d.querySelector('.oline input:not([type=password])'), 'EastUS'); setv(q('input[type=password]'), 'AZKEY');
  [...d.querySelectorAll('.oline .sbtn')][0].click(); await tick();
  const a = [...d.querySelectorAll('.oline select')][1];
  assert.deepStrictEqual([...a.options].map(o => o.value), ['vi-VN-HoaiMyNeural', 'vi-VN-NamMinhNeural'], 'chỉ giọng vi-VN');
  assert.strictEqual(calls[1].url, 'https://eastus.tts.speech.microsoft.com/cognitiveservices/voices/list');
  assert.strictEqual(calls[1].headers['Ocp-Apim-Subscription-Key'], 'AZKEY');
  assert.strictEqual(w.OnlineVoice.config().provider, 'azure');
  w.OnlineVoice.addChars(1200); w.OnlineVoice.addChars(300);
  assert(JSON.parse(w.localStorage.getItem('onlineCfg')).usage.chars === 1500);
  setv(q('select'), 'off'); assert.strictEqual(w.OnlineVoice.config(), null, 'tắt thì về giọng máy');
  console.log('online test: OK'); w.close();
})().catch(e => { console.error(e); process.exit(1); });
