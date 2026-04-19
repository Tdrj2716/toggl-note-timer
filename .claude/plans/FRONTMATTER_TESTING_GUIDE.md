# Frontmatter Parent Project - 実装とテスト計画

## 実装概要

### API仕様 (Obsidian v1.4.0+)

```typescript
interface CachedMetadata {
    frontmatter?: FrontMatterCache;
    frontmatterLinks?: FrontmatterLinkCache[];  // v1.4.0以降
}

interface FrontmatterLinkCache extends Reference {
    key: string;  // frontmatterのどのフィールドか
}

interface Reference {
    link: string;         // リンク先 (例: "ProjectNote")
    original: string;     // 元の記述 (例: "[[ProjectNote]]")
    displayText?: string; // エイリアス
}
```

### 実装方針

1. **優先順位1: frontmatterLinks使用** (v1.4.0+の公式API)
   - Obsidianが自動的にWikilinksをパース
   - `key`プロパティで対象フィールドを特定
   - `link`プロパティでリンク先を取得

2. **優先順位2: frontmatterフォールバック**
   - プレーンテキスト値に対応
   - 古いバージョンとの互換性
   - 手動での`[[...]]`パース

## ユニットテスト

### テストケース (tests/unit/frontmatter.test.ts)

#### frontmatterLinks経由のテスト
- ✅ シンプルなリンク: `[[ProjectNote]]`
- ✅ パス付きリンク: `[[folder/subfolder/ProjectNote]]`
- ✅ ヘッダ参照付き: `[[ProjectNote#Section]]`
- ✅ frontmatterLinksが優先される
- ✅ 異なるkeyのlinkは無視される

#### フォールバックのテスト
- ✅ プレーンテキスト値
- ✅ 手動パースでのWikilink形式
- ✅ パス/エイリアス/ヘッダの処理

### テスト実行

```bash
npm test tests/unit/frontmatter.test.ts
```

## UI検証テスト

### テスト環境準備

1. **Obsidianバージョン確認**
   ```
   Settings > About > App version
   v1.4.0以降であることを確認
   ```

2. **プラグイン設定**
   - Parent Project機能を有効化
   - Parent Project Keyを`project`に設定（デフォルト）

### 検証ケース

#### ケース1: シンプルなWikilink

**ノートのfrontmatter:**
```yaml
---
project: "[[My Project]]"
---
```

**期待結果:** "My Project"が取得される

**検証方法:**
1. 上記のfrontmatterを持つノートを作成
2. Toggl Note Timerプラグインでタイマー開始
3. Togglダッシュボードでプロジェクト名を確認

#### ケース2: パス付きWikilink

**ノートのfrontmatter:**
```yaml
---
project: "[[Projects/Work/Client Project]]"
---
```

**期待結果:** "Client Project"が取得される（ファイル名のみ）

#### ケース3: エイリアス付きWikilink

**ノートのfrontmatter:**
```yaml
---
project: "[[My Project|プロジェクト]]"
---
```

**期待結果:** "My Project"が取得される（エイリアスは無視）

#### ケース4: ヘッダ参照付きWikilink

**ノートのfrontmatter:**
```yaml
---
project: "[[My Project#Overview]]"
---
```

**期待結果:** "My Project"が取得される（ヘッダは無視）

#### ケース5: プレーンテキスト

**ノートのfrontmatter:**
```yaml
---
project: Simple Project Name
---
```

**期待結果:** "Simple Project Name"が取得される

#### ケース6: Obsidian UIからの入力

**手順:**
1. Obsidianのfrontmatter (Properties) UIを開く
2. `project`フィールドに`[[`を入力
3. サジェストから既存ノートを選択

**期待結果:**
- Obsidianが自動的に引用符を追加
- frontmatterLinksに正しくパースされる
- プロジェクト名が正しく取得される

### デバッグ方法

プラグインにデバッグログを追加する場合:

```typescript
// src/frontmatter.ts の getParentProject メソッド内
async getParentProject(file: TFile): Promise<string | null> {
    if (!this.settings.parentProjectEnabled) {
        return null;
    }

    const cache = this.app.metadataCache.getFileCache(file);
    console.log('Cache:', cache);
    console.log('frontmatterLinks:', cache?.frontmatterLinks);
    console.log('frontmatter:', cache?.frontmatter);

    // ... 既存のコード
}
```

開発者コンソール (Ctrl/Cmd + Shift + I) でログを確認。

## 既知の問題と対応

### 問題1: frontmatterLinksが空

**原因:** Obsidian v1.4.0未満、またはキャッシュが更新されていない

**対応:**
- Obsidianバージョンを確認
- ノートを再度開く（キャッシュ再生成）
- フォールバック実装が自動的に機能

### 問題2: リンク先ノートが存在しない

**原因:** 壊れたリンク

**対応:**
- frontmatterLinksは壊れたリンクでも生成される
- リンク先の存在確認は不要（ファイル名のみ使用）

### 問題3: 複数リンクの扱い

**現在の実装:** 最初のリンクのみ使用

**将来の拡張案:**
- 配列値への対応
- 複数プロジェクトの扱い

## 参考資料

- [Obsidian API Documentation](https://docs.obsidian.md/Reference/TypeScript+API/MetadataCache)
- [MetadataCache](https://github.com/obsidianmd/obsidian-api/blob/master/obsidian.d.ts)
- [Obsidian Forum: Internal links in Frontmatter](https://forum.obsidian.md/t/internal-links-in-frontmatter-do-work-without-quotes-after-all/91106)
- [DeepWiki: MetadataCache and Link Resolution](https://deepwiki.com/obsidianmd/obsidian-api/2.4-metadatacache-and-link-resolution)

## まとめ

### 実装の特徴
1. ✅ Obsidian公式API (frontmatterLinks) を優先使用
2. ✅ プレーンテキストへのフォールバック対応
3. ✅ 古いバージョンとの互換性維持
4. ✅ 包括的なユニットテスト

### 検証チェックリスト
- [ ] ユニットテストが全てパス
- [ ] Obsidian v1.4.0+でWikilinkが動作
- [ ] UIからの入力が正しく機能
- [ ] プレーンテキスト値も動作
- [ ] エラーなくフォールバックが機能
