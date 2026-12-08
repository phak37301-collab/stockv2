/* DocsApi: ตัวกลางเรียกข้อมูลคิวผลิต — มี API_URL = ใช้ Apps Script, ไม่มี = โหมดเดโม (localStorage) ใช้ร่วมกับหน้าภาพรวมของ Hub */
window.DocsApi = (function () {
  var C = window.DOCS_CONFIG, KEY = 'hub_docs_demo_v1', demo = !C.API_URL;
  var t2m = function (s) { var m = /(\d+):(\d+)/.exec(s); return +m[1] * 60 + +m[2]; };
  function range(slot) { if (!slot || slot === C.ALLDAY) return [0, 1440]; var p = slot.split('-'); return [t2m(p[0]), t2m(p[1])]; }
  // หาคิวที่ชนกัน: วันที่ทับกัน + ช่วงเวลาทับกัน + คิวเดิมยังไม่เสร็จ
  function clash(rows, d) {
    var a = range(d.slot);
    return rows.filter(function (r) {
      if (C.BUSY.indexOf(r.status) < 0 || r.start > d.end || d.start > r.end) return false;
      var b = range(r.slot); return a[0] < b[1] && b[0] < a[1];
    })[0];
  }
  var iso = function (d) { var z = function (n) { return ('0' + n).slice(-2); }; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); };
  function seed() {
    var t = iso(new Date()), n = new Date(); n.setDate(n.getDate() + 1); var tm = iso(n), S = C.SLOTS;
    var mk = function (no, title, proj, who, dept, s, e, slot, sets, a4, a3, pr, urg, bind, st) { return { no: 'PRT-' + no, title: title, project: proj, extra: '', requester: who, email: '', dept: dept, start: s, end: e, slot: slot, sets: sets, a4: a4, a3: a3, print: pr, urgency: urg, binding: bind, status: st, createdAt: new Date().toISOString() }; };
    return [
      mk(206, 'โบรชัวร์ประชาสัมพันธ์แคมเปญ', 'แคมเปญส่งเสริมการขายปลายปี', 'กัญญาณี พงษ์พัฒน์', 'ฝ่ายการตลาด', t, t, C.ALLDAY, 150, 2, 2, C.PRINT[0], 'ด่วนมาก', C.BINDING[3], 'พร้อมรับงาน'),
      mk(207, 'รายงานงบประมาณประจำเดือน', 'โครงการติดตามงบประมาณประจำปี', 'ธนากร ศรีสวัสดิ์', 'การเงินและบัญชี (ACFN)', t, t, S[2], 12, 20, 4, C.PRINT[1], 'ปกติ', C.BINDING[1], 'กำลังพิมพ์'),
      mk(208, 'เล่มคู่มือปฐมนิเทศพนักงานใหม่', 'โครงการพัฒนาบุคลากรใหม่ปี 2026', 'พิมพ์ชนก วงศ์ใหญ่', 'บริหาร (AUROS)', t, t, S[3], 30, 44, 4, C.PRINT[0], 'ด่วน', C.BINDING[0], 'กำลังเข้าเล่ม'),
      mk(209, 'เล่มวาระและรายงานการประชุม', 'โครงการประชุมสามัญผู้ถือหุ้น', 'อภิสิทธิ์ เจริญสุข', 'ฝ่ายขาย', tm, tm, C.ALLDAY, 25, 54, 6, C.PRINT[2], 'ปกติ', C.BINDING[2], 'รอคิวพิมพ์')
    ];
  }
  function load() { try { var r = JSON.parse(localStorage.getItem(KEY)); if (r && r.length) return r; } catch (e) {} var s = seed(); localStorage.setItem(KEY, JSON.stringify(s)); return s; }
  function save(r) { localStorage.setItem(KEY, JSON.stringify(r)); }
  var nextNo = function (rows) { return 'PRT-' + (rows.reduce(function (m, r) { return Math.max(m, +String(r.no).replace(/\D/g, '') || 0); }, 205) + 1); };
  function unwrap(res) { return res.json().then(function (j) { if (!j.ok) throw new Error(j.error || 'เกิดข้อผิดพลาด'); return j.data; }); }
  function get(p) { var u = new URL(C.API_URL); Object.keys(p).forEach(function (k) { u.searchParams.set(k, p[k]); }); return fetch(u).then(unwrap); }
  function post(b) { return fetch(C.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(b) }).then(unwrap); }
  function isOwner(r, who) { who = who || {}; return !!((r.email && who.email && String(r.email).toLowerCase() === String(who.email).toLowerCase()) || (!r.email && who.name && r.requester === who.name)); }
  var wrap = function (v) { return Promise.resolve(v); };
  return {
    isDemo: demo,
    list: function () { return demo ? wrap(load()) : get({ action: 'list' }); },
    nextNo: function () { return demo ? wrap(nextNo(load())) : get({ action: 'next' }).then(function (d) { return d.no; }); },
    create: function (d) {
      if (!demo) return post({ action: 'create', data: d });
      var rows = load(), c = clash(rows, d);
      if (c) return Promise.reject(new Error('ช่วงเวลานี้ชนกับคิว ' + c.no + ' (' + c.slot + ') กรุณาเลือกช่วงอื่น'));
      var r = Object.assign({}, d, { no: nextNo(rows), status: 'รอคิวพิมพ์', createdAt: new Date().toISOString() }); rows.push(r); save(rows); return wrap(r);
    },
    // who = { email, name } ของผู้ใช้ที่กด — อัปเดตได้เฉพาะเจ้าของงาน (เดโมตรวจฝั่งเบราว์เซอร์ ของจริงต้องตรวจจากบัญชีที่ล็อกอิน)
    setStatus: function (no, status, who) {
      if (!demo) return post({ action: 'status', no: no, status: status, email: who.email, name: who.name });
      var rows = load(), r = rows.filter(function (x) { return x.no === no; })[0];
      if (!r) return Promise.reject(new Error('ไม่พบคิว ' + no));
      if (!isOwner(r, who)) return Promise.reject(new Error('อัปเดตได้เฉพาะงานของแอคเคาท์ตนเอง'));
      r.status = status; save(rows); return wrap(true);
    },
    isOwner: isOwner, clash: clash,
    iso: iso
  };
})();
