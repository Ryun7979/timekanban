import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { toLocalDateStr, parseLocalDate, addDays, diffDays } from './dateUtils';

// UTC 以外の時刻帯で確かめる（日本時間の朝に UTC だと前日になる不具合を再現するため）
beforeAll(() => {
    vi.stubEnv('TZ', 'Asia/Tokyo');
});
afterAll(() => {
    vi.unstubAllEnvs();
});

describe('時刻帯の前提', () => {
    it('Asia/Tokyo で動いている', () => {
        expect(new Date(Date.UTC(2026, 0, 1)).getTimezoneOffset()).toBe(-540);
    });
});

describe('toLocalDateStr', () => {
    it('日本時間の朝 0:00 は、その日の日付になる', () => {
        // 2026-12-01 00:00 JST = 2026-11-30 15:00 UTC
        expect(toLocalDateStr(new Date('2026-11-30T15:00:00Z'))).toBe('2026-12-01');
    });

    it('日本時間の朝 8:59 は、その日の日付になる', () => {
        // 2026-12-01 08:59 JST = 2026-11-30 23:59 UTC
        expect(toLocalDateStr(new Date('2026-11-30T23:59:00Z'))).toBe('2026-12-01');
    });

    it('日本時間の 23:59 は、その日の日付のまま', () => {
        expect(toLocalDateStr(new Date('2026-12-01T14:59:00Z'))).toBe('2026-12-01');
    });

    it('月と日を2桁にそろえる', () => {
        expect(toLocalDateStr(new Date(2026, 0, 5))).toBe('2026-01-05');
    });
});

describe('parseLocalDate', () => {
    it('ローカルの 0:00 の Date を返す', () => {
        const d = parseLocalDate('2026-12-01');
        expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 1, 0]);
    });

    it('toLocalDateStr と往復できる', () => {
        expect(toLocalDateStr(parseLocalDate('2024-02-29'))).toBe('2024-02-29');
    });
});

describe('addDays', () => {
    it('月をまたいでずらせる', () => {
        expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    });

    it('年をまたいで戻せる', () => {
        expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    });

    it('0 日なら同じ日', () => {
        expect(addDays('2026-11-30', 0)).toBe('2026-11-30');
    });
});

describe('diffDays', () => {
    it('b - a の日数を返す', () => {
        expect(diffDays('2026-11-28', '2026-12-02')).toBe(4);
        expect(diffDays('2026-12-02', '2026-11-28')).toBe(-4);
        expect(diffDays('2026-11-30', '2026-11-30')).toBe(0);
    });

    it('うるう年の2月をまたげる', () => {
        expect(diffDays('2024-02-28', '2024-03-01')).toBe(2);
    });
});
