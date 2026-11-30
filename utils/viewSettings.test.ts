import { describe, it, expect } from 'vitest';
import { parseViewSettings, DEFAULT_VIEW_SETTINGS } from './viewSettings';

describe('parseViewSettings', () => {
    it('保存した値をそのまま読む', () => {
        const raw = JSON.stringify({ viewMode: '12months', groupBy: 'assignee', isCompactMode: true });
        expect(parseViewSettings(raw)).toEqual({ viewMode: '12months', groupBy: 'assignee', isCompactMode: true });
    });

    it('無い・壊れた・オブジェクトでない値なら、初期値にする', () => {
        expect(parseViewSettings(null)).toEqual(DEFAULT_VIEW_SETTINGS);
        expect(parseViewSettings('{壊れた')).toEqual(DEFAULT_VIEW_SETTINGS);
        expect(parseViewSettings('"6months"')).toEqual(DEFAULT_VIEW_SETTINGS);
        expect(parseViewSettings('null')).toEqual(DEFAULT_VIEW_SETTINGS);
    });

    it('知らない値の項目だけ初期値にし、ほかは残す', () => {
        const raw = JSON.stringify({ viewMode: '2years', groupBy: 'assignee', isCompactMode: 'yes' });
        expect(parseViewSettings(raw)).toEqual({ viewMode: '6months', groupBy: 'assignee', isCompactMode: false });
    });

    it('初期値を書き換えても、次の読み込みに影響しない', () => {
        parseViewSettings(null).viewMode = '1month';
        expect(parseViewSettings(null).viewMode).toBe('6months');
    });
});
