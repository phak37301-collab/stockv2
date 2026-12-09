/* Support Hub — เปลี่ยนหน้าด้วย hash (#/stock) และฝังแต่ละโมดูลด้วย iframe
 * โมดูลเป็นเว็บอิสระ มีระบบหลังบ้านของตัวเอง เพิ่มโมดูลใหม่ที่ hub.config.js เท่านั้น */
(function () {
  'use strict';
  var C = window.HUB_CONFIG || { modules: [], roadmap: [] };
  var MODS = C.modules || [], BY = {};
  MODS.forEach(function (m) { BY[m.id] = m; });
  var $ = function (id) { return document.getElementById(id); };
  var AUTH = { state: {}, ready: {}, pending: {}, seq: 0 }, booted = false, current = 'overview';
  var authMods = function () { return MODS.filter(function (m) { return m.auth && m.status === 'ready' && m.url; }); };
  var authOn = function () { return authMods().some(function (m) { return AUTH.state[m.id]; }); };
  authMods().forEach(function (m) { try { AUTH.state[m.id] = !!sessionStorage.getItem(m.auth.store); } catch (e) {} });
  /* ให้ overview.js ถามได้ว่าตอนนี้เป็นมุมมองผู้ดูแลหรือไม่ */
  window.HubRole = { admin: function () { return authOn(); }, login: function () { openAuth(); } };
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
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>'
  };
  var ic = function (n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + (PATH[n] || PATH.box) + '</svg>'; };
  var withEmbed = function (u) { return u + (u.indexOf('?') < 0 ? '?' : '&') + 'embed=1&theme=' + theme + (window.HUB_VERSION ? '&v=' + window.HUB_VERSION.version : ''); };
  var view = $('view');

  /* ---------- เมนูข้าง ---------- */
  function navLink(id, icon, label, extra, cls) {
    return '<a href="#/' + esc(id) + '" data-id="' + esc(id) + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + ic(icon) + '<span class="lbl">' + label + '</span>' + (extra || '') + '</a>';
  }
  function buildNav() {
    var h = '<div class="nav-h">เมนูหลัก</div>' + navLink('overview', 'grid', 'ภาพรวมงานสนับสนุน') + navLink('roles', 'users', 'สิทธิ์การใช้งาน');
    var svc = MODS.filter(function (m) { return m.group === 'service'; });
    var adm = MODS.filter(function (m) { return m.group === 'admin'; });
    if (svc.length) {
      h += '<div class="nav-h">บริการ</div>';
      svc.forEach(function (m) {
        h += navLink(m.id, m.icon, esc(m.title), m.status === 'soon' ? '<small>เร็วๆ นี้</small>' : '', m.status === 'soon' ? 'is-soon' : '');
      });
    }
    if (adm.length && authOn()) {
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
      '<h3>' + esc(m.title) + '</h3><p>' + esc(m.desc) + '</p>' +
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
      '<li><span class="n">1</span><span><b>เข้าสู่ระบบครั้งเดียว</b> — กดปุ่ม “เข้าสู่ระบบผู้ดูแล” ที่เมนูด้านซ้ายล่าง ใช้ได้ทั้งระบบเบิกวัสดุ (อนุมัติ/รายงาน) และหน้าจัดคิวแมสเซนเจอร์</span></li>' +
      (adm.length ? '<li><span class="n">2</span><span><b>จัดคิวแมสเซนเจอร์</b> — เปิดเมนู <a href="#/' + esc(adm[0].id) + '" style="color:var(--primary);font-weight:700;text-decoration:underline">' + esc(adm[0].title) + '</a> หลังเข้าสู่ระบบผู้ดูแลแล้ว</span></li>' : '') +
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
    el.className = 'frame-wrap'; el.innerHTML = frameHtml(m); AUTH.ready[m.id] = false;
    var f = document.createElement('iframe'), ld = el.querySelector('.loading'), slow = el.querySelector('.slow');
    var timer = setTimeout(function () { slow.classList.add('show'); }, 10000);
    f.title = m.title; f.setAttribute('allow', 'clipboard-write'); f.src = withEmbed(m._open || m.url); m._open = '';
    f.addEventListener('load', function () { clearTimeout(timer); ld.classList.add('done'); });
    el.appendChild(f); view.appendChild(el);
    return el;
  }

  /* ---------- หน้ากั้น (เฉพาะผู้ดูแล) และหน้าตารางสิทธิ์ ---------- */
  function lockPanel(m) {
    var el = $('v-lock-' + m.id);
    if (!el) { el = document.createElement('section'); el.id = 'v-lock-' + m.id; el.dataset.id = m.id + ':lock'; view.appendChild(el); }
    el.innerHTML = '<div class="soon-box"><div class="tile ' + esc(m.accent) + '">' + ic(m.icon) + '</div><h2>' + esc(m.title) + '</h2>' +
      '<p>หน้านี้สำหรับผู้ดูแลเท่านั้น คุณกำลังอยู่ในมุมมองพนักงาน<br>เข้าสู่ระบบผู้ดูแลเพื่อเปิดหน้านี้</p>' +
      '<div style="margin-top:20px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><button type="button" class="btn btn-p" data-login>เข้าสู่ระบบผู้ดูแล</button><a class="btn btn-s" href="#/overview">กลับไปหน้าภาพรวม</a></div></div>';
    el.querySelector('[data-login]').onclick = function () { openAuth(); };
  }
  function list(a, cls) { return '<ul class="pl ' + (cls || '') + '">' + (a || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>'; }
  function permCol(role, p) {
    var d = p[role.id] || {}, h = '';
    if ((d.see || []).length) h += '<h5>เห็นอะไร</h5>' + list(d.see);
    if ((d.can || []).length) h += '<h5>ทำอะไรได้</h5>' + list(d.can, 'yes');
    if ((d.cannot || []).length) h += '<h5>ทำไม่ได้</h5>' + list(d.cannot, 'no');
    if ((d.soon || []).length) h += '<h5>ยังไม่ทำ <span class="pill soon">รอระบบบัญชีรายคน</span></h5>' + list(d.soon, 'soon');
    return '<div class="pc' + (role.id === 'admin' ? ' adm' : '') + '"><div class="pc-h">' + esc(role.label) + '</div>' + (h || '<p class="mut">—</p>') + '</div>';
  }
  function rolesPage() {
    var el = $('v-roles');
    if (!el) { el = document.createElement('section'); el.id = 'v-roles'; el.dataset.id = 'roles'; view.appendChild(el); }
    var R = C.roles || [], P = C.permissions || [], me = authOn() ? 'admin' : 'employee';
    var cards = R.map(function (r) {
      return '<article class="card rc' + (r.id === me ? ' me' : '') + '"><div class="card-top"><h3>' + esc(r.label) + '</h3>' + (r.id === me ? '<span class="pill ready">คุณอยู่ในมุมมองนี้</span>' : '') + '</div>' +
        '<p>' + esc(r.how) + '</p><h5>เมนูที่เห็น</h5>' + list(r.menus) + '</article>';
    }).join('');
    var rows = P.map(function (p) {
      return '<section class="panel pm"><h3>' + esc(p.title) + '</h3><div class="pcs">' + R.map(function (r) { return permCol(r, p); }).join('') + '</div></section>';
    }).join('');
    el.className = 'ov';
    el.innerHTML = '<section class="band"><div><h2>สิทธิ์การใช้งาน</h2><p>แยกชัดเจนว่าพนักงานและผู้ดูแลเห็นอะไร ทำอะไรได้บ้างในแต่ละระบบ ตอนนี้ยังไม่มีบัญชีรายคน: เปิดเว็บเฉยๆ คือมุมมองพนักงาน, เข้าสู่ระบบผู้ดูแลคือมุมมองผู้ดูแล</p></div>' +
      '<div class="band-act"><button type="button" class="btn btn-w" id="rolesSw">' + (me === 'admin' ? 'ออกจากระบบผู้ดูแล (กลับเป็นพนักงาน)' : 'ลองมุมมองผู้ดูแล') + '</button></div></section>' +
      '<h2 class="sec-h">สองบทบาท</h2><div class="cards two-c">' + cards + '</div><h2 class="sec-h" style="margin-top:32px">แยกตามระบบ</h2>' + rows;
    $('rolesSw').onclick = function () { if (authOn()) logoutAll(); else openAuth(); };
  }

  /* ---------- เปลี่ยนหน้า ---------- */
  function parse() { var id = decodeURIComponent((location.hash || '').replace(/^#\/?/, '')); return id && (id === 'overview' || id === 'roles' || BY[id]) ? id : 'overview'; }
  function go(id) {
    current = id;
    var m = BY[id], isOv = id === 'overview', isRoles = id === 'roles';
    var locked = !isOv && !isRoles && m.group === 'admin' && !authOn();   // หน้าเฉพาะผู้ดูแล: ยังไม่ล็อกอินให้ขึ้นหน้ากั้นแทน
    document.body.classList.remove('drawer'); $('menuBtn').setAttribute('aria-expanded', 'false');
    if (isOv && !$('v-overview')) { var o = document.createElement('section'); o.id = 'v-overview'; o.dataset.id = 'overview'; if (window.HubOverview) { view.appendChild(o); HubOverview.mount(o); } else { o.innerHTML = overview(); view.appendChild(o); } }
    if (isRoles) rolesPage(); else if (locked) lockPanel(m); else if (!isOv) ensure(m);
    var want = locked ? id + ':lock' : id;
    Array.prototype.forEach.call(view.children, function (v) { v.hidden = v.dataset.id !== want; });
    Array.prototype.forEach.call(document.querySelectorAll('#nav a'), function (a) { if (a.dataset.id === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('pageTitle').textContent = isOv ? 'ภาพรวมงานสนับสนุน' : isRoles ? 'สิทธิ์การใช้งาน' : m.title;
    $('pageSub').textContent = isOv ? (C.subtitle || '') : isRoles ? 'ใครเห็นอะไร ทำอะไรได้บ้าง' : [m.audience, m.note].filter(Boolean).join(' · ');
    var live = !isOv && !isRoles && !locked && m.status === 'ready' && m.url;
    $('reloadBtn').hidden = !live; $('openNew').hidden = !live;
    if (live) $('openNew').href = m.url;
    document.title = (isOv ? 'ภาพรวม' : isRoles ? 'สิทธิ์การใช้งาน' : m.title) + ' · ' + (C.name || 'Support Hub');
    window.scrollTo(0, 0);
  }
  $('reloadBtn').addEventListener('click', function () {
    var el = $('v-' + current), f = el && el.querySelector('iframe'); if (!f) return;
    var ld = el.querySelector('.loading'); if (ld) ld.classList.remove('done'); AUTH.ready[current] = false;
    try { f.contentWindow.location.reload(); } catch (e) { f.src = f.src; }
  });
  function drawer(open) { document.body.classList.toggle('drawer', open); $('menuBtn').setAttribute('aria-expanded', open ? 'true' : 'false'); }
  $('menuBtn').addEventListener('click', function () { drawer(!document.body.classList.contains('drawer')); });
  $('scrim').addEventListener('click', function () { drawer(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') drawer(false); });
  window.addEventListener('hashchange', function () { go(parse()); });
  buildNav(); go(parse()); booted = true;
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
  /* ---------- เข้าสู่ระบบผู้ดูแล: ปุ่มเดียวที่ Hub ส่งรหัสให้แต่ละโมดูลตรวจเอง ----------
   * โมดูลที่มี auth ใน hub.config.js จะรับข้อความ hub-auth {secret, reqId} แล้วตอบ hub-auth-result {ok, locked, err}
   * รายงานสถานะด้วย hub-auth-state {admin} ขอให้ Hub เปิดกล่องล็อกอินด้วย hub-login-request
   * hub ไม่เก็บรหัสเอง: โมดูลเก็บใน sessionStorage ของมันตามเดิม (Hub อ่านคีย์ไว้ดูว่าเข้าสู่ระบบอยู่หรือไม่) */
  var frameOf = function (id) { var el = $('v-' + id); return el && el.querySelector('iframe'); };
  function toast(msg) {
    var t = document.createElement('div'); t.className = 'upd-toast'; t.setAttribute('role', 'status'); t.innerHTML = '<span>' + esc(msg) + '</span>';
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3200);
  }
  function paintAuth() {
    var on = authOn(), b = $('authBtn'); if (!b) return;
    b.hidden = !authMods().length;
    b.classList.toggle('on', on);
    $('authTxt').textContent = on ? 'ออกจากระบบผู้ดูแล' : 'เข้าสู่ระบบผู้ดูแล';
    $('authSub').textContent = on ? 'ตอนนี้: มุมมองผู้ดูแล' : 'ตอนนี้: มุมมองพนักงาน';
    var rp = $('rolePill'); rp.textContent = on ? 'มุมมองผู้ดูแล' : 'มุมมองพนักงาน'; rp.classList.toggle('adm', on);
    if (booted) { buildNav(); go(current); if (window.HubOverview) HubOverview.refresh(); }   // สิทธิ์เปลี่ยน: เมนูและหน้าที่เปิดอยู่ต้องเปลี่ยนตาม
    b.title = on ? 'ออกจากระบบผู้ดูแลของทุกระบบ' : 'เข้าสู่ระบบผู้ดูแล (ครั้งเดียวใช้ได้ทุกระบบ)';
    b.setAttribute('aria-label', b.title);
    $('authIc').innerHTML = on ? '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>' : '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>';
  }
  function preload(m) { var el = ensure(m); if (current !== m.id) el.hidden = true; }   // โหลด iframe ไว้เบื้องหลังเพื่อให้โมดูลตรวจรหัสได้
  function whenReady(id, ms) {
    return new Promise(function (ok, no) {
      var t0 = Date.now();
      (function chk() { if (AUTH.ready[id]) return ok(); if (Date.now() - t0 > ms) return no(); setTimeout(chk, 150); })();
    });
  }
  function verify(m, secret) {
    return new Promise(function (resolve) {
      preload(m);
      whenReady(m.id, 25000).then(function () {
        var id = ++AUTH.seq, f = frameOf(m.id);
        var t = setTimeout(function () { delete AUTH.pending[id]; resolve({ ok: false, err: 'ระบบนี้ไม่ตอบสนอง ลองใหม่อีกครั้ง' }); }, 25000);
        AUTH.pending[id] = function (r) { clearTimeout(t); resolve(r); };
        f.contentWindow.postMessage({ type: 'hub-auth', secret: secret, reqId: id }, location.origin);
      }, function () { resolve({ ok: false, err: 'เปิดระบบนี้ไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่' }); });
    });
  }
  function logoutAll() {
    authMods().forEach(function (m) {
      try { sessionStorage.removeItem(m.auth.store); } catch (e) {}
      AUTH.state[m.id] = false;
      var f = frameOf(m.id); if (f && AUTH.ready[m.id]) { try { f.contentWindow.postMessage({ type: 'hub-logout' }, location.origin); } catch (e) {} }
    });
    paintAuth(); toast('ออกจากระบบผู้ดูแลแล้ว');
  }
  var modal = $('authModal'), authBusy = false;
  function openAuth() {
    var mods = authMods(); if (!mods.length) return;
    $('authOv').innerHTML = mods.map(function (m) {
      return '<label for="ov-' + esc(m.id) + '">' + esc(m.auth.what) + ' <small>(' + esc(m.title) + ')</small></label>' +
        '<input id="ov-' + esc(m.id) + '" data-m="' + esc(m.id) + '" type="password" autocomplete="off" placeholder="เว้นว่าง = ใช้รหัสผ่านด้านบน">';
    }).join('');
    $('authOv').hidden = true; $('authMore').setAttribute('aria-expanded', 'false'); $('authMore').hidden = mods.length < 2;
    $('authRes').innerHTML = ''; $('authPw').value = '';
    modal.hidden = false; setTimeout(function () { $('authPw').focus(); }, 30);
  }
  function closeAuth() { if (authBusy) return; modal.hidden = true; }
  function resRow(m, cls, txt) { return '<li class="' + cls + '"><b>' + esc(m.title) + '</b><span>' + esc(txt) + '</span></li>'; }
  $('authBtn').addEventListener('click', function () { if (authOn()) logoutAll(); else openAuth(); });
  $('authCancel').addEventListener('click', closeAuth);
  modal.addEventListener('mousedown', function (e) { if (e.target === modal) closeAuth(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) closeAuth(); });
  $('authMore').addEventListener('click', function () { var h = !$('authOv').hidden; $('authOv').hidden = h; this.setAttribute('aria-expanded', h ? 'false' : 'true'); });
  $('authForm').addEventListener('submit', function (e) {
    e.preventDefault(); if (authBusy) return;
    var pw = $('authPw').value, mods = authMods(), rows = {}, paint = function () { $('authRes').innerHTML = mods.map(function (m) { return rows[m.id] || ''; }).join(''); };
    var ov = {}; Array.prototype.forEach.call($('authOv').querySelectorAll('input'), function (i) { if (i.value.trim()) ov[i.dataset.m] = i.value.trim(); });
    authBusy = true; $('authGo').disabled = true; $('authGo').textContent = 'กำลังตรวจสอบ…';
    var jobs = mods.map(function (m) {
      var secret = ov[m.id] || pw;
      if (!secret) { rows[m.id] = resRow(m, 'bad', 'ยังไม่ได้กรอกรหัส'); paint(); return Promise.resolve(false); }
      rows[m.id] = resRow(m, 'wait', 'กำลังตรวจสอบ…'); paint();
      return verify(m, secret).then(function (r) {
        if (r.ok) { AUTH.state[m.id] = true; rows[m.id] = resRow(m, 'ok', 'เข้าสู่ระบบแล้ว'); }
        else rows[m.id] = resRow(m, 'bad', r.locked ? 'ใส่รหัสผิดหลายครั้ง เครื่องนี้ถูกล็อกชั่วคราว 10 นาที' : (r.err || m.auth.what + 'ไม่ถูกต้อง'));
        paint(); paintAuth(); return !!r.ok;
      });
    });
    Promise.all(jobs).then(function (res) {
      authBusy = false; $('authGo').disabled = false; $('authGo').textContent = 'เข้าสู่ระบบ';
      var okN = res.filter(Boolean).length;
      if (okN === res.length) { setTimeout(function () { modal.hidden = true; toast('เข้าสู่ระบบผู้ดูแลแล้ว'); }, 600); }
      else { $('authOv').hidden = false; $('authMore').setAttribute('aria-expanded', 'true'); $('authPw').select(); }   // บางระบบรหัสไม่ตรง: เปิดช่องรหัสแยกให้กรอก
    });
  });
  booted = false; paintAuth(); booted = true;   // ครั้งแรก: แค่ตั้งค่าปุ่ม/ป้าย (เมนูและหน้าถูกสร้างไปแล้ว)
  window.addEventListener('message', function (e) {
    var d = e.data; if (e.origin !== location.origin || !d || !d.id || !BY[d.id] || !BY[d.id].auth) return;
    var f = frameOf(d.id); if (!f || e.source !== f.contentWindow) return;
    if (d.type === 'hub-ready') AUTH.ready[d.id] = true;
    else if (d.type === 'hub-auth-result') { var cb = AUTH.pending[d.reqId]; if (cb) { delete AUTH.pending[d.reqId]; cb(d); } }
    else if (d.type === 'hub-auth-state') { AUTH.state[d.id] = !!d.admin; paintAuth(); }
    else if (d.type === 'hub-login-request') { if (!authOn() || !AUTH.state[d.id]) openAuth(); }
  });
  /* ---------- เปิดโมดูลอื่นจากในโมดูล (postMessage) เช่น คิวผลิต -> เบิกวัสดุอ้างอิงเลขคิว ---------- */
  window.addEventListener('message', function (e) {
    var d = e.data; if (e.origin !== location.origin || !d || d.type !== 'hub-open' || !BY[d.id] || BY[d.id].status !== 'ready') return;
    var m = BY[d.id], url = m.url.split('?')[0] + '?' + String(d.query || '').replace(/^\?/, ''), el = $('v-' + d.id), f = el && el.querySelector('iframe');
    if (f) { AUTH.ready[d.id] = false; f.src = withEmbed(url); } else m._open = url;
    if (location.hash === '#/' + d.id) { /* อยู่หน้านี้แล้ว: ต้องสลับหน้าใหม่ให้ iframe แสดง */ go(d.id); } else location.hash = '#/' + d.id;
  });
})();
