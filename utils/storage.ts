// localStorage への書き込み。
// 容量の上限（約5MB）などで失敗しても例外を投げず、失敗したキーを覚えて画面に知らせる。
// effect の中で例外が出ると画面全体が落ちるため、書き込みはすべてここを通す。

type Writable = Pick<Storage, 'setItem'>;

const failedKeys = new Set<string>();
const listeners = new Set<() => void>();
let hasError = false;

/** 書き込めたら true。失敗したキーは、同じキーへの書き込みが成功するまで失敗として残る */
export const writeStorage = (key: string, value: string, storage: Writable = localStorage): boolean => {
    let ok = true;
    try {
        storage.setItem(key, value);
        failedKeys.delete(key);
    } catch (e) {
        console.error(`Failed to write ${key} to localStorage`, e);
        failedKeys.add(key);
        ok = false;
    }
    const next = failedKeys.size > 0;
    if (next !== hasError) {
        hasError = next;
        listeners.forEach(listener => listener());
    }
    return ok;
};

/** 書き込みに失敗したままのキーがあるか（useSyncExternalStore 用） */
export const hasStorageWriteError = () => hasError;

export const subscribeStorageWriteError = (listener: () => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
};
