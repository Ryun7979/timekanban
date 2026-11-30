# タスク一覧

どのアカウント・どの環境からでも作業を続けられるように、未完了のタスクをここで管理する。

## 使い方
- **着手するとき**: 状態を `作業中（YYYY-MM-DD）` にしてコミットする。別の環境で同じタスクに二重に着手しないため。
- **1タスク1セッション。** 新しいセッションでは、まず `CLAUDE.md` と `LEARNINGS.md` を読み、次にこのファイルの該当タスクだけを読む。
- **中断するとき**: タスクの「進捗メモ」に、どこまでやったか・次に何をするかを書いてコミットする。次の環境は、そこから再開する。
- **完了したら**: タスクを `docs/tasks-archive.md` へ移し、完了日と関係するコミットを書き足す。このファイルには未完了のものだけを残す。
- 新しいタスクは、下の書式で末尾に足す。番号は使い回さない。

状態: `未着手` / `作業中（日付）` / `要相談`（仕様をユーザーと決めてから着手する）

---

## T1. 日付が UTC 基準で1日ずれる不具合の修正
- 状態: 未着手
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
- 進捗メモ: なし

## T2. ファイル読み込み後に Undo すると、読み込み前の状態に戻る
- 状態: 未着手
- 優先度: 中
- 症状: JSON ファイルの読み込み・手動リロード・自動リロードでデータを差し替えた後に Ctrl+Z を押すと、読み込む前のデータに戻る。自動保存が ON なら、それがファイルにも書き込まれる。
- 原因: `hooks/useFileOperations.ts` の `processImportedData` が `setTasks` などを直接呼び、`hooks/useKanbanData.ts` の Undo/Redo 履歴（`past` / `future`）がそのまま残る。
- 進め方の案: `useKanbanData` に「履歴を消してデータを差し替える」関数を足し、`processImportedData` からはそれを使う。「全初期化」（`useTaskOperations.ts` の `onResetData`）も同じ問題がないか確かめる。
- 完了の条件: `npm run check` が通る。読み込み・リロード・全初期化の後に Ctrl+Z を押しても、データが変わらない。
- 進捗メモ: なし

## T3. アプリ名・アイコンの変更が自動保存されない
- 状態: 要相談（仕様か不具合かをユーザーに確かめる）
- 症状: 設定画面でアプリ名・アイコンを変えても、自動保存が ON のときにファイルへ書き込まれない。次の自動リロードで元に戻る可能性がある。
- 関係する場所: `hooks/useTaskOperations.ts` の `openSettings`（`onSettingsSave`）、`hooks/useFileOperations.ts` の `getExportData` / `tryAutoSave`（`appName` / `appIcon` を上書きできない）
- 完了の条件: 方針を決めてから定める。
- 進捗メモ: なし

## T4. 自動リロードが、手元の未保存の変更を確認なしに上書きする
- 状態: 要相談（どう振る舞うべきかをユーザーと決める）
- 症状: 自動保存 OFF・自動リロード ON のとき、手元で編集中でも、外部でファイルが変わると黙って読み込み直し、手元の変更が消える。
- 関係する場所: `hooks/useFileOperations.ts` の「Auto Update Polling」
- 決めること: 未保存の変更があるときに、確認を出すか、リロードを止めるか、今のままでよいか。
- 進捗メモ: なし

## T5. AI Studio の名残を片付ける
- 状態: 要相談（消してよいものを確かめてから）
- 対象:
  - `README.md` の Gemini API キーの説明（実際は使っていない）
  - `index.html` の importmap（React 19・`@google/genai`。Vite でバンドルしているので使われていない）
  - `index.html` の Tailwind の CDN 読み込み（本番では非推奨。Vite へ組み込むかを決める）
  - 存在しない `/index.css` の参照（ビルド時に警告が出る）
  - `tsc_output.txt`（古い型チェックの結果）、空のディレクトリ `docs/bugfix_event_column_scrolling/` `services/`
  - `metadata.json` の「AIによるタスク支援機能」という説明
- 完了の条件: `npm run check` が通り、`npm run dev` で見た目が変わっていない。
- 進捗メモ: なし

## T6. 依存パッケージの既知の脆弱性に対応する
- 状態: 要相談
- 内容: `npm audit` で、Vitest 3 系（GHSA-82fw-gwwq-j7x9 など。4.1.11 以降で修正）と、@babel/core・browserslist などが報告されている。
- 進め方の案: まず互換性を壊さない `npm audit fix` を当てる。Vitest 4 以降は Vite 6 以降が必要なので、Vite を上げるかを別に相談する。
- 完了の条件: `npm run check` が通る。`npm audit` の結果と、残したものの理由を記録する。
- 進捗メモ: なし
