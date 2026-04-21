# Toggl Note Timer 要件定義書

## 概要

**プラグイン名**: Toggl Note Timer

ObsidianのサイドパネルからToggl Trackのタイムトラッキングを操作し、markdownファイルと連携するプラグインを開発する。現在開いているノートのファイル名でToggl上にタイムエントリを作成し、作業時間をfrontmatterに記録する。

## 機能要件

### 1. サイドパネルUI

#### 1.1 配置
- 右サイドパネルに配置する

#### 1.2 初期状態（待機中）
以下の要素を表示する：
- **プロジェクト選択**: Toggl Trackから取得したプロジェクト一覧をドロップダウン形式で表示
- **現在のファイル表示**: 現在Obsidianで開いているmarkdownファイル名を表示
- **開始ボタン**: タイムエントリを開始する
- **警告表示エリア**: 条件を満たさない場合に警告メッセージを表示

#### 1.3 開始不可状態
以下の条件で警告を表示し、開始ボタンを無効化（disabled）する：
- **管理対象フォルダ制限が有効** かつ **現在のファイルが管理対象フォルダ外**
- **ファイルが開かれていない**（markdownファイル以外、またはファイル未選択）

警告メッセージ: 「管理対象のフォルダからファイルを選択してください」

#### 1.3 実行中状態
以下の要素を表示する：
- **経過時間表示**: 開始時刻からの経過時間をリアルタイム表示（ローカル計算、1秒更新）
- **現在のプロジェクト名**: 選択中のTogglプロジェクト名
- **現在のファイル名**: 選択中のmarkdownファイル名
- **停止ボタン**: タイムエントリを停止し、初期状態に戻る
- **終了ボタン**: タイムエントリを停止し、durationをfrontmatterに記録後、初期状態に戻る

### 2. Toggl Track連携

#### 2.1 認証
- Toggl API Token を使用した認証
- API Tokenはプラグイン設定画面で入力

#### 2.2 Workspace選択
- API経由でユーザーが所属するWorkspace一覧を取得
- プラグイン設定画面でドロップダウンから選択

#### 2.3 プロジェクト取得
- 選択されたWorkspace内のプロジェクト一覧を取得
- サイドパネルのドロップダウンに表示

#### 2.4 タイムエントリ操作
- **開始**: エントリタイトル生成ルールに従ってタイムエントリを作成
- **停止**: 実行中のタイムエントリを停止
- **duration取得**: 同一プロジェクト・同一タイトルのエントリの合計時間を取得

#### 2.5 エントリタイトル生成ルール

タイムエントリのタイトル（description）は以下のルールで生成する：

**基本形式**: `{親プロジェクト名}{separator}{選択ファイル名}`

##### 親プロジェクト連携の判定

選択ファイルのfrontmatterに`project`（キー名はカスタマイズ可能）が設定されている場合、その値を親プロジェクト名として使用する。

| projectの値 | エントリタイトル |
|-------------|----------------|
| 文字列（例: `"ProjectA"`） | `ProjectA/選択ファイル名` |
| 単一リンク（例: `"[[ProjectA]]"`） | `ProjectA/選択ファイル名` |
| 複数リンク（例: `"[[A]], [[B]]"`） | `選択ファイル名`のみ |
| YAML配列（例: `[A, B]`） | `選択ファイル名`のみ |
| 空・未設定 | `選択ファイル名`のみ |

##### リンク形式の対応

以下の全てのObsidianリンク形式に対応し、ファイル名のみを抽出する：

| 形式 | 例 | 抽出結果 |
|------|----|--------------------|
| 基本リンク | `[[ProjectA]]` | `ProjectA` |
| 表示名付き | `[[ProjectA\|プロジェクトA]]` | `ProjectA` |
| パス付き | `[[folder/ProjectA]]` | `ProjectA` |
| 見出しリンク | `[[ProjectA#Section]]` | `ProjectA` |

##### Separator設定

親プロジェクト名と選択ファイル名の間の区切り文字：

