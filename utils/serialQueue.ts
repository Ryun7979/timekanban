/** 頼まれた非同期の処理を、頼まれた順に1件ずつ実行する関数を作る */
export const createSerialQueue = () => {
    let tail: Promise<unknown> = Promise.resolve();

    return <T>(job: () => Promise<T>): Promise<T> => {
        // tail は必ず成功で終わるので、前の処理が失敗しても次の処理は止まらない
        const result = tail.then(job);
        tail = result.catch(() => undefined);
        return result;
    };
};
