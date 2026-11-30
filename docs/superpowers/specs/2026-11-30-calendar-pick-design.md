# カードごとの同期スイッチ（T15）設計

## 目的
共有しているボードのタスクのうち、自分が見逃したくないものだけを、自分の Googleカレンダーに書き出せるようにする。

## 方式の比較
- **A案: 自分のブラウザに保存（採用、2026-11-30 にユーザーが選択）**: 載せるタスクを各自で選べる。JSON の形式を変えない。別の PC・ブラウザには引き継がれず、Undo の対象にならない。
- B案: 共有 JSON のタスクに保存: 別の PC にも引き継がれる。1人の切り替えが全員のカレンダーに効き、JSON の形式が変わる。

## 動作
- 設定画面で、ボードごとに「全部同期」（初期値）か「カードの同期がONの物だけ」を選ぶ。書き出しが ON のときだけ表示する。
- 「ONの物だけ」のボードでは、タスクの詳細画面（新規・編集）にスイッチを出す。どのタスクも最初は OFF。「保存」で確定する。
- 「ONの物だけ」では、ON のタスクとイベントを書き出す。イベントは常に書き出す。完了したタスクは ON でも書き出さない。
- 設定画面に、ON の未完了タスクの件数と、「ON でないタスクの予定はカレンダーから消える」という注意を出す。
- 「全部同期」に戻しても、カードの ON/OFF は残る。
- 複製は、画面のスイッチの状態を引き継ぐ。
- 自分でタイトルを変えたら、選んだ方式も引き継ぐ。

## 作り方
- 保存先は新しいキー `kanban-calendar-pick`（`{ boards, taskIds }`）。`boards` は「ONの物だけ」のボード、`taskIds` は ON のタスク。既存の `kanban-calendar-sync` の形と既存のテストの期待値は変えない。
- ON のタスクは、ボードに関係なくタスクの ID で持つ。ほかのメンバーがタイトルを変えても、カードの ON/OFF が残る。
- 削除したタスクの ID は残す（Undo で戻したときに ON のままにするため）。
- 書き込むときは、保存済みの値を読み直してから変える。別のタブでの切り替えを消さないため。
- 絞り込みは `buildCalendarItems` に渡す前に行う。GAS へ送る `knownIds` は今までどおり全件にする（ON のタスクを総入れ替えしても、別のボードと見なされないように）。
- `saveTask` は、保存したタスクの ID を返す（新規タスクのスイッチを記録するため）。
- GAS（`gas/Code.gs`）は変えない。再公開は要らない。

## 変更するファイル
- `utils/calendarSync.ts` `utils/calendarSync.test.ts`（テストは追加だけ）
- `hooks/useCalendarSync.ts` `hooks/useTaskOperations.ts`
- `components/CalendarSyncSettings.tsx` `components/SettingsForm.tsx` `components/TaskForm.tsx` `components/UI/GlobalDialogs.tsx`
- `docs/calendar-sync.md` `docs/tasks.md` `docs/tasks-archive.md` `LEARNINGS.md`

## 対象外
- カード上での ON/OFF の表示と切り替え
- イベントごとのスイッチ
- 別の PC への引き継ぎ

## 確認
- 追加するテスト: 絞り込み、壊れた保存値の読み込み、タイトル変更での引き継ぎ
- 画面（送信先は代用品）: 全部同期で今と変わらない、新規・編集・複製での ON/OFF、ON が0件、再読み込み後も残る、別のタブの切り替えを消さない
- `npm run check`
