# 所沢キャンパス祭2026 公式HP

HTML・CSS・JavaScriptで構成する静的サイト。編集と確認の手順はREADME.md、公開範囲と保護設定はSECURITY.mdを参照する。

## 編集する場所

- `src/pages/`：16ページのHTML。文章・画像・リンクは対象ページで編集する。
- `src/partials/`：ナビゲーションなどの共有部品。Nunjucksのincludeで組み合わせる。
- `src/styles/`：common.css、pages/、shared/。標準CSSと先頭の@importを使い、CSSにテンプレート記法を混ぜない。
- `src/scripts/`：自作JavaScript。pages/、components/、libs/に分ける。
- `public/images/`：公開画像とPDF。出力時のURLは従来の`images/`を維持する。
- `assets/originals/`：制作原本。Webサイトへ出力しない。
- `vendor/`：外部ライブラリの版・照合情報。
- `tools/`・`tests/`：組み立て、検査、ローカル確認サーバーとテスト。
- `dist/`：生成物。直接編集・Git登録しない。公開対象はこのフォルダだけ。

## 作業上の注意

- Node.js 24を使用。初回は`npm ci`、編集時は`npm run dev`。
- 確認URLは`http://127.0.0.1:4173/`。保存後、組み立て成功の表示を待って再読み込みする。
- 変更後は`npm run verify`と対象ページのPC・スマホ表示、操作を確認する。共通の動きを変更した場合は`npm run test:browser`も行う。
- 既存ページの内容・見た目・動作・URLは、変更の依頼がなければ保つ。
- HTMLの空白やCSSの順序には表示上の意味がある。機械的に全体を書き換えない。
- 外部ライブラリはGSAP・Pace。未使用のSwiperと不要なIntersectionObserver互換処理は削除済み。
- HTML内の実行コードを追加しない。JavaScriptは`src/scripts/`へ分ける。
- `public/`には公開可能な素材のみを置く。秘密情報や制作原稿を含めない。
- 初めて編集する人が担当ページを探せるよう、ファイル先頭の日本語注釈とREADMEを実装に合わせる。
- Vercelの設定は`vercel.json`。ローカルでの確認と本番公開を区別する。
