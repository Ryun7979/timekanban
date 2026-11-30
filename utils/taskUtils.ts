import { Subtask, Task } from '../types';

/**
 * タスクの表示名を計算します。
 * 未完了のサブタスクに担当者が設定されている場合、リストの最初にあるそのサブタスクの担当者を優先します。
 * そうでない場合は、タスクの責任者（assignee）を使用します。
 * どちらも設定されていない場合は undefined を返します。
 * 
 * @param task 
 * @returns 表示名
 */
export const getTaskDisplayName = (task: Partial<Task>): string | undefined => {
    // 1. Check for incomplete subtasks with assignees
    if (task.subtasks && task.subtasks.length > 0) {
        const activeSubtask = task.subtasks.find(s => !s.completed && s.assignee && s.assignee.trim() !== '');
        if (activeSubtask) {
            return activeSubtask.assignee;
        }
    }

    // 2. Fallback to main assignee
    if (task.assignee && task.assignee.trim() !== '') {
        return task.assignee;
    }

    // 3. No display name
    return undefined;
};

/** 複製するタスクのチェックリスト。新しい ID を振り、完了状態は未完了に戻す */
export const copySubtasksForDuplicate = (subtasks: Subtask[]): Subtask[] =>
    subtasks.map(s => ({ ...s, id: crypto.randomUUID(), completed: false }));

/** 完了しているか。チェックリストがあれば、その完了状態で決める */
export const isFinished = (t: Task): boolean =>
    !!t.isDone || (t.subtasks.length > 0 ? t.subtasks.every(s => s.completed) : !!t.isCompleted);

/** 予定日（YYYY-MM-DD）を過ぎた未完了のタスクか */
export const isOverdue = (t: Task, today: string): boolean => !isFinished(t) && t.date < today;
