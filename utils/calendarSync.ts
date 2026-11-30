import { CalendarEvent, Category, Task } from '../types';
import { DEFAULT_APP_NAME } from './constants';
import { addDays } from './dateUtils';
import { getTaskDisplayName } from './taskUtils';

// Googleカレンダーへの書き出し（一方向）。GAS 側の処理は gas/Code.gs

export interface CalendarItem {
    key: string;
    title: string;
    description: string;
    start: string; // YYYY-MM-DD
    end: string;   // YYYY-MM-DD（この日を含まない）
    colorId: string;
    hash: string;
}

export interface CalendarPayload {
    secret: string;
    board: string;
    knownIds: string[];
    items: CalendarItem[];
    renamedFrom?: string;
    force?: boolean;
}

export type CalendarResult =
    | { ok: true; created: number; updated: number; deleted: number }
    | { ok: false; code: string; message?: string };

export interface CalendarSettings {
    url: string;
    secret: string;
    boards: string[]; // 連携が ON のボード（アプリのタイトル）
    renamedFrom: Record<string, string>; // 新しいタイトル → カレンダーに残っている古いタイトル
}

export const EMPTY_SETTINGS: CalendarSettings = { url: '', secret: '', boards: [], renamedFrom: {} };

// --- 予定への変換 ---

// Googleカレンダーの予定の色番号
const COLOR_IDS: Record<string, string> = {
    'bg-blue-500': '9',
    'bg-emerald-500': '10',
    'bg-red-500': '11',
    'bg-amber-500': '5',
    'bg-purple-500': '3',
    'bg-pink-500': '4',
    'bg-slate-500': '8',
};

// 変わったかどうかを見分けるための短い値（cyrb53）
const hashText = (text: string): string => {
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < text.length; i++) {
        const c = text.charCodeAt(i);
        h1 = Math.imul(h1 ^ c, 2654435761);
        h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
};

const withHash = (item: Omit<CalendarItem, 'hash'>): CalendarItem => ({ ...item, hash: hashText(JSON.stringify(item)) });

const taskKey = (t: Task) => `t:${t.id}`;
const eventKey = (e: CalendarEvent) => `e:${e.id}`;

export const isFinished = (t: Task): boolean =>
    !!t.isDone || (t.subtasks.length > 0 ? t.subtasks.every(s => s.completed) : !!t.isCompleted);

const NOTE = 'TimeKanban から書き出した予定です（ここでの変更は反映されません）';

/** 未完了のタスクとイベントを、終日予定にする */
export const buildCalendarItems = (tasks: Task[], categories: Category[], events: CalendarEvent[]): CalendarItem[] => [
    ...tasks.filter(t => !isFinished(t)).map(t => {
        const category = categories.find(c => c.id === t.categoryId)?.name;
        const assignee = getTaskDisplayName(t);
        return withHash({
            key: taskKey(t),
            title: t.title,
            description: [t.description, category && `カテゴリ: ${category}`, assignee && `担当: ${assignee}`, NOTE].filter(Boolean).join('\n'),
            start: t.date,
            end: addDays(t.date, 1),
            colorId: COLOR_IDS[t.color ?? ''] ?? '9',
        });
    }),
    ...events.map(e => withHash({
        key: eventKey(e),
        title: e.title,
        description: NOTE,
        start: e.startDate,
        end: addDays(e.endDate, 1),
        colorId: COLOR_IDS[e.color] ?? '9',
    })),
];

/** 完了済みも含む全件の ID。GAS が別のボードかどうかを見分けるのに使う */
export const collectKnownIds = (tasks: Task[], events: CalendarEvent[]): string[] =>
    [...tasks.map(taskKey), ...events.map(eventKey)];

export const fingerprint = (items: CalendarItem[], knownIds: string[]): string => hashText(JSON.stringify([items, knownIds]));

// --- 設定 ---

/** 初期タイトルはどのファイルでも同じになり、ボードを見分けられないので使わない */
export const canEnableBoard = (board: string): boolean => board.trim() !== '' && board !== DEFAULT_APP_NAME;

