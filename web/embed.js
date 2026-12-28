/**
 * <__TAG__></__TAG__> — the game inside any page (docs/INTEGRATION.md).
 *
 *   <script src="https://example.com/__TAG__/embed.js" defer></script>
 *   <__TAG__ lang="fr" mode="iq" height="760"></__TAG__>
 *
 * It lives in a frame: its styles and yours never meet, and nothing is loaded before the frame comes near the screen
 * (or before a click, with load="click"). Events: era-ready, era-screen, era-result. Methods: start(mode), home().
 */
(() => {
  const GAME = '__GAME__', TAG = '__TAG__', NAME = '__NAME__', COLOR = '__COLOR__', INK = '__INK__';
  const here = document.currentScript ? new URL('./', document.currentScript.src).href : './';
  const OPTIONS = { lang: 'lang', mode: 'mode', motion: 'motion', contrast: 'contrast', text: 'text' };
  if (!('customElements' in window) || customElements.get(TAG)) return;

  customElements.define(TAG, class extends HTMLElement {
    static observedAttributes = ['lang', 'height'];

    connectedCallback() {
      if (this.shadowRoot) return;
      const root = this.attachShadow({ mode: 'open' });
      const style = document.createElement('style');
      style.textContent = `:host{display:block;position:relative;width:100%;background:${INK};border-radius:12px;overflow:hidden}iframe{display:block;width:100%;height:100%;border:0}button{position:absolute;inset:0;width:100%;border:0;background:${INK};color:#f1ebdd;font:800 clamp(34px,9vw,64px)/1 system-ui,sans-serif;cursor:pointer}button span{display:block;margin:18px auto 0;width:max-content;padding:14px 34px;border-radius:10px;background:${COLOR};color:${INK};font-size:19px}button:focus-visible{outline:3px solid ${COLOR};outline-offset:-6px}`;
      root.append(style);
      this.size();
      if (this.getAttribute('load') === 'click') {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = NAME;
        const play = document.createElement('span');
        play.textContent = { en: 'Play', es: 'Jugar' }[this.lang] ?? 'Jouer';
        b.append(play);
        b.addEventListener('click', () => { b.remove(); this.open(); this.frame.focus(); });
        root.append(b);
      } else this.open();
      this.onMessage = (e) => {
        if (!this.frame || e.source !== this.frame.contentWindow || e.data?.from !== GAME) return;
        const { from: _from, type, ...detail } = e.data;
        if (type === 'height' && this.getAttribute('height') === 'auto') this.style.height = `${Math.min(6000, Math.max(320, Number(detail.height) || 0))}px`;
        else if (['ready', 'screen', 'result'].includes(type)) this.dispatchEvent(new CustomEvent(`era-${type}`, { detail, bubbles: true, composed: true }));
      };
      window.addEventListener('message', this.onMessage);
    }

    disconnectedCallback() { window.removeEventListener('message', this.onMessage); }

    attributeChangedCallback(name, before, after) {
      if (before === after || !this.shadowRoot) return;
      if (name === 'height') this.size();
      else if (after) this.send({ type: 'lang', lang: after });
    }

    size() {
      const h = this.getAttribute('height');
      this.style.height = h === 'auto' ? '760px' : /^\d+$/.test(h ?? '') ? `${h}px` : h || 'min(820px, 92vh)';
    }

    open() {
      const url = new URL(this.getAttribute('src') || here, document.baseURI);
      url.searchParams.set('embed', '1');
      for (const [attribute, key] of Object.entries(OPTIONS)) if (this.getAttribute(attribute)) url.searchParams.set(key, this.getAttribute(attribute));
      this.frame = document.createElement('iframe');
      Object.assign(this.frame, { src: url.href, title: this.getAttribute('title') || NAME, loading: 'lazy', allow: 'fullscreen; clipboard-write; web-share' });
      this.shadowRoot.append(this.frame);
    }

    send(message) { this.frame?.contentWindow?.postMessage({ to: GAME, ...message }, '*'); }
    start(mode) { this.send({ type: 'start', ...(mode ? { mode } : {}) }); }
    home() { this.send({ type: 'home' }); }
  });
})();
