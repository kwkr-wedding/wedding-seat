/**
 * 하객 좌석 배치 - 구글 시트 연결 스크립트
 * 이 스크립트는 이 스프레드시트에 탭 두 개를 만들어 씁니다.
 *   _좌석배치_저장 : 배치 전체를 저장하는 칸 (숨김, 직접 고치지 마세요)
 *   좌석배치       : 사람이 읽는 결과표 (저장할 때마다 새로 씁니다)
 * 하객 탭(하객(경원), 하객(규로))은 읽기만 하고 고치지 않습니다.
 */
// 페이지의 4자리 비밀번호. 처음 값은 0123이고, 페이지의 "비밀번호 바꾸기"로 바꾸면
// 바뀐 값은 이 코드가 아니라 스크립트 속성에 저장돼서 밖에 드러나지 않습니다.
var DEFAULT_PIN = '0123';
var MAX_FAILS = 10;      // 이만큼 틀리면
var LOCK_SECONDS = 600;  // 10분 동안 잠급니다

var DATA_TAB = '_좌석배치_저장';
var VIEW_TAB = '좌석배치';
var CHUNK = 40000;

function pin_() {
  return PropertiesService.getScriptProperties().getProperty('PIN') || DEFAULT_PIN;
}

function auth_(e) {
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('fails')) || 0;
  if (fails >= MAX_FAILS) return { ok: false, auth: true, locked: true, error: '비밀번호를 여러 번 틀려서 10분 동안 잠겼어요' };
  var k = String((e && e.parameter && e.parameter.key) || '');
  if (k !== pin_()) {
    cache.put('fails', String(fails + 1), LOCK_SECONDS);
    return { ok: false, auth: true, error: '비밀번호가 맞지 않아요' };
  }
  if (fails) cache.remove('fails');
  return null;
}

function doGet(e) {
  try {
    var bad = auth_(e);
    if (bad) return out_(bad);
    var a = (e && e.parameter && e.parameter.action) || 'load';
    if (a === 'rev') return out_(meta_());
    if (a === 'guests') {
      return out_({
        ok: true,
        a: vals_('하객(경원)', 1, 6, 1000),
        b: vals_('하객(규로)', 1, 6, 1000),
        fam: vals_('하객(규로)', 8, 8, 200)
      });
    }
    return out_(read_());
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  var bad = auth_(e);
  if (bad) return out_(bad);
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var body = JSON.parse(e.postData.contents);
    if (e.parameter.action === 'setpin') {
      var np = String(body.newPin || '');
      if (!/^\d{4}$/.test(np)) return out_({ ok: false, error: '새 비밀번호는 숫자 4자리여야 해요' });
      PropertiesService.getScriptProperties().setProperty('PIN', np);
      return out_({ ok: true });
    }
    var cur = meta_();
    if (cur.rev && body.baseRev !== cur.rev) {
      var r = read_();
      r.ok = false;
      r.conflict = true;
      return out_(r);
    }
    return out_(write_(body));
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function meta_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(DATA_TAB);
  if (!sh) return { ok: true, rev: '', savedAt: '', by: '', n: 0 };
  var v = sh.getRange(1, 1, 1, 4).getDisplayValues()[0];
  return { ok: true, rev: String(v[0] || ''), savedAt: String(v[1] || ''), by: String(v[2] || ''), n: Number(v[3]) || 0 };
}

function read_() {
  var m = meta_();
  m.state = null;
  if (!m.rev || !m.n) return m;
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(DATA_TAB);
  var rows = sh.getRange(2, 1, m.n, 1).getValues();
  var json = '';
  for (var i = 0; i < rows.length; i++) json += String(rows[i][0]).substring(1);
  m.state = JSON.parse(json);
  return m;
}

function write_(body) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(DATA_TAB);
  if (!sh) {
    sh = ss.insertSheet(DATA_TAB);
    sh.hideSheet();
  }
  var json = JSON.stringify(body.state);
  var chunks = [];
  for (var i = 0; i < json.length; i += CHUNK) chunks.push(['|' + json.substring(i, i + CHUNK)]);
  var old = meta_().n;
  var rev = 'r' + new Date().getTime().toString(36) + Math.floor(Math.random() * 46656).toString(36);
  var savedAt = new Date().toISOString();
  var by = String(body.by || '');
  sh.getRange(1, 1, Math.max(chunks.length, old) + 1, 4).setNumberFormat('@');
  sh.getRange(2, 1, chunks.length, 1).setValues(chunks);
  if (old > chunks.length) sh.getRange(2 + chunks.length, 1, old - chunks.length, 1).clearContent();
  sh.getRange(1, 1, 1, 4).setValues([[rev, savedAt, by, String(chunks.length)]]);

  var rows = body.rows;
  if (rows && rows.length) {
    var vs = ss.getSheetByName(VIEW_TAB) || ss.insertSheet(VIEW_TAB);
    var w = 0;
    for (var j = 0; j < rows.length; j++) w = Math.max(w, rows[j].length);
    var grid = [];
    for (var k = 0; k < rows.length; k++) {
      var line = [];
      for (var c = 0; c < w; c++) line.push(rows[k][c] == null ? '' : String(rows[k][c]));
      grid.push(line);
    }
    vs.clearContents();
    vs.getRange(1, 1, grid.length, w).setNumberFormat('@').setValues(grid);
    vs.setFrozenRows(1);
  }
  return { ok: true, rev: rev, savedAt: savedAt, by: by };
}

function vals_(tab, col, ncols, maxRows) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tab);
  if (!sh) return [];
  var nr = Math.min(sh.getLastRow(), maxRows);
  var nc = Math.min(ncols, sh.getMaxColumns() - col + 1);
  if (nr < 1 || nc < 1) return [];
  var v = sh.getRange(1, col, nr, nc).getDisplayValues();
  while (v.length > 1 && v[v.length - 1].join('') === '') v.pop();
  return v;
}
