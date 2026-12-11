/**
 * 全ページのメニューを開閉します。項目名・リンク先はsrc/partials/navigation.htmlで編集します。
 * clickはタップ・マウス・Enter/Spaceキーから共通で届くため、端末の種類を判別しません。
 * 開いている間は本文の操作を止め、Escapeで閉じ、Tabでメニュー内を移動できます。
 */
(() => {
  const container = document.querySelector('#global-container');
  const button = document.querySelector('.mobile-menu__btn');
  const menu = document.querySelector('.mobile-menu');
  const cover = document.querySelector('.mobile-menu__cover');
  if (!container || !button || !menu || !cover) return;

  // 元からある表示の違いだけをHTMLで指定します。屋台・教室では項目の時間差を付けません。
  const staggerItems = menu.dataset.menuStagger !== 'false';
  const background = [...document.querySelectorAll('#content, .footer, .side, .header a')];
  let open = false;
  let previousOverflow = '';
  let previousInert = [];

  menu.id ||= 'site-menu';
  button.type = 'button';
  button.hidden = false;
  button.setAttribute('aria-controls', menu.id);
  menu.setAttribute('aria-label', 'メインメニュー');

  function updateState() {
    container.classList.toggle('menu-open', open);
    button.setAttribute('aria-expanded', String(open));
    button.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
    // inertは「クリック・キーボード・読み上げの操作対象から外す」指定です。
    menu.inert = !open;
    if (staggerItems) {
      menu.querySelectorAll('.mobile-menu__item').forEach((item, index) => {
        item.style.transitionDelay = open ? `${0.07 * (index + 1)}s` : '';
      });
    }
  }

  function closeMenu(restoreFocus = true) {
    if (!open) return;
    open = false;
    background.forEach((element, index) => (element.inert = previousInert[index]));
    document.body.style.overflow = previousOverflow;
    if (restoreFocus) button.focus({ preventScroll: true });
    updateState();
  }

  function openMenu() {
    previousOverflow = document.body.style.overflow;
    previousInert = background.map((element) => element.inert);
    background.forEach((element) => (element.inert = true));
    document.body.style.overflow = 'hidden';
    open = true;
    updateState();
    menu.querySelector('a[href]')?.focus({ preventScroll: true });
  }

  button.addEventListener('click', () => (open ? closeMenu() : openMenu()));
  cover.addEventListener('click', () => closeMenu());
  menu.addEventListener('click', (event) => {
    // リンクの移動はブラウザに任せます。移動先の見出しからフォーカスを奪いません。
    if (event.target.closest('a[href]')) closeMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (!open) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
    } else if (event.key === 'Tab') {
      const links = [...menu.querySelectorAll('a[href]')].filter(
        (link) => link.getClientRects().length && !link.closest('[hidden], [inert]'),
      );
      const focusable = [button, ...links];
      const index = focusable.indexOf(document.activeElement);
      const next = (index + (event.shiftKey ? -1 : 1) + focusable.length) % focusable.length;
      event.preventDefault();
      focusable[next].focus({ preventScroll: true });
    }
  });
  // ブラウザの「戻る」で復元されたときも、本文を操作できる状態から再開します。
  window.addEventListener('pageshow', () => closeMenu(false));
  updateState();
})();
