import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { type DitaContent, type DitaElement, type DitaTopic, firstChild } from '../lib/dita.js';

export interface BlockSelectDetail {
  blockId: string;
}

/**
 * <dita-topic>: renders a parsed DITA topic as semantic, accessible HTML.
 *
 * Each reviewable block gets a comment button. Choosing it fires a
 * `block-select` event (bubbles, composed) so a parent can open the review form.
 */
export class DitaTopicElement extends LitElement {
  static properties = {
    topic: { attribute: false },
    selectedId: { attribute: 'selected-id' },
    commentCounts: { attribute: false },
  };

  topic?: DitaTopic;
  selectedId = '';
  commentCounts: Map<string, number> = new Map();

  static styles = css`
    :host { display: block; color: var(--ink, #1d2327); line-height: 1.6; }
    h2 { font-size: 1.6rem; margin: 0 0 .25rem; color: var(--brand, #1f4e5a); }
    h3 { font-size: 1.15rem; margin: 1.6rem 0 .4rem; color: var(--brand, #1f4e5a); }
    .type { text-transform: uppercase; letter-spacing: .08em; font-size: .75rem; color: var(--muted, #5b6770); margin: 0; }
    .block { position: relative; border-radius: 6px; padding: .15rem 2.6rem .15rem .5rem; margin: .2rem -.5rem; border: 1px solid transparent; }
    .block:hover, .block:focus-within { background: var(--hover, #f3f7f8); }
    .block.selected { border-color: var(--accent, #e4572e); background: #fff6f2; }
    .comment-btn {
      position: absolute; top: .2rem; right: .25rem; min-width: 2rem; height: 2rem;
      border: 1px solid #c7d3d7; border-radius: 999px; background: #fff; cursor: pointer;
      font: inherit; font-size: .8rem; color: var(--brand, #1f4e5a); opacity: .35;
    }
    .block:hover .comment-btn, .comment-btn:focus-visible, .comment-btn.has { opacity: 1; }
    .comment-btn.has { background: var(--brand, #1f4e5a); color: #fff; border-color: transparent; }
    .comment-btn:focus-visible { outline: 3px solid var(--accent, #e4572e); outline-offset: 2px; }
    .shortdesc { font-size: 1.08rem; color: #34424a; }
    .label { font-weight: 700; margin: 1rem 0 .2rem; }
    aside.note { border-left: 4px solid #2f80a8; background: #eef6fa; padding: .5rem .75rem; margin: .5rem 0; border-radius: 0 6px 6px 0; }
    aside.note.warning, aside.note.danger, aside.note.caution { border-color: #c0392b; background: #fdf0ee; }
    aside.note.tip { border-color: #2e8b57; background: #eef8f2; }
    .note-label { font-weight: 700; text-transform: capitalize; }
    pre { background: #102a31; color: #e6f1f3; padding: .75rem 1rem; border-radius: 6px; overflow-x: auto; font-size: .85rem; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: .9em; }
    p code, li code, td code { background: #eef2f3; padding: .05rem .3rem; border-radius: 4px; }
    .ui { font-weight: 600; }
    ol.steps > li { margin-bottom: .5rem; }
    .cmd { font-weight: 600; }
    .stepresult { color: #2e5e3e; }
    table { border-collapse: collapse; width: 100%; margin: .5rem 0; font-size: .92rem; }
    th, td { border: 1px solid #d5dee1; padding: .4rem .6rem; text-align: left; vertical-align: top; }
    th { background: #eef3f4; }
    dt { font-weight: 700; }
    dd { margin: 0 0 .5rem 1rem; }
    a { color: var(--brand, #1f4e5a); }
  `;

  render() {
    const t = this.topic;
    if (!t) return html`<p>No topic loaded.</p>`;
    const titleEl = firstChild(t.root, 'title');
    return html`
      <article aria-labelledby="topic-title">
        <p class="type">${t.topicType} topic</p>
        <h2 id="topic-title" tabindex="-1">${titleEl ? this.#kids(titleEl) : t.title}</h2>
        ${t.root.children.filter((c) => typeof c === 'string' || c.tag !== 'title').map((c) => this.#node(c))}
      </article>
    `;
  }

  #kids(el: DitaElement): unknown[] {
    return el.children.map((c) => this.#node(c));
  }