| 設定値 | 結果例 |
|--------|--------|
| `/`（デフォルト） | `ProjectA/TaskB` |
| 半角スペース | `ProjectA TaskB` |
| なし | `ProjectATaskB` |
| カスタム（例: ` > `） | `ProjectA > TaskB` |

##### ネスト対応
- 1階層のみ対応（親プロジェクトのprojectは参照しない）

### 3. ファイル連携

#### 3.1 管理対象フォルダ
- プラグイン設定画面でフォルダパスを指定
- **フォルダ制限の有効/無効を設定可能**
- 有効時: 指定フォルダ内のmarkdownファイルのみがトラッキング対象
- 無効時: 全てのmarkdownファイルがトラッキング対象

#### 3.2 frontmatter操作

**開始ボタン押下時:**
```yaml
---
status: "in progress"
---
```

**停止ボタン押下時:**
```yaml
---
status: "pending"
---
```

**終了ボタン押下時:**
```yaml
---
status: "done"
duration: 3600  # 設定された単位での合計時間
---
```

- `duration`が既に存在する場合:
  - 常にTogglからの累積合計値で**置き換え**（Togglが真のデータソース）
  - 既存値が負の数値または数値以外の場合は警告を表示
  - 注: `calculateDuration()`が過去N日間の合計を返すため、加算不要
- `duration`のキー名と単位（秒/分/時間）はプラグイン設定でカスタマイズ可能
- `status`が既に存在する場合は上書きする
- `status`のキー名と各値はプラグイン設定でカスタマイズ可能
- `status`機能自体の有効/無効もプラグイン設定で選択可能

#### 3.3 status frontmatterの状態遷移

```
[開始] → status: "in progress"（実行中）
   ↓
[停止] → status: "pending"（一時停止、再開可能）
   ↓
[開始] → status: "in progress"（再開）
   ↓
[終了] → status: "done"（完了）
```

- 同じファイルで再度「開始」を押した場合、`status`は`in progress`に戻る
- `pending`状態は「一時停止中、後で再開予定」を意味する

### 4. 状態管理・復元

#### 4.1 実行中状態の検出
- Obsidian起動時にToggl APIで現在実行中のエントリを取得
- ローカルに保存した「最後に開始したファイルパス」と照合
- 一致すれば実行中状態を復元

#### 4.2 ローカル保存データ
以下の情報をObsidianのローカルストレージに保存：
- 最後に開始したファイルパス
- 開始時刻
- 選択されたプロジェクトID

#### 4.3 定期同期
- 実行中のみToggl APIと同期
- **同期間隔: 3分**（Freeプラン制限 30リクエスト/時間 を考慮）
- 同期内容: 実行中エントリの存在確認

### 5. duration計算

#### 5.1 計算対象
- 同一プロジェクトID（`toggl_project_id`で指定）
- 同一ファイル名（description）
- 設定で指定した期間内のエントリ

#### 5.2 期間設定
- デフォルト: 過去7日間
- プラグイン設定画面で日数を変更可能

#### 5.3 計算方法
- Toggl Reports API または Time Entries API で対象エントリを取得
- 各エントリのdurationを合計
- 秒単位で`duration` frontmatterに記録

## 非機能要件

### 6. API制限対応

#### 6.1 Toggl Track API制限（Freeプラン）
- Workspace単位: 30リクエスト/時間/ユーザー
- ユーザー単位: 30リクエスト/時間
- 一般的制限: 1リクエスト/秒

#### 6.2 対応方針
- 定期同期間隔を3分以上に設定
- 経過時間表示はローカル計算（API呼び出し不要）
- HTTP 429/402 レスポンス時はリトライを控え、ユーザーに通知

### 7. エラーハンドリング

#### 7.1 API接続エラー
- 警告通知を表示
- 操作は中断

#### 7.2 ファイル削除・移動時

