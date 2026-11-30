import { describe, it, expect } from 'vitest';
import { buildExportData, buildExportFilename, buildRecoveryData } from './exportData';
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

describe('buildExportFilename', () => {
    it('ボード名と時刻からファイル名を作り、使えない文字を除く', () => {
        const at = new Date(2026, 10, 30, 9, 5, 7);
        expect(buildExportFilename('チーム: 予定 表', at)).toBe('チーム_予定_表_2026-11-30_09-05-07.json');
        expect(buildExportFilename('', at)).toBe('backup_2026-11-30_09-05-07.json');
    });
});

describe('buildRecoveryData', () => {
    it('localStorage の値から書き出すデータを作る', () => {
        const store: Record<string, string> = {
            'kanban-app-name': 'ボード',
            'kanban-app-icon': 'rocket',
            'kanban-tasks': JSON.stringify([task]),
            'kanban-categories': JSON.stringify([category]),
        };
        const data = buildRecoveryData(k => store[k] ?? null, now);
        expect(data).toEqual({
            meta: { version: '1.0', exportedAt: '2026-11-30T00:00:00.000Z' },
            appName: 'ボード',
            appIcon: 'rocket',
            categories: [category],
            tasks: [task],
            events: [],
        });
    });

    it('壊れた値や、読むと例外になる場合も、空で書き出せる', () => {
        const data = buildRecoveryData(k => {
            if (k === 'kanban-tasks') return '{壊れた';
            throw new Error('denied');
        }, now);
        expect(data.tasks).toEqual([]);
        expect(data.categories).toEqual([]);
        expect(data.appName).toBe('backup');
    });
});
