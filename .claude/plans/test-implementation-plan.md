# Toggl Note Timer テスト実装計画

## 概要

タイマー開始/停止/終了機能のテスト項目とテストコード実装計画

---

## 1. テストフレームワーク選定

**推奨: Vitest**

| 項目 | Vitest | Jest |
|------|--------|------|
| TypeScript | ネイティブサポート | ts-jest必要 |
| ESM | ネイティブサポート | 追加設定必要 |
| 速度 | 高速（esbuild使用） | 標準 |
| 設定 | 最小限 | 複雑 |

**追加依存関係:**
```json
{
  "devDependencies": {
    "vitest": "^2.0.0",
    "@vitest/coverage-v8": "^2.0.0"
  }
}
```

---

## 2. テストディレクトリ構成

```
toggl-note-timer/
├── tests/
│   ├── setup.ts                    # グローバル設定・モック
│   ├── mocks/
│   │   ├── obsidian.ts             # Obsidian APIモック
│   │   └── fixtures.ts             # テストフィクスチャ
│   ├── unit/
│   │   ├── toggl-api.test.ts       # TogglApi テスト
│   │   ├── toggl-api-error.test.ts # エラー処理テスト
│   │   ├── frontmatter.test.ts     # Frontmatter テスト
│   │   └── entry-title.test.ts     # タイトル生成テスト
│   └── integration/
│       └── timer-lifecycle.test.ts # タイマー操作テスト
└── vitest.config.ts
```

---

## 3. テスト項目一覧

### 3.1 TogglApiError（純粋関数）

| テスト項目 | 説明 |
|-----------|------|
| determineErrorType - 429 | rate_limitedを返す |
| determineErrorType - 402 | rate_limitedを返す |
| determineErrorType - 401/403 | unauthorizedを返す |
| determineErrorType - 404 | not_foundを返す |
| determineErrorType - 500系 | server_errorを返す |
| determineErrorType - 0 | network_errorを返す |
| getUserFriendlyMessage | 各エラータイプの日本語メッセージ |

### 3.2 TogglApi

| テスト項目 | 説明 |
|-----------|------|
| getAuthHeader | Basic認証ヘッダー生成 |
| getMe - 成功 | ユーザー情報取得 |
| getMe - 401 | TogglApiError発生 |
| startEntry - 成功 | エントリ作成 |
| startEntry - projectIdなし | **projectIdを渡さない場合も正常動作（Togglはプロジェクトなしエントリを許可）** |
| stopEntry - 成功 | エントリ停止 |
| stopEntry - 既に停止済み (404) | TogglApiError発生（呼び出し元でハンドリング必要） |
| getCurrentEntry - 実行中 | エントリ取得 |
| getCurrentEntry - なし | null返却 |
| calculateDuration | 合計時間計算 |
| validateToken - 有効 | true返却 |
| validateToken - 無効 | false返却 |
| rate limiting - 429 | isRateLimited: true |
| network error | statusCode: 0 |

### 3.3 FrontmatterManager

