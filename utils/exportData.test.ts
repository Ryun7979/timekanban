import { describe, it, expect } from 'vitest';
import { buildExportData } from './exportData';
import { Category, Task } from '../types';

const category: Category = { id: 'c1', name: 'カテゴリ', color: 'blue' } as Category;
const task = { id: 't1', title: 'タスク' } as Task;
const now = new Date('2026-11-30T00:00:00.000Z');

const current = {
    appName: '今の名前',
    appIcon: 'kanban',
    categories: [category],
    tasks: [task],
    events: [],
};

describe('buildExportData', () => {
    it('上書きを省略すると、今の値をそのまま書き出す', () => {
        expect(buildExportData(current, undefined, now)).toEqual({
            meta: { version: '1.0', exportedAt: '2026-11-30T00:00:00.000Z' },
            appName: '今の名前',
            appIcon: 'kanban',
            categories: [category],
            tasks: [task],
            events: [],
        });
    });

    it('アプリ名・アイコンを上書きできる（設定の保存直後は、状態がまだ古い）', () => {
        const data = buildExportData(current, { appName: '新しい名前', appIcon: 'rocket' }, now);
        expect(data.appName).toBe('新しい名前');
        expect(data.appIcon).toBe('rocket');
        expect(data.tasks).toEqual([task]);
    });

    it('タスクを空の配列で上書きできる', () => {
        expect(buildExportData(current, { tasks: [] }, now).tasks).toEqual([]);
    });
});
