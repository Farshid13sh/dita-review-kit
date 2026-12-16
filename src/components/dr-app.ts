import { LitElement, html, css, nothing } from 'lit';
import { parseDita, DitaParseError, type DitaTopic } from '../lib/dita.js';
import { ReviewStore, MemoryStorage, type KeyValueStorage } from '../lib/review-store.js';
import { StoreController } from '../lib/store-controller.js';
import './dita-topic.js';
import './review-panel.js';
import './topic-outline.js';

import taskXml from '../samples/task-calibrate.dita?raw';
import conceptXml from '../samples/concept-safety-zones.dita?raw';
import referenceXml from '../samples/reference-api.dita?raw';

const SAMPLES = [
  { key: 'task', name: 'Task: Calibrating the gripper', xml: taskXml },
  { key: 'concept', name: 'Concept: Safety zones', xml: conceptXml },
  { key: 'reference', name: 'Reference: Status API endpoint', xml: referenceXml },
];

function safeStorage(): KeyValueStorage {
  try {
    localStorage.setItem('__t', '1');
    localStorage.removeItem('__t');
    return localStorage;
  } catch {
    return new MemoryStorage();
  }
}

/** <dr-app>: the single page app shell. Loads a topic, wires the outline, topic and review panel together. */
export class DrApp extends LitElement {
  static properties = {
    _topic: { state: true },
    _selectedId: { state: true },
    _error: { state: true },
    _sampleKey: { state: true },
    _showImport: { state: true },
  };

  private _topic?: DitaTopic;
  private _selectedId = '';
  private _error = '';
  private _sampleKey = 'task';
  private _showImport = false;
  #storage = safeStorage();
  #ctl = new StoreController(this);

  static styles = css`
    :host { display: block; min-height: 100vh; background: #f4f7f8; --brand: #1f4e5a; --accent: #e4572e; }
    header { background: var(--brand); color: #fff; padding: .8rem 1.25rem; display: flex; flex-wrap: wrap; gap: .75rem 1.5rem; align-items: center; }
    header h1 { font-size: 1.1rem; margin: 0; }
    header p { margin: 0; opacity: .85; font-size: .85rem; }
    .controls { margin-left: auto; display: flex; gap: .5rem; flex-wrap: wrap; align-items: center; }
    label { font-size: .85rem; }
    select, button, textarea { font: inherit; }
    select, header button { border-radius: 6px; border: 1px solid rgba(255,255,255,.5); padding: .3rem .5rem; background: #fff; color: #1d2327; }
    button { cursor: pointer; }
    :is(select, button, textarea):focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
    .import { background: #fff; border-bottom: 1px solid #dbe4e7; padding: 1rem 1.25rem; }
    .import textarea { width: 100%; box-sizing: border-box; min-height: 9rem; font-family: ui-monospace, Menlo, monospace; font-size: .85rem; }
    .import .row { display: flex; gap: .5rem; margin-top: .5rem; align-items: center; flex-wrap: wrap; }
    .primary { background: var(--brand); color: #fff; border: none; border-radius: 6px; padding: .4rem .8rem; }
    .error { margin: 1rem 1.25rem 0; padding: .6rem .8rem; background: #fde3dc; color: #7c2410; border-radius: 6px; font-weight: 600; }
    main { display: grid; grid-template-columns: 14rem minmax(0, 1fr) 22rem; gap: 1.25rem; padding: 1.25rem; max-width: 1400px; margin: 0 auto; }
    .card { background: #fff; border: 1px solid #dbe4e7; border-radius: 10px; padding: 1.25rem; }
    topic-outline, review-panel { position: sticky; top: 1rem; align-self: start; }
    @media (max-width: 1000px) { main { grid-template-columns: 1fr; } topic-outline, review-panel { position: static; } }
    .skip { position: absolute; left: -999px; } .skip:focus { left: 1rem; top: 1rem; background: #fff; padding: .5rem; z-index: 10; }
  `;

  connectedCallback() {
    super.connectedCallback();
    this.#loadXml(SAMPLES[0].xml);
  }

