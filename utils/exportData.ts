import { Task, Category, CalendarEvent, ExportData } from '../types';

// 書き出す値のうち、呼び出し側で差し替えられるもの。
// 状態の更新は次の描画まで反映されないので、変えた直後に保存するときは新しい値をここで渡す。
export interface ExportOverrides {
    appName?: string;
    appIcon?: string;
    tasks?: Task[];
    categories?: Category[];
    events?: CalendarEvent[];
}

interface ExportSource {
    appName: string;
    appIcon: string;
    tasks: Task[];
    categories: Category[];
    events: CalendarEvent[];
}

// ファイルに書き出すデータを組み立てる
export const buildExportData = (current: ExportSource, overrides?: ExportOverrides, now: Date = new Date()): ExportData => ({
    meta: {
        version: '1.0',
        exportedAt: now.toISOString(),
    },
    appName: overrides?.appName ?? current.appName,
    appIcon: overrides?.appIcon ?? current.appIcon,
    categories: overrides?.categories ?? current.categories,
    tasks: overrides?.tasks ?? current.tasks,
    events: overrides?.events ?? current.events,
});

// 書き出すファイルの名前。「ボード名_YYYY-MM-DD_hh-mm-ss.json」（ファイル名に使えない文字は除く）
export const buildExportFilename = (appName: string, now: Date = new Date()): string => {
    const p = (n: number) => String(n).padStart(2, '0');
    const timestamp = `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}_${p(now.getHours())}-${p(now.getMinutes())}-${p(now.getSeconds())}`;
    const safeAppName = appName ? appName.replace(/[\/:*?"<>|]/g, '').replace(/\s+/g, '_') : 'backup';
    return `${safeAppName}_${timestamp}.json`;
};

// 画面が落ちたときの書き出し用。React の状態は壊れているかもしれないので、localStorage から直接組み立てる。
// 中身は整えずにそのまま出す（読み込み時に normalizeData を通る）
export const buildRecoveryData = (read: (key: string) => string | null, now: Date = new Date()): ExportData => {
    const safeRead = (key: string) => {
        try {
            return read(key);
        } catch {
            return null;
        }
    };
    const array = (key: string): any[] => {
        try {
            const v = JSON.parse(safeRead(key) ?? 'null');
            return Array.isArray(v) ? v : [];
        } catch {
            return [];
        }
    };
    return buildExportData({
        appName: safeRead('kanban-app-name') || 'backup',
        appIcon: safeRead('kanban-app-icon') || '',
        categories: array('kanban-categories'),
        tasks: array('kanban-tasks'),
        events: array('kanban-events'),
    }, undefined, now);
};
