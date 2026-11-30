import { describe, it, expect, vi } from 'vitest';
import { writeStorage, hasStorageWriteError, subscribeStorageWriteError } from './storage';

const okStorage = () => {
    const map = new Map<string, string>();
    return { map, setItem: (k: string, v: string) => { map.set(k, v); } };
};
const fullStorage = {
    setItem: () => { throw new DOMException('quota', 'QuotaExceededError'); },
};

describe('writeStorage', () => {
    it('書き込めたら true を返し、値が入る', () => {
        const s = okStorage();
        expect(writeStorage('a', '1', s)).toBe(true);
        expect(s.map.get('a')).toBe('1');
        expect(hasStorageWriteError()).toBe(false);
    });

    it('容量の上限で失敗しても例外を投げず、false を返して失敗を知らせる', () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const listener = vi.fn();
        const unsubscribe = subscribeStorageWriteError(listener);

        expect(writeStorage('a', 'x', fullStorage)).toBe(false);
        expect(hasStorageWriteError()).toBe(true);
        expect(listener).toHaveBeenCalledTimes(1);

        // 別のキーの成功では、失敗は消えない
        writeStorage('b', '1', okStorage());
        expect(hasStorageWriteError()).toBe(true);

        // 同じキーへの書き込みが成功したら消える
        writeStorage('a', '1', okStorage());
        expect(hasStorageWriteError()).toBe(false);
        expect(listener).toHaveBeenCalledTimes(2);

        unsubscribe();
        writeStorage('a', 'x', fullStorage);
        expect(listener).toHaveBeenCalledTimes(2);
        writeStorage('a', '1', okStorage());
    });
});