| 状態 | 押されたボタン | 挙動 |
|------|--------------|------|
| 開始前 | 開始 | エラー通知、エントリ作成しない |
| 実行中 | 停止 | エラー通知、エントリを停止、初期状態へ |
| 実行中 | 終了 | エラー通知、エントリを停止、duration記録なし、初期状態へ |

## 設定項目一覧

### Toggl API設定

| 設定項目 | 説明 | 必須 | デフォルト値 |
|---------|------|------|------------|
| Toggl API Token | 認証用APIトークン | ○ | - |
| Workspace | 対象Workspace（ドロップダウン選択） | ○ | - |

### フォルダ設定

| 設定項目 | 説明 | 必須 | デフォルト値 |
|---------|------|------|------------|
| フォルダ制限を有効化 | 管理対象フォルダ制限のON/OFF | - | OFF |
| 管理対象フォルダ | markdownファイルの格納フォルダパス | △※ | - |

※フォルダ制限有効時のみ必須

### 親プロジェクト連携設定

| 設定項目 | 説明 | 必須 | デフォルト値 |
|---------|------|------|------------|
| 親プロジェクト連携を有効化 | エントリタイトルに親プロジェクト名を付加するON/OFF | - | OFF |
| 親プロジェクトのキー名 | frontmatterのキー名 | - | project |
| Separator | 親プロジェクト名とファイル名の区切り文字 | - | / |
| Separatorタイプ | なし / 半角スペース / `/` / カスタム | - | `/` |
| カスタムSeparator | Separatorタイプが「カスタム」の場合の文字列 | - | - |

### duration設定

| 設定項目 | 説明 | 必須 | デフォルト値 |
|---------|------|------|------------|
| duration計算期間 | 合計対象エントリの期間（日数） | - | 7 |
| durationキー名 | frontmatterのキー名 | - | duration |
| duration単位 | 値の単位（秒/分/時間） | - | second |

### 同期設定

| 設定項目 | 説明 | 必須 | デフォルト値 |
|---------|------|------|------------|
| 同期間隔 | 実行中の同期間隔（分） | - | 3 |

### Status Frontmatter設定

| 設定項目 | 説明 | 必須 | デフォルト値 |
|---------|------|------|------------|
| Status機能を有効化 | status frontmatter操作のON/OFF | - | ON |
| Statusキー名 | frontmatterのキー名 | - | status |
| 開始時の値 | 開始ボタン押下時のstatus値 | - | in progress |
| 停止時の値 | 停止ボタン押下時のstatus値 | - | pending |
| 終了時の値 | 終了ボタン押下時のstatus値 | - | done |

## 技術仕様

### 8. 使用API

#### Toggl Track API v9
- `GET /api/v9/me` - ユーザー情報取得
- `GET /api/v9/workspaces` - Workspace一覧取得
- `GET /api/v9/workspaces/{workspace_id}/projects` - プロジェクト一覧取得
- `GET /api/v9/me/time_entries/current` - 現在実行中のエントリ取得
- `POST /api/v9/workspaces/{workspace_id}/time_entries` - エントリ作成
- `PATCH /api/v9/workspaces/{workspace_id}/time_entries/{time_entry_id}/stop` - エントリ停止
- `GET /api/v9/me/time_entries` - タイムエントリ一覧取得（duration計算用）

### 9. データ構造

#### 9.1 ローカル保存データ（data.json）
```json
{
  "settings": {
    "apiToken": "string",
    "workspaceId": "string",
    "folderRestrictionEnabled": false,
    "targetFolder": "string",
    "durationPeriodDays": 7,
    "syncIntervalMinutes": 3,
    "parentProjectEnabled": false,
    "parentProjectKey": "project",
    "separatorType": "slash",
    "customSeparator": "",
    "statusEnabled": true,
    "statusKey": "status",
    "statusValueStart": "in progress",
    "statusValueStop": "pending",
    "statusValueEnd": "done"
  },
  "runningState": {
    "filePath": "string | null",
    "projectId": "string | null",
    "startTime": "ISO8601 string | null",
    "entryId": "string | null"
  }
}
```

