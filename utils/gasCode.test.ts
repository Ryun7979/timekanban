import { describe, it, expect, beforeEach } from 'vitest';
import code from '../gas/Code.gs?raw';

// GAS のスクリプトをそのまま読み込み、Google 側の機能だけを代用品にして動かす
const notFound = () => Object.assign(new Error('Not Found'), { details: { code: 404 } });

let calendars: Record<string, { summary: string; events: any[] }>;
let props: Record<string, string>;
let writes: string[];
let calendarError: Error | null;
let lockable: boolean;
let locked: boolean;
let seq: number;

const fakes = () => ({
    Calendar: {
        Calendars: {
            get: (id: string) => {
                if (calendarError) throw calendarError;
                if (!calendars[id]) throw notFound();
                return { id };
            },
            insert: (r: any) => {
                const id = `cal${++seq}`;
                calendars[id] = { summary: r.summary, events: [] };
                return { id };
            },
            patch: (r: any, id: string) => { calendars[id].summary = r.summary; },
        },
        Events: {
            // 1ページ2件にして、ページ送りを必ず通す
            list: (id: string, o: any) => {
                const from = Number(o.pageToken ?? 0);
                const all = calendars[id].events;
                return { items: all.slice(from, from + 2), ...(from + 2 < all.length && { nextPageToken: String(from + 2) }) };
            },
            insert: (r: any, id: string) => {
                writes.push(`insert ${r.summary}`);
                calendars[id].events.push({ ...r, id: `ev${++seq}` });
            },
            update: (r: any, id: string, eventId: string) => {
                writes.push(`update ${r.summary}`);
                const list = calendars[id].events;
                list[list.findIndex(e => e.id === eventId)] = { ...r, id: eventId };
            },
            remove: (id: string, eventId: string) => {
                writes.push(`remove ${calendars[id].events.find(e => e.id === eventId).summary}`);
                calendars[id].events = calendars[id].events.filter(e => e.id !== eventId);
            },
        },
    },
    PropertiesService: {
        getScriptProperties: () => ({
            getProperty: (k: string) => props[k] ?? null,
            setProperty: (k: string, v: string) => { props[k] = v; },
            deleteProperty: (k: string) => { delete props[k]; },
        }),
    },
    LockService: {
        getScriptLock: () => ({ tryLock: () => (locked = lockable), releaseLock: () => { locked = false; } }),
    },
    ContentService: {
        MimeType: { JSON: 'json' },
        createTextOutput: (t: string) => ({ setMimeType: () => t }),
    },
    Session: { getScriptTimeZone: () => 'Asia/Tokyo' },
});

const post = (contents: string, source = code.replace('__SECRET__', 'himitsu')) => {
    const f = fakes();
    const doPost = new Function(...Object.keys(f), `${source}\nreturn doPost;`)(...Object.values(f));
    return JSON.parse(doPost({ postData: { contents } }));
};
const item = (key: string, over = {}) => ({
    key, title: key, description: '', start: '2026-12-01', end: '2026-12-02', colorId: '9', hash: `h-${key}`, ...over,
});
const sync = (items: any[], over: any = {}) =>
    post(JSON.stringify({ secret: 'himitsu', board: 'A', items, knownIds: items.map(i => i.key), ...over }));
const titles = (cal = 'cal1') => calendars[cal].events.map(e => e.summary).sort();

beforeEach(() => {
    calendars = {}; props = {}; writes = []; calendarError = null; lockable = true; locked = false; seq = 0;
});

