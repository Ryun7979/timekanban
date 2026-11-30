# 完了したタスク

`docs/tasks.md` で完了したタスクをここへ移す。完了日と、関係するコミットを書き足す。
ふだんの作業では読まない。経緯を調べるときだけ開く。

---

## T1. 日付が UTC 基準で1日ずれる不具合の修正
- 状態: 完了（2026-11-30）
- 優先度: 高（実際に使っていて困る不具合）
- 症状: 日本時間 0:00〜8:59 に、「今日」の強調表示、新規タスク・新規イベントの初期日付、カレンダーの「今日」ボタン、自動スクロール先が前日になる。
- 原因: 日付文字列を `toISOString().split('T')[0]` で作っていて、UTC の日付になる。タイムラインの各セルはローカル日付（`TimelineGrid.tsx` の `getDateStr`）で作っているため、食い違う。
- 対象: `grep -rn "toISOString().split" --include=*.ts --include=*.tsx . | grep -v node_modules` で出る箇所（2026-11-30 時点で 13 か所）。`App.tsx` `components/EventForm.tsx` `components/TaskForm.tsx` `components/Timeline/TimelineGrid.tsx` `components/UI/CalendarPicker.tsx` `hooks/useTaskOperations.ts`
- 進め方:
  1. ローカル日付の `YYYY-MM-DD` を返す関数と、`YYYY-MM-DD` をローカル日付の `Date` にする関数を `utils/` に作り、テストを付ける。テストは `TZ=Asia/Tokyo` など UTC 以外の時刻帯で、朝 0:00〜8:59 の場合を含める。
  2. 上の箇所を置き換える。
- **注意: 「作る側」と「読む側」を対で直す。** `new Date('YYYY-MM-DD')` は UTC の 0:00 と解釈される。今は次の組み合わせが「どちらも UTC」で辻褄が合っているので、片方だけ直すと逆にずれる。
  - `App.tsx` の `setCurrentDate(new Date(dateStr))`（2か所）と、`TimelineGrid.tsx` / `CalendarPicker.tsx` の `currentDate.toISOString()`
  - `TimelineGrid.tsx` のイベント移動（`new Date(dateStr)` → `newStart.toISOString()`）
- 完了の条件: `npm run check` が通る。上の grep で残りが 0 件。`npm run dev` で、PC の時刻を朝 0:00〜8:59 にした状態（またはそれに相当するテスト）で、「今日」の強調・新規作成の初期日付・カレンダーで日付を選んだときの移動先・イベントのドラッグ移動が正しい日付になる。
- 進捗メモ: 2026-11-30 完了。`utils/dateUtils.ts`（toLocalDateStr / parseLocalDate / addDays / diffDays）とテストを追加し、13か所を置き換えた。あわせて、同じ問題を持つ読み込み側の2か所（`Header.tsx` のカレンダーダイアログ、`RemainingTaskList.tsx` の期限チェック）も直した。`npm run check` は通過し、grep の残りは 0 件。画面では Date を 2026-12-01 08:30 JST に固定して、「今日」の強調、タスク・イベントの初期日付、カレンダーの選択と移動先、イベントのドラッグ（月をまたぐ場合を含む）を確かめた。
- 関係するコミット: 7560ad3（修正とテスト）
