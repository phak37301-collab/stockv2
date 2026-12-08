/**
 * Code.gs — หลังบ้านโมดูล "คิวผลิตเอกสาร & เข้าเล่ม" (Google Apps Script)
 * วิธีติดตั้ง: สร้างโปรเจกต์ Apps Script (ผูกกับ Google Sheet ที่จะเก็บข้อมูล) → วางไฟล์นี้ →
 *   Deploy > New deployment > Web app: Execute as = Me, Who has access = Anyone → คัดลอก URL (/exec) ไปใส่ config.js (API_URL)
 * หมายเหตุ: การอัปเดตสถานะอนุญาตเฉพาะเจ้าของงาน (ตรวจจากอีเมลที่ส่งมา) แต่เดโมนี้ยังไม่ยืนยันตัวตน — ของจริงต้องตรวจจากบัญชีที่ล็อกอิน (Google Sign-In) ก่อนใช้งานจริง
 */
var SHEET = 'คิวผลิต';
var HEAD = ['no', 'title', 'project', 'extra', 'requester', 'email', 'dept', 'start', 'end', 'slot', 'sets', 'a4', 'a3', 'print', 'urgency', 'binding', 'status', 'createdAt'];
var SLOTS = ['09:00 - 10:30', '11:00 - 12:30', '14:00 - 15:30', '15:30 - 17:00'], ALLDAY = 'ทั้งวัน';
var STATUSES = ['รอคิวพิมพ์', 'กำลังพิมพ์', 'กำลังเข้าเล่ม', 'พร้อมรับงาน', 'รับงานแล้ว', 'ยกเลิก'];
var BUSY = ['รอคิวพิมพ์', 'กำลังพิมพ์', 'กำลังเข้าเล่ม'];
var TZ = 'Asia/Bangkok';

function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(SHEET);
  if (!sh) {
    sh = ss.insertSheet(SHEET); sh.appendRow(HEAD); sh.setFrozenRows(1);
    sh.getRange(2, 8, 1000, 3).setNumberFormat('@');   // วันที่/ช่วงเวลาเก็บเป็นข้อความ กันถูกแปลงเป็น Date
  }
  return sh;
}
function rows_() {
  var sh = sheet_(), n = sh.getLastRow(); if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, HEAD.length).getValues().map(function (r) {
    var o = {}; HEAD.forEach(function (k, i) { o[k] = (r[i] instanceof Date) ? Utilities.formatDate(r[i], TZ, 'yyyy-MM-dd') : r[i]; }); return o;
  });
}
function t2m_(s) { var m = /(\d+):(\d+)/.exec(s); return +m[1] * 60 + +m[2]; }
function range_(slot) { if (!slot || slot === ALLDAY) return [0, 1440]; var p = String(slot).split('-'); return [t2m_(p[0]), t2m_(p[1])]; }
function clash_(rows, d) {
  var a = range_(d.slot);
  return rows.filter(function (r) {
    if (BUSY.indexOf(r.status) < 0 || String(r.start) > d.end || d.start > String(r.end)) return false;
    var b = range_(r.slot); return a[0] < b[1] && b[0] < a[1];
  })[0];
}
function nextNo_(rows) { return 'PRT-' + (rows.reduce(function (m, r) { return Math.max(m, +String(r.no).replace(/\D/g, '') || 0); }, 205) + 1); }
function out_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }

function doGet(e) {
  try {
    var a = (e.parameter || {}).action;
    if (a === 'list') return out_({ ok: true, data: rows_() });
    if (a === 'next') return out_({ ok: true, data: { no: nextNo_(rows_()) } });
    throw new Error('ไม่รู้จัก action');
  } catch (err) { return out_({ ok: false, error: String(err.message || err) }); }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var b = JSON.parse(e.postData.contents);
    lock.waitLock(20000);                                   // ล็อกกันเลขคิวซ้ำเมื่อมีคนกดพร้อมกัน
    if (b.action === 'create') return out_({ ok: true, data: create_(b.data) });
    if (b.action === 'status') return out_({ ok: true, data: setStatus_(b) });
    throw new Error('ไม่รู้จัก action');
  } catch (err) { return out_({ ok: false, error: String(err.message || err) }); }
  finally { try { lock.releaseLock(); } catch (x) {} }
}

function create_(d) {
  ['title', 'requester', 'start', 'end'].forEach(function (k) { if (!String(d[k] || '').trim()) throw new Error('กรอกข้อมูลไม่ครบ: ' + k); });
  if (d.start > d.end) throw new Error('วันสิ้นสุดต้องไม่ก่อนวันเริ่มต้น');
  if (d.slot !== ALLDAY && SLOTS.indexOf(d.slot) < 0) throw new Error('ช่วงเวลาไม่ถูกต้อง');
  if (!(+d.sets > 0)) throw new Error('จำนวนชุดต้องมากกว่า 0');
  var rows = rows_(), c = clash_(rows, d);
  if (c) throw new Error('ช่วงเวลานี้ชนกับคิว ' + c.no + ' (' + c.slot + ') กรุณาเลือกช่วงอื่น');
  var rec = {}; HEAD.forEach(function (k) { rec[k] = d[k] == null ? '' : d[k]; });
  rec.no = nextNo_(rows); rec.status = STATUSES[0]; rec.createdAt = new Date().toISOString();
  sheet_().appendRow(HEAD.map(function (k) { return rec[k]; }));
  return rec;
}

function setStatus_(b) {
  if (STATUSES.indexOf(b.status) < 0) throw new Error('สถานะไม่ถูกต้อง');
  var sh = sheet_(), n = sh.getLastRow(); if (n < 2) throw new Error('ไม่พบคิว ' + b.no);
  var vals = sh.getRange(2, 1, n - 1, HEAD.length).getValues(), iE = HEAD.indexOf('email'), iR = HEAD.indexOf('requester');
  for (var i = 0; i < vals.length; i++) {
    if (vals[i][0] !== b.no) continue;
    var em = String(vals[i][iE] || '').toLowerCase(), mine = em ? em === String(b.email || '').toLowerCase() : String(vals[i][iR]) === String(b.name || '');
    if (!mine) throw new Error('อัปเดตได้เฉพาะงานของแอคเคาท์ตนเอง');
    sh.getRange(i + 2, HEAD.indexOf('status') + 1).setValue(b.status); return true;
  }
  throw new Error('ไม่พบคิว ' + b.no);
}
