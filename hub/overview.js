/* HubOverview: หน้าภาพรวมแบบ dashboard — การ์ดสรุป + ปฏิทิน 2 ชุด (คิวผลิตเอกสาร / คิวแมสเซนเจอร์) + ตัวเลขข้างเมนู + ค้นหารวม */
window.HubOverview = (function () {
  'use strict';
  var DC = window.DOCS_CONFIG, DA = window.DocsApi, HC = window.HUB_CONFIG || { modules: [] };
  var S = { docs: [], car: [], mode: 'day', sel: DA.iso(new Date()), pin: '', carMsg: '', root: null };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var isAdm = function () { return !!(window.HubRole && window.HubRole.admin()); };
  var D = function (iso) { return new Date(iso + 'T00:00:00'); };
  var add = function (iso, n) { var d = D(iso); d.setDate(d.getDate() + n); return DA.iso(d); };
  var fmt = function (iso, o) { return D(iso).toLocaleDateString('th-TH', o); };
  var t2m = function (s) { var m = /(\d+):(\d+)/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : 0; };
  var SL = DC.SLOTS;
  function slotOf(time) { var t = t2m(time), k = 0; SL.forEach(function (s, i) { if (t >= t2m(s.split('-')[0])) k = i; }); return SL[k]; }

  /* ---- แปลงข้อมูลสองโมดูลให้อยู่ในรูปเดียวกัน ---- */
  function nDocs(r) { return { src: 'docs', id: r.no, title: r.title, sub: r.project, st: r.status, done: DC.BUSY.indexOf(r.status) < 0, a: String(r.start).slice(0, 10), b: String(r.end).slice(0, 10), slot: r.slot, who: r.requester, hot: DC.BUSY.indexOf(r.status) >= 0 && r.urgency && r.urgency !== DC.URGENCY[0] }; }
  function carSt(x) { return x.status === 'แล้วเสร็จ' ? 'ส่งสำเร็จ' : (x.operator || x.queue) ? 'จัดรถแล้ว' : x.check ? 'รับเรื่องแล้ว' : 'รอรับเรื่อง'; }
  function nCar(x) { var d = String(x.date).slice(0, 10); return { src: 'car', id: x.requestId, title: x.dest, sub: [x.type, x.qty ? x.qty + ' ' + (x.unit || '') : ''].filter(Boolean).join(' · '), st: carSt(x), done: x.status === 'แล้วเสร็จ', a: d, b: d, slot: slotOf(x.time), who: x.booker }; }
  var on = function (src, day) { return S[src].filter(function (j) { return j.a <= day && day <= j.b; }); };

  /* ---- โหลดข้อมูล ---- */
  function load() {
    var p = [DA.list().then(function (r) { S.docs = r.map(nDocs); }).catch(function () {})];
    var CF = typeof CONFIG !== 'undefined' ? CONFIG : null;
    S.pin = isAdm() ? (sessionStorage.getItem('vb_pin') || '') : ''; if (!S.pin) { S.car = []; S.carMsg = ''; }   // พนักงานไม่โหลดคิวแมสเซนเจอร์
    if (CF && CF.API_URL && S.pin) p.push(fetch(CF.API_URL + '?action=queue&includeOld=1&pin=' + encodeURIComponent(S.pin)).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.ok) throw new Error(j.error || 'PIN ไม่ถูกต้อง'); S.car = (j.data || []).map(nCar); S.carMsg = '';
    }).catch(function (e) { S.pin = ''; S.car = []; S.carMsg = e.message; }));
    return Promise.all(p).then(function () { badges(); if (S.root) { S.root.innerHTML = html(); } });
  }
  function badges() {
    var n = { docs: S.docs.filter(function (j) { return !j.done; }).length, car: S.car.filter(function (j) { return !j.done; }).length };
    ['docs', 'car'].forEach(function (id) {
      var a = document.querySelector('#nav a[data-id="' + id + '"]'); if (!a) return; var o = a.querySelector('.bd'); if (o) o.remove();
      if (n[id]) { var s = document.createElement('span'); s.className = 'bd ' + id; s.textContent = n[id]; a.appendChild(s); }
    });
  }

  /* ---- ส่วนแสดงผล ---- */
  function job(j) { return '<a class="jb ' + j.src + (j.hot ? ' hot' : '') + '" href="#/' + (j.src === 'docs' ? 'docs' : 'car-admin') + '"><div class="jt"><b>' + esc(j.id) + '</b>' + (j.hot ? '<span class="hotb">ด่วน</span>' : '') + '<span class="st' + (j.done ? ' dn' : '') + '">' + esc(j.st) + '</span></div><div class="jn">' + esc(j.title) + '</div><div class="js">' + esc([j.sub, j.who].filter(Boolean).join(' • ')) + '</div></a>'; }
  function dayPanel(src, day) {
    var js = on(src, day), all = js.filter(function (j) { return j.slot === DC.ALLDAY; });
    return (all.length ? '<div class="slot"><div class="tm">ทั้งวัน</div><div class="jl">' + all.map(job).join('') + '</div></div>' : '') + SL.map(function (s) {
      var m = js.filter(function (j) { return j.slot === s; });
      return '<div class="slot"><div class="tm">' + s.replace('-', '–') + ' น.</div><div class="jl">' + (m.length ? m.map(job).join('') : '<span class="free">ว่าง</span>') + '</div></div>';
    }).join('');
  }
  function weekPanel(src) {
    var d = D(S.sel), mon = add(S.sel, -((d.getDay() + 6) % 7)), h = '<div class="wk">';
    for (var i = 0; i < 5; i++) { var day = add(mon, i), js = on(src, day); h += '<div class="wc' + (day === S.sel ? ' cur' : '') + '"><div class="wh">' + fmt(day, { weekday: 'short', day: 'numeric', month: 'short' }) + ' <i>' + js.length + '</i></div>' + (js.length ? js.map(job).join('') : '<span class="free">—</span>') + '</div>'; }
    return h + '</div>';
  }
  function month() {
    var d = D(S.sel), first = new Date(d.getFullYear(), d.getMonth(), 1), start = add(DA.iso(first), -((first.getDay() + 6) % 7)), h = '<div class="mh">' + ['จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.', 'อา.'].map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div><div class="mg">';
    for (var i = 0; i < 42; i++) {
      var day = add(start, i), a = on('docs', day).length, b = on('car', day).length, out = D(day).getMonth() !== d.getMonth();
      h += '<button class="mc' + (out ? ' out' : '') + (day === DA.iso(new Date()) ? ' today' : '') + '" data-day="' + day + '"><b>' + D(day).getDate() + '</b>' + (a ? '<i class="docs">ผลิต ' + a + '</i>' : '') + (b ? '<i class="car">ส่ง ' + b + '</i>' : '') + '</button>';
    }
    return h + '</div>';
  }
  function html() {
    var adm = isAdm();
    var sv = HC.modules.filter(function (m) { return m.group === 'service' && m.status === 'ready' && m.quick; });
    var busyD = S.docs.filter(function (j) { return !j.done; }).length, busyC = S.car.filter(function (j) { return !j.done; }).length;
    var quick = '<div class="sc q"><div class="sh">ทางลัดสร้างคำขอบริการ</div><b>เลือกบริการที่ต้องการใช้งาน</b><div>' + sv.map(function (m) { return '<a href="#/' + esc(m.id) + '">+ ' + esc(m.quick) + '</a>'; }).join('') + '</div></div>';
    var docsCard = '<div class="sc"><div class="sh">คิวผลิตเอกสาร &amp; เข้าเล่ม <span class="nb indigo">' + busyD + '</span></div><b>' + busyD + ' คิวกำลังทำ</b><p>ทั้งหมดในระบบ ' + S.docs.length + ' งาน</p></div>';
    var h;
    if (adm) {
      var carNote = S.pin ? 'ส่งสำเร็จแล้ว ' + S.car.filter(function (j) { return j.done; }).length + ' คิว' : 'ยังโหลดคิวไม่ได้ — ' + (S.carMsg ? esc(S.carMsg) : 'ใส่ PIN ผู้จัดคิวผ่านปุ่มเข้าสู่ระบบผู้ดูแล') + ' <button class="lnk" data-act="login">เข้าสู่ระบบอีกครั้ง</button>';
      h = '<div class="db"><div class="stats">' +
        '<div class="sc"><div class="sh">คำขอเบิกอุปกรณ์รออนุมัติ <span class="nb amber">—</span></div><b>อนุมัติในระบบเบิกวัสดุ</b><p><a class="lnk" href="#/stock">เปิดหน้าอนุมัติคำขอ</a></p></div>' +
        docsCard +
        '<div class="sc"><div class="sh">คิวแมสเซนเจอร์ <span class="nb green">' + (S.pin ? busyC : '—') + '</span></div><b>' + (S.pin ? busyC + ' คิวที่ดำเนินการ' : 'ยังไม่มีข้อมูล') + '</b><p>' + carNote + '</p></div>' + quick + '</div>';
    } else {
      h = '<div class="db"><div class="stats s3">' + quick + docsCard +
        '<div class="sc"><div class="sh">ติดตามงานของคุณ</div><b>ดูสถานะในหน้าบริการ</b><p>งานเบิกวัสดุและงานจองรถของคุณดูได้ที่หน้าของแต่ละบริการ</p></div></div>';
    }
    var tab = function (k, t) { return '<button data-mode="' + k + '"' + (S.mode === k ? ' class="on"' : '') + '>' + t + '</button>'; };
    var title = adm ? 'ปฏิทินคิวผลิตเอกสาร &amp; คิวแมสเซนเจอร์' : 'ปฏิทินคิวผลิตเอกสาร &amp; เข้าเล่ม';
    h += '<section class="cal"><div class="ch"><div><h2>' + title + '</h2><p>รูปแบบปัจจุบัน: <b>' + { day: 'รายวัน', week: 'รายสัปดาห์', month: 'รายเดือน' }[S.mode] + ' (' + fmt(S.sel, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) + ')</b></p></div><div class="seg">' + tab('day', 'รายวัน') + tab('week', 'รายอาทิตย์') + tab('month', 'รายเดือน') + '</div></div>';
    if (S.mode === 'day') {
      h += '<div class="strip">' + [-1, 0, 1, 2].map(function (o) {
        var day = add(DA.iso(new Date()), o), a = on('docs', day).length, b = on('car', day).length;
        return '<button data-day="' + day + '"' + (day === S.sel ? ' class="on"' : '') + '><b>' + fmt(day, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) + '</b><span class="n">' + (adm ? a + b : a) + ' คิว</span><small>คิวผลิต ' + a + (adm ? ' • คิวแมสเซนเจอร์ ' + b : '') + '</small></button>';
      }).join('') + '</div>';
    }
    if (S.mode === 'month') h += '<div class="mon">' + month() + '</div>';
    else {
      var lbl = S.mode === 'day' ? ' (' + fmt(S.sel, { weekday: 'short', day: 'numeric', month: 'short' }) + ')' : ' (รายอาทิตย์)';
      var body = function (src) { return S.mode === 'day' ? dayPanel(src, S.sel) : weekPanel(src); };
      var pDocs = '<section class="pn"><div class="ph"><h3>ปฏิทินคิวผลิตเอกสาร &amp; เข้าเล่ม' + lbl + '</h3><span class="nb indigo">' + (S.mode === 'day' ? on('docs', S.sel).length : S.docs.length) + ' คิว</span></div>' + body('docs') + '</section>';
      var pCar = '<section class="pn"><div class="ph"><h3>ปฏิทินคิวแมสเซนเจอร์' + lbl + '</h3><span class="nb green">' + (S.mode === 'day' ? on('car', S.sel).length : S.car.length) + ' คิว</span></div>' + (S.pin ? body('car') : '<p class="free pad">ยังไม่มีข้อมูลคิวแมสเซนเจอร์ (ต้องเข้าสู่ระบบผู้ดูแลด้วย PIN ผู้จัดคิว)</p>') + '</section>';
      h += adm ? '<div class="two2">' + pDocs + pCar + '</div>' : '<div class="one2">' + pDocs + '</div>';
    }
    return h + '</section>' + (DA.isDemo ? '<p class="demo">โหมดเดโม: คิวผลิตเอกสารใช้ข้อมูลตัวอย่างที่เก็บในเบราว์เซอร์นี้</p>' : '') + '</div>';
  }
  function mount(el) {
    S.root = el; el.innerHTML = html();
    el.addEventListener('click', function (e) {
      var t = e.target.closest('[data-mode],[data-day],[data-act]'); if (!t) return;
      if (t.dataset.mode) S.mode = t.dataset.mode;
      if (t.dataset.day) { S.sel = t.dataset.day; if (S.mode === 'month') S.mode = 'day'; }
      if (t.dataset.act === 'login') { if (window.HubRole) window.HubRole.login(); return; }
      el.innerHTML = html();
    });
  }
  function search(q) {
    q = String(q || '').trim().toLowerCase(); if (!q) return [];
    return S.docs.concat(S.car).filter(function (j) { return [j.id, j.title, j.sub, j.who, j.st].join(' ').toLowerCase().indexOf(q) >= 0; }).slice(0, 8);
  }
  function refresh() { load(); if (S.root) S.root.innerHTML = html(); }
  function start() { load(); setInterval(function () { if (!document.hidden) load(); }, 60000); window.addEventListener('focus', load); }
  return { html: html, mount: mount, search: search, start: start, refresh: refresh };
})();
