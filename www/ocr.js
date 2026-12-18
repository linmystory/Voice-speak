// Điều khiển OCR cho PDF scan: nạp tệp xuống plugin native theo từng mảnh, rồi nhận dạng lần lượt từng trang.
// Dừng giữa chừng (shouldStop) thì trả về phần chữ đã đọc được.
(() => {
  const CHUNK = 768 * 1024; // byte mỗi mảnh (base64 khoảng 1 MB)
  const MAX = 60 * 1024 * 1024;
  const b64 = u8 => { // Uint8Array -> base64 (theo khối nhỏ để không tràn ngăn xếp)
    let s = '';
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  };
  async function run({ plugin, data, onProgress, shouldStop }) {
    const buf = new Uint8Array(data);
    if (buf.length > MAX) throw new Error('PDF quá lớn để đọc bằng OCR (trên 60 MB).');
    const note = m => { try { onProgress && onProgress(m); } catch { /* bỏ qua */ } };
    const { id } = await plugin.ocrBegin();
    try {
      for (let off = 0; off < buf.length; off += CHUNK) {
        if (shouldStop()) return { text: '', pages: 0, processed: 0 };
        note(`Đang nạp tệp… ${Math.min(100, Math.round(100 * off / buf.length))}%`);
        await plugin.ocrChunk({ id, data: b64(buf.subarray(off, off + CHUNK)) });
      }
      const { pages } = await plugin.ocrOpen({ id });
      const out = []; let processed = 0;
      for (let p = 0; p < pages; p++) {
        if (shouldStop()) break;
        note(`Đang nhận dạng chữ trang ${p + 1}/${pages}…`);
        const r = await plugin.ocrPage({ id, page: p });
        processed++;
        const t = String(r?.text || '').trim();
        if (t) out.push(t);
      }
      return { text: out.join('\n\n'), pages, processed };
    } finally {
      try { await plugin.ocrClose({ id }); } catch { /* đóng lỗi thì bỏ qua */ }
    }
  }
  const api = { run };
  if (typeof module !== 'undefined') module.exports = api; else window.Ocr = api;
})();
