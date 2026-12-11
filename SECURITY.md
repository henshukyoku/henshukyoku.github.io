# 安全に編集・公開するための設計

通常の文章・画像の編集はREADMEの手順を使ってください。この文書は、公開設定や道具の変更を担当する人向けです。

## 公開する範囲

- 公開先は **`dist/` のみ**。Vercelでは `vercel.json` の `outputDirectory` で指定しています。別のサービスでも同じフォルダを指定してください。
- `src/`・`tools/`・`tests/`・設定ファイル・個人用プレビュー・制作原本は出力しません。
- `public/`には画像・PDF・フォントなど、公開してよい素材だけを置きます。許可した拡張子以外、隠しファイル、別の場所を指すリンク（symlink）がある場合はビルドを止めます。
- `assets/originals/`はPSD・文書等の保管場所です。Webサイトには含めませんが、**GitHubのリポジトリを公開すると、そこに登録した原本は閲覧されます**。機密資料をGitに登録しないでください。
- `.gitignore`は新しいGit登録を防ぐ補助であり、秘密を暗号化する仕組みではありません。実際のパスワードやAPIキーをHTML・JavaScript・公開素材へ書かないでください。このサイトのビルドは秘密情報を必要としません。

## 組み立てと検査

HTMLの共通部品にはNunjucksを使用しています。CSSは標準の@importをそのまま使います。HTMLとして意味を持つ文字を変数から入れる際は自動で無害な文字表現にします。部品の範囲外参照・リンク・循環を拒否します。

**Nunjucksは、悪意あるテンプレートを安全に実行する隔離環境ではありません。** 管理者が確認したローカルの編集元だけを使い、Webフォームや外部ページからテンプレートを取り込まないでください。[Nunjucksの公式説明](https://mozilla.github.io/nunjucks/api.html#user-defined-templates-warning)

HTMLはparse5、CSSはPostCSSで解析して検査します。存在しない画像・リンク先、重複id、HTML内の実行コード、危険なURL形式、未許可の外部読み込みを検出します。ビルドは別の作業フォルダで完成させ、成功時にだけ `dist/` を入れ替えます。

これは管理された編集元の間違いを見つける検査です。第三者から受け取った任意のHTML・SVG・PDFを安全な内容へ変換する機能ではありません。公開素材は担当者が内容と権利を確認します。

## ブラウザへの保護設定

`vercel.json`のヘッダーを、公開時とローカル確認サーバーの両方で使います。

- **Content-Security-Policy（CSP）**：JavaScriptは同じサイト内のファイルだけに制限。HTMLへの直接記述と文字列からの実行を許可しません。Google FontsとGoogleマップは現在必要な読み込み先として限定的に許可します。
- **style-srcのunsafe-inline**：既存のSVG装飾・HTMLのstyle属性・動的なスタイル変更との互換性のために残しています。JavaScriptのunsafe-inlineやunsafe-evalは許可していません。厳格化には装飾を含む再検証が必要です。
- **X-Content-Type-Options: nosniff**：別の種類のファイルとして解釈する動きを抑止します。
- **frame-ancestors / X-Frame-Options**：他サイトからこのサイト全体を埋め込むことを禁止します。サイト内のGoogleマップの埋め込みは許可しています。
- **Referrer-Policy**：外部サイトへ移動するときに渡す情報を制限します。
- **Permissions-Policy**：このサイトが使わないカメラ・マイク・位置情報へのアクセスを無効にします。

設定根拠：[Vercelの設定仕様](https://vercel.com/docs/project-configuration/vercel-json)、[CSPの仕様説明](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy)

これらはHTTP経由で配信したときの設定です。HTMLをダブルクリックする方法ではヘッダーを検証できません。確認には `npm run dev` または `npm run preview` を使ってください。

## 外部ライブラリ

使用する版はpackage-lock.jsonで固定し、`npm run audit`で既知の問題を調べます。GSAPとPaceはnpmから取得する同一バージョンの配布ファイルを使い、`vendor/manifest.json`のハッシュ（内容の照合値）でも確認します。配布ファイルのライセンス表記は保持します。

版が不明だったIntersectionObserverの互換用ファイルと、使用していない配布物の控えを削除しました。現在のブラウザは標準の機能を使い、機能がない環境ではスクロール演出を省いて本文を表示します。ステージの切り替え・共通メニューも動作を継続します。削除判断の根拠は[配布元の案内](https://github.com/GoogleChromeLabs/intersection-observer)です。旧版のコピーは本リポジトリの外に保管しています。

以前読み込んでいたSwiper 8.3.1は全16ページで未使用だったため、呼び出しと依存関係を削除しました。この版は[GHSA-hmx5-qpq5-p643](https://github.com/advisories/GHSA-hmx5-qpq5-p643)の対象でした。現在のスライダーは別の自作コードです。

ライブラリを更新するときは、版・ライセンス・ハッシュを確認し、`npm run verify`とPC/スマホでの表示・操作確認を行ってください。ハッシュ検査だけを外して更新を通す運用にはしません。

## 自動検査と限界

GitHub Actionsは読み取り権限で、組み立て・検査・テスト・依存関係の監査に加え、Playwrightで実際のブラウザ操作を確認します。配布元のActionsも特定のコミットに固定しています。Dependabotは更新候補を定期的に通知する設定です。

確認用サーバーは127.0.0.1で待ち受け、`dist/`外・隠しファイル・リンク経由の参照を拒否します。実運用のサーバーとしてインターネットへ公開するものではありません。

自動検査は、表示の正しさ・未知の脆弱性・アカウントの管理状態を保証しません。Googleマップ等の外部サービス内部、GitHub/Vercel/ドメイン管理者の権限・多要素認証、本番のHTTPSやヘッダーの適用状態は別途確認が必要です。