| テスト項目 | 説明 |
|-----------|------|
| parseProjectValue - 文字列 | そのまま返却 |
| parseProjectValue - [[link]] | ファイル名抽出 |
| parseProjectValue - [[path/link]] | パスからファイル名抽出 |
| parseProjectValue - [[link\|alias]] | エイリアス無視 |
| parseProjectValue - [[link#header]] | ヘッダー無視 |
| parseProjectValue - 複数リンク | null返却 |
| onStart | toggl_project_id, status設定 |
| onStop | status更新 |
| onEnd | duration, status設定 |
| getParentProject - 無効時 | null返却 |

### 3.4 EntryTitleGenerator

| テスト項目 | 説明 |
|-----------|------|
| getSeparator - none | 空文字 |
| getSeparator - space | スペース |
| getSeparator - slash | / |
| getSeparator - custom | カスタム値 |
| generateTitle - 親なし | ファイル名のみ |
| generateTitle - 親あり | 親プロジェクト/ファイル名 |

### 3.5 タイマーライフサイクル（統合テスト）

| テスト項目 | 説明 |
|-----------|------|
| startTimer - 成功 | API呼出、状態更新、frontmatter更新 |
| startTimer - APIエラー | 状態は更新されない |
| startTimer - レート制限 | isRateLimited検証 |
| stopTimer - 成功 | 停止、frontmatter更新、状態クリア |
| stopTimer - 実行中なし | 通知のみ |
| stopTimer - ファイル削除済 | 状態クリアのみ |
| **stopTimer - 外部で既に停止済み** | **API 404でもfrontmatterは停止状態に更新、状態クリア** |
| endTimer - 成功 | 停止、duration計算、frontmatter更新 |
| **endTimer - 外部で既に停止済み** | **API 404でもfrontmatterは完了状態に更新（durationは計算）** |

### 3.6 エッジケース

| テスト項目 | 説明 |
|-----------|------|
| 空のfrontmatter | エラーなし処理 |
| 不正なwikiリンク | null返却 |
| 特殊文字含むプロジェクト名 | 正常処理 |
| **同時start呼出** | **ユーザーが素早く2回クリック / 2ファイルで同時開始 → 2回目はブロックまたはエラー（複数エントリ作成を防止）** |
| ファイルリネーム中 | 追跡継続 |

#### 3.6.1 同時start呼出の詳細

**問題シナリオ:**
1. ユーザーが「開始」ボタンを素早く2回クリック
2. 1回目のstartTimerがAPI呼び出し中（await中）
3. 2回目のstartTimerが呼ばれる
4. 結果：複数のタイムエントリがTogglに作成される

**解決策（要実装）:**
- `isStarting`フラグでロック機構を追加
- または、runningState.entryIdが存在する場合は開始をスキップ

#### 3.6.2 外部停止済みエントリのハンドリング（要実装）

**問題シナリオ:**
1. ObsidianでタイマーがrunningState.entryIdを持っている
2. ユーザーがTogglアプリ/Webでエントリを停止
3. Obsidianで「停止」をクリック
4. API呼び出しが404エラー（既に停止済み）
5. **現状:** frontmatterが更新されない

**修正方針（src/main.ts）:**
```typescript
async stopTimer(): Promise<void> {
  // ...
  try {
    await this.api.stopEntry(...);
  } catch (error) {
    // 404の場合は外部で停止済み - フロー継続
    if (error instanceof TogglApiError && error.errorType === 'not_found') {
      console.log('Entry already stopped externally');
    } else {
      this.showError(error, 'Failed to stop timer');
      throw error;
    }
  }

  // 以下は常に実行（APIエラーでも）
  if (this.runningState.filePath && this.frontmatterManager) {
    // frontmatter更新
  }
  // 状態クリア
}
```

---

## 4. モック戦略

### 4.1 Obsidian APIモック

```typescript
// tests/mocks/obsidian.ts
export const createMockApp = () => ({
  vault: { getAbstractFileByPath: vi.fn() },
  fileManager: { processFrontMatter: vi.fn() },
  metadataCache: { getFileCache: vi.fn() },
});

export const createMockTFile = (overrides) => ({
  path: 'test/note.md',
  basename: 'note',
  extension: 'md',
  ...overrides,
});
```

### 4.2 HTTPリクエストモック

```typescript
// tests/setup.ts
vi.mock('obsidian', () => ({
  requestUrl: vi.fn(),
  Notice: vi.fn(),
  Plugin: class {},
}));
```

---

## 5. 設定ファイル

### vitest.config.ts

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/view.ts', 'src/settings.ts'],
    },
  },
});
```

### package.json scripts

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage"
  }
}
```

---

## 6. 実装ファイル

| ファイル | 作成/修正 |
|---------|----------|
| `vitest.config.ts` | 新規作成 |
| `tests/setup.ts` | 新規作成 |
| `tests/mocks/obsidian.ts` | 新規作成 |
| `tests/mocks/fixtures.ts` | 新規作成 |
| `tests/unit/toggl-api-error.test.ts` | 新規作成 |
| `tests/unit/toggl-api.test.ts` | 新規作成 |
| `tests/unit/frontmatter.test.ts` | 新規作成 |
| `tests/unit/entry-title.test.ts` | 新規作成 |
| `tests/integration/timer-lifecycle.test.ts` | 新規作成 |
| `package.json` | scripts追加 |

---

## 7. 検証方法

```bash
# テスト実行
pnpm test

# ウォッチモード
pnpm test:watch

# カバレッジ確認
pnpm test:coverage
```

**目標カバレッジ:** 80%以上（UI以外のビジネスロジック）

---

## 8. 実装順序

1. **Setup** - Vitest設定、モック作成
2. **純粋関数テスト** - TogglApiError, getSeparator, parseProjectValue
3. **APIテスト** - TogglApi全メソッド
4. **統合テスト** - startTimer/stopTimer/endTimer
5. **エッジケース** - カバレッジ向上
