import { describe, it, expect } from 'vitest';
import { getTaskDisplayName } from './taskUtils';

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
