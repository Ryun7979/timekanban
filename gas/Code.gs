// TimeKanban → Googleカレンダー（一方向）。設定の手順は docs/calendar-sync.md
// 合言葉。設定画面の「スクリプトをコピー」を使うと、自動で埋め込まれる
const SECRET = '__SECRET__';

function doPost(e) {
  let result;
  try {
    result = handle_(JSON.parse(e.postData.contents));
  } catch (err) {
    // 例外のまま終わると、呼び出し元には中身の読めない失敗になる
    result = { ok: false, code: 'error', message: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

function handle_(req) {
  // 埋め込み前の値は、公開されているので合言葉として認めない
  if (!SECRET || SECRET === '__' + 'SECRET__' || req.secret !== SECRET) return { ok: false, code: 'auth' };
  if (!req.board || !Array.isArray(req.items) || !Array.isArray(req.knownIds)) return { ok: false, code: 'invalid' };

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, code: 'busy' };
  try {
    return sync_(req);
  } finally {
    lock.releaseLock();
  }
}

function sync_(req) {
  const calendarId = openCalendar_(req.board, req.renamedFrom);
  const existing = listEvents_(calendarId);

  // 既存の予定と1件も重ならないなら、同じ名前の別のボードかもしれないので止める
  const known = new Set(req.knownIds);
  const overlaps = existing.some(ev => known.has(keyOf_(ev)));
  if (existing.length > 0 && known.size > 0 && !overlaps && !req.force) return { ok: false, code: 'mismatch' };

  const items = new Map(req.items.map(item => [item.key, item]));
  const result = { ok: true, created: 0, updated: 0, deleted: 0 };
  const seen = new Set();
  const surplus = [];

  existing.forEach(ev => {
    const key = keyOf_(ev);
    const item = items.get(key);
    if (!item || seen.has(key)) {
      surplus.push(ev);
      return;
    }
    seen.add(key);
    if (isChanged_(ev, item)) {
      Calendar.Events.update(toEvent_(item), calendarId, ev.id);
      result.updated++;
    }
  });

  items.forEach((item, key) => {
    if (seen.has(key)) return;
    Calendar.Events.insert(toEvent_(item), calendarId);
    result.created++;
  });

  surplus.forEach(ev => {
    Calendar.Events.remove(calendarId, ev.id);
    result.deleted++;
  });
  return result;
}

// ボード専用のカレンダーを開く。無ければ作る
function openCalendar_(board, renamedFrom) {
  const props = PropertiesService.getScriptProperties();
  const name = 'TimeKanban: ' + board;
  const id = props.getProperty('calendar:' + board);
  if (id && exists_(id)) return id;

  const oldId = renamedFrom && props.getProperty('calendar:' + renamedFrom);
  if (oldId && exists_(oldId)) {
    Calendar.Calendars.patch({ summary: name }, oldId);
    props.setProperty('calendar:' + board, oldId);
    props.deleteProperty('calendar:' + renamedFrom);
    return oldId;
  }

  const created = Calendar.Calendars.insert({ summary: name, timeZone: Session.getScriptTimeZone() });
  props.setProperty('calendar:' + board, created.id);
  return created.id;
}

function exists_(calendarId) {
  try {
    Calendar.Calendars.get(calendarId);
    return true;
  } catch (err) {
    // 「無い」以外の失敗で作り直すと、カレンダーが増えてしまう
    if (err.details && (err.details.code === 404 || err.details.code === 410)) return false;
    throw err;
  }
}

// このスクリプトが作った予定だけを返す（手で足した予定には目印が無い）
function listEvents_(calendarId) {
  const events = [];
  let pageToken;
  do {
    const options = { maxResults: 2500 };
    if (pageToken) options.pageToken = pageToken;
    const page = Calendar.Events.list(calendarId, options);
    (page.items || []).forEach(ev => {
      if (keyOf_(ev)) events.push(ev);
    });
    pageToken = page.nextPageToken;
  } while (pageToken);
  return events;
}

function privateOf_(ev) {
  return (ev.extendedProperties && ev.extendedProperties.private) || {};
}

function keyOf_(ev) {
  return privateOf_(ev).kanbanKey;
}

function isChanged_(ev, item) {
  return privateOf_(ev).kanbanHash !== item.hash
    || ev.summary !== item.title
    || !ev.start || ev.start.date !== item.start
    || !ev.end || ev.end.date !== item.end;
}

function toEvent_(item) {
  return {
    summary: item.title,
    description: item.description,
    start: { date: item.start },
    end: { date: item.end },
    colorId: item.colorId,
    transparency: 'transparent',
    reminders: { useDefault: false, overrides: [] },
    extendedProperties: { private: { kanbanKey: item.key, kanbanHash: item.hash } },
  };
}
