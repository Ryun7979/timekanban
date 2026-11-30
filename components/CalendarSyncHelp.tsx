import React, { useState } from 'react';
import { Button } from './UI/Button';

// 文章の元は docs/calendar-sync.md。手順が変わったら両方を直す

interface CalendarSyncHelpProps {
    onClose: () => void;
}

// GAS の応答を直接見る（ブラウザは失敗の中身を見せないため）。docs と同じもの
const DIAGNOSE_COMMAND = String.raw`$u=Read-Host 'URL'; if($u.Trim() -notmatch '^https://script\.google\.com/(a/macros/[\w.-]+|macros)/s/[\w-]+/exec$'){ 'NG: /exec URL ではありません' } else { Add-Type -A System.Net.Http; [Net.ServicePointManager]::SecurityProtocol='Tls12'; $r=(New-Object Net.Http.HttpClient).PostAsync($u.Trim(),(New-Object Net.Http.StringContent '{"secret":"x"}')).Result; $t=[Text.Encoding]::UTF8.GetString($r.Content.ReadAsByteArrayAsync().Result) -replace '(?s)<(script|style).*?</\1>','' -replace '<[^>]+>',' ' -replace '\s+',' '; "HTTP $([int]$r.StatusCode) / $($r.RequestMessage.RequestUri.Host)"; $t.Substring(0,[Math]::Min(300,$t.Length)) }`;

const Link: React.FC<{ href: string; children: React.ReactNode }> = ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline hover:text-blue-800">{children}</a>
);

const Step: React.FC<{ no: number; title: string; children: React.ReactNode }> = ({ no, title, children }) => (
    <li className="flex gap-3">
        <span aria-hidden="true" className="shrink-0 w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">{no}</span>
        <div className="min-w-0 space-y-1">
            <h4 className="font-bold text-slate-800 leading-6">{title}</h4>
            {children}
        </div>
    </li>
);

const Details: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <details className="rounded-lg border border-slate-200 bg-white">
        <summary className="px-4 py-3 font-bold text-slate-700 cursor-pointer select-none">{title}</summary>
        <div className="px-4 pb-4 space-y-2">{children}</div>
    </details>
);

const listClass = 'list-disc pl-5 space-y-1';

