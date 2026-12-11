/**
 * 教室内企画で画像が読めなかったときの表示を準備します。
 * 企画名・場所・時間・画像はsrc/pages/kyoshitsu.htmlで編集します。
 * 画像の代替表示はcomponents/image-fallback.js、メニューはcomponents/mobile-menu.jsにまとめています。
 * npm run devを起動している間は、保存後にブラウザを再読み込みして操作を確認します。
 */
(() => {
  // 文字情報はHTMLに保持し、画像エラー時だけ代替表示に切り替える。
  ImageFallback.installImageFallback({
    imageSelector: '.classroom-image',
    panelSelector: '.classroom-poster',
    frameSelector: '.classroom-frame',
    placeholderSelector: '.classroom-placeholder',
  });
})();
