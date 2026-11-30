import { describe, it, expect } from 'vitest';
import { copySubtasksForDuplicate, getTaskDisplayName } from './taskUtils';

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
