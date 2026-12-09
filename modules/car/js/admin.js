const $ = id => document.getElementById(id);
let pin = '';
try { pin = sessionStorage.getItem('vb_pin') || ''; } catch (e) { /* ignore */ }
let timer = null;

/* ===== เมื่อฝังใน Support Hub: ล็อกอินที่ปุ่มบนแถบ Hub ปุ่มเดียว (Hub ส่ง PIN มาตรวจ) ===== */
const IN_HUB = document.documentElement.classList.contains('hub') && window.parent !== window;
function hubPost(m) { if (!IN_HUB) return; try { m.id = 'car-admin'; window.parent.postMessage(m, location.origin); } catch (e) { /* ignore */ } }
if (IN_HUB) {
  const lg = $('login');
  Array.from(lg.children).forEach(c => { c.style.display = 'none'; });   // ซ่อนช่องกรอก PIN เดิม (ยังอยู่ในหน้าเพื่อให้โค้ดด้านล่างทำงานได้)
  const box = document.createElement('div');
  box.innerHTML = '<p style="margin:0 0 12px">หน้านี้สำหรับผู้จัดคิว กรุณาเข้าสู่ระบบผู้ดูแลจากปุ่มที่แถบบนสุดของเว็บ</p><button type="button" class="btn block" id="hubLoginBtn">เข้าสู่ระบบผู้ดูแล</button>';
  lg.appendChild(box);
  $('hubLoginBtn').onclick = () => hubPost({ type: 'hub-login-request' });
}

function jobHtml(x) {
  const [cls, label] = UI.statusOf(x);
  const ops = CONFIG.OPERATORS.map(o => `<option ${o === x.operator ? 'selected' : ''}>${UI.esc(o)}</option>`).join('');
  const contact = [x.destContact, x.destPhone].filter(Boolean).join(' ');
  return `<div class="card job" data-id="${UI.esc(x.requestId)}">
    <div><span class="badge ${cls}">${UI.esc(label)}</span>
      <span class="muted"> ${UI.esc(x.date)} ${UI.esc(x.time)}</span></div>
    <h3>${UI.esc(x.booker)} <span class="muted">${UI.esc(x.dept)}</span></h3>
    <div class="route-txt">${UI.esc(x.origin)} → <b>${UI.esc(x.dest)}</b></div>
    <div class="meta">${UI.esc(x.type)} ${UI.esc(x.qty)} ${UI.esc(x.unit)}${contact ? ' · ' + UI.esc(contact) : ''}</div>
    ${x.note ? `<div class="meta">${UI.esc(x.note)}</div>` : ''}
    <a class="maplink" href="${UI.esc(UI.mapsUrl(x))}" target="_blank" rel="noopener">🗺 เปิดเส้นทางใน Google Maps</a>
    <div class="row" style="margin-top:10px">
      <select class="op"><option value="">ผู้ดำเนินการ</option>${ops}</select>
      <input class="q" placeholder="คิวที่" inputmode="numeric" value="${UI.esc(x.queue)}">
    </div>
    <div class="actions">
      ${x.check ? '' : '<button class="btn ghost" data-op="ack">รับเรื่อง</button>'}
      <button class="btn" data-op="assign">จ่ายงาน</button>
      <button class="btn ok" data-op="done">แล้วเสร็จ</button>
    </div>
  </div>`;
}

let quiet = false;   // true ระหว่างที่ Hub ส่ง PIN มาตรวจ (Hub แสดงผลผิดเองในกล่องล็อกอิน ไม่ต้องเด้งซ้ำ)
async function load(force) {
  // ไม่วาดทับระหว่างที่ผู้จัดคิวกำลังพิมพ์/เลือกในการ์ด
  const a = document.activeElement;
  if (!force && a && $('jobs').contains(a) && /INPUT|SELECT/.test(a.tagName)) return;
  try {
    const rows = await Api.get({ action: 'queue', pin, includeOld: $('showOld').checked ? '1' : '0' });
    $('login').classList.add('hidden'); $('board').classList.remove('hidden');
    $('jobs').innerHTML = rows.length ? rows.map(jobHtml).join('') : '<p class="muted">ไม่มีงานค้าง</p>';
    $('updated').textContent = 'อัปเดต ' + new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    hubPost({ type: 'hub-auth-state', admin: true });
    return 'ok';
  } catch (e) {
    if (/PIN/.test(e.message)) {
      pin = ''; try { sessionStorage.removeItem('vb_pin'); } catch (_) { /* ignore */ }
      $('board').classList.add('hidden'); $('login').classList.remove('hidden');
      clearInterval(timer);
      hubPost({ type: 'hub-auth-state', admin: false });
      if (!IN_HUB || !quiet) UI.toast(e.message, true);
      return 'pin';
    }
    UI.toast(e.message, true);
    return 'err';
  }
}

function start() {
  load(true);
  clearInterval(timer);
  timer = setInterval(() => { if (!document.hidden) load(false); }, CONFIG.POLL_MS);
}

$('enter').onclick = () => {
  pin = $('pin').value.trim();
  if (!pin) return;
  try { sessionStorage.setItem('vb_pin', pin); } catch (e) { /* ignore */ }
  start();
};
$('pin').onkeydown = e => { if (e.key === 'Enter') $('enter').click(); };
$('refresh').onclick = () => load(true);
$('showOld').onchange = () => load(true);

$('jobs').addEventListener('click', async e => {
  const b = e.target.closest('[data-op]'); if (!b) return;
  const card = b.closest('.job');
  const body = { action: 'update', pin, requestId: card.dataset.id, op: b.dataset.op };
  if (b.dataset.op === 'assign') {
    body.operator = card.querySelector('.op').value;
    body.queue = card.querySelector('.q').value;
    if (!body.operator && !body.queue) return UI.toast('เลือกผู้ดำเนินการหรือใส่คิว', true);
  }
  b.disabled = true;
  try { await Api.post(body); UI.toast('บันทึกแล้ว'); await load(true); }
  catch (err) { UI.toast(err.message, true); b.disabled = false; }
});


if (IN_HUB) {
  addEventListener('message', async e => {
    const d = e.data; if (e.origin !== location.origin || e.source !== window.parent || !d) return;
    if (d.type === 'hub-auth') {
      pin = String(d.secret || '').trim();
      quiet = true; const r = await load(true); quiet = false;
      if (r === 'ok') {
        try { sessionStorage.setItem('vb_pin', pin); } catch (err) { /* ignore */ }
        clearInterval(timer); timer = setInterval(() => { if (!document.hidden) load(false); }, CONFIG.POLL_MS);
      }
      hubPost({ type: 'hub-auth-result', reqId: d.reqId, ok: r === 'ok', err: r === 'err' ? 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้' : '' });
    } else if (d.type === 'hub-logout') {
      pin = ''; clearInterval(timer);
      try { sessionStorage.removeItem('vb_pin'); } catch (err) { /* ignore */ }
      $('board').classList.add('hidden'); $('login').classList.remove('hidden');
    }
  });
  hubPost({ type: 'hub-ready' });
}
if (pin) start();
