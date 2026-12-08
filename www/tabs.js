// 4 tab dưới cùng; đọc báo và trang web dùng lại nút phát sẵn có.
(() => {
  const $ = id => document.getElementById(id);
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const app = document.querySelector('.app'), textCard = app.querySelector('.card');
  const input = $('textInput'), play = $('btnSpeak');
  const TABS = [['news', '📰', 'Đọc báo'], ['file', '📚', 'PDF/ePub'], ['tts', '🔊', 'Giọng nói'], ['web', '🌐', 'Trang web']];
  const CATS = [ // tên, VnExpress, Tuổi Trẻ
    ['Mới nhất', 'tin-moi-nhat', 'home'], ['Thời sự', 'thoi-su', 'thoi-su'], ['Thế giới', 'the-gioi', 'the-gioi'],
    ['Kinh tế', 'kinh-doanh', 'kinh-doanh'], ['Pháp luật', 'phap-luat', 'phap-luat'], ['Giáo dục', 'giao-duc', 'giao-duc'],
    ['Sức khỏe', 'suc-khoe', 'suc-khoe'], ['Đời sống', 'gia-dinh', 'nhip-song-tre'], ['Thể thao', 'the-thao', 'the-thao'],
    ['Giải trí', 'giai-tri', 'giai-tri'], ['Công nghệ', 'khoa-hoc-cong-nghe', 'nhip-song-so'], ['Xe', 'oto-xe-may', 'xe']];
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  document.head.append(el('style', `.app{padding-bottom:calc(76px + env(safe-area-inset-bottom,0px))}
.tabs{position:fixed;left:0;right:0;bottom:0;display:flex;background:Canvas;color:CanvasText;border-top:1px solid #8886;z-index:20;padding-bottom:env(safe-area-inset-bottom,0px)}
.tabs button{flex:1;border:0;background:none;color:inherit;font-size:12px;padding:8px 2px;opacity:.6}.tabs button.on{opacity:1;font-weight:700}
.pane{padding:8px}.pane select,.pane input,.pane>button{width:100%;box-sizing:border-box;padding:10px;margin-bottom:8px;font-size:15px}
.item{display:block;width:100%;text-align:left;padding:12px;margin-bottom:6px;border:1px solid #8886;border-radius:10px;background:none;color:inherit;font-size:15px}
.item small{display:block;opacity:.7}.item.read{opacity:.5}`));
  const pane = el('div', '', 'pane'), nav = el('nav', '', 'tabs');
  app.append(pane); document.body.append(nav);

  async function get(url) {
    if (!/^https:\/\//i.test(url)) throw new Error('Chỉ hỗ trợ địa chỉ https://');
    const http = window.Capacitor?.Plugins?.CapacitorHttp;
    if (!http) throw new Error('Chức năng này chỉ chạy trong app Android');
    const r = await http.get({ url, responseType: 'text', connectTimeout: 10000, readTimeout: 15000 });
    if (r.status !== 200 || typeof r.data !== 'string') throw new Error('Không tải được (mã ' + r.status + ')');
    if (r.data.length > 3e6) throw new Error('Trang quá lớn');
    return r.data;
  }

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
      return await send([(art.title || '') + '.', ...blocks].join('\n'), status, mine);
    } catch (e) { if (mine === request) status.textContent = e.message; return false; }
  }

  async function send(full, status, mine) {
    if (play.disabled) { status.textContent = 'Bộ đọc đang bận, thử lại sau.'; return false; }
    if (input.value.trim() && input.value !== load('lastArticle', '') &&
        !confirm('Thay văn bản đang có ở tab Giọng nói?')) { status.textContent = ''; return false; }
    if (play.classList.contains('speaking')) {
      play.click();
      for (let i = 0; i < 30 && play.classList.contains('speaking'); i++) await new Promise(r => setTimeout(r, 100));
      if (mine !== request || play.classList.contains('speaking')) return false;
    }
    input.value = full.slice(0, input.maxLength > 0 ? input.maxLength : 25000);
    save('lastArticle', input.value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    play.click();
    status.textContent = full.length > input.value.length ? 'Bài quá dài, chỉ đọc phần đầu.' : 'Đã gửi sang bộ đọc.';
    return true;
  }

  let book = null; // giữ sách đang mở khi đổi tab
  function showFile(status) {
    const pick = el('input'), list = el('div'); pick.type = 'file'; pick.accept = '.pdf,.epub,application/pdf,application/epub+zip';
    const render = () => {
      list.replaceChildren();
      if (!book) return;
      const at = load('pos:' + book.name, -1);
      book.parts.forEach((part, i) => {
        const b = el('button', (i === at ? '🔖 ' : '') + part.title, 'item');
        b.onclick = async () => { if (await send(part.text, status, ++request)) { save('pos:' + book.name, i); render(); } };
        list.append(b);
      });
    };
    let opening = 0;
    pick.onchange = async () => {
      const f = pick.files[0], mine = ++opening;
      if (!f) return;
      book = null; render(); status.textContent = 'Đang mở…';
      try {
        if (f.size > 8e7) throw new Error('Tệp quá lớn (trên 80 MB).');
        const data = await f.arrayBuffer();
        let parts;
        if (/\.epub$/i.test(f.name)) parts = await window.Docs.epub(window.JSZip, data, DOMParser);
        else {
          const lib = await import('./pdf.min.js');
          lib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.js';
          parts = await window.Docs.pdf(lib, data, t => { status.textContent = t; });
        }
        if (mine !== opening) return;
        book = { name: f.name, parts }; status.textContent = f.name; render();
      } catch (e) { status.textContent = 'Không mở được: ' + e.message; }
    };
    pane.append(pick, status, list); render();
  }

  let listing = 0;
  async function showNews(cat, list, status) {
    const mine = ++listing;
    list.replaceChildren(); status.textContent = 'Đang tải tin…';
    const c = CATS[cat];
    const sources = [['VnExpress', `https://vnexpress.net/rss/${c[1]}.rss`], ['Tuổi Trẻ', `https://tuoitre.vn/${c[2]}.rss`]];
    const results = await Promise.allSettled(sources.map(async ([name, url]) => {
      const xml = new DOMParser().parseFromString(await get(url), 'text/xml');
      const items = [...xml.querySelectorAll('item')].map(i => {
        const val = t => i.querySelector(t)?.textContent.trim() || '';
        return { name, title: val('title'), link: val('link'), time: Date.parse(val('pubDate')) || 0 };
      }).filter(a => a.title && a.link);
      if (!items.length) throw new Error('rỗng');
      return items;
    }));
    if (mine !== listing) return;
    const failed = sources.filter((s, i) => results[i].status === 'rejected').map(s => s[0]);
    status.textContent = failed.length ? 'Không tải được: ' + failed.join(', ') : '';
    const read = load('readLinks', []);
    results.flatMap(r => r.value || []).sort((a, b) => b.time - a.time).slice(0, 60).forEach(a => {
      const b = el('button', a.title, 'item' + (read.includes(a.link) ? ' read' : ''));
      b.append(el('small', a.name + (a.time ? ' · ' + new Date(a.time).toLocaleString('vi-VN') : '')));
      b.onclick = async () => { if (await readUrl(a.link, status)) { b.classList.add('read'); save('readLinks', [a.link, ...load('readLinks', [])].slice(0, 500)); } };
      list.append(b);
    });
  }

  function show(id) {
    request++; listing++;
    textCard.hidden = id !== 'tts';
    pane.replaceChildren();
    [...nav.children].forEach(b => b.classList.toggle('on', b.dataset.id === id));
    save('tab', id);
    const status = el('p'); status.setAttribute('role', 'status');
    if (id === 'news') {
      const select = el('select'), list = el('div');
      CATS.forEach((c, i) => select.append(new Option(c[0], i)));
      select.onchange = () => showNews(+select.value, list, status);
      pane.append(select, status, list); showNews(0, list, status);
    } else if (id === 'web') {
      const url = el('input'); url.type = 'url'; url.placeholder = 'Dán link https://…';
      const go = el('button', '▶️ Đọc trang này'); go.onclick = () => readUrl(url.value.trim(), status);
      pane.append(url, go, status);
    } else if (id === 'file') showFile(status);
  }

  TABS.forEach(([id, icon, name]) => { const b = el('button', icon + ' ' + name); b.dataset.id = id; b.onclick = () => show(id); nav.append(b); });
  // Cài đặt ở trên cùng: chọn tab muốn hiện
  const panel = $('settingsPanel'), hidden = load('hiddenTabs', []);
  panel.append(el('div', 'Chức năng hiển thị', 'settings-panel-title'));
  TABS.filter(t => t[0] !== 'tts').forEach(([id, , name]) => {
    const label = el('label'), box = el('input'), tab = nav.querySelector(`[data-id="${id}"]`);
    box.type = 'checkbox'; box.checked = !hidden.includes(id); tab.hidden = !box.checked;
    box.onchange = () => {
      tab.hidden = !box.checked;
      save('hiddenTabs', [...nav.children].filter(b => b.hidden).map(b => b.dataset.id));
      if (tab.hidden && tab.classList.contains('on')) show('tts');
    };
    label.append(box, ' ' + name); panel.append(label);
  });
  const last = load('tab', 'tts');
  show(TABS.some(t => t[0] === last) && !hidden.includes(last) ? last : 'tts');
})();
