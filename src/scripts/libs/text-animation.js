/**
 * 見出しを一文字ずつ動かして表示する処理です。GSAPという外部の道具を使います。
 * 見出しの文章そのものは、該当ページのsrc/pages/内のHTMLで直します。
 * 文字ごとに動かせるよう、HTMLのspanという小さな囲みに一文字ずつ入れます。空白も残します。
 * npm run devを起動している間は、保存後にブラウザを再読み込みして操作を確認します。
 */
class TextAnimation {
  constructor(el) {
    this.DOM = {};
    this.DOM.el = el instanceof HTMLElement ? el : document.querySelector(el);
    this.chars = Array.from(this.DOM.el.textContent.trim());
    this.DOM.el.replaceChildren(this._splitText());
  }
  _splitText() {
    const fragment = document.createDocumentFragment();
    this.chars.forEach((char) => {
      const span = document.createElement('span');
      span.className = 'char';
      span.textContent = /\s/.test(char) ? '\u00a0' : char;
      fragment.appendChild(span);
    });
    return fragment;
  }
  animate() {
    this.DOM.el.classList.toggle('inview');
  }
}
class TweenTextAnimation extends TextAnimation {
  constructor(el) {
    super(el);
    this.DOM.chars = this.DOM.el.querySelectorAll('.char');
  }

  animate() {
    this.DOM.el.classList.add('inview');
    this.DOM.chars.forEach((c, i) => {
      gsap.to(c, 0.6, {
        ease: Back.easeOut,
        delay: i * 0.05,
        startAt: { y: '-50%', opacity: 0 },
        y: '0%',
        opacity: 1,
      });
    });
  }
}
