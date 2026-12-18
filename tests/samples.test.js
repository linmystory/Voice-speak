// Chạy bộ đọc PDF thật (pdf.js) trên các tệp mẫu trong tests/fixtures.
const assert = require('assert'), fs = require('fs'), D = require('../www/docs.js');
const read = async (lib, name) => D.pdf(lib, new Uint8Array(fs.readFileSync('tests/fixtures/' + name + '.pdf')));
(async () => {
  const lib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  for (const [name, pages] of [['sample5', 5], ['sample10', 10]]) { // PDF văn bản nhiều trang: bỏ dòng "Page n of N" ở đầu các trang
    const t = (await read(lib, name)).map(p => p.text).join('\n');
    for (let n = 2; n <= pages; n++) assert(!t.includes(`Page ${n} of ${pages}`), `${name}: đầu trang ${n} phải bị bỏ`);
    assert(t.includes('Lorem ipsum dolor sit amet') && t.includes('deserunt mollit anim id est laborum.'), name + ': giữ nội dung');
  }
  const table = (await read(lib, 'sample-table'))[0].text;
  assert(table.includes('1 Alpha Type A $100.00 Active.') && table.includes('10 Kappa Type C $175.00 Pending.'), 'mỗi hàng bảng là một câu riêng');
  assert(table.includes('Monthly Report.') && table.includes('Jun $10,000 $7,500 $2,500'), 'tiêu đề bảng tách riêng, giữ đủ số liệu');
  const form = (await read(lib, 'sample-form'))[0].text;
  assert(form.startsWith('Sample Form.') && form.includes('Full Name:') && form.includes('testing PDF form field processing.'), 'biểu mẫu');
  for (const name of ['image-based-pdf-sample', 'scansmpl']) { // PDF chỉ có ảnh: phải báo SCAN để chuyển sang OCR
    await assert.rejects(() => read(lib, name), e => e.code === 'SCAN', name + ' phải báo SCAN');
  }
  console.log('samples test: OK');
})().catch(e => { console.error(e); process.exit(1); });