  #node(c: DitaContent): unknown {
    if (typeof c === 'string') return c;
    const body = this.#render(c);
    return c.blockId ? this.#wrapBlock(c, body) : body;
  }

  #wrapBlock(el: DitaElement, body: unknown): TemplateResult {
    const id = el.blockId!;
    const info = this.topic!.blocks.find((b) => b.id === id);
    const count = this.commentCounts.get(id) ?? 0;
    const label = `${count ? `${count} comment${count > 1 ? 's' : ''} on` : 'Comment on'} ${info?.label ?? 'this block'}`;
    const tag = el.tag === 'step' || el.tag === 'li' ? 'li' : 'div';
    const button = html`<button type="button" class="comment-btn ${count ? 'has' : ''}" aria-label=${label}
        title=${label} @click=${() => this.#select(id)}>${count || '+'}</button>`;
    const cls = `block ${this.selectedId === id ? 'selected' : ''}`;
    if (el.tag === 'dlentry') {
      // A <div> inside <dl> may only hold <dt>/<dd>, so the button goes inside the last <dd>.
      const parts = el.children.filter((c): c is DitaElement => typeof c !== 'string');
      const terms = parts.filter((p) => p.tag === 'dt');
      const defs = parts.filter((p) => p.tag === 'dd');
      return html`<div class=${cls} id=${id}>
        ${terms.map((t) => html`<dt>${this.#kids(t)}</dt>`)}
        ${defs.map((d, i) => html`<dd>${this.#kids(d)}${i === defs.length - 1 ? button : nothing}</dd>`)}
      </div>`;
    }
    return tag === 'li'
      ? html`<li class=${cls} id=${id}>${body}${button}</li>`
      : html`<div class=${cls} id=${id}>${body}${button}</div>`;
  }

  #select(blockId: string) {
    this.dispatchEvent(new CustomEvent<BlockSelectDetail>('block-select', { detail: { blockId }, bubbles: true, composed: true }));
  }

  /** Maps one DITA element to HTML. Unknown elements fall back to their children. */
  #render(el: DitaElement): unknown {
    const k = () => this.#kids(el);
    switch (el.tag) {
      case 'shortdesc': return html`<p class="shortdesc">${k()}</p>`;
      case 'p': return html`<p>${k()}</p>`;
      case 'section':
      case 'example': {
        const title = firstChild(el, 'title');
        const rest = el.children.filter((c) => c !== title);
        return html`<section id=${el.attrs['data-outline-id']} aria-label=${title ? '' : el.tag}>
          ${title ? html`<h3 tabindex="-1">${this.#kids(title)}</h3>` : el.tag === 'example' ? html`<h3 tabindex="-1">Example</h3>` : nothing}
          ${rest.map((c) => this.#node(c))}</section>`;
      }
      case 'prereq': return this.#labelled('Before you begin', el);
      case 'context': return this.#labelled('About this task', el);
      case 'result': return this.#labelled('Result', el);
      case 'postreq': return this.#labelled('What to do next', el);
      case 'steps': return html`<ol class="steps">${k()}</ol>`;
      case 'steps-unordered': return html`<ul class="steps">${k()}</ul>`;
      case 'step': case 'li': case 'sli': case 'substep':
        // Reviewable li/step are wrapped in <li> by #wrapBlock already.
        return el.blockId ? html`${k()}` : html`<li>${k()}</li>`;
      case 'substeps': return html`<ol type="a">${k()}</ol>`;
      case 'cmd': return html`<span class="cmd">${k()}</span>`;
      case 'info': return html`<div class="info">${k()}</div>`;
      case 'stepresult': return html`<p class="stepresult">${k()}</p>`;
      case 'ul': return html`<ul>${k()}</ul>`;
      case 'ol': return html`<ol>${k()}</ol>`;
      case 'sl': return html`<ul class="simple">${k()}</ul>`;
      case 'dl': return html`<dl>${k()}</dl>`;
      case 'dlentry': return html`${k()}`;
      case 'dt': return html`<dt>${k()}</dt>`;
      case 'dd': return html`<dd>${k()}</dd>`;
      case 'note': {
        const type = el.attrs.type ?? 'note';
        return html`<aside class="note ${type}" role="note" aria-label=${type}><span class="note-label">${type}:</span> ${k()}</aside>`;
      }
      case 'codeblock': return html`<pre><code>${k()}</code></pre>`;
      case 'codeph': return html`<code>${k()}</code>`;
      case 'b': return html`<strong>${k()}</strong>`;
      case 'i': return html`<em>${k()}</em>`;
      case 'u': return html`<u>${k()}</u>`;
      case 'uicontrol': case 'wintitle': return html`<span class="ui">${k()}</span>`;
      case 'menucascade':
        return el.children.filter((c) => typeof c !== 'string')
          .map((c, i) => html`${i ? html` <span aria-label="then">›</span> ` : nothing}${this.#node(c)}`);
      case 'xref': {
        const href = el.attrs.href ?? '';
        const label = el.children.length ? k() : href;
        // Only real web links become anchors; internal DITA references are shown as text.
        return /^https?:\/\//.test(href) ? html`<a href=${href} rel="noopener noreferrer" target="_blank">${label}</a>` : html`<span class="xref">${label}</span>`;
      }
      case 'simpletable': return this.#simpletable(el);
      case 'fig': return html`<figure>${k()}</figure>`;
      case 'image': return html`<span class="image">[Image: ${el.attrs.alt ?? el.attrs.href ?? 'no description'}]</span>`;
      case 'title': return html`<strong>${k()}</strong>`;
      default: return k();
    }
  }

  #labelled(label: string, el: DitaElement) {
    return html`<div class=${el.tag}><p class="label">${label}</p>${this.#kids(el)}</div>`;
  }

  #simpletable(el: DitaElement) {
    const rows = el.children.filter((c): c is DitaElement => typeof c !== 'string');
    const head = rows.find((r) => r.tag === 'sthead');
    const body = rows.filter((r) => r.tag === 'strow');
    const cells = (r: DitaElement) => r.children.filter((c): c is DitaElement => typeof c !== 'string');
    return html`<table>
      ${head ? html`<thead><tr>${cells(head).map((c) => html`<th scope="col">${this.#kids(c)}</th>`)}</tr></thead>` : nothing}
      <tbody>${body.map((r) => html`<tr>${cells(r).map((c) => html`<td>${this.#kids(c)}</td>`)}</tr>`)}</tbody>
    </table>`;
  }
}

customElements.define('dita-topic', DitaTopicElement);

declare global {
  interface HTMLElementTagNameMap { 'dita-topic': DitaTopicElement }
  interface HTMLElementEventMap { 'block-select': CustomEvent<BlockSelectDetail> }
}
