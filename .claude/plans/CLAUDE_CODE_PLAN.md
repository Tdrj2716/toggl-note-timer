# Toggl Note Timer - 実装計画

## 概要

ObsidianノートからTogglタイムトラッキングを直接操作するプラグイン。ノート単位で時間を記録し、frontmatterに記録を残す。

---

## 1. コア機能

### 1.1 タイマー操作

| 機能 | 説明 | ステータス |
|------|------|----------|
| タイマー開始 | アクティブノートでTogglエントリを開始 | ✅ 実装済 |
| タイマー停止 | 実行中エントリを一時停止 | ✅ 実装済 |
| タイマー終了 | エントリを停止し、合計時間を計算 | ✅ 実装済 |
| 外部停止検知 | Togglアプリで停止された場合の同期 | ✅ 実装済 |

### 1.2 Frontmatter管理

| フィールド | 説明 | ステータス |
|-----------|------|----------|
| status | タスクステータス（in progress/pending/done） | ✅ 実装済 |
| duration | 合計作業時間（単位: 秒/分/時間、加算対応） | ✅ 実装済 |
| project | 親プロジェクト（wikiリンク対応） | ✅ 実装済 |

### 1.3 エントリタイトル生成

| 機能 | 説明 | ステータス |
|------|------|----------|
| ファイル名をタイトルに | basename使用 | ✅ 実装済 |
| 親プロジェクト連結 | frontmatterから親プロジェクト取得 | ✅ 実装済 |
| セパレータ設定 | none/space/slash/custom | ✅ 実装済 |

---

## 2. アーキテクチャ

```
src/
├── main.ts              # プラグインエントリポイント
├── types.ts             # 型定義
├── settings.ts          # 設定画面
├── view.ts              # サイドパネルUI
├── toggl-api.ts         # Toggl API クライアント
├── frontmatter.ts       # Frontmatter操作
└── entry-title.ts       # タイトル生成
```

### 2.1 依存関係

```
TogglNoteTimerPlugin (main.ts)
    ├── TogglApi (toggl-api.ts)
    ├── FrontmatterManager (frontmatter.ts)
    │       └── Settings
    └── EntryTitleGenerator (entry-title.ts)
            └── FrontmatterManager
```

---

## 3. Toggl API

### 3.1 エンドポイント

| メソッド | エンドポイント | 用途 |
|---------|---------------|------|
| GET | /me | ユーザー情報取得 |
| GET | /workspaces | ワークスペース一覧 |
| GET | /workspaces/{id}/projects | プロジェクト一覧 |
| GET | /me/time_entries/current | 実行中エントリ取得 |
| POST | /workspaces/{id}/time_entries | エントリ作成 |
| PATCH | /workspaces/{id}/time_entries/{id}/stop | エントリ停止 |
| GET | /me/time_entries | エントリ履歴取得 |

### 3.2 エラーハンドリング

| ステータス | エラータイプ | 対応 |
|-----------|-------------|------|
| 429, 402 | rate_limited | 待機してリトライ |
| 401, 403 | unauthorized | トークン確認を促す |
| 404 | not_found | 外部停止として処理継続 |
| 500+ | server_error | リトライ |
| 0 | network_error | 接続確認を促す |

---

## 4. 設定項目

### 4.1 必須設定

| 設定 | 説明 |
|------|------|
| apiToken | Toggl APIトークン |
| workspaceId | ワークスペースID |

### 4.2 オプション設定

| 設定 | デフォルト | 説明 |
|------|-----------|------|
| folderRestrictionEnabled | false | フォルダ制限 |
| targetFolder | '' | 対象フォルダ |
| parentProjectEnabled | false | 親プロジェクト機能 |
| parentProjectKey | 'project' | 親プロジェクトのfrontmatterキー |
| separatorType | 'slash' | タイトルセパレータ |
| customSeparator | '' | カスタムセパレータ |
| durationPeriodDays | 7 | duration計算期間 |
| durationKey | 'duration' | durationのfrontmatterキー名 |
| durationUnit | 'second' | duration値の単位（second/minute/hour） |
| syncIntervalMinutes | 3 | 同期間隔 |
| statusEnabled | true | ステータス更新有効 |
| statusKey | 'status' | ステータスキー |
| statusValueStart | 'in progress' | 開始時の値 |
| statusValueStop | 'pending' | 停止時の値 |
| statusValueEnd | 'done' | 終了時の値 |

---

## 5. テスト

### 5.1 テストフレームワーク

- **Vitest** - ESM/TypeScriptネイティブサポート

### 5.2 テスト構成

```
tests/
├── setup.ts
├── mocks/
│   ├── obsidian.ts
│   ├── obsidian-mock.ts
│   └── fixtures.ts
├── unit/
│   ├── toggl-api-error.test.ts
│   ├── toggl-api.test.ts
│   ├── frontmatter.test.ts
│   └── entry-title.test.ts
└── integration/
    └── timer-lifecycle.test.ts
```

### 5.3 カバレッジ目標

| ファイル | 目標 | 現状 |
|---------|------|------|
| toggl-api.ts | 100% | 100% |
| frontmatter.ts | 95%+ | 98.73% |
| entry-title.ts | 100% | 100% |

---

## 6. 今後の改善案

### 6.1 同時開始防止（要実装）

```typescript
// 問題: 素早く2回クリックで複数エントリ作成
// 解決: isStartingフラグでロック
private isStarting = false;

async startTimer(file: TFile, projectId: number): Promise<void> {
  if (this.isStarting || this.runningState.entryId) {
    return;
  }
  this.isStarting = true;
  try {
    // ... 開始処理
  } finally {
    this.isStarting = false;
  }
}
```

### 6.2 外部停止時のfrontmatter更新（要修正）

```typescript
// 問題: 404エラー時にfrontmatterが更新されない
// 解決: 404を正常フローとして処理継続
async stopTimer(): Promise<void> {
  try {
    await this.api.stopEntry(...);
  } catch (error) {
    if (error instanceof TogglApiError && error.errorType === 'not_found') {
      console.log('Entry already stopped externally');
    } else {
      throw error;
    }
  }
  // 以下は常に実行
  // frontmatter更新、状態クリア
}
```

### 6.3 追加機能案

| 機能 | 優先度 | 説明 |
|------|--------|------|
| タグサポート | 中 | Togglタグをfrontmatterから設定 |
| 時間表示フォーマット | 低 | HH:MM:SS形式で表示 |
| 履歴表示 | 低 | サイドパネルで過去のエントリ表示 |
| ショートカット | 中 | Ctrl+Shift+T で開始/停止切替 |

---

## 7. 関連ファイル

- [テスト実装計画](./test-implementation-plan.md)

---

## 8. コマンド

```bash
# 開発
pnpm dev

# ビルド
pnpm build

# テスト
pnpm test
pnpm test:watch
pnpm test:coverage
```
