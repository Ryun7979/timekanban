# Googleカレンダーへの書き出し

未完了のタスクとイベントを、自分の Googleカレンダーに終日予定として書き出します（一方向）。
メンバーそれぞれが、自分の Google アカウントで設定します。

## 初回の設定
1. TimeKanban の設定画面でタイトルを付け、「このボードをGoogleカレンダーに書き出す」を ON にして「GASスクリプトをコピー」を押す（合言葉が自動で入る）。**画面は閉じずに、別のタブで次へ進む。** 閉じると合言葉が失われるので、その場合はコピーからやり直す。
2. 書き出し先にしたいアカウントで https://script.google.com/home を開き、「新しいプロジェクト」を作る。
3. `コード.gs` の中身を全部消して貼り付け、保存する（Ctrl+S）。
4. 左の「サービス」の「＋」から「Google Calendar API」を追加する（ID は `Calendar` のまま）。
5. 「デプロイ」→「新しいデプロイ」→ 種類「ウェブアプリ」を選ぶ。
   - 次のユーザーとして実行: **自分**
   - アクセスできるユーザー: **全員**（「Googleアカウントを持つ全員」ではない）
6. 「デプロイ」を押し、カレンダーへのアクセスを許可する。
7. 表示されたウェブアプリの URL（`…/macros/s/…/exec`）を設定画面に貼り付け、「保存」を押す。編集画面のアドレス欄の URL（`…/home/projects/…/edit`）とは別のもの。
8. 数秒待つと、Googleカレンダーに `TimeKanban: タイトル` ができる。

「全員」を選べないときは、会社の Google Workspace の管理者が制限しています。管理者に相談してください。

## 使い方
- 変更は約3秒後に書き出す。失敗したときは1分ごとにやり直す。結果は画面右下に出る。
- **書き出すのは TimeKanban を開いている間だけ。** ほかのメンバーの変更は、そのファイルを読み込んだときに反映される。
- 別のボードも書き出すときは、そのボードを開いて設定を ON にするだけでよい（GAS は共用）。
- 別の PC で使うときは、同じ URL と合言葉を入れる。
- 同じタイトルのボードを2つ書き出さない。ID が重ならなければ止まるが、複製したファイルどうしは見分けられない。
- ほかのメンバーがタイトルを変えたときは、新しいタイトルで ON にし直し、古いカレンダーを手で削除する。
- 予定が要らなくなったら、設定を OFF にしてから、専用カレンダーを Googleカレンダーで削除する。
- TeamOn や Notion へ転送しているカレンダーとは別なので、そちらへは流れない。

## つながらないとき
「GASの応答を読めません」と出たら、設定画面の URL を使い、PowerShell で GAS の応答を直接見る。ブラウザは失敗の中身を見せないため。
誤った合言葉を送るので、カレンダーには書き込まない。

```powershell
$u=Read-Host 'URL'; if($u.Trim() -notmatch '^https://script\.google\.com/(a/macros/[\w.-]+|macros)/s/[\w-]+/exec$'){ 'NG: /exec URL ではありません' } else { Add-Type -A System.Net.Http; [Net.ServicePointManager]::SecurityProtocol='Tls12'; $r=(New-Object Net.Http.HttpClient).PostAsync($u.Trim(),(New-Object Net.Http.StringContent '{"secret":"x"}')).Result; $t=[Text.Encoding]::UTF8.GetString($r.Content.ReadAsByteArrayAsync().Result) -replace '(?s)<(script|style).*?</\1>','' -replace '<[^>]+>',' ' -replace '\s+',' '; "HTTP $([int]$r.StatusCode) / $($r.RequestMessage.RequestUri.Host)"; $t.Substring(0,[Math]::Min(300,$t.Length)) }
```

| 表示 | 意味と対処 |
|---|---|
| `{"ok":false,"code":"auth"}` | GAS は正常（わざと誤った合言葉を送るため）。設定画面の URL が同じか確かめ、「今すぐ同期」を押す |
| HTTP 401、ログインの文言 | 匿名のアクセスが許可されていない。「デプロイを管理」→ 鉛筆で、バージョン「新バージョン」、実行「自分」、アクセス「全員」にして「デプロイ」を押す |
| HTTP 404 | URL の誤りか、削除したデプロイ。「デプロイを管理」からコピーし直す |
| `NG` | 編集画面などの URL。ウェブアプリの URL を使う |
| その他 | 表示された文言を手がかりに、GAS の「実行数」で `doPost` の結果を見る |

## 注意
- URL は公開されるので、**合言葉を人に見せない。** 漏れたら合言葉の欄を空にして、スクリプトのコピーからやり直す。
- スクリプトを更新するときは、「デプロイを管理」→ 編集 → バージョン「新バージョン」で公開する。「新しいデプロイ」では URL が変わる。
