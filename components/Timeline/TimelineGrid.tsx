import React, { useState, useMemo, useCallback, useRef, useLayoutEffect } from 'react';
import { Task, Category, CalendarEvent, ViewMode, GroupByMode, DragGhost } from '../../types';
import { TimelineHeader } from './TimelineHeader';
import { TimelineRow, EVENT_COLUMN_ID } from './TimelineRow';
import { toLocalDateStr, addDays, diffDays } from '../../utils/dateUtils';
import { getViewRange, getMonthsInRange } from '../../utils/viewRange';

interface TimelineGridProps {
  tasks: Task[];
  columns: Category[];
  currentDate: Date;
  viewMode: ViewMode;
  groupBy: GroupByMode;
  events: CalendarEvent[];
  onTaskClick: (task: Task) => void;
  onEventClick: (event: CalendarEvent) => void;
  onCellClick: (dateStr: string, columnId: string) => void;
  onTaskMove: (taskId: string, newDate: string, newColumnId: string) => void;
  onTaskComplete?: (taskId: string) => void;
  onEventDateUpdate: (eventId: string, newStartDate: string, newEndDate: string) => void;
  onCategoryAdd: () => void;
  onCategoryUpdate: (id: string, name: string) => void;
  onCategoryColorChange: (id: string, color: string) => void;
  onCategoryDelete: (id: string) => void;
  isCompactMode: boolean;
}

