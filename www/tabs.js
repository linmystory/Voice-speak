// 4 tab dưới cùng; đọc báo và trang web dùng lại nút phát sẵn có.
(() => {
  const $ = id => document.getElementById(id);
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const app = document.querySelector('.app'), textCard = app.querySelector('.card');
  const input = $('textInput'), play = $('btnSpeak');
  const TABS = [['news', '📰', 'Đọc báo'], ['file', '📚', 'Sách & truyện'], ['tts', '🔊', 'Giọng nói'], ['web', '🌐', 'Trang web']];
  const CATS = [ // tên, VnExpress, Tuổi Trẻ
    ['Mới nhất', 'tin-moi-nhat', 'home'], ['Thời sự', 'thoi-su', 'thoi-su'], ['Thế giới', 'the-gioi', 'the-gioi'],
    ['Kinh tế', 'kinh-doanh', 'kinh-doanh'], ['Pháp luật', 'phap-luat', 'phap-luat'], ['Giáo dục', 'giao-duc', 'giao-duc'],
    ['Sức khỏe', 'suc-khoe', 'suc-khoe'], ['Đời sống', 'gia-dinh', 'nhip-song-tre'], ['Thể thao', 'the-thao', 'the-thao'],
    ['Giải trí', 'giai-tri', 'giai-tri'], ['Công nghệ', 'khoa-hoc-cong-nghe', 'nhip-song-so'], ['Xe', 'oto-xe-may', 'xe']];
  const slugs = (list, make) => list.split(' ').map(make);
  let PAPERS = [
    ['VnExpress', CATS.map(c => `https://vnexpress.net/rss/${c[1]}.rss`)],
    ['Tuổi Trẻ', CATS.map(c => `https://tuoitre.vn/${c[2]}.rss`)],
    ['Thanh Niên', slugs('home thoi-su the-gioi kinh-te thoi-su/phap-luat giao-duc suc-khoe doi-song the-thao giai-tri cong-nghe xe', x => `https://thanhnien.vn/rss/${x}.rss`)],
    ['Dân Trí', slugs('home xa-hoi the-gioi kinh-doanh phap-luat giao-duc suc-khoe doi-song the-thao giai-tri cong-nghe o-to-xe-may', x => `https://dantri.com.vn/rss/${x}.rss`)],
    // số = vị trí trong CATS; báo chỉ hiện ở danh mục có link
    ['VietNamNet', slugs('home thoi-su the-gioi kinh-doanh phap-luat giao-duc suc-khoe doi-song the-thao giai-tri cong-nghe oto-xe-may', x => x === 'home' ? 'https://vietnamnet.vn/home.rss' : `https://vietnamnet.vn/rss/${x}.rss`)],
    ['GenK (công nghệ)', { 0: 'https://genk.vn/rss/home.rss', 10: 'https://genk.vn/rss/cong-nghe.rss', 11: 'https://genk.vn/rss/xe.rss' }],
    ['VnEconomy', { 3: 'https://vneconomy.vn/tai-chinh.rss' }],
    ['CafeF', { 3: 'https://cafef.vn/tai-chinh-ngan-hang.rss' }],
    ['VietnamBiz', { 3: 'https://vietnambiz.vn/tai-chinh.rss' }]];
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  document.head.append(el('style', `.app{padding-bottom:calc(150px + env(safe-area-inset-bottom,0px))}
.dock{position:fixed;left:0;right:0;bottom:0;z-index:20;background:var(--bg-card);color:var(--text-main);border-top:1px solid var(--border);padding-bottom:env(safe-area-inset-bottom,0px)}.tabs{display:flex}.transport{display:flex;justify-content:center;align-items:center;gap:28px;padding:6px 0}.transport button{width:48px;height:48px;border-radius:50%;border:1px solid var(--border);background:var(--bg-input);color:var(--text-main);font-size:20px}.transport button:nth-child(2){width:60px;height:60px;font-size:24px;border:0;color:#04111a;background:linear-gradient(135deg,var(--accent),var(--accent-dim))}.transport button:disabled{opacity:.4}
.tabs button{flex:1;border:0;background:none;color:inherit;font-size:12px;padding:8px 2px;opacity:.6}.tabs button.on{opacity:1;font-weight:700}
.pane{padding:8px}.pane select,.pane input,.pane>button{width:100%;box-sizing:border-box;padding:10px;margin-bottom:8px;font-size:15px}
.item{display:block;width:100%;text-align:left;padding:12px;margin-bottom:6px;border:1px solid #8886;border-radius:10px;background:none;color:inherit;font-size:15px}
.item small{display:block;opacity:.7}.sx{position:fixed;inset:0;z-index:40;background:var(--bg-main);color:var(--text-main);overflow-y:auto;padding:calc(10px + env(safe-area-inset-top,0px)) 14px calc(28px + env(safe-area-inset-bottom,0px))}.sxbar{display:flex;align-items:center;gap:10px;margin-bottom:12px}.sxback{width:40px;height:40px;border-radius:50%;border:0;background:var(--bg-card);color:var(--text-main);font-size:20px}.sxtitle{font-size:24px;font-weight:600}.sxsearch{width:100%;box-sizing:border-box;padding:12px 16px;margin-bottom:14px;border-radius:24px;border:1px solid var(--border);background:var(--bg-card);color:var(--text-main);font-size:15px}.sxg{background:var(--bg-card);border:1px solid var(--border);border-radius:16px;margin-bottom:12px;overflow:hidden}.sxitem{display:flex;align-items:center;gap:12px;width:100%;box-sizing:border-box;padding:12px 14px;border:0;border-top:1px solid var(--border);background:none;color:inherit;text-align:left;font-size:15px}.sxg>.sxitem:first-child,.sxsub>.sxitem:first-child{border-top:0}.sxic{width:36px;height:36px;border-radius:50%;background:var(--bg-input);display:flex;align-items:center;justify-content:center;font-size:18px;flex:none}.sxt{flex:1;min-width:0}.sxt b{display:block;font-weight:500}.sxt small{display:block;color:var(--text-dim);font-size:13px;margin-top:1px}.sxg .sxt small{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.sxch{color:var(--text-dim);font-size:22px}.sxsw{appearance:none;-webkit-appearance:none;flex:none;width:42px;height:24px;border-radius:12px;background:var(--bg-input);border:1px solid var(--border);position:relative;margin:0}.sxsw::after{content:'';position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:var(--text-dim);transition:left .15s}.sxsw:checked{background:var(--accent);border-color:transparent}.sxsw:checked::after{left:21px;background:#04111a}.sxsw:disabled{opacity:.4}.sxsub{background:var(--bg-card);border:1px solid var(--border);border-radius:16px;padding:8px 14px}.sxsub .field{margin:10px 0}.sg{margin-top:16px}.srow{display:flex;gap:10px;align-items:flex-start;padding:8px 0;color:var(--text-main);font-size:15px}.srow input{width:20px;height:20px;margin-top:2px;flex:none}.srow small{display:block;color:var(--text-dim);font-size:12px;margin-top:2px}.sbtn{display:block;width:100%;box-sizing:border-box;margin-top:8px;padding:10px;border:1px solid var(--border);border-radius:12px;background:var(--bg-card);color:var(--text-main);font-size:14px}.blist{margin-top:8px}.oline select,.oline input{width:100%;box-sizing:border-box;margin:4px 0;padding:10px;font-size:15px;background:var(--bg-input);color:var(--text-main);border:1px solid var(--border);border-radius:10px}.bhead{font-size:14px;margin-bottom:4px;color:var(--text-main)}.brow{display:flex;justify-content:space-between;gap:8px;align-items:flex-start;padding:6px 0;border-top:1px solid var(--border);font-size:14px;color:var(--text-main);word-break:break-word}.brow small{display:block;color:var(--text-dim);font-size:12px}.brow button{flex:none;border:0;background:none;color:var(--text-dim);font-size:16px;padding:4px 8px}.sver{display:block;margin-top:12px;color:var(--text-dim);font-size:12px}.item.now{border:2px solid}.bar{position:sticky;top:env(safe-area-inset-top,0px);z-index:10;background:var(--bg-main);color:var(--text-main);padding:4px 0 2px}.bar>button{width:100%;box-sizing:border-box;margin:0 0 6px;padding:10px}.bar button,.pane>button{background:var(--bg-card);color:var(--text-main);border:1px solid var(--border);border-radius:12px;font-size:15px}.bar input,.pane input[type=file]{color:var(--text-main)}.row{display:flex;gap:6px;margin-bottom:6px}.row>*{flex:1;margin:0!important;padding:10px}`));
  const pane = el('div', '', 'pane'), nav = el('nav', '', 'tabs');
  app.append(pane);
  const playerCard = play.closest('.card'), dock = el('div', '', 'dock'), transport = el('div', '', 'transport');
  const [prevB, midB, nextB] = ['⏮', '▶', '⏭'].map(x => el('button', x));
  prevB.setAttribute('aria-label', 'Trước'); midB.setAttribute('aria-label', 'Phát hoặc dừng'); nextB.setAttribute('aria-label', 'Tiếp');
  let stepFn = null; // chuyển bài/chương của tab đang mở
  prevB.onclick = () => stepFn?.(-1); nextB.onclick = () => stepFn?.(1); midB.onclick = () => play.click();
  const syncPlay = () => { midB.textContent = play.classList.contains('speaking') ? '⏹' : '▶'; midB.disabled = play.disabled; };
  new MutationObserver(syncPlay).observe(play, { attributes: true, attributeFilter: ['class', 'disabled'] }); syncPlay();
  transport.append(prevB, midB, nextB); dock.append(transport, nav); document.body.append(dock);

  async function get(url, ms = 15000) { // ms: thời gian chờ đọc; máy chủ chậm (Gutendex) cho chờ lâu hơn
    if (!/^https:\/\//i.test(url)) throw new Error('Chỉ hỗ trợ địa chỉ https://');
    const http = window.Capacitor?.Plugins?.CapacitorHttp;
    if (!http) throw new Error('Chức năng này chỉ chạy trong app Android');
    let r;
    try { r = await http.get({ url, responseType: 'text', connectTimeout: Math.min(ms, 15000), readTimeout: ms }); }
    catch (e) { throw new Error(/time ?out/i.test(String(e?.message || e)) ? 'Hết thời gian chờ máy chủ. Hãy kiểm tra mạng rồi thử lại.' : (e?.message || 'Lỗi mạng')); }
    if (r.url && !/^https:\/\//i.test(r.url)) throw new Error('Trang chuyển hướng sang địa chỉ không an toàn');
    if (r.status !== 200 || r.data == null) throw new Error('Không tải được (mã ' + r.status + ')');
    if (typeof r.data !== 'string') r.data = JSON.stringify(r.data);
    if (r.data.length > 3e6) throw new Error('Trang quá lớn');
    return r.data;
  }

  // Danh sách báo tải từ GitHub; lỗi thì giữ bản đã lưu hoặc bản có sẵn
  const valid = list => Array.isArray(list) && list.length > 0 && list.length <= 40 && list.every(p =>
    Array.isArray(p) && typeof p[0] === 'string' && p[1] && Object.values(p[1]).every(u => typeof u === 'string' && u.startsWith('https://')));
  const cached = load('papers', null);
  if (valid(cached)) PAPERS = cached;
  async function refreshPapers() {
    try {
      const source = (await (await fetch('papers-url.txt')).text()).trim();
      if (!source.startsWith('https://raw.githubusercontent.com/')) return false;
      const list = JSON.parse(await get(source)).papers;
      if (!valid(list) || JSON.stringify(list) === JSON.stringify(PAPERS)) return false;
      PAPERS = list; save('papers', list);
      return true;
    } catch { return false; }
  }

  // Chỉ SÁCH (PDF/ePub) được ghi nhớ. Báo, văn bản, trang web nghe xong không lưu gì.
  const listened = () => { const l = load('listenedBooks', []); return Array.isArray(l) ? l : []; };
  const bookAt = name => listened().find(b => b.name === name)?.at ?? -1;
  let renderListened = () => {};
  const heardOf = name => new Set(listened().find(b => b.name === name)?.heard || []);
  function rememberBook(name, kind, at, title, total) {
    const heard = [...heardOf(name).add(at)].filter(i => i < total).sort((a, b) => a - b);
    save('listenedBooks', [{ name, kind, at, title, total, heard, time: Date.now() }, ...listened().filter(b => b.name !== name)].slice(0, 100));
    renderListened();
  }
  try { ['readLinks', 'lastArticle'].concat(Object.keys(localStorage).filter(k => k.startsWith('pos:'))).forEach(k => localStorage.removeItem(k)); } catch {}

  let request = 0; // chỉ lần bấm mới nhất được phát
  async function readUrl(url, status) {
    const mine = ++request;
    status.textContent = 'Đang tải bài…';
    try {
      const doc = new DOMParser().parseFromString(await get(url), 'text/html');
      const art = new window.Readability(doc).parse();
      const body = new DOMParser().parseFromString(art?.content || '', 'text/html');
      body.querySelectorAll('figure,figcaption,table,script,style').forEach(n => n.remove());
      const blocks = [...body.querySelectorAll('h1,h2,h3,p,li')].filter(n => !n.querySelector('p,li'))
        .map(n => n.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean)
        .map(t => /[.!?…:]$/.test(t) ? t : t + '.');
      if (mine !== request) return false;
      if (play.disabled) throw new Error('Bộ đọc đang bận hoặc chưa sẵn sàng, thử lại sau');
      if (!blocks.length) throw new Error('Không tìm thấy nội dung bài');
      return await send((art.title ? [art.title.trim().replace(/[.!?…:]?$/, '.')] : []).concat(blocks).join('\n'), status, mine);
    } catch (e) { if (mine === request) status.textContent = e.message; return false; }
  }

  async function send(full, status, mine, onSegment, lang) {
    if (play.disabled) { status.textContent = 'Bộ đọc đang bận, thử lại sau.'; return false; }
    if (play.classList.contains('speaking')) {
      play.click(); // dừng bài cũ rồi phát ngay nội dung mới
      for (let i = 0; i < 30 && play.classList.contains('speaking'); i++) await new Promise(r => setTimeout(r, 100));
      if (mine !== request || play.classList.contains('speaking')) return false;
    }
    if (window.TTSApp?.useVoiceLang) { // sách nước ngoài cần giọng đúng ngôn ngữ; nguồn khác thì trả về giọng đã chọn
      if (lang && !window.TTSApp.useVoiceLang(lang)) { status.textContent = `Máy chưa có giọng đọc cho ngôn ngữ "${lang}". Hãy cài giọng này cho bộ đọc rồi thử lại.`; return false; }
      if (!lang) window.TTSApp.restoreVoice?.();
    }
    if (Array.isArray(full)) { // nhiều chương: native tự sang chương kế, kể cả khi tắt màn hình
      if (window.TTSApp) window.TTSApp.setSegments(full, onSegment);
      else { input.value = full[0].text.slice(0, input.maxLength > 0 ? input.maxLength : 50000); input.dispatchEvent(new Event('input', { bubbles: true })); }
      play.click(); status.textContent = ''; return true;
    }
    const text = full.slice(0, 200000);
    if (window.TTSApp) window.TTSApp.setText(text); // đọc thẳng, không ghi vào ô nhập
    else { input.value = text.slice(0, input.maxLength > 0 ? input.maxLength : 50000); input.dispatchEvent(new Event('input', { bubbles: true })); }
    play.click();
    status.textContent = '';
    return true;
  }

  const mark = (list, i) => [...list.children].forEach((b, n) => b.classList.toggle('now', n === i));

  const books = {}; // mỗi loại (pdf, epub, txt, wiki, gut) giữ một sách đang mở
  const KINDS = [['pdf', 'Sách PDF'], ['epub', 'Sách ePub'], ['txt', 'Truyện .txt/.docx'], ['wiki', 'Thư viện mở: Wikisource (tiếng Việt)'], ['gut', 'Thư viện mở: Gutenberg (sách nước ngoài)']];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function getBinary(url) { // tải tệp nhị phân (ePub) qua CapacitorHttp, trả về Uint8Array
    if (!/^https:\/\//i.test(url)) throw new Error('Chỉ hỗ trợ địa chỉ https://');
    const http = window.Capacitor?.Plugins?.CapacitorHttp;
    if (!http) throw new Error('Chức năng này chỉ chạy trong app Android');
    const r = await http.get({ url, responseType: 'blob', connectTimeout: 15000, readTimeout: 60000 });
    if (r.status !== 200 || typeof r.data !== 'string') throw new Error('Không tải được sách (mã ' + r.status + ')');
    if (r.data.length > 6e7) throw new Error('Sách quá lớn');
    const bin = atob(r.data.replace(/^data:[^,]*,/, '')), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  const offKey = (k, id) => 'off:' + k + ':' + id;
  async function savedBooks(k) {
    const keys = (await window.Store.keys()).filter(x => String(x).startsWith('off:' + k + ':'));
    return (await Promise.all(keys.map(x => window.Store.get(x)))).filter(Boolean).sort((a, b) => b.savedAt - a.savedAt);
  }

  function showFile(status) {
    const bar = el('div', '', 'bar'), kind = el('select'), pick = el('input'), list = el('div');
    KINDS.forEach(([v, n]) => kind.append(new Option(n, v)));
    kind.value = load('kind', 'pdf'); if (!kind.value) kind.value = 'pdf'; pick.type = 'file';
    let box = null, dl = null; // box: danh sách chương; dl: tiến trình tải về máy
    const paint = () => { // ✓ chương đã nghe, viền chương đang đọc
      const book = books[kind.value]; if (!box || !book) return;
      const heard = heardOf(book.name);
      [...box.children].forEach((b, n) => { b.textContent = (heard.has(n) ? '✓ ' : '') + book.parts[n].title; b.classList.toggle('now', n === book.at); });
    };
    const open = async i => {
      const type = kind.value, book = books[type], part = book?.parts[i];
      if (!part) { status.textContent = 'Không còn chương.'; return; }
      const mine = ++request;
      try {
        // Gom chương i và các chương sau vào MỘT hàng đợi (tối đa 600.000 ký tự; chương phải tải mạng: 3 chương)
        const segs = []; let total = 0; const lazy = part.text === undefined, last = Math.min(book.parts.length, lazy ? i + 3 : book.parts.length);
        status.textContent = lazy ? 'Đang tải chương…' : '';
        const bodies = lazy ? await Promise.all(book.parts.slice(i, last).map((p, k) => p.text !== undefined ? p.text : window.Wikisource.text(get, p.page, DOMParser).then(x => (p.text = x), e => { if (k === 0) throw e; return undefined; }))) : null;
        if (mine !== request) return;
        for (let j = i; j < last && total < 600000; j++) {
          const body = lazy ? bodies[j - i] : book.parts[j].text;
          if (body === undefined) break;
          segs.push({ title: book.parts[j].title, text: body }); total += body.length;
        }
        const onSeg = k => { const at = i + k; book.at = at; rememberBook(book.name, type, at, book.parts[at].title, book.parts.length); if (kind.value === type) paint(); };
        if (await send(segs, status, mine, onSeg, book.lang)) onSeg(0);
      } catch (e) { if (mine === request) status.textContent = e.message; }
    };
    const openBook = (k, b) => { books[k] = { ...b, at: bookAt(b.name) }; render(); };
    const loadWork = async title => { // mục lục Wikisource
      status.textContent = 'Đang tải mục lục…';
      try {
        const ch = await window.Wikisource.chapters(get, title), name = 'Wikisource: ' + title;
        openBook('wiki', { id: title, name, title, lang: 'vi', parts: ch.map(c => ({ title: c.startsWith(title + '/') ? c.slice(title.length + 1) : c, page: c })) });
      } catch (e) { status.textContent = e.message; }
    };
    const loadGut = async r => { // tải ePub Gutenberg rồi đọc bằng phần ePub có sẵn
      status.textContent = 'Đang tải sách…';
      try {
        const data = await getBinary(r.epub);
        const parts0 = await window.Docs.epub(window.JSZip, data, DOMParser), parts = window.Gutenberg.clean(parts0);
        openBook('gut', { id: String(r.id), name: 'Gutenberg: ' + r.title, title: r.title, lang: parts0.lang || r.lang || 'en', parts });
      } catch (e) { status.textContent = 'Không mở được: ' + e.message; }
    };
    const resultBtn = (title, sub, fn) => { const b = el('button', title, 'item'); if (sub) b.append(el('small', sub)); b.onclick = fn; return b; };
    const searchUi = () => {
      const k = kind.value, form = el('div'), inp = el('input'), go = el('button', 'Tìm', 'sbtn'), res = el('div'), savedBox = el('div');
      const mode = el('select'), lang = el('select');
      inp.type = 'search'; inp.placeholder = k === 'wiki' ? 'Tên truyện hoặc tên tác giả' : 'Tên sách hoặc tác giả';
      [inp, mode, lang].forEach(x => { x.style.cssText = 'width:100%;box-sizing:border-box;padding:12px;margin:6px 0;border-radius:12px;border:1px solid var(--border);background:var(--bg-card);color:var(--text-main);font-size:15px'; });
      if (k === 'wiki') { mode.append(new Option('Tìm theo tên truyện', 'work'), new Option('Tìm theo tên tác giả', 'author')); form.append(mode); }
      if (k === 'gut') { [['en', 'Tiếng Anh'], ['fr', 'Tiếng Pháp'], ['de', 'Tiếng Đức'], ['vi', 'Tiếng Việt'], ['', 'Mọi ngôn ngữ']].forEach(([v, n]) => lang.append(new Option(n, v))); form.append(lang); }
      form.append(inp, go);
      const run = async () => {
        const q = inp.value.trim(); if (!q) return;
        status.textContent = 'Đang tìm…'; res.replaceChildren();
        try {
          if (k === 'gut') {
            const found = await window.Gutenberg.search(get, q, lang.value);
            status.textContent = !found.length ? 'Không tìm thấy sách có ePub.' : found.fallback ? 'Gutendex phản hồi chậm nên đang dùng danh mục chính thức của Gutenberg (chưa lọc được theo ngôn ngữ).' : 'Nguồn: Project Gutenberg (sách thuộc phạm vi công cộng).';
            found.forEach(r => res.append(resultBtn(r.title, [r.authors, r.lang, r.downloads ? r.downloads.toLocaleString('vi-VN') + ' lượt tải' : ''].filter(Boolean).join(' · '), () => loadGut(r))));
          } else if (mode.value === 'author') {
            const found = await window.Wikisource.authors(get, q);
            status.textContent = found.length ? 'Chọn tác giả để xem tác phẩm.' : 'Không tìm thấy tác giả.';
            found.forEach(a => res.append(resultBtn(a.name, a.snippet, async () => {
              status.textContent = 'Đang tải tác phẩm…'; res.replaceChildren();
              try {
                const works = await window.Wikisource.authorWorks(get, a.title);
                status.textContent = works.length ? `Tác phẩm của ${a.name} (${works.length}):` : 'Chưa thấy tác phẩm nào được liên kết.';
                works.forEach(w => res.append(resultBtn(w, '', () => loadWork(w))));
              } catch (e) { status.textContent = e.message; }
            })));
          } else {
            const found = await window.Wikisource.search(get, q);
            status.textContent = found.length ? 'Nguồn: Wikisource (nội dung mở, giấy phép CC-BY-SA).' : 'Không tìm thấy.';
            found.forEach(r => res.append(resultBtn(r.title, (r.words ? r.words.toLocaleString('vi-VN') + ' từ · ' : '') + r.snippet, () => loadWork(r.title))));
          }
        } catch (e) { status.textContent = e.message; }
      };
      go.onclick = run; inp.onkeydown = e => { if (e.key === 'Enter') run(); };
      const renderSaved = async () => { // truyện đã tải về máy: mở được khi không có mạng
        savedBox.replaceChildren();
        let recs = []; try { recs = await savedBooks(k); } catch { /* không có kho: bỏ qua */ }
        if (!recs.length) return;
        savedBox.append(el('div', 'Đã tải về máy', 'bhead'));
        recs.forEach(rec => {
          const row = el('div', '', 'brow'), b = resultBtn('💾 ' + rec.title, rec.parts.length + ' chương · ' + (rec.bytes / 1048576).toFixed(1) + ' MB', () => openBook(k, { id: rec.id, name: rec.name, title: rec.title, lang: rec.lang, parts: rec.parts, offline: true }));
          const del = el('button', '✕'); del.setAttribute('aria-label', 'Xóa khỏi máy');
          del.onclick = async () => { await window.Store.del(offKey(k, rec.id)); renderSaved(); };
          b.style.flex = '1'; row.append(b, del); savedBox.append(row);
        });
      };
      list.append(form, res, savedBox); renderSaved();
    };
    const downloadUi = book => { // nút Tải về máy / Hủy / Xóa bản đã tải
      const k = kind.value, row = el('div'), btn = el('button', '', 'sbtn');
      row.append(btn);
      const refresh = async () => {
        let rec = null; try { rec = await window.Store.get(offKey(k, book.id)); } catch { /* không có kho */ }
        if (dl) { btn.textContent = 'Hủy tải'; btn.onclick = () => { dl.cancel = true; }; return; }
        if (rec) { btn.textContent = '🗑 Xóa bản đã tải về máy'; btn.onclick = async () => { await window.Store.del(offKey(k, book.id)); refresh(); }; }
        else {
          btn.textContent = '💾 Tải về máy (đọc không cần mạng)';
          btn.onclick = async () => {
            dl = { cancel: false }; refresh();
            try {
              const parts = [];
              for (let i = 0; i < book.parts.length; i++) {
                if (dl.cancel) throw new Error('Đã hủy tải.');
                let text = book.parts[i].text;
                if (text === undefined) { status.textContent = `Đang tải về máy ${i + 1}/${book.parts.length}…`; text = await window.Wikisource.text(get, book.parts[i].page, DOMParser); book.parts[i].text = text; await sleep(300); }
                parts.push({ title: book.parts[i].title, text });
              }
              const bytes = parts.reduce((n, p) => n + p.text.length * 2, 0);
              await window.Store.put(offKey(k, book.id), { id: book.id, name: book.name, title: book.title, lang: book.lang, parts, savedAt: Date.now(), bytes });
              status.textContent = 'Đã tải về máy: ' + book.title;
            } catch (e) { status.textContent = e.message; }
            dl = null; refresh();
          };
        }
      };
      refresh(); return row;
    };
    const render = () => {
      const k = kind.value, book = books[k];
      pick.hidden = k === 'wiki' || k === 'gut';
      pick.accept = { pdf: '.pdf,application/pdf', epub: '.epub,application/epub+zip', txt: '.txt,.docx,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document' }[k] || '';
      list.replaceChildren(); box = null;
      if ((k === 'wiki' || k === 'gut') && !book) { status.textContent = k === 'wiki' ? 'Tìm truyện miễn phí, hợp pháp trên Wikisource.' : 'Tìm sách miễn phí, thuộc phạm vi công cộng trên Gutenberg.'; searchUi(); return; }
      status.textContent = book ? book.name : 'Chọn một tệp.';
      if (k === 'wiki' || k === 'gut') {
        const back = el('button', '← Tìm khác', 'sbtn'); back.onclick = () => { delete books[k]; render(); };
        list.append(back, downloadUi(book));
      }
      box = el('div'); list.append(box);
      book?.parts.forEach((part, i) => { const b = el('button', part.title, 'item'); b.onclick = () => open(i); box.append(b); });
      paint();
    };
    let opening = 0;
    // PDF scan (ảnh chụp): nhận dạng chữ bằng ML Kit qua plugin native. Dừng giữa chừng thì dùng phần đã đọc.
    const ocrFlow = async (f, data, mine) => {
      const plugin = window.Capacitor?.Plugins?.PdfOcr;
      if (!plugin || !window.Ocr) throw new Error('PDF này là bản scan (ảnh chụp). Bản app này chưa có OCR.');
      const key = 'ocr:' + f.name + ':' + f.size;
      try { const c = await window.Store.get(key); if (c?.parts) return c.parts; } catch { /* không có kho */ }
      if (!confirm('PDF này là bản scan (ảnh chụp), cần nhận dạng chữ (OCR): khoảng vài giây mỗi trang, cần Google Play services. Bạn có thể bấm Dừng giữa chừng để dùng phần đã đọc. Tiếp tục?')) throw new Error('Đã hủy.');
      let stop = false;
      const stopBtn = el('button', '⏹ Dừng OCR và dùng phần đã đọc', 'sbtn'); stopBtn.onclick = () => { stop = true; };
      list.replaceChildren(stopBtn);
      const r = await window.Ocr.run({ plugin, data, onProgress: m => { if (mine === opening) status.textContent = m; }, shouldStop: () => stop || mine !== opening });
      if (!r.text.trim()) throw new Error('OCR không đọc được chữ nào.');
      const parts = window.Docs.txt(r.text);
      if (r.processed === r.pages) { try { await window.Store.put(key, { parts }); } catch { /* không lưu được thì thôi */ } }
      return parts;
    };
    kind.onchange = () => { opening++; pick.value = ''; save('kind', kind.value); render(); }; // bỏ tên tệp của loại kia
    pick.onchange = async () => {
      const f = pick.files[0], mine = ++opening, type = kind.value;
      if (!f) return;
      status.textContent = 'Đang mở…';
      try {
        if (f.size > 8e7) throw new Error('Tệp quá lớn (trên 80 MB).');
        const data = await f.arrayBuffer();
        let parts;
        if (type === 'epub') parts = await window.Docs.epub(window.JSZip, data, DOMParser);
        else if (type === 'txt') parts = /\.docx$/i.test(f.name) ? await window.Docs.docx(window.JSZip, data, DOMParser) : window.Docs.txt(window.Docs.decode(data));
        else {
          const lib = window.__pdfjs || await import('./pdf.min.js');
          lib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';
          try { parts = await window.Docs.pdf(lib, data, m => { status.textContent = m; }); }
          catch (e) { if (e.code !== 'SCAN') throw e; parts = await ocrFlow(f, data, mine); } // PDF scan: thử OCR
        }
        if (mine !== opening) return;
        books[type] = { name: f.name, parts, at: bookAt(f.name) }; render();
      } catch (e) { if (mine === opening) status.textContent = 'Không mở được: ' + e.message; }
    };
    bar.append(kind); stepFn = d => open((books[kind.value]?.at ?? -1) + d);
    pane.append(bar, pick, status, list); render();
  }

  let listing = 0;
  async function showNews(cat, paper, list, status, news) {
    const mine = ++listing;
    news.items = []; news.at = -1;
    list.replaceChildren(); status.textContent = 'Đang tải tin…';
    const sources = PAPERS.filter((p, i) => paper < 0 || i === paper).map(p => [p[0], p[1][cat]]).filter(s => s[1]);
    if (!sources.length) { status.textContent = 'Báo này không có danh mục đã chọn.'; return; }
    const results = await Promise.allSettled(sources.map(async ([name, url], n) => {
      const plain = s => new DOMParser().parseFromString(s, 'text/html').body.textContent.trim();
      const tag = (block, tagName) => {
        const m = block.match(new RegExp('<' + tagName + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tagName + '>', 'i'));
        return m ? m[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1').trim() : '';
      };
      const parse = xml => [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].map(m => ({
        name, title: plain(tag(m[0], 'title')), link: plain(tag(m[0], 'link')),
        time: Date.parse(tag(m[0], 'pubDate').replace(/(\+07|GMT\+7)$/, '+0700')) || 0 })).filter(a => a.title && a.link);
      let text = await get(url), items = parse(text);
      // "Mới nhất" đọc ra 0 bài: thử kênh Thời sự của cùng báo
      const spare = PAPERS.find(p => p[0] === name)?.[1][1];
      if (!items.length && cat === 0 && spare && spare !== url) { text = await get(spare); items = parse(text); }
      if (!items.length) throw new Error('không có bài; nội dung đầu: ' + text.slice(0, 50).replace(/\s+/g, ' '));
      return items;
    }));
    if (mine !== listing) return;
    const failed = sources.map((s, i) => results[i].status === 'rejected' ? s[0] + ' (' + (results[i].reason?.message || 'lỗi') + ')' : '').filter(Boolean);
    status.textContent = failed.length ? 'Không tải được: ' + failed.join('; ') : '';
    news.items = results.flatMap(r => r.value || []).sort((a, b) => b.time - a.time).slice(0, 150);
    news.items.forEach((a, i) => {
      const b = el('button', a.title, 'item');
      b.append(el('small', a.name + (a.time ? ' · ' + new Date(a.time).toLocaleString('vi-VN') : '')));
      b.onclick = () => news.open(i);
      list.append(b);
    });
  }

  function show(id) {
    request++; listing++; stepFn = null;
    if (id === 'tts') window.TTSApp?.clearText(); // quay lại ô nhập: nút Phát đọc chữ trong ô
    textCard.hidden = id !== 'tts';
    const lists = id === 'news' || id === 'file';
    playerCard.hidden = lists; transport.hidden = !lists;
    pane.replaceChildren();
    [...nav.children].forEach(b => b.classList.toggle('on', b.dataset.id === id));
    save('tab', id);
    const status = el('p'); status.setAttribute('role', 'status');
    if (id === 'news') {
      const bar = el('div', '', 'bar'), row = el('div', '', 'row'), paper = el('select'), select = el('select'), list = el('div');
      const fill = () => { paper.replaceChildren(new Option('Tất cả báo', -1)); PAPERS.forEach((p, i) => paper.append(new Option(p[0], i))); };
      fill();
      CATS.forEach((c, i) => select.append(new Option(c[0], i)));
      const news = { items: [], at: -1, open: async i => {
        const a = news.items[i];
        if (!a) { status.textContent = 'Không còn bài.'; return; }
        news.at = i; mark(list, i);
        await readUrl(a.link, status);
      } };
      paper.onchange = select.onchange = () => showNews(+select.value, +paper.value, list, status, news);
      const reload = el('button', '🔄 Làm mới');
      reload.onclick = async () => { if (await refreshPapers()) fill(); select.onchange(); };
      row.append(paper, select); bar.append(row, reload); stepFn = d => news.open(news.at + d);
      pane.append(bar, status, list); select.onchange();
      refreshPapers().then(changed => { if (changed && paper.isConnected) { fill(); select.onchange(); } });
    } else if (id === 'web') {
      const url = el('input'); url.type = 'url'; url.placeholder = 'Dán link https://…';
      const go = el('button', '▶️ Đọc trang này'); go.onclick = () => readUrl(url.value.trim(), status);
      pane.append(url, go, status);
    } else if (id === 'file') showFile(status);
  }

  TABS.forEach(([id, icon, name]) => { const b = el('button', icon + ' ' + name); b.dataset.id = id; b.onclick = () => show(id); nav.append(b); });
  // ===== Cài đặt: trang toàn màn hình kiểu Google/Claude (nhóm bo góc, dòng có biểu tượng + giá trị, trang con) =====
  const orig = $('settingsPanel'), boxes = {};
  let panel = orig; // nơi row/flag/act đang thêm phần tử vào
  const ov = el('div', '', 'sx'), bar = el('div', '', 'sxbar'), back = el('button', '←', 'sxback'), ttl = el('div', 'Cài đặt', 'sxtitle');
  back.setAttribute('aria-label', 'Quay lại'); bar.append(back, ttl);
  const search = el('input', '', 'sxsearch'); search.placeholder = 'Tìm trong cài đặt'; search.type = 'search';
  const mainEl = el('div'), subs = {};
  ov.hidden = true; ov.append(bar, search, mainEl); document.body.append(ov);
  const sub = (id, title) => { const d = el('div', '', 'sxsub'); d.hidden = true; d.dataset.title = title; subs[id] = d; ov.append(d); return d; };
  const group = () => { const g = el('div', '', 'sxg'); mainEl.append(g); return g; };
  const selText = id => $(id)?.selectedOptions?.[0]?.textContent?.trim() || '';

  const row = (title, hint, icon) => { // dòng có công tắc bên phải
    const r = el('label', '', 'sxitem'), t = el('span', '', 'sxt'), box = el('input', '', 'sxsw');
    if (icon) r.append(el('span', icon, 'sxic'));
    t.append(el('b', title)); if (hint) t.append(el('small', hint));
    box.type = 'checkbox'; r.append(t, box); r.dataset.q = (title + ' ' + (hint || '')).toLowerCase(); panel.append(r); return box;
  };
  const flag = (key, title, hint, icon) => {
    const box = boxes[key] = row(title, hint, icon);
    try { box.checked = localStorage.getItem(key) === '1'; } catch {}
    box.onchange = () => { try { localStorage.setItem(key, box.checked ? '1' : '0'); } catch {} if (key === 'keepAwake') applyWake(); };
    return box;
  };
  const sums = []; // [phần tử small, hàm tính giá trị] để làm mới khi quay về trang chính
  const refreshSums = () => sums.forEach(([sm, fn]) => { try { sm.textContent = fn(); } catch {} });
  const item = (icon, title, summary, onClick) => {
    const g = el('button', '', 'sxitem'), t = el('span', '', 'sxt'), sm = el('small', summary ? summary() : '');
    t.append(el('b', title), sm); g.append(el('span', icon, 'sxic'), t);
    if (onClick && onClick !== 'plain') g.append(el('span', '›', 'sxch'));
    if (summary) sums.push([sm, summary, g, title]);
    g.dataset.q = title.toLowerCase(); if (typeof onClick === 'function') g.onclick = onClick; return g;
  };

  // 1) Giọng đọc: dời nguyên các ô chọn có sẵn (giữ nguyên mọi listener) vào trang con
  const vp = sub('voice', 'Giọng đọc');
  [...orig.children].filter(c => c.classList.contains('field')).forEach(c => vp.append(c));
  // 2) Giọng online
  const op = sub('online', 'Giọng online'); window.OnlineVoice?.mount(op, { el, head: () => {} });
  // 3) Phát âm thanh
  panel = sub('play', 'Phát âm thanh');
  flag('longChunks', 'Đoạn đọc dài', 'Gửi đoạn dài hơn cho bộ đọc, ít khựng ở chỗ nối. Khi tua sẽ lùi nhiều chữ hơn.');
  flag('prerender', 'Tạo âm thanh trước', 'Bộ đọc tạo sẵn các đoạn tiếp theo rồi app tự phát liền mạch. Chờ lâu hơn lúc bắt đầu, tốn pin hơn.');
  // 3b) Từ điển phát âm: "viết như thế này" -> "đọc thành thế này" (áp dụng cho mọi nội dung đọc và lưu)
  const pronRules = () => { const r = load('pronDict', []); return Array.isArray(r) ? r : []; };
  const pp = sub('pron', 'Từ điển phát âm');
  const pronList = el('div'), pFrom = el('input'), pTo = el('input'), pAdd = el('button', 'Thêm', 'sbtn');
  pFrom.placeholder = 'Chữ trong văn bản (ví dụ TP.HCM)'; pTo.placeholder = 'Đọc thành (ví dụ Thành phố Hồ Chí Minh)'; pFrom.maxLength = pTo.maxLength = 80;
  [pFrom, pTo].forEach(i => { i.style.cssText = 'width:100%;box-sizing:border-box;padding:10px;margin:4px 0;border-radius:10px;border:1px solid var(--border);background:var(--bg-input);color:var(--text-main);font-size:15px'; });
  const renderPron = () => {
    pronList.replaceChildren();
    const rules = pronRules();
    if (!rules.length) pronList.append(el('small', 'Chưa có mục nào.', 'sver'));
    rules.forEach(([a, b], n) => {
      const r = el('div', '', 'brow'), info = el('span', a); info.append(el('small', '→ ' + b));
      const del = el('button', '✕'); del.setAttribute('aria-label', 'Xóa mục');
      del.onclick = () => { save('pronDict', pronRules().filter((_, k) => k !== n)); renderPron(); };
      r.append(info, del); pronList.append(r);
    });
  };
  pAdd.onclick = () => {
    const a = pFrom.value.trim(), b = pTo.value.trim(), rules = pronRules();
    if (!a || !b || rules.length >= 200) return;
    save('pronDict', [...rules.filter(r => r[0].toLowerCase() !== a.toLowerCase()), [a, b]]); pFrom.value = pTo.value = ''; renderPron();
  };
  pp.append(el('small', 'Thay nguyên từ khi đọc (không phân biệt hoa thường). Tối đa 200 mục.', 'sver'), pFrom, pTo, pAdd, pronList); renderPron();
  // 4) Chức năng hiển thị
  panel = sub('tabs', 'Chức năng hiển thị');
  const hidden = load('hiddenTabs', []);
  TABS.filter(t => t[0] !== 'tts').forEach(([id, , name]) => {
    const box = row(name), tab = nav.querySelector(`[data-id="${id}"]`);
    box.checked = !hidden.includes(id); tab.hidden = !box.checked; boxes['tab:' + id] = box;
    box.onchange = () => {
      tab.hidden = !box.checked;
      save('hiddenTabs', [...nav.children].filter(b => b.hidden).map(b => b.dataset.id));
      if (tab.hidden && tab.classList.contains('on')) show('tts');
    };
  });
  // 5) Sách đã nghe (chỉ sách PDF/ePub; báo, văn bản, trang web không lưu)
  panel = sub('books', 'Sách đã nghe');
  const lst = el('div', '', 'blist'); panel.append(lst);
  renderListened = () => {
    lst.replaceChildren();
    const all = listened();
    if (!all.length) lst.append(el('small', 'Chưa có sách nào. Báo, văn bản và trang web không được lưu.', 'sver'));
    all.forEach(bk => {
      const r = el('div', '', 'brow'), info = el('span', bk.name);
      info.append(el('small', ({ epub: 'ePub', txt: 'Truyện', wiki: 'Wikisource', gut: 'Gutenberg' }[bk.kind] || 'PDF') + ' · ' + (bk.title || '') + ' (' + (bk.at + 1) + '/' + bk.total + ') · đã nghe ' + (bk.heard?.length || 1) + ' chương · mở lại tệp để đọc tiếp'));
      const del = el('button', '✕'); del.setAttribute('aria-label', 'Xóa khỏi danh sách');
      del.onclick = () => {
        save('listenedBooks', listened().filter(x => x.name !== bk.name));
        Object.values(books).forEach(o => { if (o.name === bk.name) o.at = -1; });
        renderListened(); if (nav.querySelector('.on')?.dataset.id === 'file') show('file');
      };
      r.append(info, del); lst.append(r);
    });
    if (all.length) {
      const clr = el('button', 'Xóa tất cả sách đã nghe', 'sbtn');
      clr.onclick = () => { if (!confirm('Xóa toàn bộ danh sách sách đã nghe?')) return; save('listenedBooks', []); Object.values(books).forEach(o => { o.at = -1; }); renderListened(); if (nav.querySelector('.on')?.dataset.id === 'file') show('file'); };
      lst.append(clr);
    }
  };
  renderListened();

  // Giữ màn hình luôn sáng (Screen Wake Lock); bị nhả khi app ra nền nên xin lại khi quay về
  let wake = null;
  async function applyWake() {
    let on = false; try { on = localStorage.getItem('keepAwake') === '1'; } catch {}
    try {
      if (on && !document.hidden && !wake && navigator.wakeLock) {
        wake = await navigator.wakeLock.request('screen');
        wake.addEventListener('release', () => { wake = null; });
      } else if (!on && wake) { await wake.release(); wake = null; }
    } catch { wake = null; }
  }
  document.addEventListener('visibilitychange', applyWake); applyWake();

  // ----- Trang chính -----
  const goSub = id => () => enterSub(id);
  panel = group();
  panel.append(item('🎙️', 'Giọng đọc', () => [selText('engineSelect'), selText('voiceSelect'), ($('rateSelect')?.value || '1.0') + 'x'].filter(Boolean).join(' · '), goSub('voice')));
  panel.append(item('☁️', 'Giọng online', () => { const c = window.OnlineVoice?.config(); return c ? (c.provider === 'google' ? 'Google Cloud' : 'Azure Speech') + ' · ' + c.voice.replace('vi-VN-', '') : 'Tắt'; }, goSub('online')));
  panel = group();
  panel.append(item('📖', 'Từ điển phát âm', () => pronRules().length + ' mục', goSub('pron')));
  panel.append(item('▶️', 'Phát âm thanh', () => { const f = [localStorage.getItem('prerender') === '1' && 'Tạo trước', localStorage.getItem('longChunks') === '1' && 'Đoạn dài'].filter(Boolean); return f.length ? f.join(' · ') : 'Mặc định'; }, goSub('play')));
  const keep = flag('keepAwake', 'Giữ màn hình luôn sáng', 'Tắt thì màn hình tự tắt như bình thường.', '📱');
  if (!navigator.wakeLock) { keep.disabled = true; keep.closest('label').querySelector('small').textContent = 'Máy không hỗ trợ.'; }
  panel = group();
  panel.append(item('🧩', 'Chức năng hiển thị', () => ((nav.querySelectorAll('button:not([hidden])') || []).length) + ' tab', goSub('tabs')));
  panel.append(item('🔖', 'Sách đã nghe', () => listened().length + ' sách', goSub('books')));
  panel = group();
  panel.append(item('🔄', 'Khôi phục mặc định', null, () => {
    if (!confirm('Đưa các cài đặt về mặc định?')) return;
    try { ['longChunks', 'prerender', 'keepAwake', 'hiddenTabs', 'kind'].concat(Object.keys(localStorage).filter(k => k.startsWith('pref_'))).forEach(k => localStorage.removeItem(k)); } catch {}
    Object.entries(boxes).forEach(([k, box]) => { box.checked = k.startsWith('tab:'); box.onchange(); });
    for (const id of ['rateSelect', 'pitchSelect']) { const sel = $(id); if (sel) { sel.value = '1.0'; sel.dispatchEvent(new Event('change', { bubbles: true })); } }
    refreshSums();
  }));
  panel.append(item('ℹ️', 'Phiên bản', () => '4.1.0 · cần Android 15 trở lên', 'plain'));

  search.oninput = () => {
    const q = search.value.trim().toLowerCase();
    mainEl.querySelectorAll('.sxitem').forEach(i => { i.hidden = !!q && !(i.dataset.q + ' ' + i.textContent.toLowerCase()).includes(q); });
    mainEl.querySelectorAll('.sxg').forEach(g => { g.hidden = ![...g.children].some(c => !c.hidden); });
  };

  // ----- Điều hướng: ← và nút Back của máy quay lại từng cấp -----
  let level = 0; // 0 đóng, 1 trang chính, 2 trang con
  const showPage = id => {
    mainEl.hidden = !!id; search.hidden = !!id;
    Object.entries(subs).forEach(([k, d]) => { d.hidden = k !== id; });
    ttl.textContent = id ? subs[id].dataset.title : 'Cài đặt';
    if (!id) refreshSums();
    ov.scrollTop = 0;
  };
  function openSx() { if (level) return; level = 1; ov.hidden = false; search.value = ''; search.oninput(); showPage(null); }
  function enterSub(id) { level = 2; showPage(id); if (id === 'online') window.OnlineVoice?.refreshCache?.(); }
  // Trả true nếu đã xử lý (đóng/quay lại một cấp). Nút ← trong app và nút Back của máy dùng chung hàm này.
  const goBack = () => {
    if (level === 2) { level = 1; showPage(null); return true; }
    if (level === 1) { level = 0; ov.hidden = true; return true; }
    return false;
  };
  back.onclick = goBack; window.__onBack = goBack;
  document.addEventListener('click', e => { if (e.target.closest?.('#btnSettings')) { e.stopPropagation(); e.preventDefault(); openSx(); } }, true);

  const last = load('tab', 'tts');
  show(TABS.some(t => t[0] === last) && !hidden.includes(last) ? last : 'tts');
})();
