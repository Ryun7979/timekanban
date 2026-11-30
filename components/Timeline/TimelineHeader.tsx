import React, { useEffect, useRef, useState } from 'react';
import { Category, GroupByMode, Task } from '../../types';
import { getTaskDisplayName } from '../../utils/taskUtils';
import { COLORS_LIST, getColorDef } from '../../utils/colors';

interface CategoryColorPickerProps {
    color?: string;
    onSelect: (color: string) => void;
}

// カテゴリの色の丸。クリックで色の一覧を開き、外側のクリックか Esc で閉じる
const CategoryColorPicker: React.FC<CategoryColorPickerProps> = ({ color, onSelect }) => {
    const [isOpen, setIsOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const current = getColorDef(color).value;

    useEffect(() => {
        if (!isOpen) return;
        const handleMouseDown = (e: MouseEvent) => {
            if (!rootRef.current?.contains(e.target as Node)) setIsOpen(false);
        };
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setIsOpen(false);
        };
        document.addEventListener('mousedown', handleMouseDown);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleMouseDown);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen]);

    return (
        <div ref={rootRef} className="flex-shrink-0 flex items-center">
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className={`w-4 h-4 rounded-full ${current} transition-transform hover:scale-110`}
                title="カテゴリの色を変更"
                aria-expanded={isOpen}
            />
            {isOpen && (
                <div className="absolute left-1 top-full mt-1 z-10 flex gap-1.5 p-2 bg-white rounded-lg shadow-lg border border-slate-200">
                    {COLORS_LIST.map((c) => (
                        <button
                            key={c.value}
                            type="button"
                            onClick={() => {
                                setIsOpen(false);
                                // 同じ色なら、Undo の履歴を増やさない
                                if (c.value !== color) onSelect(c.value);
                            }}
                            className={`w-5 h-5 rounded-full ${c.value} transition-transform hover:scale-110 ${current === c.value ? 'ring-2 ring-offset-1 ring-slate-400' : ''}`}
                            title={c.name}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

interface CategoryNameInputProps {
    name: string;
    isCompactMode: boolean;
    onCommit: (name: string) => void;
}

// カテゴリ名の入力欄。打つたびに反映すると、1文字ごとに Undo の履歴と自動保存が走るため、
// 入力中は手元に持ち、欄を離れたとき（Enter）に1回だけ反映する。Esc で取り消す
const CategoryNameInput: React.FC<CategoryNameInputProps> = ({ name, isCompactMode, onCommit }) => {
    const [draft, setDraft] = useState(name);
    const [editing, setEditing] = useState(false);
    const cancelRef = useRef(false);

    const commit = () => {
        setEditing(false);
        if (cancelRef.current) {
            cancelRef.current = false;
            return;
        }
        // 空にしたときは元の名前に戻す
        const next = draft.trim();
        if (next && next !== name) onCommit(next);
    };

    return (
        <input
            type="text"
            // 編集中でなければ、Undo などによる外からの変更をそのまま映す
            value={editing ? draft : name}
            onFocus={() => {
                setDraft(name);
                setEditing(true);
            }}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
                // 日本語変換の確定・取り消しのキーでは反応しない（229 は変換中のキー入力）
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                if (e.key === 'Enter') e.currentTarget.blur();
                if (e.key === 'Escape') {
                    cancelRef.current = true;
                    e.currentTarget.blur();
                }
            }}
            className={`flex-1 min-w-0 bg-transparent font-semibold text-slate-700 text-center focus:bg-white focus:ring-2 focus:ring-blue-500 rounded px-2 py-1 outline-none ${isCompactMode ? 'text-xs' : 'text-sm'}`}
        />
    );
};

interface TimelineHeaderProps {
    monthsData: { year: number; month: number; days: number[] }[];
    isCompactMode: boolean;
    maxLanes: number;
    columns: Category[];
    groupBy: GroupByMode;
    tasks: Task[];
    onCategoryUpdate: (id: string, name: string) => void;
    onCategoryColorChange: (id: string, color: string) => void;
    onCategoryDelete: (id: string) => void;
    onCategoryAdd: () => void;
}

export const TimelineHeader: React.FC<TimelineHeaderProps> = ({
    monthsData,
    isCompactMode,
    maxLanes,
    columns,
    groupBy,
    tasks,
    onCategoryUpdate,
    onCategoryColorChange,
    onCategoryDelete,
    onCategoryAdd
}) => {
    return (
        <div className="flex border-b border-slate-200 bg-slate-50 sticky top-0 z-[4900] shadow-sm min-w-max">
            {/* Sticky Month Column */}
            <div className="w-24 flex-shrink-0 p-2 border-r border-slate-200 flex flex-col items-center justify-center text-slate-700 bg-slate-50 sticky left-0 z-[5000] shadow-[1px_0_0_0_rgba(226,232,240,1)]">
                    <div className="flex flex-col items-center justify-center w-full">
                        <div className="text-sm font-bold text-slate-700 flex items-center justify-center whitespace-nowrap">
                            <span>{monthsData[0].month + 1}</span>
                            <span className="mx-0.5">-</span>
                            <span>{monthsData[monthsData.length - 1].month + 1}</span>
                            <span className="text-xs ml-0.5 font-medium">月</span>
                        </div>
                        <div className="text-[10px] text-slate-500 font-medium mt-0.5 whitespace-nowrap">
                            {monthsData[0].year === monthsData[monthsData.length - 1].year
                                ? monthsData[0].year
                                : `${monthsData[0].year}-${monthsData[monthsData.length - 1].year}`}
                        </div>
                    </div>
            </div>

            {/* Sticky Event Column Header */}
            <div
                className="flex-shrink-0 p-2 border-r border-slate-200 flex items-center justify-center text-slate-700 bg-slate-50 font-semibold text-sm transition-all duration-300 sticky left-24 z-[5000] shadow-[1px_0_0_0_rgba(226,232,240,1)]"
                style={{ width: Math.max(96, (maxLanes * 36) + 16) + 'px' }}
            >
                {!isCompactMode && "イベント"}
            </div>

            {columns.map((col) => {
                // Count ONLY incomplete tasks for this column
                const taskCount = tasks.filter(t => {
                    const totalSubtasks = t.subtasks?.length || 0;
                    const completedSubtasks = (t.subtasks || []).filter(s => s.completed).length;

                    const isSubtaskCompleted = totalSubtasks > 0 && completedSubtasks === totalSubtasks;
                    const isManualCompleted = totalSubtasks === 0 && (t.isCompleted || false);
                    const isAllCompleted = isSubtaskCompleted || isManualCompleted;
                    if (isAllCompleted || t.isDone) return false;

                    if (groupBy === 'category') {
                        return t.categoryId === col.id;
                    } else {
                        // Assignee mode (using Display Name)
                        const displayName = getTaskDisplayName(t) || '';
                        if (col.id === '__unassigned__') return displayName === '';
                        return displayName === col.id;
                    }
                }).length;

                return (
                    <div key={col.id} className={`flex-1 ${isCompactMode ? 'min-w-[40px] p-0' : 'min-w-[200px] p-2'} border-r border-slate-200 last:border-r-0 relative group flex items-center justify-center gap-2 bg-slate-50`}>
                        {groupBy === 'category' ? (
                            <>
                                {isCompactMode ? (
                                    <div className={`absolute left-0 right-0 top-0 h-1 ${getColorDef(col.color).value}`} />
                                ) : (
                                    <CategoryColorPicker color={col.color} onSelect={(color) => onCategoryColorChange(col.id, color)} />
                                )}
                                <CategoryNameInput
                                    name={col.name}
                                    isCompactMode={isCompactMode}
                                    onCommit={(name) => onCategoryUpdate(col.id, name)}
                                />
                                <button
                                    onClick={() => onCategoryDelete(col.id)}
                                    className="absolute top-1 right-1"
                                    title="カテゴリを削除"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </>
                        ) : (
                            // Assignee Header (Read-only)
                            <div className="flex-1 text-center font-semibold text-slate-700 text-sm flex items-center justify-center gap-2">
                                {col.id === '__unassigned__' ? (
                                    <span className="text-slate-400 italic flex items-center gap-1">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                        </svg>
                                        担当者未設定
                                    </span>
                                ) : (
                                    <span className="flex items-center gap-1">
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-slate-400" viewBox="0 0 20 20" fill="currentColor">
                                            <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                                        </svg>
                                        {col.name}
                                    </span>
                                )}
                            </div>
                        )}

                        <span className={`flex-shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full ${taskCount > 0 ? 'bg-blue-100 text-blue-600' : 'bg-slate-200/70 text-slate-500'}`} title="未完了タスク数">
                            {taskCount}
                        </span>
                    </div>
                );
            })}

            {/* Add Category Button */}
            {groupBy === 'category' && (
                <div className="w-10 flex-shrink-0 border-r border-slate-200 flex items-center justify-center bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer" onClick={onCategoryAdd} title="カテゴリを追加">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                </div>
            )}

            {columns.length === 0 && groupBy !== 'category' && (
                <div className="flex-1 p-4 text-center text-slate-400 text-sm italic">
                    タスクがありません。
                </div>
            )}
        </div>
    );
};
