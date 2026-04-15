# Toggl Note Timer - Claude Code 実行計画書

## プロジェクト概要

**プラグイン名**: Toggl Note Timer
**目的**: ObsidianのサイドパネルからToggl Trackのタイムトラッキングを操作し、markdownファイルと連携する
**要件定義**: `REQUIREMENTS.md` を参照

---

## 現在の状況

**最終更新**: 2025-01-24
**現在のフェーズ**: Phase 4 完了 - 全フェーズ完了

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
├── .gitignore               # ✅ Git除外設定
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

---

### Phase 3: 完成機能 ✅ 完了

| # | タスク | 説明 | 状態 |
|---|--------|------|------|
| 3.1 | duration計算 | 同一プロジェクト/タイトルのエントリ合計時間算出 | ✅ |
| 3.2 | 終了ボタン実装 | エントリ停止 + duration記録 + status更新 | ✅ |
| 3.3 | 状態復元機能 | 起動時にTogglの実行中エントリ検出・UI復元 | ✅ |
| 3.4 | 定期同期 | 設定可能な間隔でToggl APIと同期（実行中のみ） | ✅ |
| 3.5 | フォルダ制限機能 | 管理対象フォルダ外のファイル判定・警告表示 | ✅ |

---

### Phase 4: 品質向上 ✅ 完了

| # | タスク | 説明 | 状態 |
|---|--------|------|------|
| 4.1 | エラーハンドリング強化 | エラータイプ分類、ユーザーフレンドリーなメッセージ | ✅ |
| 4.2 | UIブラッシュアップ | タイマー表示改善、ボタンスタイル、警告表示 | ✅ |
| 4.3 | API制限対応強化 | レート制限時の通知、エラータイプ別処理 | ✅ |
| 4.4 | セキュリティ | data.jsonをgitignoreに追加 | ✅ |

**Phase 4 実装内容:**
- エラータイプ分類（rate_limited, unauthorized, not_found, server_error, network_error）
- ユーザーフレンドリーなエラーメッセージ表示
- タイマー表示のデザイン改善（アクセントカラー、monospaceフォント）
- 警告メッセージのスタイル改善
- ボタンのdisabled状態改善
- data.jsonをgitignoreに追加（APIトークン保護）

---

## コミット履歴

```
279c2ee chore: Add data.json to gitignore
03204cc style: Improve UI design
45fed52 feat: Use user-friendly error messages
4b93394 feat: Enhance API error handling
a0c9d99 docs: Update plan - Phase 3 complete
12e0c4a feat: Add state restoration and periodic sync
4095592 docs: Update plan - Phase 2 complete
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
6. Workspaceを選択してプロジェクトを読み込む
7. markdownファイルを開いてタイマーをテスト

---

## 実装済み機能一覧

### サイドパネル機能
- プロジェクト選択ドロップダウン
- 現在のファイル表示
- 開始/停止/終了ボタン
- 経過時間リアルタイム表示（1秒更新）
- フォルダ制限警告表示

### Toggl連携
- API Token認証
- Workspace選択
- プロジェクト取得
- タイムエントリ作成・停止
- duration計算（過去N日間の合計）

### frontmatter操作
- toggl_project_id記録
- status更新（in progress / pending / done）
- duration記録
- 親プロジェクト連携（オプション）

### 状態管理
- 実行中状態のローカル保存
- 起動時の状態復元
- 定期同期（設定可能な間隔）
- 外部変更の検出と通知

### エラーハンドリング
- APIエラーのタイプ別分類
- ユーザーフレンドリーなエラーメッセージ
- レート制限時の適切な通知

---

## 参考リソース

- [Obsidian Developer Documentation](https://docs.obsidian.md/Plugins/Getting+started/Build+a+plugin)
- [Obsidian Sample Plugin](https://github.com/obsidianmd/obsidian-sample-plugin)
- [Toggl Track API v9](https://engineering.toggl.com/docs/)

---

## 開発完了

全4フェーズの実装が完了しました。プラグインは以下の機能を提供します：

1. **タイムトラッキング**: Obsidianから直接Toggl Trackのタイマーを開始・停止
2. **ファイル連携**: markdownファイルとタイムエントリを紐付け
3. **frontmatter更新**: 自動的にstatus、duration、project_idを記録
4. **状態同期**: 起動時の状態復元、定期同期、外部変更の検出
5. **エラー処理**: ユーザーフレンドリーなエラーメッセージ

今後の拡張案：
- 複数ファイルの同時トラッキング対応
- タグ機能のサポート
- レポート表示機能
- キーボードショートカット追加
