/**
 * 局の紹介ボタンを押すと、対応する説明欄を開きます。
 * 紹介文・画像はsrc/pages/shinkan.html、色や大きさはsrc/styles/pages/shinkan.cssで編集します。
 * data-modalに書いた名前と、説明欄のidを合わせます。
 * dialogはブラウザ標準の説明欄です。ヘッダーより前に表示され、Escapeでも閉じられます。
 */
(() => {
  let previousOverflow = null;

  document.querySelectorAll('.circle[data-modal]').forEach((button) => {
    const dialog = document.getElementById(button.dataset.modal);
    if (!dialog) return;

    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', dialog.id);
    button.addEventListener('click', () => {
      if (previousOverflow === null) previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      dialog.showModal();
    });
    dialog.querySelector('.close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => {
      // 本文の外側にある暗い背景を押した場合だけ閉じる。
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => {
      // 次の説明欄を開いた直後に、前の「閉じた」通知が届いてもスクロール制限を外さない。
      if (!document.querySelector('.modal[open]')) {
        document.body.style.overflow = previousOverflow ?? '';
        previousOverflow = null;
      }
      // 選択していたボタンへ戻す処理はdialog標準の動作に任せる。
    });
  });
})();