export const TimelineGrid: React.FC<TimelineGridProps> = ({
  tasks,
  columns,
  currentDate,
  viewMode,
  groupBy,
  events,
  onTaskClick,
  onEventClick,
  onCellClick,
  onTaskMove,
  onTaskComplete,
  onEventDateUpdate,
  onCategoryAdd,
  onCategoryUpdate,
  onCategoryColorChange,
  onCategoryDelete,
  isCompactMode
}) => {
  // ドラッグ先はここで持つ。App に置くと、セルを移るたびに画面全体を描き直すことになる
  const [dragGhost, setDragGhost] = useState<DragGhost | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const ROW_HEIGHT = isCompactMode ? 12 : 48;

  // Months Data Calculation
  const monthsData = useMemo(
    () => getMonthsInRange(getViewRange(currentDate, viewMode)),
    [currentDate, viewMode]
  );

  // 各月の先頭の行が、表全体で何行目か
  const monthOffsets = useMemo(() => {
    let offset = 0;
    return monthsData.map(m => {
      const start = offset;
      offset += m.days.length;
      return start;
    });
  }, [monthsData]);

  // Event Lanes Calculation
  const { eventLanes, maxLanes } = useMemo(() => {
    const lanes = new Map<string, number>();
    const sortedEvents = [...events].filter(e => e.startDate && e.endDate).sort((a, b) => {
      // Sort by start date first
      if (a.startDate !== b.startDate) return a.startDate.localeCompare(b.startDate);
      // Then by duration (longer first)
      const durA = new Date(a.endDate).getTime() - new Date(a.startDate).getTime();
      const durB = new Date(b.endDate).getTime() - new Date(b.startDate).getTime();
      return durB - durA;
    });

    const laneEnds: string[] = []; // Stores the end date of the last event in each lane

    sortedEvents.forEach(event => {
      let laneIndex = 0;
      while (true) {
        const busyUntil = laneEnds[laneIndex];
        // If lane is empty or this event starts after the last one ends
        if (!busyUntil || busyUntil < event.startDate) {
          laneEnds[laneIndex] = event.endDate;
          lanes.set(event.id, laneIndex);
          break;
        }
        laneIndex++;
      }
    });

    return { eventLanes: lanes, maxLanes: laneEnds.length };
  }, [events]);

  // Helper for date formatting
  const getDateStr = useCallback((year: number, month: number, day: number) => {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }, []);

  // --- Auto Scroll to currentDate ---
  // 期間や行の高さが変わると中心がずれるので、そのつど中心の日を画面中央に戻す
  useLayoutEffect(() => {
    document.getElementById(`date-${toLocalDateStr(currentDate)}`)?.scrollIntoView({ block: 'center' });
  }, [currentDate, viewMode, isCompactMode]);

  // --- Handlers ---

  const handleDragOver = useCallback((e: React.DragEvent, dateStr: string, columnId: string) => {
    // ファイルのドロップは App 側で扱う
    if (e.dataTransfer.types.includes('Files')) return;

    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    // dragGhost に依存させない。参照が変わると全行を描き直すことになる
    setDragGhost(prev =>
      prev?.date === dateStr && prev.columnId === columnId ? prev : { date: dateStr, columnId }
    );
  }, []);

  // Task Drag Start
  const onTaskDragStart = useCallback((e: React.DragEvent, task: Task) => {
    e.dataTransfer.setData('text/task-id', task.id);
    e.dataTransfer.effectAllowed = 'move';
    // Create drag image if needed, or let browser handle it
  }, []);

  const onTaskDragEnd = useCallback(() => {
    setDragGhost(null);
  }, []);

  // Event Dragging Logic needs state ref because standard DnD API ...
  // Wait, I stripped handleEventDragStart logic in TimelineRow?
  // No, TimelineRow passes `onEventDragStart` up.
  // I need to implement `onEventDragStart` here which sets `eventDragState` ref.

  const eventDragState = useRef<{
    eventId: string;
    type: 'move' | 'resize-start' | 'resize-end';
    initialDate?: string;
    originalStart?: string;
    originalEnd?: string;
  } | null>(null);

  const handleEventDragStart = useCallback((e: React.DragEvent, event: CalendarEvent, type: 'move' | 'resize-start' | 'resize-end', dateStr?: string) => {
    // 端のつまみは本体の中にあるので、伝わると本体の「移動」で上書きされる
    e.stopPropagation();
    eventDragState.current = {
      eventId: event.id,
      type,
      initialDate: dateStr, // For validation if needed
      originalStart: event.startDate,
      originalEnd: event.endDate
    };
    e.dataTransfer.setData('text/event-id', event.id);
    e.dataTransfer.effectAllowed = 'move';

    // Hide default ghost for resize?
    if (type !== 'move') {
      const img = new Image();
      img.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
      e.dataTransfer.setDragImage(img, 0, 0);
    }
  }, []);

  const handleEventDragEnd = useCallback(() => {
    eventDragState.current = null;
    setDragGhost(null);
  }, []);

  // Modify handleDrop to support events
  const handleDropWithEvents = useCallback((e: React.DragEvent, dateStr: string, columnId: string) => {
    e.preventDefault();
    setDragGhost(null);

    const taskId = e.dataTransfer.getData('text/task-id');
    if (taskId) {
      // イベント列はタスクの置き場ではない
      if (columnId === EVENT_COLUMN_ID) return;
      onTaskMove(taskId, dateStr, columnId);
      return;
    }

    const eventId = e.dataTransfer.getData('text/event-id');
    const dragInfo = eventDragState.current;

    if (eventId && dragInfo && dragInfo.eventId === eventId) {
      const event = events.find(ev => ev.id === eventId);
      if (!event) return;

      if (dragInfo.type === 'move') {
        // 期間（日数）を保ったまま、開始日をドロップ先に移す
        const durationDays = diffDays(event.startDate, event.endDate);

        onEventDateUpdate(
          eventId,
          dateStr,
          addDays(dateStr, durationDays)
        );
      } else if (dragInfo.type === 'resize-start') {
        if (dateStr > event.endDate) return; // Prevention
        onEventDateUpdate(eventId, dateStr, event.endDate);
      } else if (dragInfo.type === 'resize-end') {
        if (dateStr < event.startDate) return;
        onEventDateUpdate(eventId, event.startDate, dateStr);
      }

      eventDragState.current = null;
    }
  }, [onTaskMove, events, onEventDateUpdate]);


  // 見出しはドラッグ先に関係しないので、ドラッグ中は描き直さない
  const header = useMemo(() => (
    <TimelineHeader
      monthsData={monthsData}
      isCompactMode={isCompactMode}
      maxLanes={maxLanes}
      columns={columns}
      groupBy={groupBy}
      tasks={tasks}
      onCategoryUpdate={onCategoryUpdate}
      onCategoryColorChange={onCategoryColorChange}
      onCategoryDelete={onCategoryDelete}
      onCategoryAdd={onCategoryAdd}
    />
  ), [monthsData, isCompactMode, maxLanes, columns, groupBy, tasks, onCategoryUpdate, onCategoryColorChange, onCategoryDelete, onCategoryAdd]);

  return (
    <div className="flex flex-col h-full relative" ref={containerRef}>
      <div className="flex-1 overflow-auto custom-scrollbar relative" id="timeline-scroll-container">
        <div className="min-w-max">
          {header}
          {monthsData.map((m, mIdx) => (
            <div key={`${m.year}-${m.month}`}>
              {m.days.map((d, dIdx) => {
                const dateStr = getDateStr(m.year, m.month, d);
                const dateObj = new Date(m.year, m.month, d);
                const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6;
                const isToday = dateStr === toLocalDateStr(new Date());

                return (
                  <React.Fragment key={dateStr}>
                    {dIdx === 0 && (
                      <div className="flex bg-slate-100/80 backdrop-blur-sm border-y border-slate-200 sticky left-0 z-[800] py-1 px-4 shadow-sm">
                        <div className="flex items-baseline gap-2">
                          <span className="text-[10px] font-black text-slate-400 tracking-tighter uppercase">{m.year}</span>
                          <span className="text-sm font-black text-slate-700">{m.month + 1}月</span>
                        </div>
                      </div>
                    )}
                    <TimelineRow
                      dateStr={dateStr}
                      day={d}
                      isWeekend={isWeekend}
                      isToday={isToday}
                      isCompactMode={isCompactMode}
                      ROW_HEIGHT={ROW_HEIGHT}
                      events={events}
                      maxLanes={maxLanes}
                      eventLanes={eventLanes}
                      columns={columns}
                      groupBy={groupBy}
                      tasks={tasks}
                      ghostColumnId={dragGhost?.date === dateStr ? dragGhost.columnId : null}
                      onDragOver={handleDragOver}
                      onDrop={handleDropWithEvents}
                      onCellClick={onCellClick}
                      onTaskClick={onTaskClick}
                      onTaskComplete={onTaskComplete}
                      onTaskDragStart={onTaskDragStart}
                      onTaskDragEnd={onTaskDragEnd}
                      onEventDragStart={handleEventDragStart}
                      onEventDragEnd={handleEventDragEnd}
                      onEventClick={onEventClick}
                      rowIndex={monthOffsets[mIdx] + dIdx}
                    />
                  </React.Fragment>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
