import { describe, it, expect, vi } from 'vitest';
import { CalendarEvent, Category, Task } from '../types';
import {
    buildCalendarItems, buildGasScript, canEnableBoard, fingerprint, isValidGasUrl,
    applySettings, parseSettings, sendToCalendar, EMPTY_SETTINGS,
    applyPickBoard, parsePick, pickTasks, prunePick, setPicked, EMPTY_PICK, PICK_LIMIT,
} from './calendarSync';
import { DEFAULT_APP_NAME } from './constants';

const categories: Category[] = [{ id: 'c1', name: '開発' }];
const task = (over: Partial<Task> = {}): Task => ({
    id: 't1', title: '設計', description: 'メモ', categoryId: 'c1', date: '2026-12-31', subtasks: [], ...over,
});
const event: CalendarEvent = { id: 'e1', title: '展示会', startDate: '2026-02-27', endDate: '2026-02-28', color: 'bg-red-500' };
const build = (tasks: Task[], events: CalendarEvent[] = []) => buildCalendarItems(tasks, categories, events);

describe('buildCalendarItems', () => {
    it('タスクを、終了日が翌日の終日予定にする', () => {
        expect(build([task()])[0]).toMatchObject({ key: 't:t1', title: '設計', start: '2026-12-31', end: '2027-01-01' });
    });
    it('イベントの終了日も翌日にする', () => {
        expect(build([], [event])[0]).toMatchObject({ key: 'e:e1', start: '2026-02-27', end: '2026-03-01' });
    });
    it('予定に色を付けない（カレンダーの色で表示させる）', () => {
        for (const item of build([task({ color: 'bg-red-500' })], [event])) expect(item).not.toHaveProperty('colorId');
    });
    it('説明に、メモ・カテゴリ・担当者を入れる', () => {
        const { description } = build([task({ assignee: '山田' })])[0];
        expect(description).toContain('メモ');
        expect(description).toContain('カテゴリ: 開発');
        expect(description).toContain('担当: 山田');
    });
    it.each([
        ['isDone', task({ isDone: true })],
        ['手動の完了', task({ isCompleted: true })],
        ['全サブタスクの完了', task({ subtasks: [{ id: 's', title: '', completed: true }] })],
    ])('完了したタスクを除く: %s', (_, t) => {
        expect(build([t])).toEqual([]);
    });
    it('サブタスクが残っているタスクは含める', () => {
        expect(build([task({ subtasks: [{ id: 's', title: '', completed: false }] })])).toHaveLength(1);
    });
    it('内容が変われば hash が変わり、同じなら変わらない', () => {
        expect(build([task()])[0].hash).toBe(build([task()])[0].hash);
        expect(build([task()])[0].hash).not.toBe(build([task({ description: '別' })])[0].hash);
    });
});

describe('fingerprint', () => {
    it('全件の ID も見る（完了済みタスクの削除を区別する）', () => {
        expect(fingerprint([], ['t:1'])).not.toBe(fingerprint([], []));
    });
});

describe('isValidGasUrl', () => {
    it.each([
        ['https://script.google.com/macros/s/AKfy_c-b/exec', true],
        ['https://script.google.com/a/macros/example.com/s/AKfy/exec', true],
        ['https://script.google.com/macros/s/AKfy/dev', false],
        ['http://script.google.com/macros/s/AKfy/exec', false],
        ['https://script.google.com.evil.example/macros/s/AKfy/exec', false],
        ['', false],
    ])('%s → %s', (url, ok) => {
        expect(isValidGasUrl(url)).toBe(ok);
    });
});

describe('設定', () => {
    const form = { enabled: true, url: 'u', secret: 's' };
    const onA = { ...EMPTY_SETTINGS, boards: ['A'] };

    it('壊れた値は空の設定として読む', () => {
        expect(parseSettings('{')).toEqual(EMPTY_SETTINGS);
        expect(parseSettings('{"boards":1,"url":2}')).toEqual(EMPTY_SETTINGS);
    });
    it('保存した値を読み戻せる', () => {
        const s = { url: 'u', secret: 's', boards: ['A'], renamedFrom: { A: 'B' } };
        expect(parseSettings(JSON.stringify(s))).toEqual(s);
    });
    it('初期タイトルと空のタイトルでは ON にできない', () => {
        expect([canEnableBoard(DEFAULT_APP_NAME), canEnableBoard(' '), canEnableBoard('A')]).toEqual([false, false, true]);
    });
    it('ON/OFF は、開いているボードだけに効く', () => {
        const on = applySettings(onA, form, 'B', 'B');
        expect(on.boards).toEqual(['A', 'B']);
        expect(applySettings(on, { ...form, enabled: false }, 'B', 'B').boards).toEqual(['A']);
    });
    it('ONのままタイトルを変えると、元の名前を覚える', () => {
        expect(applySettings(onA, form, 'A', 'B')).toMatchObject({ boards: ['B'], renamedFrom: { B: 'A' } });
    });
    it('送る前に続けて変えても、最初の名前を覚えている', () => {
        const s = applySettings(applySettings(onA, form, 'A', 'B'), form, 'B', 'C');
        expect(s).toMatchObject({ boards: ['C'], renamedFrom: { C: 'A' } });
        expect(s.renamedFrom).not.toHaveProperty('B');
    });
    it('送る前に元の名前へ戻したら、何も覚えない', () => {
        const s = applySettings(applySettings(onA, form, 'A', 'B'), form, 'B', 'A');
        expect(s.boards).toEqual(['A']);
        expect(s.renamedFrom).toEqual({});
    });
});

