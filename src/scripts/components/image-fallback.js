/**
 * 屋台・教室ページで共通に使う、画像読み込み失敗への対応です。
 * 企画の文章・画像はsrc/pages/yatai.htmlまたはsrc/pages/kyoshitsu.htmlで直します。
 * ここを変えると両方のページに反映されます。先にこのファイルを読み、各ページのJavaScriptから必要な処理を呼び出します。
 * npm run devを起動している間は、保存後にブラウザを再読み込みして操作を確認します。
 */
const ImageFallback = (() => {
  /**
   * 画像が失敗したときも企画の文字情報を残す。
   * ブラウザが以前の読み込み結果を覚えている場合に備え、登録時にも読み込み済みか確認する。
   */
  function installImageFallback({
    imageSelector,
    panelSelector,
    frameSelector,
    placeholderSelector,
  }) {
    document.querySelectorAll(imageSelector).forEach((image) => {
      const showPlaceholder = () => {
        image.closest(panelSelector).hidden = true;
        image.closest(frameSelector).querySelector(placeholderSelector).hidden = false;
      };
      image.addEventListener('error', showPlaceholder);
      if (image.complete && !image.naturalWidth) showPlaceholder();
    });
  }

  return { installImageFallback };
})();
