import { describe, it, expect } from 'vitest';
import { createSerialQueue } from './serialQueue';

const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

describe('createSerialQueue', () => {
    it('先の処理が遅くても、頼んだ順に1件ずつ実行する', async () => {
        const run = createSerialQueue();
        const log: string[] = [];
        const a = run(async () => { log.push('a開始'); await wait(20); log.push('a終了'); });
        const b = run(async () => { log.push('b開始'); log.push('b終了'); });
        await Promise.all([a, b]);
        expect(log).toEqual(['a開始', 'a終了', 'b開始', 'b終了']);
    });

    it('途中の処理が失敗しても、次の処理は実行される', async () => {
        const run = createSerialQueue();
        const a = run(async () => { throw new Error('x'); });
        const b = run(async () => 'ok');
        await expect(a).rejects.toThrow('x');
        await expect(b).resolves.toBe('ok');
    });
});
