const assert = require('assert'), O = require('../www/ocr.js');
const mk = (pageTexts, opts = {}) => {
  const st = { chunks: [], closed: 0, pages: [] };
  return Object.assign(st, { plugin: {
    ocrBegin: async () => ({ id: 'x1' }),
    ocrChunk: async ({ id, data }) => { assert.strictEqual(id, 'x1'); st.chunks.push(Buffer.from(data, 'base64')); },
    ocrOpen: async () => ({ pages: pageTexts.length }),
    ocrPage: async ({ page }) => { st.pages.push(page); if (opts.failAt === page) throw new Error('lỗi trang'); return { text: pageTexts[page] }; },
    ocrClose: async () => { st.closed++; }
  } });
};
(async () => {
  const data = new Uint8Array(2.3 * 1024 * 1024).map((_, i) => (i * 31) % 251);
  // nạp đủ và đúng thứ tự, đọc hết các trang, bỏ trang trống, luôn đóng phiên
  const a = mk(['Trang một.', '  ', 'Trang ba.']); const prog = [];
  const r = await O.run({ plugin: a.plugin, data: data.buffer, onProgress: m => prog.push(m), shouldStop: () => false });
  assert.strictEqual(Buffer.concat(a.chunks).compare(Buffer.from(data)), 0, 'ghép các mảnh ra đúng tệp gốc');
  assert(a.chunks.length === 4 && a.chunks.every(c => c.length <= 768 * 1024), 'cắt thành mảnh <= 768 KB');
  assert.deepStrictEqual([r.text, r.pages, r.processed], ['Trang một.\n\nTrang ba.', 3, 3]);
  assert.strictEqual(a.closed, 1, 'đóng phiên'); assert(prog.some(m => m.includes('trang 3/3')), 'có tiến độ từng trang');
  // dừng giữa chừng: giữ phần đã đọc
  const b = mk(['A.', 'B.', 'C.']); let n = 0;
  const r2 = await O.run({ plugin: b.plugin, data: data.buffer.slice(0, 100), shouldStop: () => ++n > 3 });
  assert.deepStrictEqual([r2.text, r2.processed, r2.pages], ['A.\n\nB.', 2, 3], 'dừng thì trả phần đã đọc'); assert.strictEqual(b.closed, 1);
  // dừng ngay khi đang nạp tệp
  const c = mk(['A.']); const r3 = await O.run({ plugin: c.plugin, data: data.buffer, shouldStop: () => true });
  assert.strictEqual(r3.text, ''); assert.strictEqual(c.closed, 1);
  // lỗi một trang: ném lỗi nhưng vẫn đóng phiên
  const d = mk(['A.', 'B.'], { failAt: 1 });
  await assert.rejects(() => O.run({ plugin: d.plugin, data: data.buffer.slice(0, 50), shouldStop: () => false }), /lỗi trang/); assert.strictEqual(d.closed, 1);
  await assert.rejects(() => O.run({ plugin: mk([]).plugin, data: new ArrayBuffer(61 * 1024 * 1024), shouldStop: () => false }), /60 MB/);
  console.log('ocr test: OK');
})().catch(e => { console.error(e); process.exit(1); });
