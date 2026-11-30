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

## T2. ファイル読み込み後に Undo すると、読み込み前の状態に戻る
- 状態: 完了（2026-11-30）
- 優先度: 中
- 症状: JSON ファイルの読み込み・手動リロード・自動リロードでデータを差し替えた後に Ctrl+Z を押すと、読み込む前のデータに戻る。自動保存が ON なら、それがファイルにも書き込まれる。
- 原因: `hooks/useFileOperations.ts` の `processImportedData` が `setTasks` などを直接呼び、`hooks/useKanbanData.ts` の Undo/Redo 履歴（`past` / `future`）がそのまま残る。
- 進め方の案: `useKanbanData` に「履歴を消してデータを差し替える」関数を足し、`processImportedData` からはそれを使う。「全初期化」（`useTaskOperations.ts` の `onResetData`）も同じ問題がないか確かめる。
- 完了の条件: `npm run check` が通る。読み込み・リロード・全初期化の後に Ctrl+Z を押しても、データが変わらない。
- 進捗メモ: 2026-11-30 完了。`useKanbanData` に、データを差し替えて Undo/Redo 履歴を消す `replaceData` を足した。`processImportedData`（読み込み・手動リロード・自動リロード・起動時の自動読み込み）と `onResetData` からはそれを使う。2つの hook には `setTasks` / `setCategories` / `setEvents` を渡さないようにした。`npm run check` は通過した。画面では、カテゴリの削除を Ctrl+Z で戻せることを確かめたうえで、ファイル入力からの読み込みと全初期化の後に Ctrl+Z / Ctrl+Y を押しても、データが変わらないことを確かめた。
- 関係するコミット: 5cee4bf（修正）

## T7. 起動のたびに「以前のファイルを開く」の確認モーダルが出る
- 状態: 完了（2026-11-30）
- 優先度: 中
- 症状: ブラウザを起動し直すたびに、前回のファイルを読み込むかを尋ねるモーダルが出る。
- 原因: ブラウザを閉じるとファイルへの書き込み権限が切れる。`hooks/useFileOperations.ts` の「Auto-Load Last File」は、権限がないとき確認モーダルを出していた。
- 方針（2026-11-30 ユーザーと決定）: 権限がないときは何も出さず、ブラウザに残ったデータで始める。権限が残っているときの自動読み込みは今のまま。
- 完了の条件: `npm run check` が通る。権限がない状態で起動しても、モーダルが出ない。
- 進捗メモ: 2026-11-30 完了（T2 と同じセッション）。権限がないときの確認モーダルと、そこから権限を求める処理を消した。画面では OPFS のファイルハンドルを IndexedDB に入れ、`queryPermission` が `prompt` を返すようにして起動し直した。変更前のコードではモーダルが出て、変更後は出ないことを確かめた。権限が残っているときは、これまでどおり自動で読み込まれた。
- 関係するコミット: 5cee4bf（修正）

## T3. アプリ名・アイコンの変更が自動保存されない
- 状態: 完了（2026-11-30）
- 症状: 設定画面でアプリ名・アイコンを変えても、自動保存が ON のときにファイルへ書き込まれない。次の自動リロードで元に戻る可能性がある。
- 関係する場所: `hooks/useTaskOperations.ts` の `openSettings`（`onSettingsSave`）、`hooks/useFileOperations.ts` の `getExportData` / `tryAutoSave`（`appName` / `appIcon` を上書きできない）
- 方針（2026-11-30 にユーザーと決定）: 不具合として直す。設定の保存で自動保存を呼ぶ。Undo の対象にはしない。
- 完了の条件: 自動保存 ON で名前・アイコンを変えると、ファイルに新しい値が書き込まれる。`npm run check` が通る。
- 進捗メモ: 2026-11-30 完了。`utils/exportData.ts` の `buildExportData` で `appName` / `appIcon` を上書きできるようにし、`onSettingsSave` から `tryAutoSave` を呼ぶ。`npm run check` が通り、画面でもファイルに新しい名前とアイコンが書き込まれることを確かめた。
- 関係するコミット: b0ce967（修正とテスト）

## T4. 自動リロードが、手元の未保存の変更を確認なしに上書きする
- 状態: 完了（2026-11-30）
- 決定（2026-11-30、ユーザーと）: 未保存の変更があるときは、確認ダイアログで警告する。未保存の変更がなければ今どおり黙って読み込み直す。
- 症状: 自動保存 OFF・自動リロード ON のとき、手元で編集中でも、外部でファイルが変わると黙って読み込み直し、手元の変更が消える。
- 関係する場所: `hooks/useFileOperations.ts` の「Auto Update Polling」
- 決めること: 未保存の変更があるときに、確認を出すか、リロードを止めるか、今のままでよいか。
- 進捗メモ: 2026-11-30 完了。`utils/autoReload.ts`（判定＋テスト）を追加し、`useFileOperations` で未保存の変更を `tryAutoSave` で記録して、保存・読み込みの成功で消す。別のダイアログを開いている間は確認を待つ。`npm run check` は通過。画面では OPFS のファイルで、黙ってリロード／確認／キャンセル後に同じ版で再確認しない／OK で読み込み／編集フォームが開いている間は待つ、を確認した。
- 関係するコミット: 1bd1845（修正とテスト）

