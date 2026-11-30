import React, { useState, useMemo, useEffect, useSyncExternalStore } from 'react';
import { ViewMode, GroupByMode } from './types';
import { getTaskDisplayName } from './utils/taskUtils';
import { TimelineGrid } from './components/Timeline/TimelineGrid';
import { CalendarPicker } from './components/UI/CalendarPicker';
import { useKanbanData } from './hooks/useKanbanData';
import { useFitScale } from './hooks/useFitScale';
import { useFileSystem } from './hooks/useFileSystem';
import { useCalendarSync } from './hooks/useCalendarSync';
import { useDialog } from './hooks/useDialog';
import { useFileOperations } from './hooks/useFileOperations';
import { useTaskOperations } from './hooks/useTaskOperations';
import { GlobalDialogs } from './components/UI/GlobalDialogs';
import { Header } from './components/Layout/Header';
import { RemainingTaskList } from './components/Timeline/RemainingTaskList';
import { toLocalDateStr, parseLocalDate, addMonths } from './utils/dateUtils';
import { getViewRange, formatViewRange } from './utils/viewRange';
import { writeStorage, hasStorageWriteError, subscribeStorageWriteError } from './utils/storage';
import { parseViewSettings, VIEW_SETTINGS_KEY, ViewSettings } from './utils/viewSettings';

// 直し方が、設定画面の「手順」に載っている同期のエラー
const HELP_ERROR_CODES = ['auth', 'network'];

