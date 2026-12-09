/* update.js — แจ้งเตือน "มีเวอร์ชันใหม่" + หน้า "มีอะไรใหม่"
 * ทำงานโดยดึง version.json (ไม่ใช้แคช) มาเทียบกับเวอร์ชันที่หน้านี้โหลดมา
 * วิธีออกเวอร์ชันใหม่: แก้ version.json (เลข version + notes) แล้วอัปโหลด — แก้ไฟล์เดียวพอ */
(function () {
  'use strict';
  var cur = window.HUB_VERSION && window.HUB_VERSION.version, latest = window.HUB_VERSION || null, pending = null;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var list = function (a) { return '<ul>' + (a || []).map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>'; };
  var th = function (s) { var d = new Date(s + 'T00:00:00'); return isNaN(d) ? esc(s) : d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }); };

  function toast(msg, act) {
    var t = document.createElement('div'); t.className = 'upd-toast'; t.setAttribute('role', 'status');
    t.innerHTML = '<span>' + esc(msg) + '</span>' + (act ? '<button type="button">' + esc(act.label) + '</button>' : '');
    if (act) t.querySelector('button').onclick = function () { t.remove(); act.fn(); };
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, act ? 9000 : 3500);
  }
  function go(ver) { var u = new URL(location.href); u.searchParams.set('v', ver); location.href = u.toString(); }

  function modal() {
    var v = pending || latest || { version: cur, notes: [], history: [] }, m = document.createElement('div');
    m.className = 'upd-modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    m.innerHTML = '<div class="upd-card"><div class="upd-h"><div><h2>' + (pending ? 'เวอร์ชันใหม่ v' + esc(v.version) : 'มีอะไรใหม่') + '</h2><p>' + (pending ? 'คุณใช้ v' + esc(cur) + ' อยู่' : 'เวอร์ชันที่ใช้อยู่ v' + esc(cur)) + (v.date ? ' · ออกเมื่อ ' + th(v.date) : '') + '</p></div><button type="button" class="icon-btn sq" data-x aria-label="ปิด">✕</button></div>' +
      list(v.notes) + ((latest && latest.history || []).length ? '<details><summary>ประวัติเวอร์ชันก่อนหน้า</summary>' + latest.history.map(function (h) { return '<h3>v' + esc(h.version) + ' <small>' + th(h.date) + '</small></h3>' + list(h.notes); }).join('') + '</details>' : '') +
      '<div class="upd-act">' + (pending ? '<button type="button" class="btn btn-p" data-go>อัปเดตเลย</button>' : '<button type="button" class="btn btn-s" data-chk>ตรวจสอบอัปเดตตอนนี้</button>') + '<span id="updMsg"></span></div></div>';
    document.body.appendChild(m);
    var close = function () { m.remove(); document.removeEventListener('keydown', esc2); }, esc2 = function (e) { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', esc2);
    m.addEventListener('click', function (e) {
      if (e.target === m || e.target.closest('[data-x]')) return close();
      if (e.target.closest('[data-go]')) return go(pending.version);
      if (e.target.closest('[data-chk]')) { $('updMsg').textContent = 'กำลังตรวจสอบ…'; check(true).then(function (r) { if (r === 'new') close(); else $('updMsg').textContent = r === 'same' ? '✓ เป็นเวอร์ชันล่าสุดแล้ว' : 'ตรวจสอบไม่สำเร็จ ลองใหม่อีกครั้ง'; }); }
    });
    var b = m.querySelector('button.btn,button[data-x]'); if (b) b.focus();
  }

  function banner(n) {
    pending = n; var vb = $('verBtn'); if (vb) vb.classList.add('has');
    if (document.querySelector('.upd-bar')) return;
    var b = document.createElement('div'); b.className = 'upd-bar'; b.setAttribute('role', 'alert');
    b.innerHTML = '<div class="upd-t"><b>🔔 มีเวอร์ชันใหม่ v' + esc(n.version) + '</b><span>บันทึกงานที่กำลังกรอกก่อนอัปเดต หน้านี้จะโหลดใหม่</span></div><div class="upd-b"><button type="button" class="btn btn-p" data-go>อัปเดตเลย</button><button type="button" class="btn btn-s" data-info>มีอะไรใหม่</button><button type="button" class="upd-x" data-later aria-label="ไว้ทีหลัง">✕</button></div>';
    b.addEventListener('click', function (e) {
      if (e.target.closest('[data-go]')) go(n.version);
      else if (e.target.closest('[data-info]')) modal();
      else if (e.target.closest('[data-later]')) { try { sessionStorage.setItem('hubSkip', n.version); } catch (x) {} b.remove(); }
    });
    document.body.appendChild(b);
  }

  var last = 0;
  function check(manual) {
    if (!cur) return Promise.resolve('error');
    last = Date.now();
    return fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (n) {
      if (n.version !== cur) { latest = n; var skipped = false; try { skipped = sessionStorage.getItem('hubSkip') === n.version; } catch (e) {} if (manual || !skipped) banner(n); else { pending = n; var vb = $('verBtn'); if (vb) vb.classList.add('has'); } return 'new'; }
      return 'same';
    }).catch(function () { return 'error'; });
  }

  /* ปุ่มเวอร์ชันที่ท้ายเมนู */
  var foot = $('sideFoot');
  if (foot && cur) {
    var base = (foot.textContent || 'Support Hub').replace(/\s*v[\d.]+\s*$/, '').trim() || 'Support Hub';
    foot.innerHTML = '<button type="button" class="verbtn" id="verBtn" title="ดูว่ามีอะไรใหม่ / ตรวจสอบอัปเดต">' + esc(base) + ' <b>v' + esc(cur) + '</b><i class="dot" aria-hidden="true"></i></button>';
    $('verBtn').onclick = modal;
  }
  /* เพิ่งอัปเดตมาใหม่ -> บอกครั้งเดียว */
  try {
    var seen = localStorage.getItem('hubSeen'); if (cur) localStorage.setItem('hubSeen', cur);
    if (seen && cur && seen !== cur) setTimeout(function () { toast('อัปเดตเป็น v' + cur + ' แล้ว', { label: 'ดูมีอะไรใหม่', fn: modal }); }, 800);
  } catch (e) {}
  setTimeout(check, 4000); setInterval(check, 5 * 60 * 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - last > 30000) check(); });
  window.HubUpdate = { check: function () { return check(true); }, open: modal };
})();
