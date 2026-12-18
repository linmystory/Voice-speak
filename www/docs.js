// Đọc tệp PDF / ePub thành danh sách phần [{title, text}]
(() => {
  const MARKS = { a: 'ùá,øà,ûả,õã,ïạ,êă,éắ,èằ,úẳ,üẵ,ëặ,ââ,áấ,àầ,åẩ,ãẫ,äậ', e: 'ùé,øè,ûẻ,õẽ,ïẹ,âê,áế,àề,åể,ãễ,äệ',
    o: 'ùó,øò,ûỏ,õõ,ïọ,âô,áố,àồ,åổ,ãỗ,äộ', u: 'ùú,øù,ûủ,õũ,ïụ', y: 'ùý,øỳ,ûỷ,õỹ', 'ô': 'ùớ,øờ,ûở,õỡ,ïợ', 'ö': 'ùứ,øừ,ûử,õữ,ïự' };
  const map = { 'ô': 'ơ', 'ö': 'ư', 'í': 'í', 'ì': 'ì', 'æ': 'ỉ', 'ó': 'ĩ', 'ò': 'ị', 'î': 'ỵ', 'ñ': 'đ' };
  for (const base in MARKS) for (const p of MARKS[base].split(',')) map[base + p[0]] = p[1];
  for (const [k, v] of Object.entries(map)) { map[k.toUpperCase()] = v.toUpperCase(); if (k[1]) map[k[0].toUpperCase() + k[1]] = v.toUpperCase(); }
  const rx = new RegExp(Object.keys(map).sort((a, b) => b.length - a.length).join('|'), 'g');
  const isVni = s => (s.match(/[ạ-ỹưđ]/gi) || []).length < s.length / 500 && (s.match(/[aeouy][ùøûõï]|ñ|ö/gi) || []).length > s.length / 200;
  const fromVni = s => s.replace(rx, m => map[m]);
  const HEAD = /^(chương|phần)\s+([ivxl]+|\d+)\b.{0,60}$/i;

  function parts(chapters) { // mỗi phần vừa ô văn bản
    return chapters.flatMap(({ title, text }) => {
      const out = [];
      while (text.length > 48000) {
        let cut = Math.max(text.lastIndexOf('\n', 48000), text.lastIndexOf('. ', 48000) + 1);
        if (cut < 24000) cut = text.lastIndexOf(' ', 48000);
        if (cut < 1) cut = 48000;
        out.push(text.slice(0, cut)); text = text.slice(cut).trim();
      }
      out.push(text);
      return out.filter(Boolean).map((t, i) => ({ title: out.length > 1 ? `${title} (${i + 1})` : title, text: t }));
    });
  }

  async function pdf(lib, data, progress) {
    const task = lib.getDocument({ data, isEvalSupported: false });
    try {
      const doc = await task.promise, pages = [];
      for (let n = 1; n <= doc.numPages; n++) {
        const page = await doc.getPage(n);
        const items = (await page.getTextContent()).items;
        pages.push(items.map(i => i.str + (i.hasEOL ? '\n' : '')).join('').split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean));
        page.cleanup();
        if (n % 20 === 0) progress?.(`Đang đọc trang ${n}/${doc.numPages}…`);
      }
      const all = pages.flat().join('\n');
      if (all.length < doc.numPages * 40) { const e = new Error('PDF này là bản scan (ảnh chụp), không có lớp chữ.'); e.code = 'SCAN'; throw e; }
      const fix = isVni(all) ? fromVni : s => s;
      // đầu/cuối trang lặp lại (header, footer, số trang)
      const key = l => l.replace(/\b([ivxl]+|\d+)\b/gi, '#');
      const edges = p => [...new Set([0, 1, p.length - 2, p.length - 1])].filter(i => p[i] !== undefined);
      // chỉ coi là đầu/cuối trang khi lặp ở ít nhất 1/4 số trang (hoặc là số trang thuần túy)
      const minRepeat = Math.max(3, Math.ceil(pages.length * 0.25));
      const PAGE_NO = /^(trang|page)?\s*([ivxl]+|\d{1,4})$/i;
      const count = {};
      pages.forEach(p => edges(p).forEach(i => count[key(p[i])] = (count[key(p[i])] || 0) + 1));
      const chapters = [{ title: 'Mở đầu', text: '' }];
      pages.forEach(p => {
        const drop = new Set(edges(p).filter(i => !HEAD.test(fix(p[i])) && (count[key(p[i])] >= minRepeat || PAGE_NO.test(p[i]))));
        const ls = p.filter((l, i) => !drop.has(i)).map(fix), words = s => s.split(' ').length;
        ls.forEach((line, i) => {
          if (i < 4 && HEAD.test(line) && !/\.{3}/.test(line)) chapters.push({ title: line, text: '' });
          const c = chapters[chapters.length - 1];
          // Dòng ngắn không dấu câu mà dòng sau cũng ngắn (hàng bảng, nhãn, tiêu đề, thơ): coi là một câu riêng để có ngắt nghỉ
          const alone = !/[.!?…:]$/.test(line) && !HEAD.test(line) && i + 1 < ls.length && words(line) <= 6 && words(ls[i + 1]) <= 8;
          const out = alone ? line + '.' : line;
          c.text += out + (/[.!?…:]$/.test(out) || HEAD.test(out) ? '\n' : ' ');
        });
      });
      return parts(chapters.map(c => ({ title: c.title, text: c.text.trim().normalize('NFC') })));
    } finally { await task.destroy(); }
  }

  async function epub(JSZip, data, Parser) {
    const zip = await JSZip.loadAsync(data);
    const read = async path => { const f = zip.file(path); if (!f) throw new Error('ePub thiếu tệp: ' + path); return f.async('string'); };
    const xml = async path => new Parser().parseFromString(await read(path), 'text/xml');
    if (zip.file('META-INF/encryption.xml')) {
      const methods = [...(await xml('META-INF/encryption.xml')).getElementsByTagNameNS('*', 'EncryptionMethod')];
      if (methods.some(m => !/obfuscation|pdf\/enc#RC/.test(m.getAttribute('Algorithm')))) throw new Error('Sách có khóa DRM, không đọc được.');
    }
    const opfPath = (await xml('META-INF/container.xml')).getElementsByTagNameNS('*', 'rootfile')[0].getAttribute('full-path');
    const opf = await xml(opfPath), dir = opfPath.replace(/[^/]*$/, '');
    const items = new Map([...opf.getElementsByTagNameNS('*', 'item')].map(i => [i.getAttribute('id'), i.getAttribute('href')]));
    const chapters = []; let total = 0;
    for (const ref of opf.getElementsByTagNameNS('*', 'itemref')) {
      const href = items.get(ref.getAttribute('idref'));
      if (!href) continue;
      const path = new URL(href, 'https://x/' + dir).pathname.slice(1);
      const html = await read(decodeURIComponent(path));
      if ((total += html.length) > 2e7) throw new Error('Sách quá lớn.');
      const doc = new Parser().parseFromString(html, 'text/html');
      const blocks = [...doc.body.querySelectorAll('h1,h2,h3,h4,p,li,div')].filter(n => !n.querySelector('h1,h2,h3,h4,p,li,div'));
      const text = blocks.map(n => n.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean).map(t => /[.!?…:]$/.test(t) ? t : t + '.').join('\n').normalize('NFC');
      if (text) chapters.push({ title: doc.querySelector('h1,h2,h3')?.textContent.trim() || `Phần ${chapters.length + 1}`, text });
    }
    const res = parts(chapters), lang = opf.getElementsByTagNameNS('*', 'language')[0]?.textContent.trim();
    if (lang) res.lang = lang.slice(0, 2).toLowerCase();
    return res;
  }

  // Truyện .txt: tự nhận biết tiêu đề chương, chuyển font VNI cũ, chia phần vừa ô đọc.
  const HEAD_TXT = /^(chương|chuong|chapter|hồi|quyển|phần|tập)\s+[\p{L}\d]+/iu;
  function txt(text) {
    text = String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    if (isVni(text)) text = fromVni(text);
    const chapters = [{ title: 'Mở đầu', text: '' }];
    for (const raw of text.split('\n')) {
      const line = raw.replace(/[ \t]+/g, ' ').trim();
      if (line && line.length <= 80 && HEAD_TXT.test(line)) chapters.push({ title: line, text: '' });
      chapters[chapters.length - 1].text += line + '\n';
    }
    const out = parts(chapters.map(c => ({ title: c.title, text: c.text.replace(/\n{3,}/g, '\n\n').trim().normalize('NFC') })));
    if (!out.length) throw new Error('Tệp không có chữ để đọc.');
    if (out.length > 1 && out[0].title.startsWith('Mở đầu') && !/^(chương|chuong|chapter|hồi|quyển|phần|tập)/i.test(out[1].title)) out.forEach((p, i) => { p.title = 'Phần ' + (i + 1); });
    return out;
  }
  async function docx(JSZip, data, Parser) {
    const zip = await JSZip.loadAsync(data), f = zip.file('word/document.xml');
    if (!f) throw new Error('Không phải tệp .docx hợp lệ.');
    const xml = await f.async('string');
    if (xml.length > 5e7) throw new Error('Tệp quá lớn.');
    const doc = new Parser().parseFromString(xml, 'text/xml');
    return txt([...doc.getElementsByTagNameNS('*', 'p')].map(p => [...p.getElementsByTagNameNS('*', 't')].map(t => t.textContent).join('')).join('\n'));
  }
  // Giải mã byte của tệp .txt: BOM UTF-16, UTF-8, không được thì Windows-1258 (tiếng Việt cũ)
  function decode(buf) {
    const b = new Uint8Array(buf);
    if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(b);
    if (b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(b);
    const u = new TextDecoder('utf-8').decode(b);
    if ((u.match(/\uFFFD/g) || []).length > u.length / 500) { try { return new TextDecoder('windows-1258').decode(b); } catch { /* giữ bản UTF-8 */ } }
    return u;
  }

  const api = { pdf, epub, txt, docx, decode, fromVni, isVni };
  if (typeof module !== 'undefined') module.exports = api; else window.Docs = api;
})();
