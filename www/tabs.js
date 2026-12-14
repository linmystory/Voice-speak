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

  async function get(url) {
    if (!/^https:\/\//i.test(url)) throw new Error('Chỉ hỗ trợ địa chỉ https://');
    const http = window.Capacitor?.Plugins?.CapacitorHttp;
    if (!http) throw new Error('Chức năng này chỉ chạy trong app Android');
    const r = await http.get({ url, responseType: 'text', connectTimeout: 10000, readTimeout: 15000 });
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
  function rememberBook(name, kind, at, title, total) {
    save('listenedBooks', [{ name, kind, at, title, total, time: Date.now() }, ...listened().filter(b => b.name !== name)].slice(0, 100));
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

  async function send(full, status, mine) {
    if (play.disabled) { status.textContent = 'Bộ đọc đang bận, thử lại sau.'; return false; }
    if (play.classList.contains('speaking')) {
      play.click(); // dừng bài cũ rồi phát ngay nội dung mới
      for (let i = 0; i < 30 && play.classList.contains('speaking'); i++) await new Promise(r => setTimeout(r, 100));
      if (mine !== request || play.classList.contains('speaking')) return false;
    }
    const text = full.slice(0, 200000);
    if (window.TTSApp) window.TTSApp.setText(text); // đọc thẳng, không ghi vào ô nhập
    else { input.value = text.slice(0, input.maxLength > 0 ? input.maxLength : 25000); input.dispatchEvent(new Event('input', { bubbles: true })); }
    play.click();
    status.textContent = '';
    return true;
  }

  const mark = (list, i) => [...list.children].forEach((b, n) => b.classList.toggle('now', n === i));

  const books = {}; // mỗi loại (pdf, epub, txt, wiki) giữ một sách đang mở
  function showFile(status) {
    const bar = el('div', '', 'bar'), kind = el('select'), pick = el('input'), list = el('div');
    [['pdf', 'Sách PDF'], ['epub', 'Sách ePub'], ['txt', 'Truyện .txt/.docx'], ['wiki', 'Thư viện mở (Wikisource)']].forEach(([v, n]) => kind.append(new Option(n, v)));
    kind.value = load('kind', 'pdf'); if (!kind.value) kind.value = 'pdf'; pick.type = 'file';
    const open = async i => {
      const book = books[kind.value], part = book?.parts[i];
      if (!part) { status.textContent = 'Không còn chương.'; return; }
      const mine = ++request;
      try {
        let body = part.text;
        if (body === undefined) { status.textContent = 'Đang tải chương…'; body = await window.Wikisource.text(get, part.page, DOMParser); if (mine !== request) return; }
        if (await send(body, status, mine)) { book.at = i; rememberBook(book.name, kind.value, i, part.title, book.parts.length); mark(list, i); }
      } catch (e) { if (mine === request) status.textContent = e.message; }
    };
    const searchUi = () => {
      const inp = el('input'), go = el('button', 'Tìm trên Wikisource', 'sbtn'), res = el('div');
      inp.type = 'search'; inp.placeholder = 'Tên truyện hoặc tác giả'; inp.style.cssText = 'width:100%;box-sizing:border-box;padding:12px;margin:6px 0;border-radius:12px;border:1px solid var(--border);background:var(--bg-card);color:var(--text-main);font-size:15px';
      const run = async () => {
        const q = inp.value.trim(); if (!q) return;
        status.textContent = 'Đang tìm…'; res.replaceChildren();
        try {
          const found = await window.Wikisource.search(get, q);
          status.textContent = found.length ? 'Nguồn: Wikisource (nội dung mở, giấy phép CC-BY-SA).' : 'Không tìm thấy.';
          found.forEach(r => {
            const b = el('button', r.title, 'item'); b.append(el('small', (r.words ? r.words.toLocaleString('vi-VN') + ' từ · ' : '') + r.snippet));
            b.onclick = async () => {
              status.textContent = 'Đang tải mục lục…';
              try {
                const ch = await window.Wikisource.chapters(get, r.title), name = 'Wikisource: ' + r.title;
                books.wiki = { name, at: bookAt(name), parts: ch.map(c => ({ title: c.startsWith(r.title + '/') ? c.slice(r.title.length + 1) : c, page: c })) };
                render();
              } catch (e) { status.textContent = e.message; }
            };
            res.append(b);
          });
        } catch (e) { status.textContent = e.message; }
      };
      go.onclick = run; inp.onkeydown = e => { if (e.key === 'Enter') run(); };
      list.append(inp, go, res);
    };
    const render = () => {
      const k = kind.value, book = books[k];
      pick.hidden = k === 'wiki';
      pick.accept = { pdf: '.pdf,application/pdf', epub: '.epub,application/epub+zip', txt: '.txt,.docx,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document' }[k] || '';
      list.replaceChildren();
      if (k === 'wiki' && !book) { status.textContent = 'Tìm truyện miễn phí, hợp pháp trên Wikisource.'; searchUi(); return; }
      status.textContent = book ? book.name : 'Chọn một tệp.';
      if (k === 'wiki') { const back = el('button', '← Tìm truyện khác', 'sbtn'); back.onclick = () => { delete books.wiki; render(); }; list.append(back); }
      const box = el('div'); list.append(box);
      book?.parts.forEach((part, i) => { const b = el('button', part.title, 'item'); b.onclick = () => open(i); box.append(b); });
      if (book) mark(box, book.at);
    };
    let opening = 0;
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
          const lib = await import('./pdf.min.js');
          lib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';
          parts = await window.Docs.pdf(lib, data, m => { status.textContent = m; });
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
      info.append(el('small', ({ epub: 'ePub', txt: 'Truyện', wiki: 'Wikisource' }[bk.kind] || 'PDF') + ' · ' + (bk.title || '') + ' (' + (bk.at + 1) + '/' + bk.total + ') · mở lại tệp để đọc tiếp'));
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
  panel.append(item('ℹ️', 'Phiên bản', () => '3.8.0 · cần Android 15 trở lên', 'plain'));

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
  function enterSub(id) { level = 2; showPage(id); }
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