/** 合言葉を別の場所へ送らないよう、GAS の公開URLだけを認める */
export const isValidGasUrl = (url: string): boolean =>
    /^https:\/\/script\.google\.com\/(a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/.test(url);

export const parseSettings = (json: string | null): CalendarSettings => {
    try {
        const v = JSON.parse(json ?? 'null');
        return {
            url: typeof v?.url === 'string' ? v.url : '',
            secret: typeof v?.secret === 'string' ? v.secret : '',
            boards: Array.isArray(v?.boards) ? v.boards.filter((b: unknown) => typeof b === 'string') : [],
            renamedFrom: v?.renamedFrom && typeof v.renamedFrom === 'object' ? v.renamedFrom : {},
        };
    } catch {
        return { ...EMPTY_SETTINGS };
    }
};

/** 設定画面の入力を反映する。ON のままタイトルを変えたときは、カレンダーも改名できるよう元の名前を残す */
export const applySettings = (
    settings: CalendarSettings,
    form: { enabled: boolean; url: string; secret: string },
    oldName: string,
    newName: string
): CalendarSettings => {
    const boards = settings.boards.filter(b => b !== oldName && b !== newName);
    const renamedFrom = { ...settings.renamedFrom };
    if (form.enabled && oldName !== newName && settings.boards.includes(oldName)) {
        const original = renamedFrom[oldName] ?? oldName;
        delete renamedFrom[oldName];
        if (original === newName) delete renamedFrom[newName];
        else renamedFrom[newName] = original;
    }
    return { url: form.url, secret: form.secret, boards: form.enabled ? [...boards, newName] : boards, renamedFrom };
};

// --- カードごとの同期（自分のブラウザにだけ保存する） ---

export interface CalendarPick {
    boards: string[];  // 「カードの同期がONの物だけ」を選んだボード
    taskIds: string[]; // 同期が ON のタスク。ボードのタイトルが変わっても残るよう、ID だけで持つ
}

export const EMPTY_PICK: CalendarPick = { boards: [], taskIds: [] };

const asStrings = (value: unknown): string[] =>
    Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];

export const parsePick = (json: string | null): CalendarPick => {
    try {
        const v = JSON.parse(json ?? 'null');
        return { boards: asStrings(v?.boards), taskIds: asStrings(v?.taskIds) };
    } catch {
        return { ...EMPTY_PICK };
    }
};

/** 書き出すタスクに絞る。「全部同期」のボードでは絞らない */
export const pickTasks = (tasks: Task[], pick: CalendarPick, board: string): Task[] => {
    if (!pick.boards.includes(board)) return tasks;
    const ids = new Set(pick.taskIds);
    return tasks.filter(t => ids.has(t.id));
};

export const setPicked = (pick: CalendarPick, taskId: string, on: boolean): CalendarPick => {
    const others = pick.taskIds.filter(id => id !== taskId);
    return { ...pick, taskIds: on ? [...others, taskId] : others };
};

/** 設定画面で選んだ方式を反映する。カードの ON/OFF は変えない */
export const applyPickBoard = (pick: CalendarPick, pickedOnly: boolean, oldName: string, newName: string): CalendarPick => {
    const boards = pick.boards.filter(b => b !== oldName && b !== newName);
    return { ...pick, boards: pickedOnly ? [...boards, newName] : boards };
};

/** GAS のスクリプトに合言葉を埋め込む */
export const buildGasScript = (template: string, secret: string): string =>
    template.replace("'__SECRET__'", () => JSON.stringify(secret));

// --- 送信 ---

/** GAS へ送る。失敗しても例外にせず、結果で返す */
export const sendToCalendar = async (
    url: string,
    payload: CalendarPayload,
    fetchFn: (url: string, init: RequestInit) => Promise<Response> = (u, init) => fetch(u, init)
): Promise<CalendarResult> => {
    try {
        // application/json にすると事前確認の OPTIONS が飛び、GAS は応答できない
        const res = await fetchFn(url, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload),
            credentials: 'omit',
        });
        if (!res.ok) return { ok: false, code: 'network' };
        const result = JSON.parse(await res.text());
        return typeof result?.ok === 'boolean' ? result : { ok: false, code: 'network' };
    } catch {
        return { ok: false, code: 'network' };
    }
};
