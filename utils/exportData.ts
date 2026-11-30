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
