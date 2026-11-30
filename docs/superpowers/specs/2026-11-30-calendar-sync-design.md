# Googleカレンダーへの書き出し（T14）設計

## 目的
プロジェクトごとに分散したやることを、各自の Googleカレンダーに集めて見逃しを防ぐ。カレンダー側は閲覧用で、変更は取り込まない。

## 方式の比較
- **GAS ウェブアプリ（採用、2026-11-30 にユーザーが選択）**: 許可を GAS が持ち、操作のたびのログインが要らない。会社の設定で「全員」に公開できないと使えない。
- ブラウザの OAuth: アプリ内でアカウントを選べるが、許可が短時間で切れ、クライアントIDの発行が要る。
- Cowork のコネクタ: 画面から呼べないので対象外。

## 決めたこと（細部は「おまかせ」の指示により Claude が判断）
- 各メンバーが自分の GAS を公開し、URL と合言葉を設定画面に入れる。書き込み先は、GAS を公開したアカウント。
- URL と合言葉は localStorage（`kanban-calendar-sync`）だけに置き、共有する JSON には書かない。`ExportData` は変えない。
- ボード（アプリのタイトル）ごとに専用カレンダー `TimeKanban: タイトル` を作る。既存のカレンダーには触れない。
- ON/OFF はボードごと。別のファイルを開いただけでは送らない。初期タイトルのままでは ON にできない。
- 書き出すのは未完了タスクとイベント。完了したタスクは消す。どちらも終日予定。
- 送るのは全件の写し。GAS が ID で照合し、追加・更新・削除する。手で足した予定には触れない。
- 前回送った内容の指紋（`kanban-calendar-sent`）と違うときだけ送る。古い localStorage を持つ別の PC が、起動しただけで巻き戻すのを防ぐ。
- 既存の予定と ID が1件も重ならないときは、別のボードとみなして止め、確認してから置き換える。
- 自分でタイトルを変えたら、カレンダーの名前も変える。
- OFF にすると更新を止めるだけで、予定は消さない。

## 変更するファイル
- 新規: `gas/Code.gs` `utils/calendarSync.ts` `utils/calendarSync.test.ts` `utils/gasCode.test.ts` `hooks/useCalendarSync.ts` `components/CalendarSyncSettings.tsx` `vite-env.d.ts` `docs/calendar-sync.md`
- 変更: `App.tsx` `components/SettingsForm.tsx` `components/UI/GlobalDialogs.tsx` `README.md` `docs/tasks.md` `LEARNINGS.md`
