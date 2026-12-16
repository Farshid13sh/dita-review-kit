import { LitElement, html, css } from 'lit';
import type { OutlineItem } from '../lib/dita.js';

/** <topic-outline>: a navigation list of the topic title and its sections. */
export class TopicOutline extends LitElement {
  static properties = { items: { attribute: false } };
  items: OutlineItem[] = [];

  static styles = css`
    :host { display: block; font-size: .92rem; }
    h2 { font-size: .8rem; text-transform: uppercase; letter-spacing: .08em; color: #5b6770; margin: 0 0 .5rem; }
    ul { list-style: none; margin: 0; padding: 0; }
    li.l2 { padding-left: .9rem; }
    button { background: none; border: none; padding: .3rem .4rem; margin: 0 -.4rem; font: inherit; color: var(--brand, #1f4e5a);
      cursor: pointer; text-align: left; border-radius: 4px; width: 100%; }
    button:hover { background: #eef3f4; }
    button:focus-visible { outline: 3px solid var(--accent, #e4572e); outline-offset: 1px; }
  `;

  render() {
    return html`<nav aria-labelledby="outline-h">
      <h2 id="outline-h">On this page</h2>
      <ul>${this.items.map((i) => html`<li class="l${i.level}">
        <button @click=${() => this.dispatchEvent(new CustomEvent('outline-jump', { detail: { id: i.id }, bubbles: true, composed: true }))}>${i.title}</button>
      </li>`)}</ul>
    </nav>`;
  }
}

customElements.define('topic-outline', TopicOutline);

declare global {
  interface HTMLElementTagNameMap { 'topic-outline': TopicOutline }
}
