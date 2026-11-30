import React from 'react';
import { ViewMode, GroupByMode, Task, DialogType, DialogOptions } from '../../types';
import { APP_ICONS } from '../../utils/icons';
import { Button } from '../UI/Button';
import { parseLocalDate } from '../../utils/dateUtils';

interface HeaderProps {
    appName: string;
    appIcon: string;
    currentFileName?: string;

    showAutoSaveSuccess: boolean;
    autoSaveError: string | null;

    onOpenSettings: () => void;
    onQuickSave: () => void;
    onReload: () => void;
    onExport: () => void;
    onImportClick: () => void;
    fileInputRef: React.RefObject<HTMLInputElement>;
    onImportFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;

    onNavigateDate: (direction: 'prev' | 'next') => void;
    periodLabel: string;

    viewMode: ViewMode;
    setViewMode: (mode: ViewMode) => void;
    isCompactMode: boolean;
    setIsCompactMode: (isCompact: boolean) => void;
    groupBy: GroupByMode;
    setGroupBy: (mode: GroupByMode) => void;

    onCreateTask: () => void;
    onCreateEvent: () => void;

    openDialog: (type: DialogType, options?: DialogOptions) => void;
    closeDialog: () => void;
    tasks: Task[];
    setCurrentDate: (d: Date) => void;
}

