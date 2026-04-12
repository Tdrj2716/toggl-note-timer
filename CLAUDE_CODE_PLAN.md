# Toggl Note Timer - Claude Code 実行計画書

## プロジェクト概要

**プラグイン名**: Toggl Note Timer
**目的**: ObsidianのサイドパネルからToggl Trackのタイムトラッキングを操作し、markdownファイルと連携する
**要件定義**: `REQUIREMENTS.md` を参照

---

## 現在の状況

**最終更新**: 2025-01-24
**現在のフェーズ**: Phase 1 完了 → Phase 2 待機中

---

## ディレクトリ構成

```
toggl-note-timer/
├── src/
│   ├── main.ts              # ✅ プラグインエントリポイント
│   ├── settings.ts          # ✅ 設定画面
│   ├── toggl-api.ts         # ✅ Toggl API クライアント
│   ├── types.ts             # ✅ 型定義
│   ├── view.ts              # ⬜ サイドパネルUI（Phase 2）
│   ├── frontmatter.ts       # ⬜ frontmatter操作（Phase 2）
│   └── entry-title.ts       # ⬜ エントリタイトル生成（Phase 2）
├── manifest.json            # ✅ プラグインマニフェスト
├── package.json             # ✅ パッケージ設定
├── tsconfig.json            # ✅ TypeScript設定
├── esbuild.config.mjs       # ✅ ビルド設定
├── main.js                  # ✅ ビルド済みプラグイン
├── pnpm-lock.yaml           # ✅ 依存関係ロック
├── REQUIREMENTS.md          # 📋 要件定義書
└── CLAUDE_CODE_PLAN.md      # 📋 本ファイル
```

---

## 実装フェーズ

### Phase 1: 基本機能 ✅ 完了

| # | タスク | ファイル | 状態 |
|---|--------|----------|------|
| 1.1 | プロジェクト初期化 | `package.json`, `manifest.json`, `tsconfig.json`, `esbuild.config.mjs` | ✅ |
| 1.2 | 型定義作成 | `src/types.ts` | ✅ |
| 1.3 | メインファイル作成 | `src/main.ts` | ✅ |
| 1.4 | Toggl APIクライアント | `src/toggl-api.ts` | ✅ |
| 1.5 | 設定画面作成 | `src/settings.ts` | ✅ |
| 1.6 | ビルド確認 | `pnpm run build` | ✅ |

**Phase 1 実装内容:**
- Toggl API v9 クライアント（認証、Workspace取得、プロジェクト取得、タイムエントリ操作）
- 設定画面UI（API Token、Workspace選択、フォルダ制限、親プロジェクト連携、duration設定、同期設定、status設定）
- プラグイン基盤（設定保存/読込、API初期化）

---

### Phase 2: コア機能 ⬜ 未着手

| # | タスク | ファイル | 説明 |
|---|--------|----------|------|
| 2.1 | サイドパネルView | `src/view.ts` | 初期状態/実行中状態のUI構築 |
| 2.2 | ファイル検出機能 | `src/view.ts` | 現在開いているmarkdownファイル名の取得・表示 |
| 2.3 | タイムエントリ開始 | `src/view.ts` | Toggl APIでエントリ作成、状態保存 |
| 2.4 | タイムエントリ停止 | `src/view.ts` | Toggl APIでエントリ停止 |
| 2.5 | frontmatter操作 | `src/frontmatter.ts` | `toggl_project_id`, `status`の読み書き |
| 2.6 | エントリタイトル生成 | `src/entry-title.ts` | 親プロジェクト連携、リンク解析 |

**Phase 2 実装予定:**
- ItemView を使ったサイドパネル
- プロジェクト選択ドロップダウン
- 開始/停止/終了ボタン
- 経過時間リアルタイム表示
- frontmatter 更新（processFrontMatter API使用）
- Obsidianリンク形式のパース（`[[link]]`, `[[link|alias]]`, `[[folder/link]]`）

---

### Phase 3: 完成機能 ⬜ 未着手

| # | タスク | 説明 |
|---|--------|------|
| 3.1 | duration計算 | 同一プロジェクト/タイトルのエントリ合計時間算出 |
| 3.2 | 終了ボタン実装 | エントリ停止 + duration記録 + status更新 |
| 3.3 | 状態復元機能 | 起動時にTogglの実行中エントリ検出・UI復元 |
| 3.4 | 定期同期 | 3分間隔でToggl APIと同期（実行中のみ） |
| 3.5 | フォルダ制限機能 | 管理対象フォルダ外のファイル判定・警告表示 |

---

### Phase 4: 品質向上 ⬜ 未着手

| # | タスク | 説明 |
|---|--------|------|
| 4.1 | エラーハンドリング | API接続エラー、ファイル削除時の処理 |
| 4.2 | 設定カスタマイズ | statusキー名/値、separator、親プロジェクトキー |
| 4.3 | UIブラッシュアップ | 経過時間リアルタイム表示、アイコン調整 |
| 4.4 | API制限対応 | HTTP 429/402対応、リトライ制御、通知 |

---

## 技術スタック

- **言語**: TypeScript
- **パッケージマネージャ**: pnpm
- **ビルドツール**: esbuild
- **API**: Toggl Track API v9
- **フレームワーク**: Obsidian Plugin API

---

## ビルドコマンド

```bash
# 依存関係インストール
pnpm install

# 開発モード（ウォッチ）
pnpm run dev

# 本番ビルド
pnpm run build
```

---

## 参考リソース

- [Obsidian Developer Documentation](https://docs.obsidian.md/Plugins/Getting+started/Build+a+plugin)
- [Obsidian Sample Plugin](https://github.com/obsidianmd/obsidian-sample-plugin)
- [Toggl Track API v9](https://engineering.toggl.com/docs/)

---

## 次回作業指示

**Phase 2を開始する場合:**
```
Phase 2を開始して。CLAUDE_CODE_PLAN.mdとREQUIREMENTS.mdを参照すること。
```

**特定のタスクを実行する場合:**
```
Phase 2のタスク2.1（サイドパネルView）を実装して。
```
