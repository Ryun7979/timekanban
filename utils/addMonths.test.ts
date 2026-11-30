import { describe, it, expect } from 'vitest';
import { addMonths, toLocalDateStr } from './dateUtils';

const at = (s: string, n: number) => {
    const [y, m, d] = s.split('-').map(Number);
    return toLocalDateStr(addMonths(new Date(y, m - 1, d), n));
};

describe('addMonths', () => {
    it.each([
        ['2026-01-31', 1, '2026-02-28'],
        ['2026-12-31', 2, '2027-02-28'],
        ['2026-03-31', -1, '2026-02-28'],
        ['2028-01-31', 1, '2028-02-29'],
        ['2026-11-15', 1, '2026-12-15'],
        ['2026-01-10', -1, '2025-12-10'],
    ])('%s の %i か月後は %s', (from, n, to) => expect(at(from, n)).toBe(to));
});
