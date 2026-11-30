import { useState, useEffect, useCallback, useRef } from 'react';
import { Task, Category, CalendarEvent } from '../types';
import { createSerialQueue } from '../utils/serialQueue';
import { isFinished } from '../utils/taskUtils';
import { writeStorage } from '../utils/storage';
import {
    applyPickBoard, applySettings, buildCalendarItems, canEnableBoard, collectKnownIds, fingerprint,
    isValidGasUrl, parsePick, parseSettings, pickTasks, prunePick, sendToCalendar, setPicked, CalendarPick,
} from '../utils/calendarSync';

const SETTINGS_KEY = 'kanban-calendar-sync';
const SENT_KEY = 'kanban-calendar-sent';
const PICK_KEY = 'kanban-calendar-pick';
const DEBOUNCE_MS = 3000;
const RETRY_MS = 60000;

export interface CalendarSyncStatus {
    state: 'idle' | 'syncing' | 'done' | 'error';
    code?: string;
    message: string;
}

export interface CalendarForm {
    enabled: boolean;
    url: string;
    secret: string;
    pickedOnly: boolean; // 「カードの同期がONの物だけ」
}

const IDLE: CalendarSyncStatus = { state: 'idle', message: '' };

const ERROR_MESSAGES: Record<string, string> = {
    auth: '合言葉が違います。GASのスクリプトと設定画面の合言葉を合わせてください',
    mismatch: '同じタイトルの別のボードの予定が入っているため、止めました',
    busy: '別の同期が実行中です。あとで自動的にやり直します',
    network: 'GASの応答を読めません。公開設定が「全員」か（「Googleアカウントを持つ全員」は不可）、実行が「自分」か、URLが「デプロイを管理」のものと同じかを確認してください',
};

// ボードごとの、最後に送った内容の指紋
const loadSent = (): Record<string, string> => {
    try {
        const v = JSON.parse(localStorage.getItem(SENT_KEY) ?? '{}');
        return v && typeof v === 'object' ? v : {};
    } catch {
        return {};
    }
};

interface UseCalendarSyncProps {
    board: string;
    tasks: Task[];
    categories: Category[];
    events: CalendarEvent[];
}

/** 変更を Googleカレンダーへ書き出す（一方向）。表示中のデータを読むだけで、変えない */
export const useCalendarSync = ({ board, tasks, categories, events }: UseCalendarSyncProps) => {
    const [settings, setSettings] = useState(() => parseSettings(localStorage.getItem(SETTINGS_KEY)));
    const [pick, setPick] = useState(() => parsePick(localStorage.getItem(PICK_KEY)));
    const [status, setStatus] = useState<CalendarSyncStatus>(IDLE);
    const [retryCount, setRetryCount] = useState(0);
    const [enqueue] = useState(createSerialQueue);

    const enabled = settings.boards.includes(board) && canEnableBoard(board) && isValidGasUrl(settings.url);

    // 送信の順番が来たときに、最新の内容を送るため
    const latest = useRef({ board, tasks, categories, events, settings, pick, enabled });
    latest.current = { board, tasks, categories, events, settings, pick, enabled };

    useEffect(() => {
        writeStorage(SETTINGS_KEY, JSON.stringify(settings));
    }, [settings]);

    const syncNow = useCallback((options: { manual?: boolean; force?: boolean } = {}) => enqueue(async () => {
        const { board, tasks, categories, events, settings, pick, enabled } = latest.current;
        if (!enabled) return;

        const items = buildCalendarItems(pickTasks(tasks, pick, board), categories, events);
        // ON を総入れ替えしても別のボードと見なされないよう、絞る前の全件を渡す
        const knownIds = collectKnownIds(tasks, events);
        const renamedFrom = settings.renamedFrom[board];
        const print = `${fingerprint(items, knownIds)}@${settings.url}`;
        // 前回送った内容のままなら送らない。古い localStorage の PC が、起動しただけで巻き戻すのを防ぐ
        if (!options.manual && !renamedFrom && loadSent()[board] === print) return;

        setStatus({ state: 'syncing', message: '同期中…' });
        const result = await sendToCalendar(settings.url, {
            secret: settings.secret, board, knownIds, items, renamedFrom, force: options.force,
        });

        if (result.ok) {
            writeStorage(SENT_KEY, JSON.stringify({ ...loadSent(), [board]: print }));
            if (renamedFrom) {
                setSettings(prev => {
                    if (prev.renamedFrom[board] !== renamedFrom) return prev;
                    const { [board]: _, ...rest } = prev.renamedFrom;
                    return { ...prev, renamedFrom: rest };
                });
            }
        }
        // 待っている間に別のボードへ切り替わっていたら、その結果は表示しない
        if (latest.current.board !== board) return;
        if (result.ok) {
            const time = new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });
            setStatus({ state: 'done', message: `${time} に同期（追加${result.created}・更新${result.updated}・削除${result.deleted}）` });
        } else {
            console.warn('Calendar sync failed:', result);
            setStatus({ state: 'error', code: result.code, message: ERROR_MESSAGES[result.code] ?? `同期に失敗しました。${result.message ?? ''}` });
        }
    }), [enqueue]);

    useEffect(() => {
        setStatus(IDLE);
    }, [board, enabled]);

    // 変更が落ち着いたら送る
    useEffect(() => {
        if (!enabled) return;
        const timer = setTimeout(() => syncNow(), DEBOUNCE_MS);
        return () => clearTimeout(timer);
    }, [enabled, board, tasks, categories, events, settings, pick, retryCount, syncNow]);

    // 待てば直ることがある失敗だけ、やり直す
    useEffect(() => {
        if (status.state !== 'error' || status.code === 'auth' || status.code === 'mismatch') return;
        const timer = setTimeout(() => setRetryCount(n => n + 1), RETRY_MS);
        return () => clearTimeout(timer);
    }, [status]);

    // 別のタブでの切り替えを取り込む
    useEffect(() => {
        const handleStorage = (e: StorageEvent) => {
            if (e.key === PICK_KEY) setPick(parsePick(e.newValue));
        };
        window.addEventListener('storage', handleStorage);
        return () => window.removeEventListener('storage', handleStorage);
    }, []);

    // 別のタブでの切り替えを消さないよう、保存済みの値を読み直してから変える
    const updatePick = useCallback((change: (pick: CalendarPick) => CalendarPick) => {
        const next = change(parsePick(localStorage.getItem(PICK_KEY)));
        writeStorage(PICK_KEY, JSON.stringify(next));
        setPick(next);
    }, []);

    const setTaskPicked = useCallback((taskId: string, on: boolean) => {
        // 作ったばかりのタスクはまだ tasks に無いので、ID を足して守る
        const currentIds = [...latest.current.tasks.map(t => t.id), taskId];
        updatePick(prev => prunePick(setPicked(prev, taskId, on), currentIds));
    }, [updatePick]);

    const saveSettings = useCallback((form: CalendarForm, oldName: string, newName: string) => {
        setSettings(prev => applySettings(prev, form, oldName, newName));
        updatePick(prev => applyPickBoard(prev, form.pickedOnly, oldName, newName));
    }, [updatePick]);

    const pickedOnly = pick.boards.includes(board);
    const pickedCount = tasks.filter(t => pick.taskIds.includes(t.id) && !isFinished(t)).length;
    const isTaskPicked = (taskId?: string) => !!taskId && pick.taskIds.includes(taskId);

    return { enabled, settings, status, pickedOnly, pickedCount, isTaskPicked, setTaskPicked, saveSettings, syncNow };
};

export type CalendarSync = ReturnType<typeof useCalendarSync>;