export const CalendarSyncHelp: React.FC<CalendarSyncHelpProps> = ({ onClose }) => {
    const [copyResult, setCopyResult] = useState('');

    const copyCommand = async () => {
        try {
            await navigator.clipboard.writeText(DIAGNOSE_COMMAND);
            setCopyResult('コピーしました。PowerShellに貼り付けてください');
        } catch {
            setCopyResult('コピーできませんでした。もう一度押してください');
        }
    };

    return (
        <section aria-labelledby="calendarHelpTitle" className="space-y-5 text-sm text-slate-700 leading-relaxed">
            <div className="flex items-center justify-between">
                <h3 id="calendarHelpTitle" className="text-base font-bold text-slate-800">カレンダー同期の手順</h3>
                <Button type="button" variant="ghost" onClick={onClose} className="text-xs">手順を閉じる</Button>
            </div>

            <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 space-y-2">
                <h4 className="font-bold text-amber-900">⚠ はじめにお読みください</h4>
                <ul className={listClass}>
                    <li><strong>自己責任でご利用ください。</strong>予定の消失や情報の漏えいなど、この機能で生じた損害は補償できません。</li>
                    <li><strong>GAS（Google Apps Script）の基本知識が必要です。</strong>コードの貼り付け・権限の承認・デプロイを自分で行います。意味が分からないまま進めず、詳しい人に相談してください。</li>
                    <li><strong>会社のアカウントでは、社内規定と管理者の許可を確かめてください。</strong>タスク名・説明・カテゴリ・担当者名・日付と、イベント名・期間などが、Googleに送られます。</li>
                    <li><strong>URLと合言葉を人に見せないでください。</strong>ウェブアプリは「全員」に公開するので、守りは合言葉だけです。合言葉はスクリプトの中にも書かれているので、GASのプロジェクトも共有しないでください。</li>
                    <li><strong>共用のPCでは使わないでください。</strong>URLと合言葉は、このブラウザに暗号化せずに保存されます。</li>
                    <li><strong>カレンダー側で予定を編集しないでください。</strong>同期は一方向です。書き出した予定は、上書き・削除されることがあります。</li>
                    <li>Googleの仕様変更や利用上限で、予告なく使えなくなることがあります。Googleの画面の表記も変わることがあります。</li>
                </ul>
            </div>

            <div className="space-y-3">
                <h4 className="font-bold text-slate-800">初回の設定</h4>
                <p className="rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 text-xs text-blue-900">
                    終わるまで、左の設定画面を閉じないでください。閉じると合言葉が失われ、手順2からやり直しになります。Googleの画面は別のタブで開きます。
                </p>
                <ol className="space-y-4">
                    <Step no={1} title="タイトルを付けて、書き出しをONにする">
                        <p>左の「タイトル」にボードの名前を付け（初期のタイトルのままでは使えません）、「このボードをGoogleカレンダーに書き出す」にチェックを入れます。</p>
                        <p className="text-xs text-slate-500">ほかのボードと同じタイトルにしないでください。別のボードと見分けられなくなります。</p>
                    </Step>
                    <Step no={2} title="書き出すタスクを選び、スクリプトをコピーする">
                        <p>「全部同期」か「カードの同期がONの物だけ」を選びます（あとで変えられます）。</p>
                        <p>「GASスクリプトをコピー」を押します。合言葉は自動で作られ、スクリプトと左の欄の両方に入ります。</p>
                    </Step>
                    <Step no={3} title="GASのプロジェクトを作る">
                        <p>書き出し先にしたいGoogleアカウントで <Link href="https://script.google.com/home">Apps Script を開き</Link>、「新しいプロジェクト」を押します。</p>
                        <p className="text-xs text-slate-500">複数のアカウントにログインしているときは、右上のアイコンで、どのアカウントかを確かめてください。</p>
                    </Step>
                    <Step no={4} title="スクリプトを貼り付けて保存する">
                        <p>「コード.gs」の中身を<strong>すべて消して</strong>（Ctrl+A → Delete）貼り付け（Ctrl+V）、保存します（Ctrl+S）。</p>
                    </Step>
                    <Step no={5} title="Google Calendar API を追加する">
                        <p>左の「サービス」の「＋」から「Google Calendar API」を選び、「追加」を押します。IDは「Calendar」のままにします。</p>
                    </Step>
                    <Step no={6} title="ウェブアプリとしてデプロイする">
                        <p>右上の「デプロイ」→「新しいデプロイ」→ 歯車から「ウェブアプリ」を選び、次のように設定して「デプロイ」を押します。</p>
                        <ul className={listClass}>
                            <li>次のユーザーとして実行: <strong>自分</strong></li>
                            <li>アクセスできるユーザー: <strong>全員</strong>（「Googleアカウントを持つ全員」ではありません）</li>
                        </ul>
                        <p className="text-xs text-slate-500">「全員」を選べないときは、会社の管理者が制限しています。管理者に相談してください。</p>
                    </Step>
                    <Step no={7} title="カレンダーへのアクセスを許可する">
                        <p>「アクセスを承認」を押し、手順3と同じアカウントを選び、内容を確かめて許可します。自分のカレンダー全体を操作できる権限を求められますが、このスクリプトが書き込むのは専用のカレンダーだけです。</p>
                        <p className="text-xs text-slate-500">
                            「このアプリはGoogleで確認されていません」と出ることがあります。<strong>いま自分で作ったプロジェクトの名前と、自分のメールアドレスが表示されているときだけ</strong>、「詳細」→「（プロジェクト名）に移動」で進みます。違うときや不安なときは、進まずに中止してください。
                        </p>
                    </Step>
                    <Step no={8} title="URLを貼り付けて保存する">
                        <p>表示された「ウェブアプリ」のURL（<code className="break-all">https://script.google.com/macros/s/…/exec</code>）をコピーし、左の「ウェブアプリのURL」に貼り付けて「保存」を押します。</p>
                        <p className="text-xs text-slate-500">編集画面のアドレス欄のURL（…/edit）や「ライブラリ」のURLとは別のものです。</p>
                    </Step>
                    <Step no={9} title="同期できたか確かめる">
                        <p>数秒待ち、画面右下の表示が「○○:○○ に同期」になれば成功です。Googleカレンダーの「マイカレンダー」に「TimeKanban: タイトル」ができます。</p>
                    </Step>
                </ol>
            </div>

            <Details title="使い方">
                <ul className={listClass}>
                    <li>未完了のタスクとイベントを、終日予定にします。完了したタスクの予定は消えます。</li>
                    <li>変更は約3秒後に書き出します。失敗したときは1分ごとにやり直します（合言葉の誤りなどを除く）。</li>
                    <li><strong>書き出すのは TimeKanban を開いている間だけです。</strong>ほかのメンバーの変更は、そのファイルを読み込んだときに反映されます。</li>
                    <li>「カードの同期がONの物だけ」を選んだときは、タスクの詳細画面で「Googleカレンダーに同期」をONにします。イベントは常に書き出します。ON/OFFは、このブラウザだけに保存されます。</li>
                    <li>別のボードも書き出すときは、そのボードを開いて書き出しをONにするだけです（GASは共用）。</li>
                    <li>別のPCでは、同じURLと合言葉を入れます。</li>
                    <li>ほかのメンバーがタイトルを変えたときは、新しいタイトルでONにし直し、古いカレンダーを手で削除します。「書き出すタスク」も選び直します。</li>
                </ul>
            </Details>

            <Details title="つながらないとき">
                <ul className={listClass}>
                    <li><strong>「合言葉が違います」</strong>: 「GASスクリプトをコピー」を押し、GASに貼り直して保存し、下の「スクリプトを更新するとき」の手順で公開し直します。そのあと、左の「保存」を押します。</li>
                    <li><strong>「GASの応答を読めません」</strong>: 次の3つを確かめます。
                        <ul className={listClass}>
                            <li>公開設定が「全員」で、実行が「自分」か</li>
                            <li>URLが「デプロイを管理」のものと同じか</li>
                            <li>権限を承認し終えているか</li>
                        </ul>
                    </li>
                    <li><strong>「Calendar is not defined」</strong>: 手順5の「Google Calendar API」を追加し、下の手順で公開し直します。</li>
                    <li><strong>「同じタイトルの別のボードの予定が入っている」</strong>: 別のボードならタイトルを変えます。予定を消してよいことを確かめたときだけ、置き換えのボタンを押します。</li>
                </ul>
                <p>それでも直らないときは、次のコマンドを PowerShell で実行し、ウェブアプリのURLを入れます。カレンダーには書き込みません。</p>
                <div className="space-y-1">
                    <Button type="button" variant="secondary" onClick={copyCommand} className="w-full text-sm">診断コマンドをコピー（Windows）</Button>
                    {copyResult && <p role="status" className="text-xs text-slate-500">{copyResult}</p>}
                </div>
                <ul className={listClass}>
                    <li><code>{'{"ok":false,"code":"auth"}'}</code>: GASは正常です（わざと誤った合言葉を送るため）。左のURLが同じか確かめ、「今すぐ同期」を押します。</li>
                    <li><code>HTTP 401</code>・ログインの文言: 「全員」に公開されていません。「デプロイを管理」→ 鉛筆で、バージョン「新バージョン」、実行「自分」、アクセス「全員」にして「デプロイ」を押します。</li>
                    <li><code>HTTP 404</code>: URLの誤りか、削除したデプロイです。「デプロイを管理」からコピーし直します。</li>
                    <li><code>NG</code>: ウェブアプリのURLではありません。</li>
                    <li>その他: 表示された文言を手がかりに、GASの「実行数」で doPost の結果を見ます。</li>
                </ul>
            </Details>

            <Details title="スクリプトを更新するとき・合言葉が漏れたとき">
                <ol className="list-decimal pl-5 space-y-1">
                    <li>合言葉が漏れたときは、左の「合言葉」の欄を空にします（コピーすると新しい合言葉になります）。</li>
                    <li>「GASスクリプトをコピー」を押し、GASの中身をすべて置き換えて保存します。</li>
                    <li>「デプロイを管理」→ 鉛筆 → バージョン「新バージョン」→「デプロイ」を押します。「新しいデプロイ」ではURLが変わります。</li>
                    <li>左の「保存」を押します。</li>
                </ol>
            </Details>

            <Details title="同期をやめるとき">
                <ol className="list-decimal pl-5 space-y-1">
                    <li>左の書き出しをOFFにして「保存」を押します。書き出した予定は残ります。</li>
                    <li>予定が要らなければ、Googleカレンダーで「TimeKanban: タイトル」のカレンダーを削除します。元に戻せないので、名前をよく確かめてください。</li>
                    <li>完全にやめるときは、GASの「デプロイを管理」でデプロイをアーカイブし、プロジェクトを削除します。<Link href="https://myaccount.google.com/connections">Googleアカウントの接続</Link>で権限も取り消せます。ほかのボードで使っているときは残します。</li>
                </ol>
            </Details>
        </section>
    );
};
