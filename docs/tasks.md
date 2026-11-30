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

## T3. アプリ名・アイコンの変更が自動保存されない
- 状態: 作業中（2026-11-30）
- 症状: 設定画面でアプリ名・アイコンを変えても、自動保存が ON のときにファイルへ書き込まれない。次の自動リロードで元に戻る可能性がある。
- 関係する場所: `hooks/useTaskOperations.ts` の `openSettings`（`onSettingsSave`）、`hooks/useFileOperations.ts` の `getExportData` / `tryAutoSave`（`appName` / `appIcon` を上書きできない）
- 方針（2026-11-30 にユーザーと決定）: 不具合として直す。設定の保存で自動保存を呼ぶ。Undo の対象にはしない。
- 完了の条件: 自動保存 ON で名前・アイコンを変えると、ファイルに新しい値が書き込まれる。`npm run check` が通る。
- 進捗メモ: 実装と検証は済み（2026-11-30）。`utils/exportData.ts` の `buildExportData` で `appName` / `appIcon` を上書きできるようにし、`onSettingsSave` から `tryAutoSave` を呼ぶ。`npm run check` が通り、画面でもファイルに新しい名前とアイコンが書き込まれることを確かめた。残りはコミットと archive への移動。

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
