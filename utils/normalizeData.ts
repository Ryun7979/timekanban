import { Task, Category, CalendarEvent, Subtask } from '../types';
import { parseLocalDate, toLocalDateStr } from './dateUtils';

// 外から来たデータ（ファイル・localStorage）を、画面で扱える形に整える。
// 欠けた値だけを補い、正しい値と知らない項目はそのまま残す。

const asObjects = (value: unknown): any[] =>
    Array.isArray(value) ? value.filter(v => v && typeof v === 'object' && !Array.isArray(v)) : [];

const asText = (value: unknown, fallback = ''): string => typeof value === 'string' ? value : fallback;

const isDateStr = (value: unknown): value is string =>
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && toLocalDateStr(parseLocalDate(value)) === value;

// id が無いか、前の要素と重なっていれば振り直す
const createIdPicker = () => {
    const used = new Set<string>();
    return (id: unknown): string => {
        const picked = typeof id === 'string' && id !== '' && !used.has(id) ? id : crypto.randomUUID();
        used.add(picked);
        return picked;
    };
};

export const normalizeCategories = (value: unknown): Category[] => {
    const pickId = createIdPicker();
    return asObjects(value).map(c => ({ ...c, id: pickId(c.id), name: asText(c.name) }));
};

const normalizeSubtasks = (value: unknown): Subtask[] => {
    const pickId = createIdPicker();
    return asObjects(value).map(s => ({
        ...s,
        id: pickId(s.id),
        title: asText(s.title),
        completed: s.completed === true,
        ...(s.assignee !== undefined && { assignee: asText(s.assignee) }),
    }));
};

/** カテゴリが見つからないタスクは先頭のカテゴリに、日付が読めないタスクは today に置く */
export const normalizeTasks = (value: unknown, categories: Category[], today: string): Task[] => {
    const pickId = createIdPicker();
    const categoryIds = new Set(categories.map(c => c.id));
    return asObjects(value).map(t => ({
        ...t,
        id: pickId(t.id),
        title: asText(t.title, '（無題）'),
        description: asText(t.description),
        categoryId: categoryIds.has(t.categoryId) ? t.categoryId : (categories[0]?.id ?? asText(t.categoryId)),
        date: isDateStr(t.date) ? t.date : today,
        subtasks: normalizeSubtasks(t.subtasks),
        ...(t.assignee !== undefined && { assignee: asText(t.assignee) }),
    }));
};

/** 開始日と終了日が逆なら入れ替え、片方だけならもう片方に合わせる */
export const normalizeEvents = (value: unknown, today: string): CalendarEvent[] => {
    const pickId = createIdPicker();
    return asObjects(value).map(e => {
        const dates = [e.startDate, e.endDate].filter(isDateStr).sort();
        return {
            ...e,
            id: pickId(e.id),
            title: asText(e.title, '（無題）'),
            startDate: dates[0] ?? today,
            endDate: dates[dates.length - 1] ?? today,
            color: asText(e.color, 'bg-blue-500'),
        };
    });
};
