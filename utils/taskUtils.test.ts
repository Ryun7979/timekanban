import { Task } from '../types';
import { describe, it, expect } from 'vitest';
import { copySubtasksForDuplicate, getTaskDisplayName, isFinished, isOverdue } from './taskUtils';

describe('getTaskDisplayName', () => {
    it('未完了サブタスクの担当者を、タスクの責任者より優先する', () => {
        expect(getTaskDisplayName({
            assignee: '責任者',
            subtasks: [
                { id: '1', title: 'a', completed: true, assignee: '完了済み担当' },
                { id: '2', title: 'b', completed: false, assignee: 'サブ担当' },
            ],
        })).toBe('サブ担当');
    });

    it('担当者付きの未完了サブタスクがなければ責任者を返す', () => {
        expect(getTaskDisplayName({
            assignee: '責任者',
            subtasks: [{ id: '1', title: 'a', completed: false, assignee: '  ' }],
        })).toBe('責任者');
    });

    it('誰も設定されていなければ undefined を返す', () => {
        expect(getTaskDisplayName({ assignee: '', subtasks: [] })).toBeUndefined();
    });
});

describe('copySubtasksForDuplicate', () => {
    const original = [
        { id: '1', title: 'a', completed: true, assignee: '佐藤' },
        { id: '2', title: 'b', completed: false },
    ];

    it('完了状態を未完了に戻し、新しい ID を振る', () => {
        const copied = copySubtasksForDuplicate(original);
        expect(copied.map(s => s.completed)).toEqual([false, false]);
        expect(copied.map(s => s.id)).not.toContain('1');
        expect(copied.map(s => s.id)).not.toContain('2');
        expect(new Set(copied.map(s => s.id)).size).toBe(2);
    });

    it('タイトルと担当者は引き継ぐ', () => {
        const copied = copySubtasksForDuplicate(original);
        expect(copied.map(s => [s.title, s.assignee])).toEqual([['a', '佐藤'], ['b', undefined]]);
    });

    it('元の配列は変えない', () => {
        copySubtasksForDuplicate(original);
        expect(original[0]).toEqual({ id: '1', title: 'a', completed: true, assignee: '佐藤' });
    });
});

describe('isOverdue', () => {
    const today = '2026-11-30';
    const make = (over: Partial<Task> = {}): Task =>
        ({ id: 't', title: '', description: '', categoryId: 'c', date: '2026-11-29', subtasks: [], ...over } as Task);
    const sub = (completed: boolean) => ({ id: 's', title: '', completed });

    it('予定日が昨日なら期限切れ', () => expect(isOverdue(make(), today)).toBe(true));
    it('予定日が今日なら期限切れではない', () => expect(isOverdue(make({ date: today }), today)).toBe(false));
    it('年をまたいでも比べられる', () => expect(isOverdue(make({ date: '2025-12-31' }), '2026-01-01')).toBe(true));

    it.each<[string, Partial<Task>]>([
        ['完了済み', { isDone: true }],
        ['完了', { isCompleted: true }],
        ['チェックリストがすべて完了', { subtasks: [sub(true)] }],
    ])('%s のタスクは期限切れにしない', (_, over) => {
        expect(isFinished(make(over))).toBe(true);
        expect(isOverdue(make(over), today)).toBe(false);
    });

    it('チェックリストが残っていれば、isCompleted でも未完了とみなす', () =>
        expect(isOverdue(make({ isCompleted: true, subtasks: [sub(false)] }), today)).toBe(true));
});
