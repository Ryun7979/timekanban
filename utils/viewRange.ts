import { ViewMode } from '../types';
import { addMonths } from './dateUtils';

export interface DateRange {
    start: Date;
    end: Date;
}

export interface MonthDays {
    year: number;
    month: number;
    days: number[];
}

/** 中心の日から前後それぞれに表示する月数 */
const VIEW_MONTHS: Record<ViewMode, number> = {
    '1month': 1,
    '3months': 3,
    '6months': 6,
    '12months': 12,
};

/** 中心の日から前後に表示する範囲（両端の日を含む） */
export const getViewRange = (center: Date, mode: ViewMode): DateRange => ({
    start: addMonths(center, -VIEW_MONTHS[mode]),
    end: addMonths(center, VIEW_MONTHS[mode]),
});

/** 範囲に入る日を月ごとにまとめる */
export const getMonthsInRange = ({ start, end }: DateRange): MonthDays[] => {
    const toIndex = (d: Date) => d.getFullYear() * 12 + d.getMonth();
    const first = toIndex(start);
    const last = toIndex(end);
    return Array.from({ length: last - first + 1 }, (_, i) => {
        const year = Math.floor((first + i) / 12);
        const month = (first + i) % 12;
        const from = i === 0 ? start.getDate() : 1;
        const to = first + i === last ? end.getDate() : new Date(year, month + 1, 0).getDate();
        return { year, month, days: Array.from({ length: to - from + 1 }, (_, j) => from + j) };
    });
};

/** ヘッダーに出す期間（例: 2026/5/30 - 2027/5/30） */
export const formatViewRange = ({ start, end }: DateRange): string => {
    const format = (d: Date) => `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
    return `${format(start)} - ${format(end)}`;
};

/** 時間軸の左上に出す期間。狭い欄に収まるよう、年をまたぐときは2行に分ける */
export const formatMonthSpan = (months: MonthDays[]): string[] => {
    const first = months[0];
    const last = months[months.length - 1];
    const from = `${first.year}/${first.month + 1}`;
    if (first.year !== last.year) return [`${from} –`, `${last.year}/${last.month + 1}`];
    return [first.month === last.month ? from : `${from} – ${last.month + 1}`];
};
