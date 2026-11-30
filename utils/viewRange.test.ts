import { describe, it, expect } from 'vitest';
import { getViewRange, getMonthsInRange, formatViewRange, formatMonthSpan } from './viewRange';
import { toLocalDateStr, parseLocalDate, diffDays } from './dateUtils';
import { ViewMode } from '../types';

const range = (center: string, mode: ViewMode) => {
    const { start, end } = getViewRange(parseLocalDate(center), mode);
    return [toLocalDateStr(start), toLocalDateStr(end)];
};
const months = (start: string, end: string) =>
    getMonthsInRange({ start: parseLocalDate(start), end: parseLocalDate(end) });

describe('getViewRange', () => {
    it.each<[ViewMode, string, string]>([
        ['1month', '2026-10-30', '2026-12-30'],
        ['3months', '2026-08-30', '2027-02-28'],
        ['6months', '2026-05-30', '2027-05-30'],
        ['12months', '2025-11-30', '2027-11-30'],
    ])('2026-11-30 の %s は %s から %s まで', (mode, start, end) =>
        expect(range('2026-11-30', mode)).toEqual([start, end]));

    it('うるう日の12ヶ月は前後とも2月末になる', () =>
        expect(range('2028-02-29', '12months')).toEqual(['2027-02-28', '2029-02-28']));
});

describe('getMonthsInRange', () => {
    it('先頭と末尾の月は、範囲内の日だけにする', () =>
        expect(months('2026-11-29', '2027-01-02')).toEqual([
            { year: 2026, month: 10, days: [29, 30] },
            { year: 2026, month: 11, days: Array.from({ length: 31 }, (_, i) => i + 1) },
            { year: 2027, month: 0, days: [1, 2] },
        ]));

    it('同じ月の途中で始まり終わる', () =>
        expect(months('2026-11-10', '2026-11-12')).toEqual([{ year: 2026, month: 10, days: [10, 11, 12] }]));

    it('月末31日に始まっても月を飛ばさない', () =>
        expect(months('2026-01-31', '2026-03-01').map(m => m.month)).toEqual([0, 1, 2]));

    it('12ヶ月の範囲の日を、抜けも重なりもなく並べる', () => {
        const r = getViewRange(parseLocalDate('2026-11-30'), '12months');
        const dates = getMonthsInRange(r).flatMap(m => m.days.map(d => toLocalDateStr(new Date(m.year, m.month, d))));
        expect(dates).toHaveLength(731);
        expect(dates.slice(1).every((d, i) => diffDays(dates[i], d) === 1)).toBe(true);
    });
});

describe('formatViewRange', () => {
    it('開始日と終了日を年から書く', () =>
        expect(formatViewRange({ start: parseLocalDate('2025-11-30'), end: parseLocalDate('2027-11-30') }))
            .toBe('2025/11/30 - 2027/11/30'));
});

describe('formatMonthSpan', () => {
    it('同じ年は1行にまとめる', () =>
        expect(formatMonthSpan(months('2026-01-15', '2026-06-15'))).toEqual(['2026/1 – 6']));

    it('年をまたぐときは2行に分ける', () =>
        expect(formatMonthSpan(months('2026-05-30', '2027-05-30'))).toEqual(['2026/5 –', '2027/5']));

    it('1つの月だけなら、その月だけを書く', () =>
        expect(formatMonthSpan(months('2026-11-10', '2026-11-12'))).toEqual(['2026/11']));
});
