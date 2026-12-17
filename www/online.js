// Giọng đọc ONLINE (Google Cloud TTS, Azure Speech): cài đặt, danh sách giọng, đếm ký tự.
// Khóa API do người dùng nhập, lưu riêng trong bộ nhớ của app (không nằm trong mã hay trên GitHub).
(() => {
  const KEY = 'onlineCfg';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  // Khóa API: có plugin native thì lưu MÃ HÓA bằng Android Keystore (secureSet/secureGet), không ghi vào localStorage.
  // Không có (chạy trên web) hoặc Keystore lỗi thì dùng localStorage như trước.
  const secure = () => { const p = window.Capacitor?.Plugins?.TtsFileSaver; return p?.secureSet && p?.secureGet ? p : null; };
  const mem = {}, plain = {};
  const getKey = p => mem[p] ?? load()[p]?.key ?? '';
  const save = c => {
    try {
      const copy = JSON.parse(JSON.stringify(c));
      if (secure()) ['google', 'azure'].forEach(p => { if (copy[p] && mem[p] && !plain[p]) delete copy[p].key; });
      localStorage.setItem(KEY, JSON.stringify(copy));
    } catch {}
  };
  function setKey(c, p, v) {
    mem[p] = v; c[p] = c[p] || {};
    const sec = secure();
    if (!sec) { c[p].key = v; save(c); return Promise.resolve(); }
    plain[p] = false;
    return sec.secureSet({ name: 'key_' + p, value: v }).then(() => { delete c[p].key; save(c); }).catch(() => { plain[p] = true; c[p].key = v; save(c); });
  }
  // Khởi động: nạp khóa đã mã hóa vào bộ nhớ; khóa cũ còn nằm dạng chữ thường thì chuyển sang Keystore rồi xóa bản cũ
  const ready = (async () => {
    const sec = secure(); if (!sec) return;
    const c0 = load(); let dirty = false;
    for (const p of ['google', 'azure']) {
      try { const r = await sec.secureGet({ name: 'key_' + p }); if (r?.value) mem[p] = r.value; } catch { /* Keystore lỗi: dùng bản cũ */ }
      const old = c0[p]?.key;
      if (!old) continue;
      if (mem[p]) { delete c0[p].key; dirty = true; continue; }
      try { await sec.secureSet({ name: 'key_' + p, value: old }); mem[p] = old; delete c0[p].key; dirty = true; } catch { plain[p] = true; }
    }
    if (dirty) save(c0);
  })();
  const month = () => new Date().toISOString().slice(0, 7);
  const NAMES = { google: 'Google Cloud', azure: 'Azure Speech' };
  const FREE = { google: 'Google: Chirp 3 HD miễn phí 1 triệu ký tự/tháng, WaveNet và Standard 4 triệu.', azure: 'Azure: gói F0 có hạn mức miễn phí hằng tháng (khoảng 0,5 triệu ký tự).' };

  function config() {
    const c = load(), p = c.provider, s = c[p];
    if (!s || !getKey(p) || !s.voice) return null;
    return { provider: p, key: getKey(p), region: s.region || 'southeastasia', voice: s.voice, lang: 'vi-VN', cacheMb: c.cacheMb || 200 };
  }
  function addChars(n) {
    const c = load(), u = c.usage?.month === month() ? c.usage : { month: month(), chars: 0 };
    u.chars += Math.max(0, n | 0); c.usage = u; save(c);
  }
  async function http(url, headers) {
    if (!/^https:\/\//.test(url)) throw new Error('Địa chỉ không hợp lệ');
    const h = window.Capacitor?.Plugins?.CapacitorHttp;
    if (!h) throw new Error('Chỉ chạy trong app Android');
    const r = await h.get({ url, headers, responseType: 'json', connectTimeout: 10000, readTimeout: 15000 });
    if (r.status !== 200) throw new Error('Không tải được (mã ' + r.status + '). Kiểm tra khóa API.');
    return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
  }
  async function listVoices(provider, s) {
    if (provider === 'google') {
      const d = await http('https://texttospeech.googleapis.com/v1/voices?languageCode=vi-VN&key=' + encodeURIComponent(s.key), {});
      const rank = n => /Chirp3/i.test(n) ? 0 : /Neural2/i.test(n) ? 1 : /Wavenet/i.test(n) ? 2 : 3;
      return (d.voices || []).map(v => ({ id: v.name, label: v.name.replace('vi-VN-', '') + ' (' + ({ MALE: 'nam', FEMALE: 'nữ' }[v.ssmlGender] || '?') + ')' }))
        .sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id));
    }
    const region = (s.region || 'southeastasia').toLowerCase();
    if (!/^[a-z0-9]+$/.test(region)) throw new Error('Vùng không hợp lệ');
    const d = await http(`https://${region}.tts.speech.microsoft.com/cognitiveservices/voices/list`, { 'Ocp-Apim-Subscription-Key': s.key });
    return d.filter(v => v.Locale === 'vi-VN').map(v => ({ id: v.ShortName, label: (v.LocalName || v.DisplayName) + ' (' + (v.Gender === 'Male' ? 'nam' : 'nữ') + ')' }));
  }

  // Gắn nhóm "Giọng online" vào bảng cài đặt
  function mount(panel, { el, head }) {
    head('Giọng online (Google, Azure)');
    const box = el('div', '', 'oline'), c = load();
    const provider = el('select'), key = el('input'), region = el('input'), voice = el('select'), load_ = el('button', 'Tải danh sách giọng', 'sbtn'), msg = el('small', '', 'sver');
    [['off', 'Tắt (dùng giọng máy)'], ['google', NAMES.google], ['azure', NAMES.azure]].forEach(([v, t]) => provider.append(new Option(t, v)));
    key.type = 'password'; key.placeholder = 'Khóa API của bạn'; key.autocomplete = 'off';
    region.placeholder = 'Vùng, ví dụ southeastasia';
    const cur = () => { const p = provider.value; return p === 'off' ? null : (c[p] = c[p] || {}); };
    const info = () => {
      const p = provider.value, u = c.usage?.month === month() ? c.usage.chars : 0;
      key.hidden = load_.hidden = voice.hidden = p === 'off'; region.hidden = p !== 'azure';
      msg.textContent = p === 'off' ? 'Văn bản chỉ được đọc bằng giọng trên máy.' : `Văn bản sẽ được gửi lên ${NAMES[p]} để tạo giọng. Đã dùng khoảng ${u.toLocaleString('vi-VN')} ký tự tháng này (ước tính). ${FREE[p]} Vượt hạn mức là bị tính phí.`;
    };
    const fill = () => {
      const s = cur(); voice.replaceChildren();
      (s?.voices || []).forEach(v => voice.append(new Option(v.label, v.id)));
      if (s?.voice) voice.value = s.voice;
    };
    const show = () => { const s = cur(); key.value = provider.value === 'off' ? '' : getKey(provider.value); region.value = s?.region || ''; fill(); info(); };
    provider.value = c.provider || 'off'; show(); ready.then(show);
    provider.onchange = () => { c.provider = provider.value; save(c); show(); };
    key.onchange = () => { if (cur()) setKey(c, provider.value, key.value.trim()); };
    region.onchange = () => { const s = cur(); if (s) { s.region = region.value.trim().toLowerCase(); save(c); } };
    voice.onchange = () => { const s = cur(); if (s) { s.voice = voice.value; save(c); } };
    load_.onclick = async () => {
      const s = cur(); if (!s) return;
      setKey(c, provider.value, key.value.trim()); s.region = region.value.trim().toLowerCase();
      msg.textContent = 'Đang tải danh sách giọng…';
      try {
        s.voices = await listVoices(provider.value, { ...s, key: getKey(provider.value) });
        if (!s.voices.length) throw new Error('Không có giọng tiếng Việt nào.');
        if (!s.voices.some(v => v.id === s.voice)) s.voice = s.voices[0].id;
        save(c); fill(); info();
      } catch (e) { msg.textContent = e.message; }
    };
    const test = el('button', 'Nghe thử giọng này', 'sbtn');
    test.onclick = async () => {
      if (!config()) { msg.textContent = 'Hãy nhập khóa và chọn giọng trước.'; return; }
      const play = document.getElementById('btnSpeak');
      if (play?.classList.contains('speaking')) { play.click(); await new Promise(r => setTimeout(r, 400)); }
      window.TTSApp?.setText('Xin chào, đây là giọng đọc thử của bạn.'); play?.click();
    };
    const sync = () => { test.hidden = provider.value === 'off'; };
    provider.addEventListener('change', sync); sync();
    // Bộ nhớ đệm âm thanh: dùng lại đoạn đã tạo (cùng nguyên văn + cùng giọng) để khỏi gọi lại dịch vụ
    const native = () => window.Capacitor?.Plugins?.TtsFileSaver;
    const cacheLimit = el('select'), cacheInfo = el('small', '', 'sver'), cacheClear = el('button', 'Xóa bộ nhớ đệm giọng online', 'sbtn');
    [100, 200, 500, 1000].forEach(mb => cacheLimit.append(new Option('Giới hạn bộ nhớ đệm: ' + (mb >= 1000 ? '1 GB' : mb + ' MB'), mb)));
    cacheLimit.value = String(c.cacheMb || 200);
    cacheLimit.onchange = () => { c.cacheMb = +cacheLimit.value; save(c); };
    const refreshCache = async () => {
      try {
        const r = await native().onlineCacheInfo();
        cacheInfo.textContent = `Bộ nhớ đệm: ${(r.bytes / 1048576).toFixed(1)} MB, ${r.files} đoạn. Đoạn đã tạo được dùng lại khi trùng nguyên văn và cùng giọng, không tốn hạn mức.`;
      } catch { cacheInfo.textContent = 'Bộ nhớ đệm chỉ có trong app Android.'; }
    };
    cacheClear.onclick = async () => { try { await native().onlineCacheClear(); } catch { /* bỏ qua */ } refreshCache(); };
    window.OnlineVoice.refreshCache = refreshCache; refreshCache();
    box.append(provider, key, region, load_, voice, test, cacheLimit, cacheInfo, cacheClear, msg); panel.append(box);
  }
  window.OnlineVoice = { config, addChars, mount, listVoices, refreshCache() {} };
})();