export const Header: React.FC<HeaderProps> = ({
    appName,
    appIcon,
    currentFileName,
    showAutoSaveSuccess,
    autoSaveError,
    onOpenSettings,
    onQuickSave,
    onReload,
    onExport,
    onImportClick,
    fileInputRef,
    onImportFileChange,
    onNavigateDate,
    periodLabel,
    viewMode,
    setViewMode,
    isCompactMode,
    setIsCompactMode,
    groupBy,
    setGroupBy,
    onCreateTask,
    onCreateEvent,
    openDialog,
    closeDialog,
    tasks,
    setCurrentDate
}) => {
    return (
        <header className="flex-none px-4 py-2 bg-white border-b border-slate-200 shadow-sm z-30 relative">
            <div className="flex items-center justify-between gap-2">

                {/* Left: App Logo & Title */}
                {/* ボード名が長いときは、右側を詰めてボード名の欄を広げる（右側の最小幅まで）。短いときは左右が等分になり、中央の操作は中央に来る */}
                <div className="flex flex-1 items-center gap-2">
                    <div className="p-2 bg-blue-600 rounded-lg shadow-lg shadow-blue-200 text-white flex-shrink-0">
                        {APP_ICONS[appIcon] || APP_ICONS['kanban']}
                    </div>
                    {/* 最大幅は 1280px の配置で、中央・右側の操作がはみ出さない大きさ（全角11文字程度） */}
                    {/* 保存先があるときは、ボード名が短くても以前と同じ幅（5.375rem）は取る */}
                    <div className={`max-w-[10.75rem] ${currentFileName ? 'min-w-[5.375rem]' : ''}`}>
                        <h1 className="text-xl font-bold text-slate-800 tracking-tight truncate" title={appName}>{appName}</h1>
                        {/* 保存先の行は、欄の幅に合わせて切る（長いファイル名で欄を広げない） */}
                        {currentFileName && (
                            <p className="w-0 min-w-full text-xs text-slate-500 truncate" title={`保存先: ${currentFileName}`}>
                                保存先: {currentFileName}
                            </p>
                        )}
                    </div>

                    {/* Setting / Export / Import Controls */}
                    <div className="flex items-center gap-0.5 flex-shrink-0 relative">

                        {/* Auto Save Notification - Absolute Positioned */}
                        {showAutoSaveSuccess && (
                            <>
                                <style>{`
                  @keyframes fadeInOut {
                    0% { opacity: 0; transform: translateY(2px) translateX(0px); }
                    15% { opacity: 1; transform: translateY(0) translateX(0); }
                    85% { opacity: 1; transform: translateY(0) translateX(0); }
                    100% { opacity: 0; transform: translateY(-2px) translateX(0); }
                  }
                `}</style>
                                <div
                                    className="absolute right-full mr-2 px-1.5 py-0.5 bg-green-100 text-green-700 text-[10px] font-medium rounded-full flex items-center gap-1 pointer-events-none whitespace-nowrap shadow-sm border border-green-200"
                                    style={{ animation: 'fadeInOut 2s ease-in-out forwards' }}
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-2.5 w-2.5" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                    </svg>
                                    <span>保存完了</span>
                                </div>
                            </>
                        )}

                        {/* Auto Save Error Notification */}
                        {autoSaveError && (
                            <>
                                <style>{`
                  @keyframes fadeInOut {
                    0% { opacity: 0; transform: translateY(2px) translateX(0px); }
                    15% { opacity: 1; transform: translateY(0) translateX(0); }
                    85% { opacity: 1; transform: translateY(0) translateX(0); }
                    100% { opacity: 0; transform: translateY(-2px) translateX(0); }
                  }
                `}</style>
                                <div
                                    className="absolute right-full mr-2 px-1.5 py-0.5 bg-red-100 text-red-700 text-[10px] font-medium rounded-full flex items-center gap-1 pointer-events-none whitespace-nowrap shadow-sm border border-red-200"
                                    style={{ animation: 'fadeInOut 5s ease-in-out forwards' }}
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-2.5 w-2.5" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                                    </svg>
                                    <span>{autoSaveError}</span>
                                </div>
                            </>
                        )}
                        <button
                            onClick={onOpenSettings}
                            className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
                            title="設定"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                        </button>
                        <div className="h-5 w-px bg-slate-200 mx-0.5"></div>

                        {/* Save (Overwrite) Button */}
                        {/* Always show, acts as Save As if no handle */}
                        <button
                            onClick={onQuickSave}
                            className={`p-1 rounded-full transition-colors ${currentFileName
                                ? 'text-blue-500 hover:text-blue-700 hover:bg-blue-50'
                                : 'text-slate-400 hover:text-blue-600 hover:bg-slate-100'
                                }`}
                            title={currentFileName ? "上書き保存" : "保存 (名前を付けて保存)"}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                            </svg>
                        </button>

                        <button
                            onClick={onReload}
                            disabled={!currentFileName}
                            className={`p-1 rounded-full transition-colors ${currentFileName
                                ? 'text-slate-400 hover:text-green-600 hover:bg-slate-100'
                                : 'text-slate-300 cursor-not-allowed'
                                }`}
                            title={currentFileName ? "最新の状態に更新 (リロード)" : "リロード (ファイル未保存)"}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                        </button>
                        <div className="h-5 w-px bg-slate-200 mx-0.5"></div>

                        <button
                            onClick={onExport}
                            className="p-1 text-slate-400 hover:text-blue-600 hover:bg-slate-100 rounded-full transition-colors"
                            title="データをエクスポート (別名保存)"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                            </svg>
                        </button>

                        <button
                            onClick={onImportClick}
                            className="p-1 text-slate-400 hover:text-green-600 hover:bg-slate-100 rounded-full transition-colors"
                            title="データをインポート (読込)"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                        </button>
                        <input
                            type="file"
                            hidden
                            ref={fileInputRef}
                            onChange={onImportFileChange}
                            accept=".json"
                        />
                    </div>
                </div>

                {/* Center: Date Navigation & View Controls (余白があれば中央、なければ左右に詰める) */}
                <div className="flex flex-none items-center justify-center gap-2 bg-white/50 p-1 rounded-xl whitespace-nowrap">

                    {/* Date Navigation */}
                    <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                        <button
                            onClick={() => onNavigateDate('prev')}
                            className="p-2 hover:bg-white rounded-md transition-colors text-slate-600"
                            title="前へ"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                            </svg>
                        </button>

                        <button
                            onClick={() => {
                                openDialog('calendar', {
                                    tasks,
                                    onConfirm: (d) => { if (d) setCurrentDate(parseLocalDate(d)); closeDialog(); }
                                });
                            }}
                            className="w-40 h-10 text-xs bg-white rounded-md shadow-sm font-bold text-slate-700 hover:text-blue-600 transition-colors text-center"
                        >
                            {periodLabel}
                        </button>

                        <button
                            onClick={() => onNavigateDate('next')}
                            className="p-2 hover:bg-white rounded-md transition-colors text-slate-600"
                            title="次へ"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                        </button>
                    </div>

                    {/* View Mode Switching */}
                    <div className="flex bg-slate-100 p-1 rounded-lg items-center">
                        <div className="flex">
                            <button
                                onClick={() => !isCompactMode && setViewMode('1month')}
                                className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-all ${viewMode === '1month' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'} ${isCompactMode ? 'opacity-50 cursor-not-allowed' : ''}`}
                            >
                                1ヶ月
                            </button>
                            <button
                                onClick={() => !isCompactMode && setViewMode('3months')}
                                className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-all ${viewMode === '3months' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'} ${isCompactMode ? 'opacity-50 cursor-not-allowed' : ''}`}
                            >
                                3ヶ月
                            </button>
                            <button
                                onClick={() => setViewMode('6months')}
                                className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-all ${viewMode === '6months' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                6ヶ月
                            </button>
                            <button
                                onClick={() => setViewMode('12months')}
                                className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-all ${viewMode === '12months' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                12ヶ月
                            </button>
                        </div>

                        {/* Compact Mode Toggle */}
                        <div className="h-4 w-px bg-slate-200 mx-1"></div>
                        <button
                            onClick={() => {
                                const newMode = !isCompactMode;
                                setIsCompactMode(newMode);
                                if (newMode && viewMode !== '12months') setViewMode('6months');
                            }}
                            className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center gap-1 ${isCompactMode ? 'bg-blue-100 text-blue-700 ring-1 ring-blue-200' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'}`}
                            title="圧縮表示（縮小モード）"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                {isCompactMode ? (
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                                ) : (
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                                )}
                            </svg>
                            <span>縮小</span>
                        </button>
                    </div>

                    {/* Group By Switching */}
                    <div className="flex bg-slate-100 p-1 rounded-lg">
                        <button
                            onClick={() => setGroupBy('category')}
                            className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-all ${groupBy === 'category' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            カテゴリ
                        </button>
                        <button
                            onClick={() => setGroupBy('assignee')}
                            className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-all ${groupBy === 'assignee' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            担当者
                        </button>
                    </div>
                </div>

                {/* Right: Actions */}
                <div className="flex flex-1 items-center justify-end gap-2 whitespace-nowrap">
                    <Button variant="primary" className="!px-3 text-sm" onClick={onCreateTask}>
                        + タスク追加
                    </Button>
                    <Button variant="secondary" className="!px-3 text-sm" onClick={onCreateEvent} title="期間イベントを追加">
                        + イベント追加
                    </Button>
                </div>
            </div>
        </header >
    );
};
