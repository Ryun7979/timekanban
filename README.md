# TimeKanban

縦タイムライン型のカンバンボード。ガントチャートの見通しの良さと、カンバンの柔軟さを組み合わせています。
React + TypeScript + Vite で作られていて、サーバーなしでブラウザだけで動きます。

## 起動

Node.js が必要です。

```
npm install
npm run dev
```

ターミナルに表示された URL（既定は http://localhost:5173 ）を開きます。

画面のスタイルに使う Tailwind CSS（v3.4.17）は、ビルドに組み込まれています。起動後はインターネット接続なしで動きます。

## データの保存先

- ブラウザの localStorage（常に保存）
- ユーザーが選んだ JSON ファイル

JSON ファイルへの上書き保存には File System Access API を使うため、Chrome か Edge で開いてください。非対応のブラウザでは、ダウンロードでの保存になります。

## Googleカレンダーへの書き出し

未完了のタスクとイベントを、自分の Googleカレンダーに書き出せます（一方向、任意）。設定の手順は [docs/calendar-sync.md](docs/calendar-sync.md) を見てください。

## 検証

```
npm run check
```

型チェック、テスト、ビルドを順に実行します。
