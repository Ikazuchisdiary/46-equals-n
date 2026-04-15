# 46=ん

`46=ん` は、50音表の基本46文字を `1` から順に番号づけし、表示された番号列に対応するひらがなのことばを答える練習ゲームです。

例:

- `5, 6, 12` → `おかし`

## 特徴

- 名詞・動詞・形容詞を中心に、約1000語のことばを出題します
- 対象文字は `あ` から `ん` までの基本46文字です
- `番号→ことば` と `ことば→番号` の2モードを切り替えられます
- 文字数は固定せず、全語彙からランダムに出題します
- カタカナ入力や空白・読点まじりでも答え判定できます
- Cloudflare Pages の静的公開を前提に、公開ファイルを `public/` にまとめています
- `を` を含むごく少数の定型表現も入れて、基本46文字がすべて出題対象になるようにしています

## ローカル確認

`public/index.html` をブラウザで開くだけで遊べます。

簡易サーバーで確認する場合:

```bash
python3 -m http.server 8788 --directory public
```

語彙データを再生成する場合:

```bash
node scripts/build-word-bank.mjs
```

## Cloudflare Pages

Git 連携でデプロイする場合の想定:

- Build command: `exit 0`
- Build output directory: `public`

Direct Upload を使う場合:

```bash
npx wrangler pages deploy public
```

## ディレクトリ構成

- `public/index.html`: 画面
- `public/style.css`: スタイル
- `public/script.js`: 出題ロジック
- `public/words.js`: 生成済み語彙データ
- `public/_headers`: Cloudflare Pages 用ヘッダー設定
- `scripts/build-word-bank.mjs`: 語彙データ生成スクリプト

## 語彙データの出典

- JMdict common-only: <https://www.edrdg.org/jmdict/j_jmdict.html>
- 頻度順位づけ: <https://github.com/hingston/japanese>