**separatorTypeの値:**
- `"none"` - なし
- `"space"` - 半角スペース
- `"slash"` - `/`（デフォルト）
- `"custom"` - カスタム（customSeparatorの値を使用）

#### 9.2 frontmatter
```yaml
---
project: "[[ParentProject]]"  # 親プロジェクト連携用（オプション）
status: "in progress"  # or "pending" or "done"（キー名・値はカスタマイズ可能）
duration: 3600  # 単位は設定で変更可能（秒/分/時間）
---
```

**エントリタイトル例:**
- `project: "[[ParentProject]]"` の場合 → `ParentProject/現在のファイル名`
- `project: "直接指定"` の場合 → `直接指定/現在のファイル名`
- `project` 未設定の場合 → `現在のファイル名`

**duration置き換えルール:**
- 常にTogglからの累積合計値で置き換え（Togglが真のデータソース）
- 既存値が負の数値または数値以外 → 警告表示（ただし置き換えは実行）

## UI設計

### 10. サイドパネルレイアウト

```
【初期状態（開始可能）】
┌─────────────────────────────┐
│  Toggl Note Timer           │
├─────────────────────────────┤
│                             │
│  プロジェクト               │
│  ┌─────────────────────┐   │
│  │ [ドロップダウン]  ▼ │   │
│  └─────────────────────┘   │
│                             │
│  現在のファイル             │
│  📄 task.md                 │
│                             │
│       [ 開始 ]              │
│                             │
└─────────────────────────────┘

【初期状態（開始不可）】
┌─────────────────────────────┐
│  Toggl Note Timer           │
├─────────────────────────────┤
│                             │
│  プロジェクト               │
│  ┌─────────────────────┐   │
│  │ [ドロップダウン]  ▼ │   │
│  └─────────────────────┘   │
│                             │
│  現在のファイル             │
│  ⚠️ ファイルが選択されて    │
│     いません                │
│                             │
│  ┌─────────────────────┐   │
│  │ ⚠️ 管理対象のフォルダ │   │
│  │ からファイルを選択   │   │
│  │ してください         │   │
│  └─────────────────────┘   │
│                             │
│       [ 開始 ] (disabled)   │
│                             │
└─────────────────────────────┘

【実行中】
┌─────────────────────────────┐
│  Toggl Note Timer           │
├─────────────────────────────┤
│                             │
│  ⏱ 01:23:45                │
│                             │
│  プロジェクト: MyProject    │
│  ファイル: task.md          │
│                             │
│   [ 停止 ]  [ 終了 ]        │
│                             │
└─────────────────────────────┘
```

## 開発環境

### 11. 技術スタック
- TypeScript
- Obsidian API
- Toggl Track API v9

### 12. ディレクトリ構成
```
toggl-note-timer/
├── src/
│   ├── main.ts              # プラグインエントリポイント
│   ├── settings.ts          # 設定画面
│   ├── view.ts              # サイドパネルUI
│   ├── toggl-api.ts         # Toggl API クライアント
│   ├── frontmatter.ts       # frontmatter操作
│   ├── entry-title.ts       # エントリタイトル生成（親プロジェクト連携）
│   └── types.ts             # 型定義
├── manifest.json
├── package.json
├── tsconfig.json
├── esbuild.config.mjs
└── README.md
```

## 実装優先順位

1. **Phase 1: 基本機能**
   - プラグイン基盤構築
   - 設定画面（API Token, Workspace）
   - Toggl API認証・接続

2. **Phase 2: コア機能**
   - サイドパネルUI（初期状態・実行中状態）
   - 現在のファイル検出・表示
   - タイムエントリ開始・停止・終了
   - frontmatter書き込み（toggl_project_id, status）

3. **Phase 3: 完成機能**
   - duration計算・記録
   - 状態復元機能
   - 定期同期
   - フォルダ制限機能

4. **Phase 4: 品質向上**
   - エラーハンドリング強化
   - 設定のカスタマイズ（statusキー名・値）
   - UIブラッシュアップ
   - テスト・デバッグ
