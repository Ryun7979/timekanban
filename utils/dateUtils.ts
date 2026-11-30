// 日付文字列（YYYY-MM-DD）とローカル時刻の Date を相互に変換する。
// toISOString() や new Date('YYYY-MM-DD') は UTC 基準になり、
// 日本時間の 0:00〜8:59 に1日ずれるため、ここの関数を使うこと。

/** Date のローカル日付を YYYY-MM-DD で返す */
export const toLocalDateStr = (date: Date): string => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

/** YYYY-MM-DD を、その日のローカル 0:00 の Date にする */
export const parseLocalDate = (dateStr: string): Date => {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d);
};

/** YYYY-MM-DD を n 日ずらした YYYY-MM-DD を返す */
export const addDays = (dateStr: string, n: number): string => {
    const date = parseLocalDate(dateStr);
    date.setDate(date.getDate() + n);
    return toLocalDateStr(date);
};

/** b - a の日数（YYYY-MM-DD 同士） */
export const diffDays = (a: string, b: string): number => {
    const [ay, am, ad] = a.split('-').map(Number);
    const [by, bm, bd] = b.split('-').map(Number);
    // 夏時間の影響を受けないよう UTC で差を取る
    return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
};

/** 締切日までの残り日数を、表示用の文字列にする */
export const formatDaysLeft = (daysLeft: number): string => {
    if (daysLeft === 0) return '今日';
    return daysLeft > 0 ? `あと${daysLeft}日` : `${-daysLeft}日超過`;
};

/** n か月ずらす。ずらした先の月にその日がなければ、月末にする（1/31 の1か月後は 2/28） */
export const addMonths = (date: Date, n: number): Date => {
    const y = date.getFullYear();
    const m = date.getMonth() + n;
    const lastDay = new Date(y, m + 1, 0).getDate();
    return new Date(y, m, Math.min(date.getDate(), lastDay));
};
