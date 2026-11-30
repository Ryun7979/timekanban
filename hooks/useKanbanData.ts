import { useState, useEffect, useCallback } from 'react';
import { Task, Category, CalendarEvent } from '../types';
import { INITIAL_CATEGORIES, INITIAL_TASKS, INITIAL_EVENTS, DEFAULT_APP_NAME, DEFAULT_APP_ICON } from '../utils/constants';
import { normalizeTasks, normalizeCategories, normalizeEvents } from '../utils/normalizeData';
import { toLocalDateStr } from '../utils/dateUtils';
import { writeStorage } from '../utils/storage';

// localStorage の値を読む。無いか、配列として読めなければ初期値を使う
const loadArray = (key: string, initial: any[]): any[] => {
    try {
        const saved = JSON.parse(localStorage.getItem(key) ?? 'null');
        return Array.isArray(saved) ? saved : initial;
    } catch (e) {
        console.error(`Failed to load ${key} from localStorage`, e);
        return initial;
    }
};

const loadInitialData = () => {
    const today = toLocalDateStr(new Date());
    const categories = normalizeCategories(loadArray('kanban-categories', INITIAL_CATEGORIES));
    return {
        categories,
        tasks: normalizeTasks(loadArray('kanban-tasks', INITIAL_TASKS), categories, today),
        events: normalizeEvents(loadArray('kanban-events', INITIAL_EVENTS), today),
    };
};

export const useKanbanData = () => {
    const [initial] = useState(loadInitialData);
    const [tasks, setTasks] = useState<Task[]>(initial.tasks);
    const [events, setEvents] = useState<CalendarEvent[]>(initial.events);
    const [categories, setCategories] = useState<Category[]>(initial.categories);

    const [appName, setAppName] = useState(() => {
        return localStorage.getItem('kanban-app-name') || DEFAULT_APP_NAME;
    });

    const [appIcon, setAppIcon] = useState(() => {
        return localStorage.getItem('kanban-app-icon') || DEFAULT_APP_ICON;
    });

    // --- Effects for Persistence ---
    useEffect(() => {
        writeStorage('kanban-tasks', JSON.stringify(tasks));
    }, [tasks]);

    useEffect(() => {
        writeStorage('kanban-events', JSON.stringify(events));
    }, [events]);

    useEffect(() => {
        writeStorage('kanban-categories', JSON.stringify(categories));
    }, [categories]);

    useEffect(() => {
        writeStorage('kanban-app-name', appName);
    }, [appName]);

    useEffect(() => {
        writeStorage('kanban-app-icon', appIcon);
    }, [appIcon]);

    // --- History Management ---

    interface HistoryState {
        tasks: Task[];
        categories: Category[];
        events: CalendarEvent[];
    }

    const [past, setPast] = useState<HistoryState[]>([]);
    const [future, setFuture] = useState<HistoryState[]>([]);

    const updateData = useCallback((updates: { tasks?: Task[], categories?: Category[], events?: CalendarEvent[] }) => {
        // Save current state to past
        setPast(prev => {
            const newPast = [...prev, { tasks, categories, events }];
            if (newPast.length > 50) newPast.shift(); // Limit history to 50
            return newPast;
        });

        // Update state
        if (updates.tasks) setTasks(updates.tasks);
        if (updates.categories) setCategories(updates.categories);
        if (updates.events) setEvents(updates.events);

        // Clear future
        setFuture([]);
    }, [tasks, categories, events]);

    // ファイル読み込み・全初期化など、データを丸ごと差し替える操作用。
    // 差し替える前の状態へ Undo で戻れないよう、履歴を消す。
    const replaceData = useCallback((data: { tasks?: Task[], categories?: Category[], events?: CalendarEvent[] }) => {
        if (data.tasks) setTasks(data.tasks);
        if (data.categories) setCategories(data.categories);
        if (data.events) setEvents(data.events);

        setPast([]);
        setFuture([]);
    }, []);

    const undo = useCallback(() => {
        if (past.length === 0) return null;

        const previous = past[past.length - 1];
        const newPast = past.slice(0, past.length - 1);

        setPast(newPast);
        setFuture(prev => [{ tasks, categories, events }, ...prev]);

        setTasks(previous.tasks);
        setCategories(previous.categories);
        setEvents(previous.events);

        return previous;
    }, [past, tasks, categories, events]);

    const redo = useCallback(() => {
        if (future.length === 0) return null;

        const next = future[0];
        const newFuture = future.slice(1);

        setFuture(newFuture);
        setPast(prev => [...prev, { tasks, categories, events }]);

        setTasks(next.tasks);
        setCategories(next.categories);
        setEvents(next.events);

        return next;
    }, [future, tasks, categories, events]);

    return {
        tasks,
        categories,
        events,
        appName,
        setAppName,
        appIcon,
        setAppIcon,
        updateData,
        replaceData,
        undo,
        redo,
        canUndo: past.length > 0,
        canRedo: future.length > 0
    };
};
