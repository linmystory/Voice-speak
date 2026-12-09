const { JSDOM } = require('jsdom'), fs = require('fs'), assert = require('assert');
const html = fs.readFileSync('www/index.html', 'utf8').replace(/<script[\s\S]*?<\/script>/g, '');
const { window: w } = new JSDOM(html, { url: 'https://localhost', runScripts: 'outside-only' });
const rss = '<rss><channel><item><title>Tin A</title><link>https://x.vn/a</link><pubDate>Fri, 13 Nov 2026 11:07:00 +07</pubDate></item></channel></rss>';
const page = '<html><body><article><h1>Tin A</h1>' + '<p>Nội dung bài báo đủ dài để bộ lọc nhận ra, có dấu phẩy, có câu.</p>'.repeat(8) + '</article></body></html>';
w.Capacitor = { Plugins: { CapacitorHttp: { get: async ({ url }) => ({ status: 200, data: url.endsWith('.rss') ? rss : page }) } } };
w.eval(fs.readFileSync('www/Readability.js', 'utf8')); w.eval(fs.readFileSync('www/tabs.js', 'utf8'));
const d = w.document, tick = () => new Promise(r => setTimeout(r, 100));
(async () => {
  assert.deepStrictEqual([...d.querySelectorAll('.tabs button')].map(b => b.dataset.id), ['news', 'file', 'tts', 'web']);
  let plays = 0; d.getElementById('btnSpeak').addEventListener('click', () => plays++);
  d.querySelector('[data-id=news]').click(); await tick();
  assert.strictEqual(d.querySelectorAll('.item').length, 7);
  assert(d.querySelector('.item small').textContent.includes('2026'));
  d.querySelector('.item').click(); await tick();
  assert(d.getElementById('textInput').value.includes('Nội dung bài báo')); assert.strictEqual(plays, 1);
  console.log('tabs test: OK'); w.close();
})().catch(e => { console.error(e); process.exit(1); });
