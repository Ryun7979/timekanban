import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Task, Category, CalendarEvent, DialogType, DialogOptions } from '../types';
import { buildExportData, ExportOverrides } from '../utils/exportData';
import { decideAutoReload } from '../utils/autoReload';
import { createSerialQueue } from '../utils/serialQueue';
import { normalizeTasks, normalizeCategories, normalizeEvents } from '../utils/normalizeData';
import { toLocalDateStr } from '../utils/dateUtils';


interface UseFileOperationsProps {
    tasks: Task[];
    categories: Category[];
    events: CalendarEvent[];
    // データを丸ごと差し替え、Undo 履歴を消す
    replaceData: (data: { tasks?: Task[], categories?: Category[], events?: CalendarEvent[] }) => void;
    appName: string;
    setAppName: (name: string) => void;
    appIcon: string;
    setAppIcon: (icon: string) => void;

    autoSaveEnabled: boolean;
    setAutoSaveEnabled: (enabled: boolean) => void;
    autoUpdateEnabled: boolean;

    currentFileHandle: any;
    setCurrentFileHandle: (handle: any) => void;

    saveFile: (data: any, options?: any) => Promise<void>;
    saveFileAs: (data: any, filename: string) => void;
    readFile: (file: File) => Promise<any>;
    pickFile: () => Promise<{ file: File, handle: any }>;
    reloadFile: () => Promise<any>;
    restoreLastHandle: () => Promise<any>;

    openDialog: (type: DialogType, options?: DialogOptions) => void;
    closeDialog: () => void;
    // 別のダイアログを開いている間は、自動リロードの確認を出さない
    isDialogOpen: boolean;
}

