// 自動リロードのポーリングで、外部の変更を見つけたときにどうするかを決める
export type AutoReloadAction = 'none' | 'reload' | 'confirm';

export interface AutoReloadState {
    fileModified: number;      // 今のファイルの lastModified
    lastModified: number;      // 最後に読み込み・保存したときの lastModified
    hasUnsavedChanges: boolean; // 手元に、ファイルへ保存していない変更があるか
    promptedModified: number;  // 最後に確認を出した版の lastModified（同じ版で何度も尋ねないため）
    isDialogOpen: boolean;     // 別のダイアログを開いているか（操作中のデータを差し替えないため）
}

export const decideAutoReload = (s: AutoReloadState): AutoReloadAction => {
    if (s.fileModified <= s.lastModified) return 'none';
    // 開いているフォームや確認は、開いた時点のデータを元に動く。閉じるまでデータを差し替えない
    if (s.isDialogOpen) return 'none';
    if (!s.hasUnsavedChanges) return 'reload';
    if (s.fileModified === s.promptedModified) return 'none';
    return 'confirm';
};
