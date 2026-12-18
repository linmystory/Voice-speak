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
  const lz = new JSZip();
  lz.file('META-INF/container.xml', '<container><rootfiles><rootfile full-path="c.opf"/></rootfiles></container>');
  lz.file('c.opf', '<package><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:language>en-US</dc:language></metadata><manifest><item id="a" href="a.xhtml"/></manifest><spine><itemref idref="a"/></spine></package>');
  lz.file('a.xhtml', '<html><body><h1>One</h1><p>Hi there.</p></body></html>');
  assert.strictEqual((await D.epub(JSZip, await lz.generateAsync({ type: 'nodebuffer' }), new JSDOM('').window.DOMParser)).lang, 'en', 'đọc ngôn ngữ của ePub');
  // truyện .txt: nhận chương, VNI, BOM; .docx; giải mã
  const t1 = D.txt('Lời nói đầu\n\nChương 1: Khởi đầu\nXin chào.\n\nChương 2: Tiếp theo\nTạm biệt.');
  assert.deepStrictEqual(t1.map(p => p.title), ['Mở đầu', 'Chương 1: Khởi đầu', 'Chương 2: Tiếp theo']);
  assert(t1[1].text.includes('Xin chào.'));
  assert.strictEqual(D.txt('Phuïng Sôn nói. '.repeat(30) + '\nChöông 1\nNoäi dung ñaây.')[1].title, 'Chương 1', 'tiêu đề VNI được đổi sang Unicode');
  assert.strictEqual(D.txt('Chỉ có một đoạn văn, không có chương.')[0].title, 'Mở đầu');
  assert.throws(() => D.txt('   \n  '), /không có chữ/);
  assert.strictEqual(D.decode(new Uint8Array([0xFF, 0xFE, 0x41, 0x00, 0x42, 0x00])), 'AB', 'UTF-16 LE có BOM');
  assert.strictEqual(D.decode(Buffer.from('Tiếng Việt', 'utf8')), 'Tiếng Việt');
  const dz = new JSZip();
  dz.file('word/document.xml', '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Chương 1</w:t></w:r></w:p><w:p><w:r><w:t>Xin </w:t></w:r><w:r><w:t>chào.</w:t></w:r></w:p></w:body></w:document>');
  const dp = await D.docx(JSZip, await dz.generateAsync({ type: 'nodebuffer' }), new JSDOM('').window.DOMParser);
  assert(dp.some(p => p.title === 'Chương 1' && p.text.includes('Xin chào.')), 'docx: ghép các đoạn chữ trong cùng một đoạn văn');
  await assert.rejects(() => D.docx(JSZip, Buffer.from('không phải zip')), /./);
  console.log('docs test: OK');
  if (process.argv[2]) {
    const lib = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const r = await D.pdf(lib, new Uint8Array(fs.readFileSync(process.argv[2])));
    console.log(r.length, r.map(p => p.title).join(' | ').slice(0, 900));
    console.log('header sót:', r.filter(p => /Trang [ivxl\d]+ |Khí Công Tâm Pháp 2 Phụng/.test(p.text)).length, 'VNI sót:', r.map(p => p.text).join('').match(/ñ|ö|uï/g)?.length || 0);
  }
})().catch(e => { console.error(e); process.exit(1); });