const App: React.FC = () => {
  useFitScale();

  // --- Data & State ---
  const {
    tasks,
    categories,
    events,
    appName, setAppName,
    appIcon, setAppIcon,
    updateData, replaceData, undo, redo
  } = useKanbanData();

  const calendarSync = useCalendarSync({ board: appName, tasks, categories, events });

  const fileSystem = useFileSystem();
  const { currentFileHandle, setCurrentFileHandle } = fileSystem;

  // View State
  const [currentDate, setCurrentDate] = useState(new Date());
  const [initialView] = useState(() => {
    try {
      return parseViewSettings(localStorage.getItem(VIEW_SETTINGS_KEY));
    } catch {
      return parseViewSettings(null);
    }
  });
  const [viewMode, setViewMode] = useState<ViewMode>(initialView.viewMode);
  const [groupBy, setGroupBy] = useState<GroupByMode>(initialView.groupBy);
  const [isCompactMode, setIsCompactMode] = useState(initialView.isCompactMode);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(() => {
    try {
      const item = localStorage.getItem('autoSaveEnabled');
      return item ? JSON.parse(item) : false;
    } catch {
      return false;
    }
  });
  const [autoUpdateEnabled, setAutoUpdateEnabled] = useState(() => {
    try {
      const item = localStorage.getItem('autoUpdateEnabled');
      return item ? JSON.parse(item) : false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    writeStorage('autoSaveEnabled', JSON.stringify(autoSaveEnabled));
  }, [autoSaveEnabled]);

  useEffect(() => {
    writeStorage('autoUpdateEnabled', JSON.stringify(autoUpdateEnabled));
  }, [autoUpdateEnabled]);

  useEffect(() => {
    const settings: ViewSettings = { viewMode, groupBy, isCompactMode };
    writeStorage(VIEW_SETTINGS_KEY, JSON.stringify(settings));
  }, [viewMode, groupBy, isCompactMode]);

  const storageWriteError = useSyncExternalStore(subscribeStorageWriteError, hasStorageWriteError);

  // Hooks
  const { dialogOpen, dialogType, dialogProps, openDialog, closeDialog } = useDialog();

  const fileOps = useFileOperations({
    tasks,
    categories,
    events,
    replaceData,
    appName, setAppName,
    appIcon, setAppIcon,
    autoSaveEnabled, setAutoSaveEnabled,
    autoUpdateEnabled,
    ...fileSystem,
    openDialog, closeDialog,
    isDialogOpen: dialogOpen
  });

  const taskOps = useTaskOperations({
    tasks, categories, events, appName, appIcon,
    replaceData, setAppName, setAppIcon, setCurrentFileHandle,
    setCurrentDate, setViewMode, setGroupBy, setIsCompactMode, setAutoSaveEnabled, setAutoUpdateEnabled,
    updateData, tryAutoSave: fileOps.tryAutoSave,
    groupBy, currentDate,
    openDialog, closeDialog,
    currentFileName: currentFileHandle?.name
  });

  // --- Keyboard Shortcuts (Undo/Redo) ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // ダイアログの裏のデータは変えない
      if (dialogOpen) return;

      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (e.shiftKey) {
          e.preventDefault();
          const newState = redo();
          if (newState) fileOps.tryAutoSave(newState);
        } else {
          e.preventDefault();
          const newState = undo();
          if (newState) fileOps.tryAutoSave(newState);
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        const newState = redo();
        if (newState) fileOps.tryAutoSave(newState);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo, fileOps, tasks, categories, events, autoSaveEnabled, dialogOpen]);

  // --- Helpers ---
  const navigateDate = (direction: 'prev' | 'next') => {
    const monthsToAdd = 1;
    const factor = direction === 'next' ? 1 : -1;
    setCurrentDate(addMonths(currentDate, monthsToAdd * factor));
  };

  // --- Computed Columns ---
  const timelineColumns = useMemo(() => {
    if (groupBy === 'category') {
      return categories;
    } else {
      const distinctAssignees = Array.from(new Set(tasks.map(t => getTaskDisplayName(t)).filter(Boolean))) as string[];
      distinctAssignees.sort();
      const assigneeColumns = distinctAssignees.map(a => ({ id: a, name: a }));
      return [{ id: '__unassigned__', name: '担当者未設定' }, ...assigneeColumns];
    }
  }, [groupBy, categories, tasks]);

  // --- Render ---
  return (
    <div
      className="flex flex-col h-full bg-slate-50 relative"
      onDragEnter={fileOps.handleGlobalDragEnter}
      onDragOver={fileOps.handleGlobalDragOver}
      onDragLeave={fileOps.handleGlobalDragLeave}
      onDrop={fileOps.handleGlobalDrop}
    >
      {/* File Import Overlay */}
      {fileOps.isDragFileOver && (
        <div className="fixed inset-0 z-50 bg-blue-500/80 backdrop-blur-sm flex flex-col items-center justify-center pointer-events-none border-4 border-white border-dashed m-4 rounded-xl transition-opacity animate-in fade-in">
          <div className="bg-white p-6 rounded-full shadow-lg mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
          </div>
          <h2 className="text-3xl font-bold text-white mb-2 drop-shadow-md">JSONファイルをドロップ</h2>
          <p className="text-blue-50 text-lg drop-shadow">現在のデータを上書きしてインポートします</p>
        </div>
      )}

      <Header
        appName={appName}
        appIcon={appIcon}
        currentFileName={currentFileHandle?.name}
        showAutoSaveSuccess={fileOps.showAutoSaveSuccess}
        autoSaveError={fileOps.autoSaveError}
        onOpenSettings={() => taskOps.openSettings()}
        onQuickSave={fileOps.handleQuickSave}
        onReload={fileOps.handleReload}
        onExport={fileOps.handleExport}
        onImportClick={fileOps.handleImportClick}
        fileInputRef={fileOps.fileInputRef}
        onImportFileChange={fileOps.handleImportFileChange}
        onNavigateDate={navigateDate}
        periodLabel={formatViewRange(getViewRange(currentDate, viewMode))}
        viewMode={viewMode}
        setViewMode={setViewMode}
        isCompactMode={isCompactMode}
        setIsCompactMode={setIsCompactMode}
        groupBy={groupBy}
        setGroupBy={setGroupBy}
        onCreateTask={() => taskOps.handleCreateTask(toLocalDateStr(new Date()), categories[0]?.id || '')}
        onCreateEvent={taskOps.handleCreateEvent}
        openDialog={openDialog}
        closeDialog={closeDialog}
        tasks={tasks}
        setCurrentDate={setCurrentDate}
      />

      {storageWriteError && (
        <div role="alert" className="flex-none px-4 py-1.5 bg-red-50 border-b border-red-200 text-sm text-red-700">
          ブラウザへの保存に失敗しました（容量の上限を超えた可能性があります）。ファイルへの保存は続けます。エクスポートでデータを残してください。
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        {/* isolate: 表の中の重なり順を、ファイルドロップの案内などより上に出さない */}
        <main className="flex-1 overflow-hidden relative isolate">
          <TimelineGrid
            tasks={tasks}
            columns={timelineColumns}
            currentDate={currentDate}
            viewMode={viewMode}
            groupBy={groupBy}
            events={events}
            onTaskClick={taskOps.handleEditTask}
            onEventClick={taskOps.handleEditEvent}
            onCellClick={taskOps.handleCreateTask}
            onTaskMove={taskOps.moveTask}
            onTaskComplete={(taskId) => {
              const task = tasks.find(t => t.id === taskId);
              if (task) taskOps.saveTask({ ...task, isDone: true });
            }}
            onEventDateUpdate={taskOps.handleUpdateEventDate}
            onCategoryAdd={taskOps.addCategory}
            onCategoryUpdate={taskOps.updateCategory}
            onCategoryColorChange={taskOps.updateCategoryColor}
            onCategoryDelete={taskOps.deleteCategory}
            isCompactMode={isCompactMode}
          />
        </main>

        {/* Right Sidebar (Calendar) */}
        <aside className="w-80 flex-shrink-0 bg-white border-l border-slate-200 flex flex-col z-20 shadow-[-4px_0_15px_-3px_rgb(0_0_0_/_0.05)]">
          <div className="flex-none px-4 py-3 border-b border-slate-100 font-bold text-slate-500 flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            カレンダー
          </div>
          <div className="overflow-y-auto px-6 py-2 custom-scrollbar">
            <CalendarPicker
              initialDate={currentDate}
              tasks={tasks}
              onSelect={(dateStr) => setCurrentDate(parseLocalDate(dateStr))}
            />
          </div>

          <div className="flex-1 overflow-hidden border-t border-slate-100 flex flex-col min-h-[170px]">
            <RemainingTaskList
              tasks={tasks}
              categories={categories}
              onDateSelect={(dateStr) => setCurrentDate(parseLocalDate(dateStr))}
            />
          </div>

          {calendarSync.status.message && (calendarSync.status.state === 'error' ? (
            <button
              type="button"
              onClick={() => taskOps.openSettings(HELP_ERROR_CODES.includes(calendarSync.status.code ?? ''))}
              className="flex-none px-4 py-2 border-t border-slate-100 text-xs text-left text-red-600 hover:bg-red-50 transition-colors flex items-center gap-2"
              title={`${calendarSync.status.message}（クリックで設定を開く）`}
            >
              <span className="flex-1 min-w-0 truncate">Googleカレンダー: {calendarSync.status.message}</span>
              <span className="flex-shrink-0 font-medium underline">設定を開く</span>
            </button>
          ) : (
            <div
              className="flex-none px-4 py-2 border-t border-slate-100 text-xs truncate text-slate-400"
              title={calendarSync.status.message}
            >
              Googleカレンダー: {calendarSync.status.message}
            </div>
          ))}

          {/* Settings in Sidebar */}
          <div className="flex-none px-4 py-3 border-t border-slate-100 bg-slate-50 flex gap-6">
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="sidebarAutoSave"
                checked={autoSaveEnabled}
                onChange={(e) => setAutoSaveEnabled(e.target.checked)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label htmlFor="sidebarAutoSave" className="text-sm font-medium text-blue-700 cursor-pointer select-none">
                自動保存
              </label>
            </div>
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="sidebarAutoUpdate"
                checked={autoUpdateEnabled}
                onChange={(e) => setAutoUpdateEnabled(e.target.checked)}
                className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 rounded"
              />
              <label htmlFor="sidebarAutoUpdate" className="text-sm font-medium text-green-700 cursor-pointer select-none">
                自動リロード
              </label>
            </div>
          </div>
        </aside>
      </div>

      <GlobalDialogs
        isOpen={dialogOpen}
        type={dialogType}
        props={dialogProps}
        onClose={closeDialog}
        categories={categories}
        currentDate={currentDate}
        calendarSync={calendarSync}
        saveTask={taskOps.saveTask}
        deleteTask={taskOps.deleteTask}
        saveEvent={taskOps.saveEvent}
        deleteEvent={taskOps.deleteEvent}
        duplicateEvent={taskOps.duplicateEvent}
      />
    </div>
  );
};

export default App;