  render() {
    return html`
      <button class="skip" @click=${this.#skip}>Skip to topic</button>
      <header>
        <div>
          <h1>DITA Review Kit</h1>
          <p>Review DITA topics in the browser · Lit + TypeScript web components</p>
        </div>
        <div class="controls">
          <label for="sample">Sample topic</label>
          <select id="sample" .value=${this._sampleKey} @change=${this.#pickSample}>
            ${SAMPLES.map((s) => html`<option value=${s.key} ?selected=${s.key === this._sampleKey}>${s.name}</option>`)}
            ${this._sampleKey === 'custom' ? html`<option value="custom" selected>Your topic</option>` : nothing}
          </select>
          <button @click=${() => (this._showImport = !this._showImport)} aria-expanded=${this._showImport}>Load your own XML</button>
          <button @click=${() => this.#ctl.store?.reset()}>Clear review</button>
        </div>
      </header>

      ${this._showImport ? html`<section class="import" aria-label="Load your own DITA topic">
        <label for="xml">Paste a DITA topic (concept, task, reference or topic), or choose a file.</label>
        <textarea id="xml" spellcheck="false"></textarea>
        <div class="row">
          <button class="primary" @click=${this.#importPasted}>Load topic</button>
          <input type="file" accept=".dita,.xml,text/xml,application/xml" @change=${this.#importFile} aria-label="Choose a DITA file" />
        </div>
      </section>` : nothing}

      ${this._error ? html`<p class="error" role="alert">${this._error}</p>` : nothing}

      ${this._topic ? html`<main
          @block-select=${(e: CustomEvent<{ blockId: string }>) => (this._selectedId = e.detail.blockId)}
          @selection-clear=${() => (this._selectedId = '')}
          @block-jump=${(e: CustomEvent<{ blockId: string }>) => this.#scrollTo(e.detail.blockId, true)}
          @outline-jump=${(e: CustomEvent<{ id: string }>) => this.#scrollTo(e.detail.id, false)}>
        <topic-outline .items=${this._topic.outline}></topic-outline>
        <div class="card" id="topic">
          <dita-topic .topic=${this._topic} selected-id=${this._selectedId} .commentCounts=${this.#counts()}></dita-topic>
        </div>
        <review-panel class="card" .store=${this.#ctl.store} .blocks=${this._topic.blocks} selected-id=${this._selectedId}></review-panel>
      </main>` : nothing}
    `;
  }

  #counts(): Map<string, number> {
    const m = new Map<string, number>();
    for (const c of this.#ctl.store?.state.comments ?? []) if (!c.resolved) m.set(c.blockId, (m.get(c.blockId) ?? 0) + 1);
    return m;
  }

  #loadXml(xml: string): boolean {
    try {
      this._topic = parseDita(xml);
      this._error = '';
      this._selectedId = '';
      this.#ctl.store = new ReviewStore(`${this._topic.topicType}:${this._topic.id}`, this.#storage);
      return true;
    } catch (err) {
      this._error = err instanceof DitaParseError ? err.message : 'Something went wrong while reading that file.';
      return false;
    }
  }

  #pickSample(e: Event) {
    const key = (e.target as HTMLSelectElement).value;
    const sample = SAMPLES.find((s) => s.key === key);
    if (sample && this.#loadXml(sample.xml)) this._sampleKey = key;
  }

  #importPasted() {
    const xml = this.renderRoot.querySelector<HTMLTextAreaElement>('#xml')?.value ?? '';
    if (this.#loadXml(xml)) { this._sampleKey = 'custom'; this._showImport = false; }
  }

  async #importFile(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (file.size > 2_000_000) { this._error = 'That file is over 2 MB. Choose a single topic file.'; return; }
    if (this.#loadXml(await file.text())) { this._sampleKey = 'custom'; this._showImport = false; }
  }

  #skip(e: Event) {
    e.preventDefault();
    this.#scrollTo('topic-title', false);
  }

  /** Elements live in nested shadow roots, so look inside <dita-topic> for the target. */
  #scrollTo(id: string, select: boolean) {
    const topicEl = this.renderRoot.querySelector('dita-topic');
    const target = topicEl?.shadowRoot?.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    const focusable = target.matches('h2,h3') ? target : target.querySelector<HTMLElement>('h3, .comment-btn');
    (focusable as HTMLElement | null)?.focus({ preventScroll: true });
    if (select) this._selectedId = id;
  }
}

customElements.define('dr-app', DrApp);
