import { describe, it, expect } from 'vitest';
import { normalizeCategories, normalizeEvents, normalizeTasks } from './normalizeData';

const cats = [{ id: 'c1', name: '開発' }, { id: 'c2', name: '営業' }];
const task = { id: 'a', title: 'A', description: '', categoryId: 'c2', date: '2026-11-30', subtasks: [], extra: 1 };
const event = { id: 'e', title: 'E', startDate: '2026-11-28', endDate: '2026-11-30', color: 'bg-red-500' };

describe('normalizeTasks', () => {
    it('正しいタスクは、知らない項目も含めてそのまま残す', () => {
        expect(normalizeTasks([task], cats, '2026-12-01')).toEqual([task]);
    });
    it('存在しないカテゴリのタスクは、先頭のカテゴリに入れる', () => {
        expect(normalizeTasks([{ ...task, categoryId: 'events-column' }], cats, '2026-12-01')[0].categoryId).toBe('c1');
    });
    it('カテゴリが1つもなければ、カテゴリはそのまま残す', () => {
        expect(normalizeTasks([task], [], '2026-12-01')[0].categoryId).toBe('c2');
    });
    it.each([undefined, '', 'abc', '2026-02-30', 5])('日付が %s なら今日にする', date => {
        expect(normalizeTasks([{ ...task, date }], cats, '2026-12-01')[0].date).toBe('2026-12-01');
    });
    it('欠けた項目を補い、オブジェクトでない要素は除く', () => {
        const [t, ...rest] = normalizeTasks([null, 'x', { subtasks: [null, { title: 's' }], assignee: 3 }], cats, '2026-12-01');
        expect(rest).toEqual([]);
        expect(t).toMatchObject({ title: '（無題）', description: '', categoryId: 'c1', date: '2026-12-01', assignee: '' });
        expect(t.id).toBeTruthy();
        expect(t.subtasks).toHaveLength(1);
        expect(t.subtasks[0]).toMatchObject({ title: 's', completed: false });
    });
    it('重複した id は振り直す', () => {
        const r = normalizeTasks([task, task], cats, '2026-12-01');
        expect(r[0].id).toBe('a');
        expect(r[1].id).not.toBe('a');
    });
    it('配列でなければ空にする', () => {
        expect(normalizeTasks(null, cats, '2026-12-01')).toEqual([]);
    });
});

describe('normalizeEvents', () => {
    it('正しいイベントはそのまま残す', () => {
        expect(normalizeEvents([event], '2026-12-01')).toEqual([event]);
    });
    it('開始日と終了日が逆なら入れ替える', () => {
        expect(normalizeEvents([{ ...event, startDate: '2026-12-20' }], '2026-12-01')[0])
            .toMatchObject({ startDate: '2026-11-30', endDate: '2026-12-20' });
    });
    it('片方の日付がなければ、もう片方に合わせる', () => {
        expect(normalizeEvents([{ ...event, startDate: '' }], '2026-12-01')[0])
            .toMatchObject({ startDate: '2026-11-30', endDate: '2026-11-30' });
    });
    it('両方なければ今日にする', () => {
        expect(normalizeEvents([{ id: 'x', title: 'X' }], '2026-12-01')[0])
            .toMatchObject({ startDate: '2026-12-01', endDate: '2026-12-01' });
    });
});

describe('normalizeCategories', () => {
    it('空の一覧は空のまま残し、おかしな要素は除く', () => {
        expect(normalizeCategories([])).toEqual([]);
        expect(normalizeCategories([null, { id: 'c', name: 1 }])).toEqual([{ id: 'c', name: '' }]);
        expect(normalizeCategories('x')).toEqual([]);
    });
});
