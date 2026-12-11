/**
 * 複数のページで、読み込み完了後に文字や画像を動かす処理です。
 * 文章はsrc/pages/内のHTML、色や大きさはsrc/styles/内のCSSで直します。
 * 屋台・教室ページはこの処理を使いません。読み込みの順番はsrc/partials/animation-scripts.htmlにあります。
 * npm run devを起動している間は、保存後にブラウザを再読み込みして操作を確認します。
 */
class Main {
  #observers = [];
  #scrollStarted = false;

  constructor() {
    this.header = document.querySelector('.header');
    this.sides = document.querySelectorAll('.side');
    this.#init();
  }

  #init() {
    Pace.on('done', this.#onLoadingDone.bind(this));
    // 読み込み表示の終了通知が来ない場合も、本文を隠したままにしないための予備処理。
    window.addEventListener('load', () => {
      setTimeout(() => {
        const body = document.querySelector('body');
        if (!body.classList.contains('pace-done')) {
          body.classList.add('pace-done');
          this.#onLoadingDone();
        }
      }, 900);
    });
  }

  destroy() {
    this.#observers.forEach((so) => so.destroy());
  }

  #onLoadingDone() {
    document.body.classList.add('pace-done');
    requestAnimationFrame(() => {
      document.body.classList.remove('kikaku-motion-start');
      document.body.offsetHeight;
      document.body.classList.add('kikaku-motion-start');
    });
    this.#scrollInit();
  }

  #scrollInit() {
    // 通常の完了通知と予備処理が両方動いても、監視を二重に登録しない。
    if (this.#scrollStarted) {
      return;
    }
    this.#scrollStarted = true;
    // 画面内に入った要素に印（CSSのclass）を付け、既存の見た目・動きを開始する。
    this.#observers.push(
      new ScrollObserver('#main-content', this.#sideAnimation.bind(this), {
        once: false,
        rootMargin: '-300px 0px',
      }),
      new ScrollObserver('.nav-trigger', this.#navAnimation.bind(this), { once: false }),
      new ScrollObserver('.cover-slide', this.#inviewAnimation),
      new ScrollObserver('.shine', this.#inviewAnimation, { once: false }),
      new ScrollObserver('.appear', this.#inviewAnimation),
      new ScrollObserver('.highlight-reveal', this.#inviewAnimation),
      new ScrollObserver('.tween-animate-title', this.#textAnimation),
    );
  }

  #textAnimation(el, inview) {
    if (inview) {
      const ta = new TweenTextAnimation(el);
      ta.animate();
    }
  }

  #navAnimation(el, inview) {
    if (inview) {
      this.header.classList.remove('triggered');
    } else {
      this.header.classList.add('triggered');
    }
  }

  #sideAnimation(el, inview) {
    if (inview) {
      this.sides.forEach((side) => side.classList.add('inview'));
    } else {
      this.sides.forEach((side) => side.classList.remove('inview'));
    }
  }

  #inviewAnimation(el, inview) {
    if (inview) {
      el.classList.add('inview');
    } else {
      el.classList.remove('inview');
    }
  }
}
const main = new Main();
