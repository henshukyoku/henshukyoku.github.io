/**
 * スクロールによって文字や画像が画面内に入ったかを調べる処理です。
 * ここを変えると複数のページの動きに影響します。文章や色を直すときは編集不要です。
 * onceがtrueなら、最初に画面内に入った後は調べるのをやめます。falseなら出入りを繰り返し調べます。
 * npm run devを起動している間は、保存後にブラウザを再読み込みして操作を確認します。
 */
class ScrollObserver {
  constructor(els, cb, options) {
    this.els = document.querySelectorAll(els);
    const defaultOptions = {
      root: null,
      rootMargin: '0px',
      threshold: 0,
      once: true,
    };
    this.cb = cb;
    this.options = Object.assign(defaultOptions, options);
    this.once = this.options.once;
    this._init();
  }
  _init() {
    // 画面内判定の機能がない環境では、内容を隠さず最初から表示します。
    if (!('IntersectionObserver' in window)) {
      this.els.forEach((element) => this.cb(element, true));
      return;
    }
    const callback = function (entries, observer) {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          this.cb(entry.target, true);
          if (this.once) {
            observer.unobserve(entry.target);
          }
        } else {
          this.cb(entry.target, false);
        }
      });
    };

    this.io = new IntersectionObserver(callback.bind(this), this.options);

    this.els.forEach((el) => this.io.observe(el));
  }

  destroy() {
    this.io?.disconnect();
  }
}
