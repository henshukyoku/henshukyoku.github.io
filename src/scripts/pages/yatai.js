/**
 * 屋台ページの地図拡大と、カードが現れる動きを準備します。
 * 屋台名・場所・時間・画像はsrc/pages/yatai.html、色や大きさはsrc/styles/pages/yatai.cssで編集します。
 * 画像が読めなかったときの表示はcomponents/image-fallback.js、メニューはcomponents/mobile-menu.jsにあります。
 * npm run devを起動している間は、保存後にブラウザを再読み込みして操作を確認します。
 */
(() => {
  // 文字情報はHTMLに保持し、画像エラー時だけ代替表示に切り替える。
  ImageFallback.installImageFallback({
    imageSelector: '.yatai-stall__image',
    panelSelector: '.yatai-stall__image-panel',
    frameSelector: '.yatai-stall__frame',
    placeholderSelector: '.yatai-stall__placeholder',
  });

  // 元画像へのリンクを残しつつ、対応ブラウザではページ内で拡大する。
  const viewer = document.querySelector('.yatai-map-viewer');
  const viewport = viewer.querySelector('.yatai-map-viewer__viewport');
  const viewerImage = viewer.querySelector('img');
  const zoomOut = viewer.querySelector('[data-map-zoom="out"]');
  const zoomIn = viewer.querySelector('[data-map-zoom="in"]');
  let mapLink;
  const zoomSteps = [1, 1.5, 2, 3, 4, 6, 8, 12, 16];
  let zoom = 1;
  let fitWidth = 0;
  let previousOverflow = '';

  const setZoom = (nextZoom) => {
    const ratio = nextZoom / zoom;
    const centerX = viewport.scrollLeft + viewport.clientWidth / 2;
    const centerY = viewport.scrollTop + viewport.clientHeight / 2;
    zoom = nextZoom;
    viewerImage.style.width = `${fitWidth * zoom}px`;
    viewer.querySelector('output').value = `${Math.round(zoom * 100)}%`;
    zoomOut.disabled = zoom <= 1;
    zoomIn.disabled = zoom >= zoomSteps[zoomSteps.length - 1];
    viewport.scrollLeft = Math.max(0, centerX * ratio - viewport.clientWidth / 2);
    viewport.scrollTop = Math.max(0, centerY * ratio - viewport.clientHeight / 2);
  };
  const fitMap = () => {
    if (!viewer.open || !viewerImage.naturalWidth) return;
    fitWidth = Math.min(
      viewerImage.naturalWidth,
      viewport.clientWidth - 32,
      ((viewport.clientHeight - 32) * viewerImage.naturalWidth) / viewerImage.naturalHeight,
    );
    setZoom(1);
    viewport.scrollTo(0, 0);
  };
  viewerImage.addEventListener('load', fitMap);
  document.querySelectorAll('.yatai-map-link').forEach((link) => {
    if (typeof viewer.showModal !== 'function') return;
    link.setAttribute('aria-haspopup', 'dialog');
    link.setAttribute('aria-controls', viewer.id);
    link.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0)
        return;
      event.preventDefault();
      mapLink = link;
      viewerImage.src = link.href;
      viewerImage.alt = link.querySelector('img').alt;
      viewer.querySelector('h2').textContent = link
        .closest('figure')
        .querySelector('figcaption').textContent;
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      viewer.showModal();
      fitMap();
    });
  });
  zoomOut.addEventListener('click', () =>
    setZoom([...zoomSteps].reverse().find((step) => step < zoom) || 1),
  );
  zoomIn.addEventListener('click', () => setZoom(zoomSteps.find((step) => step > zoom) || zoom));
  viewer.querySelector('[data-map-zoom="reset"]').addEventListener('click', fitMap);
  viewer.querySelector('.yatai-map-viewer__close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      viewer.close();
    }
  });
  viewer.addEventListener('click', (event) => {
    const bounds = viewer.getBoundingClientRect();
    if (
      event.target === viewer &&
      (event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom)
    )
      viewer.close();
  });
  viewer.addEventListener('close', () => {
    document.body.style.overflow = previousOverflow;
    mapLink?.focus({ preventScroll: true });
  });
  window.addEventListener('resize', fitMap);

  // 表示直前に、上から一度だけ静かに降ろす。透明度を変えず点滅を防ぐ。
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const animations = new Set();
  const revealObserver =
    'IntersectionObserver' in window
      ? new IntersectionObserver(
          (entries) => {
            entries.forEach(({ target, isIntersecting }) => {
              if (!isIntersecting) return;
              revealObserver.unobserve(target);
              const article = target.querySelector('article');
              if (reducedMotion.matches || !article.animate) return;
              const animation = article.animate(
                [{ transform: 'translateY(-28px)' }, { transform: 'translateY(0)' }],
                { duration: 1000, easing: 'cubic-bezier(.22,.61,.36,1)', iterations: 1 },
              );
              animations.add(animation);
              animation.finished.catch(() => {}).finally(() => animations.delete(animation));
            });
          },
          { threshold: 0, rootMargin: '0px 0px 60px 0px' },
        )
      : null;
  if (!reducedMotion.matches) {
    document.querySelectorAll('.yatai-stall').forEach((stall) => revealObserver?.observe(stall));
  }
  reducedMotion.addEventListener('change', () => {
    if (!reducedMotion.matches) return;
    revealObserver?.disconnect();
    animations.forEach((animation) => animation.cancel());
  });
})();