## T5. AI Studio の名残を片付ける
- 状態: 完了（2026-11-30）
- 対象:
  - `README.md` の Gemini API キーの説明（実際は使っていない）
  - `index.html` の importmap（React 19・`@google/genai`。Vite でバンドルしているので使われていない）
  - `index.html` の Tailwind の CDN 読み込み（本番では非推奨。Vite へ組み込むかを決める）
  - 存在しない `/index.css` の参照（ビルド時に警告が出る）
  - `tsc_output.txt`（古い型チェックの結果）、空のディレクトリ `docs/bugfix_event_column_scrolling/` `services/`
  - `metadata.json` の「AIによるタスク支援機能」という説明
- 完了の条件: `npm run check` が通り、`npm run dev` で見た目が変わっていない。
- 決定（2026-11-30、ユーザーと）: Tailwind の CDN は残し、T8 に分ける。`.env.local` と `package.json` の名前は触らない。
- 進捗メモ: 2026-11-30 完了。importmap と `/index.css` の参照、`tsc_output.txt`、空のディレクトリを消し、README・`metadata.json`・CLAUDE.md の記述を直した。`npm run check` は通過し、`/index.css` の警告も消えた。画面は9通りの表示で、全要素の位置・大きさ・計算済みスタイルを変更の前後で比べ、差分0。
- 関係するコミット: 625831d（片付け）

## T6. 依存パッケージの既知の脆弱性に対応する
- 状態: 完了（2026-11-30）
- 内容: `npm audit` で、Vitest 3 系（GHSA-82fw-gwwq-j7x9 など。4.1.11 以降で修正）と、@babel/core・browserslist などが報告されている。
- 進め方の案: まず互換性を壊さない `npm audit fix` を当てる。Vitest 4 以降は Vite 6 以降が必要なので、Vite を上げるかを別に相談する。
- 完了の条件: `npm run check` が通る。`npm audit` の結果と、残したものの理由を記録する。
- 決定（2026-11-30、ユーザーと）: Vite 7 + Vitest 4（plugin-react 5）に上げる。`audit fix` だけでは5件残る。Vite 8 + Vitest 5 も0件になるが、ビルドの中身が Rolldown に変わり、出たばかりの版なので見送った。
- 進捗メモ: 2026-11-30 完了。`npm audit` は 12件 → 0件（残したものはなし。更新前も `--omit=dev` は0件）。vite 5.4.21 → 7.3.8、vitest 3.2.7 → 4.1.12、plugin-react 4.7.0 → 5.2.0。別セッションの開発サーバーが動いていたため `node_modules` には触れず、同じ lock を `npm ci` で入れた複製で検証した。`npm run check` は通過。画面は開発版・ビルド版それぞれ7通りの表示で、更新前と全要素を比べて差分0。ビルド版でタスクの追加・Undo・Redo・ドラッグ・再読み込み後の保持を確認した。ファイル保存（File System Access API）は確かめていない。
- 注意: 既定のビルド対象が Chrome 87 から 107 に上がった。更新を取り込んだ環境では `npm ci` が要る。
- 関係するコミット: 70130e1（依存の更新）

## T8. Tailwind CSS を CDN 読み込みから Vite へ組み込む
- 状態: 完了（2026-11-30）
- 内容: `index.html` で `cdn.tailwindcss.com` を読み込んでいる。本番では非推奨で、オフラインではスタイルが効かない。T5 から分けた（2026-11-30）。
- 決めること: Tailwind の版。CDN は v3 系なので、v4 にすると見た目が変わるおそれがある。Vite は T6 で 7 系に上げた。
- 完了の条件: `npm run check` が通り、`npm run dev` とビルド後の画面で見た目が変わっていない。README と CLAUDE.md の CDN の記述も直す。
- 決定（2026-11-30、ユーザーと）: CDN と同じ v3.4.17 に固定する。autoprefixer は入れない。
- 設計: `index.css` を新設し、独自スタイルの後に `@tailwind` の3行を置く（CDN での適用順を保つため）。`tailwind.config.js` は `content` だけを書く（`./index.html`、`./*.{ts,tsx}`、`./{components,hooks,utils}/**/*.{ts,tsx}`）。`vite.config.ts` の `css.postcss.plugins` に `tailwindcss()` を足し、`index.tsx` で `index.css` を読み込み、`index.html` の CDN と style を消す。
- 進捗メモ: 2026-11-30 完了。`npm run check` は通過（テスト24件）、`npm audit` は0件。画面は開発版・ビルド版それぞれ18通りの表示（幅1440）で、のべ13,501要素の位置・大きさ・計算済みスタイルを変更前と比べて差分0。ビルド版では CSS 変数の文字列を除いた（圧縮で `0.5` が `.5` になるだけのため）。角丸をわざと変えると差分が出ることも確かめた。外部への通信は0件。
- 残る違い: `transition-colors` の対象から `-webkit-text-decoration-color` が消える（CDN が付けていた別名。標準の `text-decoration-color` は残る）。比較中は transition を止めていた。
- 注意: 取り込んだ環境では `npm ci` が要る。
- 関係するコミット: 5eaecd0（組み込み）
