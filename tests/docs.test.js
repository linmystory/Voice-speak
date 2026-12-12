const assert = require('assert'), fs = require('fs'), JSZip = require('../www/jszip.min.js'), { JSDOM } = require('jsdom');
const D = require('../www/docs.js');
(async () => {
  assert.strictEqual(D.fromVni('Phuïng Sôn, MUÏC LUÏC, ñöôøng'), 'Phụng Sơn, MỤC LỤC, đường');
  const z = new JSZip();
  z.file('META-INF/container.xml', '<container><rootfiles><rootfile full-path="O/c.opf"/></rootfiles></container>');
  z.file('O/c.opf', '<package><manifest><item id="a" href="a.xhtml"/></manifest><spine><itemref idref="a"/></spine></package>');
  z.file('O/a.xhtml', '<html><body><h1>Chương 1</h1><p>Xin chào.</p></body></html>');
  const parts = await D.epub(JSZip, await z.generateAsync({ type: 'nodebuffer' }), new JSDOM('').window.DOMParser);
  assert.deepStrictEqual(parts, [{ title: 'Chương 1', text: 'Chương 1.\nXin chào.' }]);
  console.log('docs test: OK');
  if (process.argv[2]) {
    const lib = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const r = await D.pdf(lib, new Uint8Array(fs.readFileSync(process.argv[2])));
    console.log(r.length, r.map(p => p.title).join(' | ').slice(0, 900));
    console.log('header sót:', r.filter(p => /Trang [ivxl\d]+ |Khí Công Tâm Pháp 2 Phụng/.test(p.text)).length, 'VNI sót:', r.map(p => p.text).join('').match(/ñ|ö|uï/g)?.length || 0);
  }
})().catch(e => { console.error(e); process.exit(1); });
