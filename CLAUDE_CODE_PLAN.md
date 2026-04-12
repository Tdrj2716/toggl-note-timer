# Toggl Note Timer - Claude Code 実行計画書

## プロジェクト概要

**プラグイン名**: Toggl Note Timer
**目的**: ObsidianのサイドパネルからToggl Trackのタイムトラッキングを操作し、markdownファイルと連携する
**要件定義**: `REQUIREMENTS.md` を参照

---

## 現在の状況

**最終更新**: 2025-01-24
**現在のフェーズ**: Phase 2 完了 → Phase 3 待機中

---

## ディレクトリ構成

```
toggl-note-timer/
├── src/
│   ├── main.ts              # ✅ プラグインエントリポイント
│   ├── settings.ts          # ✅ 設定画面
│   ├── toggl-api.ts         # ✅ Toggl API クライアント
│   ├── types.ts             # ✅ 型定義
│   ├── view.ts              # ✅ サイドパネルUI
│   ├── frontmatter.ts       # ✅ frontmatter操作
│   └── entry-title.ts       # ✅ エントリタイトル生成
├── manifest.json            # ✅ プラグインマニフェスト
├── package.json             # ✅ パッケージ設定
├── tsconfig.json            # ✅ TypeScript設定
├── esbuild.config.mjs       # ✅ ビルド設定
├── styles.css               # ✅ ビュースタイル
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

### Phase 2: コア機能 ✅ 完了

| # | タスク | ファイル | 状態 |
|---|--------|----------|------|
| 2.1 | サイドパネルView | `src/view.ts` | ✅ |
| 2.2 | ファイル検出機能 | `src/view.ts` | ✅ |
| 2.3 | タイムエントリ開始 | `src/main.ts` | ✅ |
| 2.4 | タイムエントリ停止 | `src/main.ts` | ✅ |
| 2.5 | frontmatter操作 | `src/frontmatter.ts` | ✅ |
| 2.6 | エントリタイトル生成 | `src/entry-title.ts` | ✅ |

**Phase 2 実装内容:**
- ItemView を使ったサイドパネル（初期状態/実行中状態）
- プロジェクト選択ドロップダウン
- 開始/停止/終了ボタン
- 経過時間リアルタイム表示（1秒更新）
- frontmatter 更新（processFrontMatter API使用）
- Obsidianリンク形式のパース（`[[link]]`, `[[link|alias]]`, `[[folder/link]]`）
- フォルダ制限バリデーション

---

### Phase 3: 完成機能 ⬜ 未着手

| # | タスク | 説明 |
|---|--------|------|
| 3.1 | duration計算 | 同一プロジェクト/タイトルのエントリ合計時間算出（実装済み、テスト必要） |
| 3.2 | 終了ボタン実装 | エントリ停止 + duration記録 + status更新（実装済み、テスト必要） |
| 3.3 | 状態復元機能 | 起動時にTogglの実行中エントリ検出・UI復元 |
| 3.4 | 定期同期 | 3分間隔でToggl APIと同期（実行中のみ） |
| 3.5 | フォルダ制限機能 | 管理対象フォルダ外のファイル判定・警告表示（実装済み、テスト必要） |

---

### Phase 4: 品質向上 ⬜ 未着手

| # | タスク | 説明 |
|---|--------|------|
| 4.1 | エラーハンドリング | API接続エラー、ファイル削除時の処理 |
| 4.2 | 設定カスタマイズ | statusキー名/値、separator、親プロジェクトキー（実装済み） |
| 4.3 | UIブラッシュアップ | 経過時間リアルタイム表示、アイコン調整 |
| 4.4 | API制限対応 | HTTP 429/402対応、リトライ制御、通知 |

---

## コミット履歴

```
41efc4e feat: Integrate Phase 2 components
dfad66a feat: Add entry title generator
ec27624 feat: Add frontmatter manager
8d10423 feat: Add side panel view
15bdb3f docs: Add requirements and implementation plan
3781add feat: Add main plugin class
6daca36 feat: Add settings tab UI
a410a2a feat: Add Toggl API client
7a6bc94 feat: Add type definitions
49704d9 chore: Initialize project structure
```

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

## 動作確認手順

1. `pnpm run dev` でウォッチモード開始
2. Obsidianで test_vault を開く
3. Settings → Community plugins → Toggl Note Timer を有効化
4. 左サイドバーの時計アイコンをクリックしてパネルを開く
5. Settings → Toggl Note Timer で API Token を設定

---

## 参考リソース

- [Obsidian Developer Documentation](https://docs.obsidian.md/Plugins/Getting+started/Build+a+plugin)
- [Obsidian Sample Plugin](https://github.com/obsidianmd/obsidian-sample-plugin)
- [Toggl Track API v9](https://engineering.toggl.com/docs/)

---

## 次回作業指示

**Phase 3を開始する場合:**
```
Phase 3を開始して。CLAUDE_CODE_PLAN.mdとREQUIREMENTS.mdを参照すること。
```

**特定のタスクを実行する場合:**
```
Phase 3のタスク3.3（状態復元機能）を実装して。
```
