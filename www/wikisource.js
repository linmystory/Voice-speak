// Thư viện mở: Wikisource tiếng Việt qua API MediaWiki chính thức (nội dung mở CC-BY-SA / phạm vi công cộng).
// get(url) trả về văn bản (JSON) của một địa chỉ https; được tiêm từ ngoài để dễ kiểm thử.
(() => {
  const API = 'https://vi.wikisource.org/w/api.php';
  const url = o => API + '?' + Object.entries({ format: 'json', formatversion: '2', ...o }).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
  const json = async (get, o) => {
    const d = JSON.parse(await get(url(o)));
    if (d.error) throw new Error(d.error.info || 'Wikisource báo lỗi');
    return d;
  };
  const strip = s => String(s || '').replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#039;/g, "'").replace(/\s+/g, ' ').trim();

  async function search(get, q) {
    const d = await json(get, { action: 'query', list: 'search', srsearch: q, srnamespace: 0, srlimit: 20 });
    return (d.query?.search || []).map(r => ({ title: r.title, words: r.wordcount || 0, snippet: strip(r.snippet) }));
  }
  // Mục lục = các trang con "Tên/…"; không có trang con thì chính trang đó là một chương duy nhất.
  async function chapters(get, title) {
    const d = await json(get, { action: 'query', list: 'allpages', apprefix: title + '/', apnamespace: 0, aplimit: 500 });
    const subs = (d.query?.allpages || []).map(p => p.title).sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
    return subs.length ? subs : [title];
  }
  async function text(get, page, Parser) {
    const d = await json(get, { action: 'parse', page, prop: 'text', redirects: 1, disableeditsection: 1, disabletoc: 1 });
    const doc = new Parser().parseFromString(d.parse?.text || '', 'text/html');
    doc.querySelectorAll('style,script,table,.reference,.mw-editsection,.noprint,.navbox,.toc,.ws-noexport,.pagenum,.printfooter').forEach(n => n.remove());
    doc.querySelectorAll('br').forEach(b => b.replaceWith('\n'));
    const sel = 'h1,h2,h3,h4,p,li,dd,pre';
    const out = [...doc.querySelectorAll(sel)].filter(n => !n.querySelector(sel)).map(n => {
      const t = n.textContent.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
      return /^H[1-4]$/.test(n.tagName) && t && !/[.!?…:]$/.test(t) ? t + '.' : t;
    }).filter(Boolean);
    if (!out.length) throw new Error('Trang này không có nội dung để đọc');
    return out.join('\n').normalize('NFC');
  }
  // Tác giả: không giả định mã không gian tên, hỏi siteinfo rồi tìm không gian "Author"/"Tác giả".
  let authorNs = null;
  async function authorNamespace(get) {
    if (authorNs !== null) return authorNs;
    const d = await json(get, { action: 'query', meta: 'siteinfo', siprop: 'namespaces' });
    const hit = Object.values(d.query?.namespaces || {}).find(n => n.canonical === 'Author' || n.name === 'Tác giả' || n['*'] === 'Tác giả');
    if (!hit) throw new Error('Wikisource tiếng Việt không có mục Tác giả');
    return (authorNs = hit.id);
  }
  async function authors(get, q) {
    const ns = await authorNamespace(get);
    const d = await json(get, { action: 'query', list: 'search', srsearch: q, srnamespace: ns, srlimit: 20 });
    return (d.query?.search || []).map(r => ({ title: r.title, name: r.title.replace(/^[^:]+:/, ''), snippet: strip(r.snippet) }));
  }
  // Tác phẩm của một tác giả = các trang ở không gian chính mà trang tác giả liên kết tới
  async function authorWorks(get, authorTitle) {
    const d = await json(get, { action: 'parse', page: authorTitle, prop: 'links', redirects: 1 });
    const seen = new Set();
    return (d.parse?.links || []).filter(l => l.ns === 0 && l.exists !== false && !seen.has(l.title) && seen.add(l.title)).map(l => l.title);
  }
  const api = { search, chapters, text, authors, authorWorks };
  if (typeof module !== 'undefined') module.exports = api; else window.Wikisource = api;
})();
