# Toggl Note Timer - Claude開発ガイド

ObsidianノートとToggl Trackを連携させ、ノート単位で時間をトラッキングするプラグイン。

---

## アーキテクチャ

### ディレクトリ構成

```
toggl-note-timer/
├── src/
│   ├── main.ts              # エントリポイント、状態管理
│   ├── types.ts             # 型定義
│   ├── settings.ts          # 設定画面UI
│   ├── view.ts              # サイドパネルUI
│   ├── toggl-api.ts         # Toggl API クライアント
│   ├── frontmatter.ts       # Frontmatter操作、duration加算ロジック
│   └── entry-title.ts       # タイトル生成、親プロジェクト連携
├── tests/                   # ユニット/統合テスト、モック
├── .claude/plans/          # 設計ドキュメント
└── README.md               # ユーザー向けドキュメント
```

### 依存関係

```
TogglNoteTimerPlugin (main.ts)
    ├── TogglApi (toggl-api.ts)
    ├── FrontmatterManager (frontmatter.ts)
    │       └── convertDuration() - 単位変換
    └── EntryTitleGenerator (entry-title.ts)
            └── FrontmatterManager
```

---

## 重要な実装詳細

### Duration加算ロジック (`src/frontmatter.ts:106-132`)

- 既存値が非負（`>= 0`）→ 加算
- 既存値が負または非数値 → 置き換え、警告

### 親プロジェクト取得 (`src/frontmatter.ts:49-74`)

Wikilink形式（`[[ProjectName]]`）を`metadataCache.getFileCache()`と`frontmatterLinks`で解析。

---

## 開発ガイド

### ビルド・テスト

```bash
pnpm dev      # 開発モード
pnpm build    # ビルド
pnpm test     # テスト実行
```

---

## 関連ドキュメント

- **[REQUIREMENTS.md](.claude/plans/REQUIREMENTS.md)** - 要件定義書
- **[CLAUDE_CODE_PLAN.md](.claude/plans/CLAUDE_CODE_PLAN.md)** - 実装計画
- **[test-implementation-plan.md](.claude/plans/test-implementation-plan.md)** - テスト計画
- **[FRONTMATTER_TESTING_GUIDE.md](.claude/plans/FRONTMATTER_TESTING_GUIDE.md)** - Frontmatterテストガイド
