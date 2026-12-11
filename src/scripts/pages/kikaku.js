/**
 * 企画カードの登場、マウスに合わせた傾き、風車と一覧の切り替えを動かします。
 * 企画名・画像・リンク先はsrc/pages/kikaku.html、色や大きさはsrc/styles/pages/kikaku.cssで編集します。
 * 画面の幅と操作方法を調べ、PC・スマホで動きを分けます。端末の「動きを減らす」設定にも合わせます。
 * npm run devを起動している間は、保存後にブラウザを再読み込みして操作を確認します。
 */
(() => {
  const page = document.querySelector('.program-main');
  if (!page) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobileScreen = window.matchMedia('(max-width: 599px)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const banners = [...page.querySelectorAll('.event-banner')];
  const wheel = page.querySelector('.program-wheel');
  // 吉川愛を起点に、時計回りの並びに沿って一段ずつ奥へ重ねる。
  const frontIndex = banners.findIndex((banner) => banner.classList.contains('event-banner--ai'));
  const layers = banners.map(
    (_, index) =>
      banners.length - ((index - Math.max(0, frontIndex) + banners.length) % banners.length),
  );
  banners.forEach((banner, index) => {
    banner.parentElement.style.setProperty('--program-layer', layers[index]);
  });
  const reveals = new Map();

  // CSSで隠さず、アニメーション中だけ透明にする。JSが使えなくても内容は表示される。
  const reveal = (element, delay = 0) => {
    if (mobileScreen.matches || reducedMotion.matches || typeof element.animate !== 'function')
      return;
    if (wheel.classList.contains('is-windmill') && element.matches('.program-grid > li')) return;

    const animation = element.animate(
      [
        { opacity: 0, transform: 'translateY(-32px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 1100, delay, easing: 'cubic-bezier(0.22, 0.65, 0.3, 1)', fill: 'backwards' },
    );
    reveals.set(element, animation);
    animation.onfinish = animation.oncancel = () => reveals.delete(element);
  };

  page.querySelectorAll('.program-heading > *').forEach((element, index) => {
    reveal(element, index * 150);
  });

  let observer;
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(
      (entries) => {
        entries
          .filter((entry) => entry.isIntersecting)
          .forEach((entry, index) => {
            // 外側のliを動かし、リンク自体のホバー・タップ動作と重ならないようにする。
            reveal(entry.target, index * 160);
            observer.unobserve(entry.target);
          });
      },
      { threshold: 0.12, rootMargin: '0px 0px -24px 0px' },
    );

    page.querySelectorAll('.program-grid > li, .program-note').forEach((element) => {
      observer.observe(element);
    });
  }

  const resetBanners = banners.map((banner) => {
    let frame = 0;
    let pointer;

    const reset = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      banner.style.removeProperty('--banner-rotate-x');
      banner.style.removeProperty('--banner-rotate-y');
      banner.classList.remove('is-pressed');
    };

    banner.addEventListener(
      'pointermove',
      (event) => {
        if (reducedMotion.matches || !finePointer.matches || event.pointerType !== 'mouse') return;
        if (wheel.classList.contains('is-windmill')) return;
        pointer = { x: event.clientX, y: event.clientY };
        if (frame) return;

        frame = requestAnimationFrame(() => {
          frame = 0;
          // 傾かない外枠を基準にして、画像の端でも動きがぶれないようにする。
          const rect = banner.parentElement.getBoundingClientRect();
          const x = Math.max(-1, Math.min(1, ((pointer.x - rect.left) / rect.width) * 2 - 1));
          const y = Math.max(-1, Math.min(1, ((pointer.y - rect.top) / rect.height) * 2 - 1));
          banner.style.setProperty('--banner-rotate-x', `${-y * 3}deg`);
          banner.style.setProperty('--banner-rotate-y', `${x * 3}deg`);
        });
      },
      { passive: true },
    );

    banner.addEventListener(
      'pointerdown',
      (event) => {
        if (
          !mobileScreen.matches &&
          !reducedMotion.matches &&
          event.isPrimary &&
          event.button === 0
        ) {
          banner.classList.add('is-pressed');
        }
      },
      { passive: true },
    );

    ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture', 'blur'].forEach((type) => {
      banner.addEventListener(type, reset);
    });

    // Tabで移動したときは、登場アニメーションを待たずにリンクを見せる。
    banner.addEventListener('focus', () => {
      const item = banner.parentElement;
      observer?.unobserve(item);
      reveals.get(item)?.cancel();
      reveals.delete(item);
    });

    return reset;
  });

  const resetInteractions = () => resetBanners.forEach((reset) => reset());
  const finishReveals = () => {
    reveals.forEach((animation) => animation.cancel());
    reveals.clear();
  };

  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) {
      finishReveals();
      resetInteractions();
    }
  });
  finePointer.addEventListener('change', resetInteractions);
  mobileScreen.addEventListener('change', () => {
    if (mobileScreen.matches) {
      finishReveals();
      resetInteractions();
    }
  });
  window.addEventListener('blur', resetInteractions);
  window.addEventListener('pagehide', () => {
    finishReveals();
    resetInteractions();
  });

  setupMobileOrbit();
  setupWindmill();

  function setupMobileOrbit() {
    if (typeof wheel.animate !== 'function') return;
    const mobile = window.matchMedia('(max-width: 599px)');
    const section = document.createElement('section');
    section.className = 'program-mobile-orbit';
    section.setAttribute('aria-label', 'とこみどりと企画めぐり');
    const scene = document.createElement('div');
    scene.className = 'program-mobile-orbit__scene';
    scene.setAttribute('aria-hidden', 'true');

    // 一覧と同じ画像・企画名を使い、動く装飾にはリンクを重複させない。
    const wind = wheel.querySelector('.program-wheel__wind').cloneNode(true);
    wind.querySelector('defs').remove();
    wind.removeAttribute('class');
    wind.classList.add('program-mobile-orbit__wind');
    scene.append(wind);
    const mascot = wheel.querySelector('.program-wheel__mascot img').cloneNode(true);
    mascot.className = 'program-mobile-orbit__mascot';
    mascot.alt = '';
    scene.append(mascot);
    const cards = banners.map((banner, index) => {
      const card = document.createElement('div');
      card.className = 'program-mobile-orbit__card';
      card.style.setProperty('--program-layer', layers[index]);
      const visual = banner.querySelector('.event-banner__visual').cloneNode(true);
      visual.querySelector('img').alt = '';
      const title = document.createElement('span');
      title.textContent = banner.querySelector('.event-banner__title').textContent;
      card.append(visual);
      if (banner.classList.contains('event-banner--applicants')) {
        card.classList.add('program-mobile-orbit__card--applicants');
      } else {
        card.append(title);
      }
      scene.append(card);
      return card;
    });
    const jump = document.createElement('a');
    jump.className = 'program-mobile-orbit__jump';
    jump.href = '#program-list';
    jump.textContent = '気になる企画を見つけよう ↓';
    section.append(scene, jump);
    wheel.before(section);

    let animations = [];
    let visible = true;
    let elapsed = 0;
    const globalContainer = document.querySelector('#global-container');
    const playback = () => {
      const paused =
        !mobile.matches ||
        !visible ||
        reducedMotion.matches ||
        document.hidden ||
        globalContainer.classList.contains('menu-open');
      section.classList.toggle('is-wind-paused', paused);
      animations.forEach((animation) => (paused ? animation.pause() : animation.play()));
    };
    const layout = () => {
      if (animations.length) elapsed = animations[0].currentTime || 0;
      animations.forEach((animation) => animation.cancel());
      animations = [];
      if (!mobile.matches) return;
      const radiusX = Math.max(0, (scene.clientWidth - 122) / 2);
      cards.forEach((card, index) => {
        // 横幅に合わせた楕円。カード自体はほぼ正面を保つ。
        const frames = Array.from({ length: 97 }, (_, step) => {
          const angle = (index / cards.length + step / 96) * Math.PI * 2;
          return {
            transform: `translate(-50%, -50%) translate(${Math.sin(angle) * radiusX}px, ${-Math.cos(angle) * 196}px) rotate(${Math.sin(angle) * 7}deg)`,
          };
        });
        const animation = card.animate(frames, {
          duration: 90000,
          iterations: Infinity,
          easing: 'linear',
        });
        animation.pause();
        animation.currentTime = elapsed;
        animations.push(animation);
      });
      playback();
    };
    new ResizeObserver(layout).observe(scene);
    mobile.addEventListener('change', layout);
    reducedMotion.addEventListener('change', playback);
    document.addEventListener('visibilitychange', playback);
    window.addEventListener('pageshow', playback);
    window.addEventListener('pagehide', () => animations.forEach((animation) => animation.pause()));
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        playback();
      }).observe(section);
    }
    new MutationObserver(playback).observe(globalContainer, {
      attributes: true,
      attributeFilter: ['class'],
    });
    layout();
  }

  function setupWindmill() {
    if (typeof wheel.animate !== 'function') return;

    const desktop = window.matchMedia('(min-width: 1200px) and (hover: hover) and (pointer: fine)');
    const grid = wheel.querySelector('.program-grid');
    const blades = [...grid.children];
    const angleStep = 360 / blades.length;
    wheel.style.setProperty('--program-count', blades.length);
    const controls = page.querySelector('.program-wheel-tools');
    const viewButton = controls.querySelector('.program-wheel-view');
    const globalContainer = document.querySelector('#global-container');
    const duration = 120000;
    let rotations = [];
    let enabled = false;
    let listView = false;
    let visible = true;
    let elapsed = 0;
    let hovered = null;
    let focused = null;

    const updatePlayback = () => {
      if (!enabled) return;
      const selected = focused || hovered;
      const paused =
        selected ||
        reducedMotion.matches ||
        !visible ||
        document.hidden ||
        globalContainer.classList.contains('menu-open');
      wheel.classList.toggle('is-wind-paused', Boolean(paused));

      rotations.forEach((animation) => {
        if (paused) animation.pause();
        else animation.play();
      });

      blades.forEach((blade, index) => {
        blade.classList.toggle('is-selected', blade === selected);
        if (blade === selected) {
          const turn = (((rotations[index].currentTime || 0) % duration) / duration) * 360;
          const angle = (index * angleStep + 20 + turn) % 360;
          blade.style.setProperty('--upright-angle', `${angle > 180 ? 360 - angle : -angle}deg`);
        }
      });
    };

    const updateControls = () => {
      controls.hidden = !desktop.matches;
      viewButton.textContent = enabled ? '一覧で見る' : '風車で見る';
    };

    const updateMode = () => {
      if (rotations.length) elapsed = rotations[0].currentTime || 0;
      rotations.forEach((animation) => animation.cancel());
      rotations = [];
      hovered = null;
      focused = blades.find((blade) => blade.contains(document.activeElement)) || null;
      enabled = desktop.matches && !listView;
      wheel.classList.toggle('is-windmill', enabled);
      document.body.classList.toggle('has-windmill', enabled);
      resetInteractions();

      blades.forEach((blade, index) => {
        reveals.get(blade)?.cancel();
        reveals.delete(blade);
        blade.classList.remove('is-selected');
        blade.style.removeProperty('--upright-angle');
        blade.style.setProperty('--blade-angle', `${index * angleStep}deg`);
        if (!enabled) return;

        // 企画数に合わせて等間隔に回す。中央のキャラクターは回転する部分から分け、動かさない。
        const transform = (angle) =>
          `translate(-50%, -50%) rotate(${angle}deg) translateY(var(--wheel-radius)) rotate(20deg)`;
        const rotation = blade.animate(
          [
            { transform: transform(index * angleStep) },
            { transform: transform(index * angleStep + 360) },
          ],
          { duration, iterations: Infinity, easing: 'linear' },
        );
        rotation.pause();
        rotation.currentTime = elapsed;
        rotations.push(rotation);
      });

      // HTML内の並びも画面の並びに合わせ、Tabキーで選ぶ順と読み上げる順を揃える。
      const timetable = page.querySelector('.program-timetable');
      if (mobileScreen.matches) page.querySelector('.program-note').after(timetable);
      else if (enabled) wheel.after(timetable);
      else wheel.before(timetable);

      updateControls();
      updatePlayback();
    };

    // 外側の羽根にマウスが重なったかを調べ、カードが正面を向く途中で選択が外れないようにする。
    blades.forEach((blade) => {
      blade.addEventListener('pointerenter', (event) => {
        if (!enabled || event.pointerType !== 'mouse') return;
        hovered = blade;
        updatePlayback();
      });
      blade.addEventListener('pointerleave', () => {
        if (hovered === blade) hovered = null;
        updatePlayback();
      });
    });

    grid.addEventListener('focusin', (event) => {
      focused = blades.find((blade) => blade.contains(event.target)) || null;
      updatePlayback();
    });
    grid.addEventListener('focusout', (event) => {
      focused = blades.find((blade) => blade.contains(event.relatedTarget)) || null;
      updatePlayback();
    });
    viewButton.addEventListener('click', () => {
      listView = !listView;
      updateMode();
    });
    desktop.addEventListener('change', updateMode);
    mobileScreen.addEventListener('change', updateMode);
    reducedMotion.addEventListener('change', () => {
      updateControls();
      updatePlayback();
    });
    document.addEventListener('visibilitychange', updatePlayback);
    window.addEventListener('pageshow', updatePlayback);
    window.addEventListener('pagehide', () => rotations.forEach((animation) => animation.pause()));

    if ('IntersectionObserver' in window) {
      const visibilityObserver = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        updatePlayback();
      });
      visibilityObserver.observe(wheel);
    }
    const menuObserver = new MutationObserver(updatePlayback);
    menuObserver.observe(globalContainer, { attributes: true, attributeFilter: ['class'] });

    updateMode();
  }
})();

// 屋台マップと同じ拡大・縮小・全体表示・スクロール操作。
(() => {
  // 元画像へのリンクを残しつつ、対応ブラウザではページ内で拡大する。
  const viewer = document.querySelector('.program-image-viewer');
  const viewport = viewer.querySelector('.program-image-viewer__viewport');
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
  document.querySelectorAll('.program-timetable__link').forEach((link) => {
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
  viewer
    .querySelector('.program-image-viewer__close')
    .addEventListener('click', () => viewer.close());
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
})();