describe('gas/Code.gs', () => {
    it('合言葉が違えば、何もしない', () => {
        expect(sync([item('t:1')], { secret: 'x' })).toEqual({ ok: false, code: 'auth' });
        expect(calendars).toEqual({});
    });
    it('合言葉を埋め込んでいないスクリプトは、どの合言葉も受け付けない', () => {
        const body = JSON.stringify({ secret: '__SECRET__', board: 'A', items: [], knownIds: [] });
        expect(post(body, code)).toEqual({ ok: false, code: 'auth' });
    });
    it.each(['{', 'null', '{"secret":"himitsu"}'])('壊れた要求でも JSON を返す: %s', body => {
        expect(post(body).ok).toBe(false);
        expect(calendars).toEqual({});
    });
    it('ボード専用のカレンダーを作り、終日予定を追加する', () => {
        expect(sync([item('t:1'), item('e:1')])).toEqual({ ok: true, created: 2, updated: 0, deleted: 0 });
        expect(calendars.cal1.summary).toBe('TimeKanban: A');
        expect(calendars.cal1.events[0]).toMatchObject({ start: { date: '2026-12-01' }, end: { date: '2026-12-02' }, colorId: '9' });
    });
    it('同じ内容をもう一度送っても、書き込まない（複数ページでも）', () => {
        const items = ['1', '2', '3', '4', '5'].map(n => item(`t:${n}`));
        sync(items);
        writes = [];
        expect(sync(items)).toEqual({ ok: true, created: 0, updated: 0, deleted: 0 });
        expect(writes).toEqual([]);
    });
    it('移動した予定は、重複させずに更新する', () => {
        sync([item('t:1'), item('t:2')]);
        writes = [];
        sync([item('t:1', { start: '2026-12-05', end: '2026-12-06', hash: 'new' }), item('t:2')]);
        expect(writes).toEqual(['update t:1']);
        expect(calendars.cal1.events).toHaveLength(2);
    });
    it('カレンダー側で動かされた予定を、元に戻す', () => {
        sync([item('t:1')]);
        calendars.cal1.events[0].start = { date: '2027-01-01' };
        expect(sync([item('t:1')]).updated).toBe(1);
        expect(calendars.cal1.events[0].start.date).toBe('2026-12-01');
    });
    it('無くなった予定を消す。最後の1件でも消す', () => {
        sync([item('t:1'), item('t:2')]);
        sync([item('t:2')]);
        expect(titles()).toEqual(['t:2']);
        expect(sync([]).deleted).toBe(1);
    });
    it('全部を完了にしても、別のボードとは見なさない', () => {
        sync([item('t:1')]);
        expect(sync([], { knownIds: ['t:1', 't:9'] })).toMatchObject({ ok: true, deleted: 1 });
    });
    it('手で足した予定には触れない', () => {
        sync([item('t:1')]);
        calendars.cal1.events.push({ id: 'manual', summary: '手書き' });
        sync([]);
        expect(titles()).toEqual(['手書き']);
    });
    it('同じ ID の予定が重複していたら、1件にする', () => {
        sync([item('t:1')]);
        calendars.cal1.events.push({ ...calendars.cal1.events[0], id: 'dup' });
        expect(sync([item('t:1')]).deleted).toBe(1);
        expect(titles()).toEqual(['t:1']);
    });
    it('ID が1件も重ならなければ止め、何も消さない。force なら置き換える', () => {
        sync([item('t:1')]);
        expect(sync([item('t:2')])).toEqual({ ok: false, code: 'mismatch' });
        expect(titles()).toEqual(['t:1']);
        sync([item('t:2')], { force: true });
        expect(titles()).toEqual(['t:2']);
    });
    it('別のボードの予定には触れない', () => {
        sync([item('t:1')]);
        sync([item('t:9')], { board: 'B' });
        expect(titles('cal1')).toEqual(['t:1']);
        expect(Object.keys(calendars)).toHaveLength(2);
    });
    it('名前を変えたら、カレンダーを作り直さずに改名する', () => {
        sync([item('t:1')]);
        sync([item('t:1')], { board: 'B', renamedFrom: 'A' });
        expect(Object.values(calendars).map(c => c.summary)).toEqual(['TimeKanban: B']);
        expect(props).not.toHaveProperty('calendar:A');
    });
    it('改名先のカレンダーが既にあれば、元のカレンダーには触れない', () => {
        sync([item('t:1')]);
        sync([item('t:9')], { board: 'B' });
        sync([item('t:9')], { board: 'B', renamedFrom: 'A' });
        expect(titles('cal1')).toEqual(['t:1']);
        expect(props).toHaveProperty('calendar:A');
    });
    it('カレンダーが手で消されていたら、作り直す', () => {
        sync([item('t:1')]);
        delete calendars.cal1;
        expect(sync([item('t:1')]).created).toBe(1);
    });
    it('一時的なエラーでは、カレンダーを作り直さない', () => {
        sync([item('t:1')]);
        calendarError = new Error('Backend Error');
        expect(sync([item('t:1')])).toMatchObject({ ok: false, code: 'error', message: 'Backend Error' });
        expect(Object.keys(calendars)).toHaveLength(1);
    });
    it('同時に実行しない。終わったら（失敗しても）鍵を外す', () => {
        lockable = false;
        expect(sync([item('t:1')])).toEqual({ ok: false, code: 'busy' });
        lockable = true;
        sync([item('t:1')]);
        expect(locked).toBe(false);
        calendarError = new Error('x');
        sync([item('t:1')]);
        expect(locked).toBe(false);
    });
});
