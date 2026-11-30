import React, { useCallback, useEffect, useState } from 'react';
import { DialogType, DialogOptions, Task, Category, CalendarEvent } from '../../types';
import { Dialog } from './Dialog';
import { TaskForm } from '../TaskForm';
import { EventForm } from '../EventForm';
import { Button } from './Button';
import { CalendarPicker } from './CalendarPicker';
import { PromptForm } from './PromptForm';
import { SettingsForm } from '../SettingsForm';
import { CalendarSyncHelp } from '../CalendarSyncHelp';
import { CalendarSync } from '../../hooks/useCalendarSync';
import { DEFAULT_APP_NAME, DEFAULT_APP_ICON } from '../../utils/constants';

interface GlobalDialogsProps {
    isOpen: boolean;
    type: DialogType;
    props: DialogOptions;
    onClose: () => void;
    categories: Category[];
    currentDate: Date;
    calendarSync: CalendarSync;
    saveTask: (task: Partial<Task>) => string | undefined;
    deleteTask: (taskId: string) => void;
    saveEvent: (event: Partial<CalendarEvent>) => void;
    deleteEvent: (eventId: string) => void;
    duplicateEvent: (event: Partial<CalendarEvent>) => void;
}

export const GlobalDialogs: React.FC<GlobalDialogsProps> = ({
    isOpen,
    type,
    props,
    onClose,
    categories,
    currentDate,
    calendarSync,
    saveTask,
    deleteTask,
    saveEvent,
    deleteEvent,
    duplicateEvent
}) => {
    const [helpOpen, setHelpOpen] = useState(false);
    const closeHelp = useCallback(() => setHelpOpen(false), []);
    const settingsOpen = isOpen && type === 'settings';

    // 手順は閉じた状態から始める。同期のエラーから開いたときだけ、開いて始める
    useEffect(() => {
        setHelpOpen(settingsOpen && !!props.showSyncHelp);
    }, [settingsOpen, props.showSyncHelp]);

    if (!isOpen) return null;

    const renderDialogContent = () => {
        switch (type) {
            case 'alert':
                return (
                    <div className="space-y-4">
                        <p className="text-slate-600 whitespace-pre-wrap">{props.message}</p>
                        <div className="flex justify-end">
                            <Button onClick={onClose}>OK</Button>
                        </div>
                    </div>
                );
            case 'confirm':
                return (
                    <div className="space-y-4">
                        <p className="whitespace-pre-wrap text-slate-600">{props.message}</p>
                        <div className="flex justify-end gap-3">
                            <Button variant="secondary" onClick={onClose}>キャンセル</Button>
                            <Button variant="danger" onClick={() => props.onConfirm?.()}>OK</Button>
                        </div>
                    </div>
                );
            case 'prompt':
                return (
                    <PromptForm
                        defaultValue={props.defaultText}
                        inputType={props.inputType}
                        onSubmit={(val) => props.onConfirm?.(val)}
                        onCancel={onClose}
                    />
                );
            case 'settings':
                return (
                    <SettingsForm
                        currentName={props.currentAppName || DEFAULT_APP_NAME}
                        currentIcon={props.currentAppIcon || DEFAULT_APP_ICON}
                        currentFileName={props.currentFileName}
                        calendarSync={calendarSync}
                        helpOpen={helpOpen}
                        onToggleHelp={() => setHelpOpen(open => !open)}
                        onSave={(name, icon) => props.onSettingsSave?.(name, icon)}
                        onReset={props.onResetData}
                        onCancel={onClose}
                    />
                );
            case 'event-form':
                return (
                    <EventForm
                        initialEvent={props.event}
                        onSubmit={saveEvent}
                        onCancel={onClose}
                        onDelete={props.event?.id ? deleteEvent : undefined}
                        onDuplicate={props.event?.id ? duplicateEvent : undefined}
                    />
                );
            case 'task-form':
                return (
                    <div>
                        <TaskForm
                            initialTask={props.task}
                            categories={categories}
                            calendarPicked={calendarSync.enabled && calendarSync.pickedOnly ? calendarSync.isTaskPicked(props.task?.id) : undefined}
                            onSubmit={(task, picked) => {
                                const id = saveTask(task);
                                if (id && picked !== undefined) calendarSync.setTaskPicked(id, picked);
                            }}
                            onCancel={onClose}
                        />
                        {props.task?.id && (
                            <div className="mt-4 pt-4 border-t border-slate-100 flex justify-start">
                                <Button variant="danger" className="text-sm px-2 py-1" onClick={() => deleteTask(props.task!.id)}>タスクを削除</Button>
                            </div>
                        )}
                    </div>
                );
            case 'calendar':
                return (
                    <CalendarPicker
                        initialDate={currentDate}
                        tasks={props.tasks || []}
                        onSelect={(dateStr) => props.onConfirm?.(dateStr)}
                        onCancel={onClose}
                    />
                );
            default:
                return null;
        }
    };

    const getTitle = () => {
        if (props.title) return props.title;
        if (type === 'task-form') return props.task?.id ? 'タスク編集' : '新規タスク';
        if (type === 'event-form') return props.event?.id ? 'イベント編集' : '新規イベント';
        if (type === 'calendar') return '日付を選択';
        return '';
    };

    return (
        <Dialog
            isOpen={isOpen}
            onClose={onClose}
            title={getTitle()}
            width={type === 'task-form' ? 'max-w-xl' : undefined}
            side={settingsOpen && helpOpen ? { content: <CalendarSyncHelp onClose={closeHelp} />, onClose: closeHelp } : undefined}
        >
            {renderDialogContent()}
        </Dialog>
    );
};
