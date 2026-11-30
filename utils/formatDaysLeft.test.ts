import { describe, it, expect } from 'vitest';
import { formatDaysLeft } from './dateUtils';

describe('formatDaysLeft', () => {
    it('締切日が先なら、あと何日かを返す', () => {
        expect(formatDaysLeft(1)).toBe('あと1日');
        expect(formatDaysLeft(12)).toBe('あと12日');
        expect(formatDaysLeft(999)).toBe('あと999日');
    });

    it('当日は「今日」を返す', () => {
        expect(formatDaysLeft(0)).toBe('今日');
    });

    it('締切日を過ぎていたら、超過した日数を返す', () => {
        expect(formatDaysLeft(-1)).toBe('1日超過');
        expect(formatDaysLeft(-999)).toBe('999日超過');
    });
});