export const useFileOperations = ({
    tasks,
    categories,
    events,
    replaceData,
    appName, setAppName,
    appIcon, setAppIcon,
    autoSaveEnabled, setAutoSaveEnabled,
    autoUpdateEnabled,
    currentFileHandle, setCurrentFileHandle,
    saveFile, saveFileAs, readFile, pickFile, reloadFile, restoreLastHandle,
    openDialog, closeDialog,
    isDialogOpen
}: UseFileOperationsProps) => {

    const lastModifiedRef = useRef<number>(0);
    // ファイルの読み書きは1件ずつ行う。並行すると、遅れて終わった古い保存が新しい内容を上書きするため
    const [enqueueFileJob] = useState(createSerialQueue);
    // 終わっていない保存の数
    const savingCountRef = useRef(0);
    // 手元に、ファイルへ保存していない変更があるか。変更は必ず tryAutoSave を通るので、そこで記録する
    const hasUnsavedChangesRef = useRef(false);
    // 変更の通し番号。保存中に次の変更が来たとき、古い保存の成功で「保存済み」にしないため
    const changeSeqRef = useRef(0);
    // 最後に自動リロードの確認を出した版（同じ版で何度も尋ねないため）
    const promptedModifiedRef = useRef(0);
    const isDialogOpenRef = useRef(isDialogOpen);
    isDialogOpenRef.current = isDialogOpen;

    // 保存が成功したら、その間に次の変更が来ていなければ「保存済み」にする
    const markSaved = (seq: number) => {
        if (changeSeqRef.current === seq) hasUnsavedChangesRef.current = false;
    };
    const [showAutoSaveSuccess, setShowAutoSaveSuccess] = useState(false);
    const [autoSaveError, setAutoSaveError] = useState<string | null>(null);
    const notifyAutoSaveError = (message: string) => {
        setAutoSaveError(message);
        setTimeout(() => setAutoSaveError(null), 5000);
    };

    const fileInputRef = useRef<HTMLInputElement>(null);

    // Drag & Drop State
    const [isDragFileOver, setIsDragFileOver] = useState(false);
    const dragCounter = useRef(0);

    // --- Helper: Get Export Data ---
    const getExportData = useCallback((overrides?: ExportOverrides) => {
        return buildExportData({ appName, appIcon, categories, tasks, events }, overrides);
    }, [appName, appIcon, categories, tasks, events]);

    // --- Process Imported Data ---
    const processImportedData = useCallback((data: any, fileHandle: any = null, silent: boolean = false) => {
        try {
            if (!data || typeof data !== 'object') {
                throw new Error("データ形式が無効です。");
            }

            const missingFields = [];
            if (!Array.isArray(data.categories)) missingFields.push("categories");
            if (!Array.isArray(data.tasks)) missingFields.push("tasks");

            if (missingFields.length > 0) {
                throw new Error(`必要なデータが含まれていません: ${missingFields.join(', ')}`);
            }

            const applyData = () => {
                try {
                    if (data.appName) setAppName(String(data.appName));
                    if (data.appIcon) setAppIcon(String(data.appIcon));
                    // events が無い古いファイルでは、今のイベントを残す
                    const today = toLocalDateStr(new Date());
                    const newCategories = normalizeCategories(data.categories);
                    replaceData({
                        categories: newCategories,
                        tasks: normalizeTasks(data.tasks, newCategories, today),
                        events: Array.isArray(data.events) ? normalizeEvents(data.events, today) : undefined
                    });

                    setCurrentFileHandle(fileHandle);
                    hasUnsavedChangesRef.current = false;
                    promptedModifiedRef.current = 0;

                    if (fileHandle) {
                        fileHandle.getFile().then((f: File) => {
                            lastModifiedRef.current = f.lastModified;
                        }).catch((e: any) => console.warn("Failed to update ref", e));
                    }

                    if (!silent) closeDialog();
                } catch (updateError) {
                    console.error("Update State Error:", updateError);
                    if (!silent) openDialog('alert', { title: 'エラー', message: 'データの反映中にエラーが発生しました。' });
                }
            };

            if (silent) {
                applyData();
            } else {
                openDialog('confirm', {
                    title: 'データのインポート',
                    message: `「${data.appName || 'バックアップデータ'}」を読み込みますか？\n\n・タスク数: ${data.tasks.length}件\n・カテゴリ数: ${data.categories.length}件\n\n※現在のデータは完全に上書きされます。`,
                    onConfirm: applyData
                });
            }
        } catch (err: any) {
            console.error("Import Validation Error:", err);
            if (!silent) {
                openDialog('alert', {
                    title: 'インポートエラー',
                    message: `データを読み込めませんでした。\n原因: ${err.message}`
                });
            }
        }
    }, [setAppName, setAppIcon, replaceData, setCurrentFileHandle, openDialog, closeDialog]);

    // --- Auto-Load Last File ---
    useEffect(() => {
        const init = async () => {
            try {
                const handle = await restoreLastHandle();
                if (handle) {
                    const opts: any = { mode: 'readwrite' };
                    if ((await (handle as any).queryPermission(opts)) === 'granted') {
                        try {
                            const file = await handle.getFile();
                            const data = await readFile(file);
                            processImportedData(data, handle, true);
                        } catch (e: any) {
                            console.error("Auto-load failed:", e);
                            openDialog('alert', { title: '自動読み込みエラー', message: `ファイルの読み込みに失敗しました。\n${e.message || '不明なエラー'}` });
                        }
                    }
                    // 権限が切れている（ブラウザを起動し直した）ときは何も尋ねず、
                    // localStorage のデータで始める。ファイルは「開く」から選び直す。
                }
            } catch (e: any) {
                console.error("Failed to restore handle:", e);
                openDialog('alert', { title: '復元エラー', message: `前回のファイルの復元に失敗しました。\n${e.message || '不明なエラー'}` });
            }
        };
        init();
    }, [restoreLastHandle, readFile, processImportedData, openDialog]);

    // --- Auto Update Polling ---
    useEffect(() => {
        if (!autoUpdateEnabled || !currentFileHandle) return;

        const checkFile = async () => {
            if (savingCountRef.current > 0) return;
            try {
                const file = await currentFileHandle.getFile();
                const action = decideAutoReload({
                    fileModified: file.lastModified,
                    lastModified: lastModifiedRef.current,
                    hasUnsavedChanges: hasUnsavedChangesRef.current,
                    promptedModified: promptedModifiedRef.current,
                    isDialogOpen: isDialogOpenRef.current,
                });
                if (action === 'reload') {
                    console.log("File change detected, reloading...");
                    const data = await readFile(file);
                    // 読んでいる間に操作が始まっていたら、差し替えずに次の確認に任せる
                    if (isDialogOpenRef.current || hasUnsavedChangesRef.current || savingCountRef.current > 0) return;
                    processImportedData(data, currentFileHandle, true); // silent reload
                } else if (action === 'confirm') {
                    // 手元に未保存の変更があるので、黙って上書きせずに尋ねる
                    promptedModifiedRef.current = file.lastModified;
                    openDialog('confirm', {
                        title: '外部でファイルが変更されました',
                        message: '開いているファイルが、ほかの場所で変更されました。\n\n読み込み直すと、手元の未保存の変更は失われます。読み込み直しますか？\n\n※キャンセルすると、手元の内容のまま作業を続けられます。上書き保存するときに、競合の確認が出ます。',
                        onConfirm: async () => {
                            try {
                                const latest = await currentFileHandle.getFile();
                                const data = await readFile(latest);
                                processImportedData(data, currentFileHandle, true);
                                closeDialog();
                            } catch (err: any) {
                                openDialog('alert', { title: 'リロードエラー', message: `ファイルの読み込みに失敗しました。\n${err.message || '不明なエラー'}` });
                            }
                        }
                    });
                }
            } catch (e) {
                console.warn("Auto update check failed:", e);
            }
        };

        const interval = setInterval(checkFile, 1000);
        return () => clearInterval(interval);
    }, [autoUpdateEnabled, currentFileHandle, readFile, processImportedData, openDialog, closeDialog]);

    // 外部の変更がないことを確かめて保存し、保存後の更新日時を覚える
    const saveAndTrack = useCallback(async (data: any) => {
        await saveFile(data, { checkCollision: true, lastModified: lastModifiedRef.current });
        try {
            const file = await currentFileHandle.getFile();
            lastModifiedRef.current = file.lastModified;
        } catch (e) {
            console.warn("Failed to update lastModifiedRef after save", e);
        }
    }, [saveFile, currentFileHandle]);

    // --- Try Auto Save ---
    const tryAutoSave = useCallback(async (overrides?: ExportOverrides) => {
        hasUnsavedChangesRef.current = true;
        const seq = ++changeSeqRef.current;
        if (!autoSaveEnabled || !currentFileHandle) return;

        try {
            savingCountRef.current += 1;
            // 書き込む内容は、順番を待つ前（変更した時点）に決める
            const data = getExportData(overrides);
            await enqueueFileJob(() => saveAndTrack(data));
            console.log("Auto-saved successfully.");
            markSaved(seq);

            setShowAutoSaveSuccess(true);
            setTimeout(() => setShowAutoSaveSuccess(false), 2000);
        } catch (e: any) {
            console.error("Auto-save failed:", e);
            if (e.name === 'FileCollisionError') {
                setAutoSaveEnabled(false);
                notifyAutoSaveError('自動保存停止（競合）');
            } else {
                notifyAutoSaveError('自動保存に失敗しました');
            }
        } finally {
            savingCountRef.current -= 1;
        }
    }, [autoSaveEnabled, currentFileHandle, getExportData, enqueueFileJob, saveAndTrack, setAutoSaveEnabled]);

    // --- Export / Save ---
    const handleExport = useCallback(() => {
        try {
            const data = getExportData();
            const now = new Date();
            const y = now.getFullYear();
            const m = String(now.getMonth() + 1).padStart(2, '0');
            const d = String(now.getDate()).padStart(2, '0');
            const h = String(now.getHours()).padStart(2, '0');
            const min = String(now.getMinutes()).padStart(2, '0');
            const s = String(now.getSeconds()).padStart(2, '0');
            const timestamp = `${y}-${m}-${d}_${h}-${min}-${s}`;

            const safeAppName = appName ? appName.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '_') : 'backup';
            const filename = `${safeAppName}_${timestamp}.json`;

            saveFileAs(data, filename);

        } catch (error: any) {
            console.error("Export Error:", error);
            openDialog('alert', {
                title: 'エクスポートエラー',
                message: `データの保存中にエラーが発生しました。\n${error.message || '不明なエラー'}`
            });
        }
    }, [getExportData, appName, saveFileAs, openDialog]);

    const handleQuickSave = useCallback(async () => {
        if (!currentFileHandle) {
            handleExport();
            return;
        }

        try {
            savingCountRef.current += 1;
            const seq = changeSeqRef.current;
            const data = getExportData();
            await enqueueFileJob(() => saveAndTrack(data));
            markSaved(seq);

            console.log("File saved successfully.");
            setShowAutoSaveSuccess(true);
            setTimeout(() => setShowAutoSaveSuccess(false), 2000);

        } catch (error: any) {
            console.error("Quick Save Error:", error);

            if (error.name === 'FileCollisionError') {
                openDialog('confirm', {
                    title: '競合が発生しました',
                    message: 'ファイルが外部で変更されています。\n強制的に上書きしますか？',
                    onConfirm: async () => {
                        try {
                            const seq = changeSeqRef.current;
                            const data = getExportData();
                            await enqueueFileJob(() => saveFile(data, { checkCollision: false }));
                            markSaved(seq);
                            if (currentFileHandle) {
                                const file = await currentFileHandle.getFile();
                                lastModifiedRef.current = file.lastModified;
                            }
                            closeDialog();
                            setShowAutoSaveSuccess(true);
                            setTimeout(() => setShowAutoSaveSuccess(false), 2000);
                        } catch (err: any) {
                            openDialog('alert', {
                                title: '保存エラー',
                                message: `強制保存に失敗しました。\n${err.message}`
                            });
                        }
                    }
                });
                return;
            }

            let message = `ファイルの保存中にエラーが発生しました。\n${error.message || '不明なエラー'}`;
            let isSecurityError = false;

            if (error.name === 'NotAllowedError' || error.message.includes('Not allowed to request permissions') || error.name === 'SecurityError') {
                message = "この環境（プレビュー画面等）では、ブラウザのセキュリティ制限によりファイルへの直接書き込みが許可されていません。";
                isSecurityError = true;
            } else if (error.name === 'NotFoundError') {
                message = "保存先のファイルが見つかりません。移動または削除された可能性があります。";
                setCurrentFileHandle(null);
            }

            if (isSecurityError) {
                openDialog('confirm', {
                    title: '上書き保存できません',
                    message: `${message}\n\n代わりにファイルをダウンロード（名前を付けて保存）しますか？`,
                    onConfirm: () => {
                        handleExport();
                        closeDialog();
                    }
                });
            } else {
                openDialog('alert', {
                    title: '保存エラー',
                    message: message
                });
            }
        } finally {
            savingCountRef.current -= 1;
        }
    }, [currentFileHandle, handleExport, getExportData, saveFile, enqueueFileJob, saveAndTrack, openDialog, setCurrentFileHandle, closeDialog]);

    // --- Reload ---
    const reloadCurrentFile = useCallback(async () => {
        try {
            const data = await enqueueFileJob(reloadFile);
            processImportedData(data, currentFileHandle, true);
            closeDialog();
        } catch (error: any) {
            console.error("Reload Error:", error);
            let message = `ファイルの読み込み中にエラーが発生しました。\n${error.message || '不明なエラー'}`;

            if (error.name === 'NotFoundError') {
                message = "参照先のファイルが見つかりません。移動または削除された可能性があります。";
                setCurrentFileHandle(null);
            }

            openDialog('alert', {
                title: 'リロードエラー',
                message: message
            });
        }
    }, [currentFileHandle, enqueueFileJob, reloadFile, processImportedData, openDialog, closeDialog, setCurrentFileHandle]);

    const handleReload = useCallback(() => {
        if (!currentFileHandle) return;

        if (hasUnsavedChangesRef.current) {
            openDialog('confirm', {
                title: '未保存の変更があります',
                message: '読み込み直すと、手元の未保存の変更は失われます。読み込み直しますか？',
                onConfirm: reloadCurrentFile
            });
            return;
        }
        reloadCurrentFile();
    }, [currentFileHandle, openDialog, reloadCurrentFile]);

    // --- Import Handlers ---
    const importDataFromFile = useCallback((file: File, fileHandle: any = null) => {
        if (file.type && file.type !== 'application/json' && !file.name.endsWith('.json')) {
            openDialog('alert', { title: 'エラー', message: 'JSONファイルを選択してください。' });
            return;
        }

        readFile(file)
            .then(data => processImportedData(data, fileHandle))
            .catch(() => {
                openDialog('alert', { title: '読み込みエラー', message: 'ファイルの読み込みを開始できませんでした。' });
            });
    }, [readFile, processImportedData, openDialog]);

    const handleImportClick = useCallback(async () => {
        try {
            const { file, handle } = await pickFile();
            importDataFromFile(file, handle);
        } catch (err: any) {
            if (err.name === 'AbortError') {
                return;
            }
            console.warn("File Picker API failed (likely security restriction), falling back to input:", err);

            if (fileInputRef.current) {
                fileInputRef.current.value = '';
                fileInputRef.current.click();
            }
        }
    }, [pickFile, importDataFromFile]);

    const handleImportFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            importDataFromFile(file, null);
        }
    }, [importDataFromFile]);

    // --- Drag & Drop ---
    const handleGlobalDragEnter = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        if (e.dataTransfer.types.includes('Files')) {
            dragCounter.current += 1;
            setIsDragFileOver(true);
        }
    }, []);

    const handleGlobalDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        if (e.dataTransfer.types.includes('Files')) {
            dragCounter.current -= 1;
            if (dragCounter.current === 0) {
                setIsDragFileOver(false);
            }
        }
    }, []);

    const handleGlobalDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        if (e.dataTransfer.types.includes('Files')) {
            e.dataTransfer.dropEffect = 'copy';
        }
    }, []);

    const handleGlobalDrop = useCallback(async (e: React.DragEvent) => {
        e.preventDefault();

        if (isDragFileOver) {
            dragCounter.current = 0;
            setIsDragFileOver(false);

            const items = e.dataTransfer.items;
            if (items && items.length > 0) {
                const item = items[0];
                if (item.kind === 'file') {
                    if ('getAsFileSystemHandle' in item) {
                        try {
                            const handle = await (item as any).getAsFileSystemHandle();
                            if (handle.kind === 'file') {
                                const file = await handle.getFile();
                                importDataFromFile(file, handle);
                                return;
                            }
                        } catch (err) {
                            console.warn("Failed to get file handle from drop:", err);
                        }
                    }
                }
            }

            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                const file = e.dataTransfer.files[0];
                importDataFromFile(file, null);
            }
        }
    }, [isDragFileOver, importDataFromFile]);

    return {
        tryAutoSave,
        handleExport,
        handleImportClick,
        handleImportFileChange,
        handleQuickSave,
        handleReload,
        handleGlobalDragEnter,
        handleGlobalDragOver,
        handleGlobalDragLeave,
        handleGlobalDrop,
        isDragFileOver,
        showAutoSaveSuccess,
        autoSaveError,
        fileInputRef
    };
};
