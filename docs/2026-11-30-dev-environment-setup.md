# 開発環境の整備（2026-11-30）

Notion「claude code環境構築」の「④ セットアップ手順」の「手順8 既存プロジェクトへ後から導入する場合」に沿って整備した。

## 入れたもの
- `CLAUDE.md` — 規約。テンプレートの10ブロックのうち、マルチセッション運用と MCP 連携は今は不要なので外した。
- `LEARNINGS.md` — 5セクションの初期テンプレート。最初の調査で分かった不具合と事実を入れて始めた。
- `.claude/settings.json` — 読み取り系の git と、検証コマンド（check / test / typecheck / build）だけを許可。
- `.gitattributes` — `* text=auto eol=lf`。
- `.gitignore` — `.claude/settings.local.json` を追加。
- Vitest 3 と npm スクリプト `test` / `typecheck` / `check`。最初のテストは `utils/taskUtils.test.ts`。

## 手順書と変えたところ（ユーザーと相談して決定）
- **`.gitattributes` は `* -text` にしなかった。** 手順書の例はバイナリを扱うプロジェクト向け。このリポジトリはテキストだけで、すでに全ファイル LF。手元は `core.autocrlf=true` なので、`-text` にすると CRLF のまま入って全行が差分になる。
- **⑩「テストを絞って回す」は入れていない。** テストが数秒で終わるので、毎回全件を回す。全件が数分を超えたら導入を検討する。
- **GEMINI.md は置かない。** 今後は Claude Code だけで開発する。
- `.mcp.json` とマルチセッションのボードも、今は不要なので置いていない。
