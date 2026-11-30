import { ViewMode, GroupByMode } from '../types';

// 表示の設定（表示期間・列の分け方・縮小表示）。再読み込みしても残るよう localStorage に覚える。
// 保存する JSON（ExportData）には入れない。表示中の日付は覚えない（起動時は今日）
export const VIEW_SETTINGS_KEY = 'kanban-view-settings';

export interface ViewSettings {
    viewMode: ViewMode;
    groupBy: GroupByMode;
    isCompactMode: boolean;
}

export const DEFAULT_VIEW_SETTINGS: ViewSettings = {
    viewMode: '6months',
    groupBy: 'category',
    isCompactMode: false,
};

const VIEW_MODES: readonly ViewMode[] = ['1month', '3months', '6months', '12months'];
const GROUP_BY_MODES: readonly GroupByMode[] = ['category', 'assignee'];

/** 保存した文字列を読む。読めない値・知らない値は、項目ごとに初期値にする */
export const parseViewSettings = (raw: string | null): ViewSettings => {
    let v: any = null;
    try {
        v = JSON.parse(raw ?? 'null');
    } catch {
        // 壊れた値は初期値で始める
    }
    if (!v || typeof v !== 'object') return { ...DEFAULT_VIEW_SETTINGS };
    return {
        viewMode: VIEW_MODES.includes(v.viewMode) ? v.viewMode : DEFAULT_VIEW_SETTINGS.viewMode,
        groupBy: GROUP_BY_MODES.includes(v.groupBy) ? v.groupBy : DEFAULT_VIEW_SETTINGS.groupBy,
        isCompactMode: typeof v.isCompactMode === 'boolean' ? v.isCompactMode : DEFAULT_VIEW_SETTINGS.isCompactMode,
    };
};
