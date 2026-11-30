# Project Learnings

このファイルはセッションをまたいだ作業記憶です。各セッションの開始時に読み、作業の終わりに追記します。
1項目は 1〜3行。太字で主張を先頭に置き、根拠となった具体例と、次回の行動を続けます。

## Patterns That Work 効いたこと
<!-- 安く確実に目的を達した手順や調べ方。「次も同じ状況でそのまま使えるか」が基準 -->
- **全体の把握は `hooks/` の4ファイルから読む。** 状態（useKanbanData）、ファイル入出力（useFileSystem / useFileOperations）、操作（useTaskOperations）に分かれていて、App.tsx はそれをつなぐだけ。
- **時刻帯に依存するテストは `vi.stubEnv('TZ', 'Asia/Tokyo')` で固定する。** `@types/node` が入っていないので、`process.env.TZ` と書くと型チェックで落ちる。冒頭で `getTimezoneOffset() === -540` を確かめるテストを置くと、時刻帯の切り替えが本当に効いているかがわかる。
- **画面で時刻を固定して確かめるには、ページ上で `window.Date` を差し替え、`#root` を作り直してから `import('/index.tsx?x=…')` し直す。** PC の時計を変えなくても、朝の時刻での「今日」の表示や初期値を確かめられる。ドラッグは `new DataTransfer()` を使った `DragEvent` の dragstart → drop で再現できる。
- **前回のファイルの自動読み込みは、OPFS のファイルハンドルで再現できる。** `navigator.storage.getDirectory()` で作ったハンドルを IndexedDB の `kanban-db` / `handles` / `lastHandle` に入れて起動し直す。権限切れは `FileSystemHandle.prototype.queryPermission` を `'prompt'` を返す関数に差し替え、上の `#root` 作り直しで再現する。呼ばれた回数も数えて、確認が空振りしていないことを確かめる。ファイルの読み込みは `input[type=file]` に `DataTransfer` の files を入れ、`change` を送ると通る。

## Mistakes to Avoid 失敗と再発防止
<!-- 実際に踏んだ失敗と、次回の回避手順。重大なものは【重大】を先頭に付ける -->
- **日付文字列を `toISOString().split('T')[0]` で作らず、`new Date('YYYY-MM-DD')` で読まない。** どちらも UTC 基準なので、日本時間 0:00〜8:59 は前日になる。`utils/dateUtils.ts` の `toLocalDateStr` / `parseLocalDate` / `addDays` / `diffDays` を使う（T1 で修正済み）。
- **状態を変えた直後の `tryAutoSave` には、新しい値を引数で渡す。** `setState` は次の描画まで反映されないので、引数を省くと古い値が書き込まれる。アプリ名・アイコンも `tryAutoSave({ appName, appIcon })` で渡せる（T3）。
- **ダイアログは1つしか開けない。`openDialog` を呼ぶと、開いているタスク・イベントの編集フォームが入力ごと消える。** フォームも確認も同じ `useDialog` の仕組みを使うため。裏で動く処理（ポーリングなど）から確認を出すときは、`dialogOpen` を見て、閉じるまで待つ（T4）。
- **データを丸ごと差し替えるときは `replaceData` を使う。`updateData` や `setTasks` を使わない。** 以前は、読み込みと全初期化の後に Ctrl+Z を押すと、差し替える前の状態に戻っていた（T2 で修正済み）。`replaceData` は Undo/Redo 履歴も消す。

## Domain Knowledge 業務・仕事の事実
<!-- 調べて確定した仕様・振る舞い・制約。次回は調べ直さず前提にできるもの -->
- **自動リロードは1秒ごとにファイルの `lastModified` を見る。** 自分の保存の後に `lastModifiedRef` を更新して、自分の保存を外部の変更と誤認しないようにしている。保存の前にも比べて、外部で変わっていれば `FileCollisionError` を出す。
- **未保存の変更は `useFileOperations` の `hasUnsavedChangesRef` で分かる。** 変更の操作はすべて `tryAutoSave` を通るので、そこで記録し、保存・読み込みが成功したら消す。自動リロードは、未保存の変更があれば確認を出し、なければ黙って読み込む（T4、2026-11-30 にユーザーと決定）。新しい変更の操作も `tryAutoSave` を通さないと、未保存として扱われない。
- **担当者別の表示では、列は「未完了サブタスクの担当者 → タスクの責任者」の順で決まる**（`getTaskDisplayName`）。
- **ブラウザを起動し直すと、前回のファイルへの書き込み権限は切れる。** 起動時に権限がなければ、何も尋ねずに localStorage のデータで始める（T7、2026-11-30 にユーザーと決定）。権限を求めるには、クリックなどの操作が要る。
- **開発時（StrictMode）は、起動直後に IndexedDB の前回のファイルの記録が消えることがある。** `useFileSystem` の「初回は保存しない」effect が2回走り、2回目に `saveFileHandle(null)` を呼ぶため。ファイルを読み込めば記録し直されるので、本番のビルドでは起きない。未修正。
- **`tsc_output.txt` は古い型チェックの結果で、今は型エラーはない**（2026-11-30、`npx tsc --noEmit` で確認）。

## Open Questions 要調整
<!-- 未解決・保留・意図的にやらなかったこと。解決したら【解決済み】を付けて結論を残す -->
- **AI Studio の名残が残っている。** README の Gemini API キーの説明、`index.html` の importmap（React 19・genai）と Tailwind の CDN 読み込み、存在しない `/index.css` の参照、`tsc_output.txt`、空の `docs/bugfix_event_column_scrolling/` と `services/`。片付けるかどうかは未決定。
- 【解決済み】**アプリ名・アイコンの変更は自動保存されなかった。** 不具合として直した（T3）。自動リロードが手元の未保存の変更を確認なしに上書きする件も、確認ダイアログを出すよう直した（T4）。
- **Vitest 3 系に既知の脆弱性がある**（GHSA-82fw-gwwq-j7x9 など。4.1.11 以降で修正）。開発時にローカルで使うだけなので、今は 3 系のまま。直すには Vite 6 以降への更新が必要。

## Consolidated Principles 統合した原則
<!-- 個別事例から抽出した、広く通用する判断基準 -->
- **規約ファイルより、過去の設計・引き継ぎ文書は弱い。** 食い違ったら規約に従い、文書側が古い旨を指摘する。
- **リスクの非対称性で設計を選ぶ。** 既存の主要な流れに触れる案と、追加だけで済む案があるなら後者。
- **口頭や体感の「動いた」で完了にしない。** 機械的に判定できる根拠が揃って初めて完了。
- **回帰を出したら、原因の究明より先に戻す。** 壊れた変更の上に修正を積み増さない。
- **「確認した」と言う前に、その確認方法が本当にその欠陥を見つけられるかを自問する。**
- **ユーザーの観察と自分の静的な解析が食い違ったら、観察が正しい。**
- **対になった処理（保存と読み込み、開始と終了）で不具合が出たら、対称性の欠落をまず疑う。**