describe('カードごとの同期', () => {
    const a = task({ id: 'a' });
    const b = task({ id: 'b' });

    it('「全部同期」のボードでは、ON/OFF に関係なく全部を残す', () => {
        expect(pickTasks([a, b], { boards: ['別'], taskIds: ['a'] }, 'A')).toEqual([a, b]);
    });
    it('「ONの物だけ」のボードでは、ON のタスクだけを残す', () => {
        expect(pickTasks([a, b], { boards: ['A'], taskIds: ['b'] }, 'A')).toEqual([b]);
    });
    it('「ONの物だけ」で ON が無ければ、空になる', () => {
        expect(pickTasks([a, b], { boards: ['A'], taskIds: [] }, 'A')).toEqual([]);
    });
    it.each([null, '{', 'null', '[]', '{"boards":1,"taskIds":"a"}'])('壊れた値は空として読む: %s', json => {
        expect(parsePick(json)).toEqual(EMPTY_PICK);
    });
    it('文字列でない要素を除いて読む', () => {
        expect(parsePick('{"boards":["A",1],"taskIds":["a",null]}')).toEqual({ boards: ['A'], taskIds: ['a'] });
    });
    it('ON にしたタスクを、重複させずに覚える', () => {
        const pick = setPicked(setPicked(EMPTY_PICK, 'a', true), 'a', true);
        expect(pick.taskIds).toEqual(['a']);
    });
    it('OFF にすると、そのタスクだけを外す', () => {
        expect(setPicked({ boards: ['A'], taskIds: ['a', 'b'] }, 'a', false)).toEqual({ boards: ['A'], taskIds: ['b'] });
    });
    it('方式は、開いているボードだけに効き、カードの ON/OFF は残す', () => {
        const on = applyPickBoard({ boards: ['B'], taskIds: ['a'] }, true, 'A', 'A');
        expect(on).toEqual({ boards: ['B', 'A'], taskIds: ['a'] });
        expect(applyPickBoard(on, false, 'A', 'A')).toEqual({ boards: ['B'], taskIds: ['a'] });
    });
    it('タイトルを変えたら、方式を引き継ぐ', () => {
        expect(applyPickBoard({ boards: ['A'], taskIds: [] }, true, 'A', 'B').boards).toEqual(['B']);
    });
});

describe('buildGasScript', () => {
    it('合言葉を文字列として埋め込む（$ や引用符で壊れない）', () => {
        expect(buildGasScript("const SECRET = '__SECRET__';", `a"$&'`)).toBe(`const SECRET = "a\\"$&'";`);
    });
});

describe('sendToCalendar', () => {
    const payload = { secret: 's', board: 'A', knownIds: [], items: [] };
    const reply = (body: string, ok = true) => vi.fn(async (..._: any[]) => ({ ok, text: async () => body }) as Response);

    it('事前確認（プリフライト）が起きない text/plain で送る', async () => {
        const f = reply('{"ok":true,"created":1,"updated":0,"deleted":0}');
        expect(await sendToCalendar('u', payload, f)).toEqual({ ok: true, created: 1, updated: 0, deleted: 0 });
        const init = f.mock.calls[0][1];
        expect(init.method).toBe('POST');
        expect(init.headers['Content-Type']).toMatch(/^text\/plain/);
        expect(JSON.parse(init.body)).toEqual(payload);
    });
    it('GAS のエラーコードをそのまま返す', async () => {
        expect(await sendToCalendar('u', payload, reply('{"ok":false,"code":"mismatch"}'))).toMatchObject({ ok: false, code: 'mismatch' });
    });
    it.each([
        ['ログイン画面などの HTML', '<html>', true],
        ['HTTP エラー', '{"ok":true}', false],
        ['知らない形', 'null', true],
    ])('%s を成功と扱わない', async (_, body, ok) => {
        expect(await sendToCalendar('u', payload, reply(body, ok))).toMatchObject({ ok: false, code: 'network' });
    });
    it('通信の失敗を例外にしない', async () => {
        const f = async () => { throw new TypeError('Failed to fetch'); };
        expect(await sendToCalendar('u', payload, f)).toMatchObject({ ok: false, code: 'network' });
    });
});

describe('prunePick', () => {
    const pick = (taskIds: string[]) => ({ boards: ['A'], taskIds });

    it('上限以内なら、今のボードに無い ID も残す', () => {
        const p = pick(['old', 't1']);
        expect(prunePick(p, ['t1'], 2)).toBe(p);
    });

    it('上限を超えたら、今のボードに無い ID を古い順に消す', () =>
        expect(prunePick(pick(['a', 't1', 'b', 'c']), ['t1'], 2)).toEqual(pick(['t1', 'c'])));

    it('今のボードの ID は、上限を超えていても消さない', () =>
        expect(prunePick(pick(['t1', 'a', 't2', 't3']), ['t1', 't2', 't3'], 2)).toEqual(pick(['t1', 't2', 't3'])));

    it('既定の上限は 1000 件', () => {
        const ids = Array.from({ length: PICK_LIMIT + 1 }, (_, i) => `id${i}`);
        expect(PICK_LIMIT).toBe(1000);
        expect(prunePick(pick(ids), []).taskIds).toEqual(ids.slice(1));
    });
});
