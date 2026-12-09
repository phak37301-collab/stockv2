/* Support Hub — เปลี่ยนหน้าด้วย hash (#/stock) และฝังแต่ละโมดูลด้วย iframe
 * โมดูลเป็นเว็บอิสระ มีระบบหลังบ้านของตัวเอง เพิ่มโมดูลใหม่ที่ hub.config.js เท่านั้น */
(function () {
  'use strict';
  var C = window.HUB_CONFIG || { modules: [], roadmap: [] };
  var MODS = C.modules || [], BY = {};
  MODS.forEach(function (m) { BY[m.id] = m; });
  var $ = function (id) { return document.getElementById(id); };
  var theme = document.documentElement.dataset.theme || 'light';
  function applyTheme(t) {
    theme = t; document.documentElement.dataset.theme = t; try { localStorage.setItem('hubTheme', t); } catch (e) {}
    Array.prototype.forEach.call(document.querySelectorAll('iframe'), function (f) { try { f.contentWindow.postMessage({ type: 'hub-theme', theme: t }, location.origin); } catch (e) {} });
  }
  $('themeBtn').addEventListener('click', function () { applyTheme(theme === 'dark' ? 'light' : 'dark'); });
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var PATH = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
    truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>'
  };
  var ic = function (n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + (PATH[n] || PATH.box) + '</svg>'; };
  var withEmbed = function (u) { return u + (u.indexOf('?') < 0 ? '?' : '&') + 'embed=1&theme=' + theme + (window.HUB_VERSION ? '&v=' + window.HUB_VERSION.version : ''); };
  var view = $('view'), current = 'overview';

  /* ---------- เมนูข้าง ---------- */
  function navLink(id, icon, label, extra, cls) {
    return '<a href="#/' + esc(id) + '" data-id="' + esc(id) + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + ic(icon) + '<span class="lbl">' + label + '</span>' + (extra || '') + '</a>';
  }
  function buildNav() {
    var h = '<div class="nav-h">เมนูหลัก</div>' + navLink('overview', 'grid', 'ภาพรวมงานสนับสนุน');
    var svc = MODS.filter(function (m) { return m.group === 'service'; });
    var adm = MODS.filter(function (m) { return m.group === 'admin'; });
    if (svc.length) {
      h += '<div class="nav-h">บริการ</div>';
      svc.forEach(function (m) {
        h += navLink(m.id, m.icon, (m.no ? '<span class="num">' + esc(m.no) + '</span> ' : '') + esc(m.title), m.status === 'soon' ? '<small>เร็วๆ นี้</small>' : '', m.status === 'soon' ? 'is-soon' : '');
      });
    }
    if (adm.length) {
      h += '<div class="nav-h">สำหรับผู้ดูแล</div>';
      adm.forEach(function (m) { h += navLink(m.id, m.icon, esc(m.title)); });
    }
    $('nav').innerHTML = h;
    $('brandName').textContent = C.name || 'Support Hub';
    $('brandSub').textContent = C.subtitle || '';
    $('sideFoot').textContent = (C.name || 'Support Hub') + (C.version ? ' · ' + C.version : '');
  }

  /* ---------- หน้าภาพรวม ---------- */
  function card(m) {
    var ready = m.status === 'ready' && m.url;
    var act = ready
      ? '<a class="btn btn-p" href="#/' + esc(m.id) + '">' + esc(m.open || 'เปิดใช้งาน') + ic('arrow') + '</a>'
      : '<span class="btn" aria-disabled="true">เร็วๆ นี้</span>';
    if (ready && m.also && BY[m.also.id]) act += '<a class="btn btn-s" href="#/' + esc(m.also.id) + '">' + esc(m.also.label) + '</a>';
    return '<article class="card"><div class="card-top"><div class="tile ' + esc(m.accent) + '">' + ic(m.icon) + '</div>' +
      '<span class="pill ' + (ready ? 'ready' : 'soon') + '">' + (ready ? 'พร้อมใช้งาน' : 'กำลังพัฒนา') + '</span></div>' +
      '<h3>' + (m.no ? '<span class="no">' + esc(m.no) + '.</span>' : '') + esc(m.title) + '</h3><p>' + esc(m.desc) + '</p>' +
      '<div class="meta"><b>ผู้ใช้งาน:</b> ' + esc(m.audience || '-') + (m.note ? ' · ' + esc(m.note) : '') + '</div>' +
      '<div class="card-act">' + act + '</div></article>';
  }
  function overview() {
    var svc = MODS.filter(function (m) { return m.group === 'service'; });
    var quick = svc.filter(function (m) { return m.status === 'ready' && m.url && m.quick; });
    var qh = quick.map(function (m, i) { return '<a class="btn ' + (i ? 'btn-o' : 'btn-w') + '" href="#/' + esc(m.id) + '">' + esc(m.quick) + '</a>'; }).join('');
    var adm = MODS.filter(function (m) { return m.group === 'admin' && m.status === 'ready'; });
    var rm = (C.roadmap || []).map(function (r) { return '<li><span class="t">' + esc(r.text) + '</span><span class="st ' + esc(r.state) + '">' + esc(r.label) + '</span></li>'; }).join('');
    return '<div class="ov">' +
      '<section class="band"><div><h2>ภาพรวมงานสนับสนุน</h2><p>ศูนย์กลางรวมบริการงานสนับสนุนของสำนักงาน เลือกบริการที่ต้องการจากการ์ดด้านล่างหรือเมนูด้านซ้าย</p></div>' +
      (qh ? '<div class="band-act">' + qh + '</div>' : '') + '</section>' +
      '<h2 class="sec-h">บริการทั้งหมด</h2><div class="cards">' + svc.map(card).join('') + '</div>' +
      '<div class="two" style="margin-top:32px">' +
      '<section class="panel"><h3>สำหรับผู้ดูแลระบบ</h3><ol class="steps">' +
      '<li><span class="n">1</span><span><b>ระบบเบิกวัสดุ</b> — กดปุ่ม “เข้าสู่ระบบ” ที่มุมขวาบนของหน้าระบบ แล้วใช้รหัสแอดมิน เพื่อดูคำขอ อนุมัติ และออกรายงาน</span></li>' +
      (adm.length ? '<li><span class="n">2</span><span><b>จัดคิวแมสเซนเจอร์</b> — เปิดเมนู <a href="#/' + esc(adm[0].id) + '" style="color:var(--primary);font-weight:700;text-decoration:underline">' + esc(adm[0].title) + '</a> แล้วกรอก PIN ผู้จัดคิว</span></li>' : '') +
      '</ol></section>' +
      '<section class="panel"><h3>แผนพัฒนา</h3><ul class="rm">' + rm + '</ul></section></div>' +
      '<p class="foot">' + esc(C.name || 'Support Hub') + (C.version ? ' · ' + esc(C.version) : '') + '</p></div>';
  }

  /* ---------- โมดูล ---------- */
  function soonPanel(m) {
    return '<div class="soon-box"><div class="tile ' + esc(m.accent) + '">' + ic(m.icon) + '</div><h2>' + esc(m.title) + '</h2><p>' + esc(m.desc) + '</p>' +
      '<span class="pill soon">' + esc(m.note || 'กำลังพัฒนา') + '</span><div style="margin-top:20px"><a class="btn btn-s" href="#/overview">กลับไปหน้าภาพรวม</a></div></div>';
  }
  function frameHtml(m) {
    return '<div class="loading"><div class="spin" role="status" aria-label="กำลังโหลด"></div><div>กำลังเปิด ' + esc(m.title) + '</div>' +
      '<div class="slow">ใช้เวลานานกว่าปกติ? <a href="' + esc(m.url) + '" target="_blank" rel="noopener">เปิดในแท็บใหม่</a></div></div>';
  }
  function ensure(m) {
    var el = $('v-' + m.id);
    if (el) return el;
    el = document.createElement('section'); el.id = 'v-' + m.id; el.dataset.id = m.id;
    if (m.status !== 'ready' || !m.url) { el.innerHTML = soonPanel(m); view.appendChild(el); return el; }
    el.className = 'frame-wrap'; el.innerHTML = frameHtml(m);
    var f = document.createElement('iframe'), ld = el.querySelector('.loading'), slow = el.querySelector('.slow');
    var timer = setTimeout(function () { slow.classList.add('show'); }, 10000);
    f.title = m.title; f.setAttribute('allow', 'clipboard-write'); f.src = withEmbed(m._open || m.url); m._open = '';
    f.addEventListener('load', function () { clearTimeout(timer); ld.classList.add('done'); });
    el.appendChild(f); view.appendChild(el);
    return el;
  }

  /* ---------- เปลี่ยนหน้า ---------- */
  function parse() { var id = decodeURIComponent((location.hash || '').replace(/^#\/?/, '')); return id && (id === 'overview' || BY[id]) ? id : 'overview'; }
  function go(id) {
    current = id;
    var m = BY[id], isOv = id === 'overview';
    document.body.classList.remove('drawer'); $('menuBtn').setAttribute('aria-expanded', 'false');
    if (isOv && !$('v-overview')) { var o = document.createElement('section'); o.id = 'v-overview'; o.dataset.id = 'overview'; if (window.HubOverview) { view.appendChild(o); HubOverview.mount(o); } else { o.innerHTML = overview(); view.appendChild(o); } }
    if (!isOv) ensure(m);
    Array.prototype.forEach.call(view.children, function (v) { v.hidden = v.dataset.id !== id; });
    Array.prototype.forEach.call(document.querySelectorAll('#nav a'), function (a) { if (a.dataset.id === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('pageTitle').textContent = isOv ? 'ภาพรวมงานสนับสนุน' : m.title;
    $('pageSub').textContent = isOv ? (C.subtitle || '') : [m.no ? 'บริการที่ ' + m.no : '', m.audience, m.note].filter(Boolean).join(' · ');
    var live = !isOv && m.status === 'ready' && m.url;
    $('reloadBtn').hidden = !live; $('openNew').hidden = !live;
    if (live) $('openNew').href = m.url;
    document.title = (isOv ? 'ภาพรวม' : m.title) + ' · ' + (C.name || 'Support Hub');
    window.scrollTo(0, 0);
  }
  $('reloadBtn').addEventListener('click', function () {
    var el = $('v-' + current), f = el && el.querySelector('iframe'); if (!f) return;
    var ld = el.querySelector('.loading'); if (ld) ld.classList.remove('done');
    try { f.contentWindow.location.reload(); } catch (e) { f.src = f.src; }
  });
  function drawer(open) { document.body.classList.toggle('drawer', open); $('menuBtn').setAttribute('aria-expanded', open ? 'true' : 'false'); }
  $('menuBtn').addEventListener('click', function () { drawer(!document.body.classList.contains('drawer')); });
  $('scrim').addEventListener('click', function () { drawer(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') drawer(false); });
  window.addEventListener('hashchange', function () { go(parse()); });
  buildNav(); go(parse());
  /* ---------- ค้นหารวม ---------- */
  var gs = $('gSearch'), gr = $('gRes');
  if (gs && window.HubOverview) {
    gs.addEventListener('input', function () {
      var r = HubOverview.search(gs.value);
      gr.hidden = !r.length; gr.innerHTML = r.map(function (j) { return '<a href="#/' + (j.src === 'docs' ? 'docs' : 'car-admin') + '"><b>' + esc(j.id) + '</b> ' + esc(j.title) + '<br><small>' + esc([j.st, j.who].filter(Boolean).join(' • ')) + '</small></a>'; }).join('');
    });
    gr.addEventListener('click', function () { gr.hidden = true; gs.value = ''; });
    document.addEventListener('click', function (e) { if (!e.target.closest('.gs')) gr.hidden = true; });
  }
  if (window.HubOverview) HubOverview.start();
  /* ---------- เปิดโมดูลอื่นจากในโมดูล (postMessage) เช่น คิวผลิต -> เบิกวัสดุอ้างอิงเลขคิว ---------- */
  window.addEventListener('message', function (e) {
    var d = e.data; if (e.origin !== location.origin || !d || d.type !== 'hub-open' || !BY[d.id] || BY[d.id].status !== 'ready') return;
    var m = BY[d.id], url = m.url.split('?')[0] + '?' + String(d.query || '').replace(/^\?/, ''), el = $('v-' + d.id), f = el && el.querySelector('iframe');
    if (f) f.src = withEmbed(url); else m._open = url;
    if (location.hash === '#/' + d.id) { /* อยู่หน้านี้แล้ว: ต้องสลับหน้าใหม่ให้ iframe แสดง */ go(d.id); } else location.hash = '#/' + d.id;
  });
})();
