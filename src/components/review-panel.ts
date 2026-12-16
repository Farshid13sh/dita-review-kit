import { LitElement, html, css, nothing } from 'lit';
import type { BlockInfo } from '../lib/dita.js';
import { ReviewError, type ReviewStatus, type ReviewStore } from '../lib/review-store.js';
import { StoreController } from '../lib/store-controller.js';

const STATUS_TEXT: Record<ReviewStatus, string> = {
  'in-review': 'In review',
  'changes-requested': 'Changes requested',
  approved: 'Approved',
};

/**
 * <review-panel>: comment form for the selected block, the comment list,
 * and the approve / request changes decision.
 */
export class ReviewPanel extends LitElement {
  static properties = {
    store: { attribute: false },
    blocks: { attribute: false },
    selectedId: { attribute: 'selected-id' },
    reviewer: {},
    _error: { state: true },
    _filter: { state: true },
  };

  blocks: BlockInfo[] = [];
  selectedId = '';
  reviewer = 'Reviewer';
  private _error = '';
  private _filter: 'open' | 'all' = 'open';
  #ctl = new StoreController(this);

  set store(s: ReviewStore | undefined) { this.#ctl.store = s; }
  get store() { return this.#ctl.store; }

  static styles = css`
    :host { display: block; font-size: .95rem; }
    h2 { font-size: 1rem; margin: 0 0 .5rem; color: var(--brand, #1f4e5a); }
    .status { display: flex; align-items: center; gap: .5rem; flex-wrap: wrap; margin-bottom: 1rem; }
    .pill { padding: .15rem .6rem; border-radius: 999px; font-weight: 700; font-size: .8rem; }
    .pill.in-review { background: #fff4d6; color: #7a5600; }
    .pill.changes-requested { background: #fde3dc; color: #9b2c12; }
    .pill.approved { background: #dff3e6; color: #1f6b3a; }
    button { font: inherit; border-radius: 6px; padding: .35rem .7rem; cursor: pointer; border: 1px solid #b8c7cc; background: #fff; }
    button.primary { background: var(--brand, #1f4e5a); color: #fff; border-color: transparent; }
    button:disabled { opacity: .45; cursor: not-allowed; }
    button:focus-visible, textarea:focus-visible, select:focus-visible { outline: 3px solid var(--accent, #e4572e); outline-offset: 2px; }
    form { background: #f6f9fa; border: 1px solid #dbe4e7; border-radius: 8px; padding: .75rem; margin-bottom: 1rem; }
    label { display: block; font-weight: 600; margin-bottom: .25rem; }
    .excerpt { color: #5b6770; font-style: italic; margin: 0 0 .5rem; }
    textarea { width: 100%; box-sizing: border-box; min-height: 5rem; font: inherit; padding: .4rem; border-radius: 6px; border: 1px solid #b8c7cc; }
    .row { display: flex; gap: .5rem; justify-content: flex-end; margin-top: .5rem; }
    .error { color: #9b2c12; font-weight: 600; }
    ul { list-style: none; padding: 0; margin: 0; }
    li { border: 1px solid #dbe4e7; border-radius: 8px; padding: .6rem .7rem; margin-bottom: .5rem; background: #fff; }
    li.resolved { opacity: .65; }
    .meta { font-size: .8rem; color: #5b6770; display: flex; justify-content: space-between; gap: .5rem; }
    .jump { background: none; border: none; padding: 0; color: var(--brand, #1f4e5a); text-decoration: underline; font-weight: 600; }
    .text { margin: .3rem 0 .4rem; white-space: pre-wrap; }
    .filters { display: flex; gap: .4rem; margin: .5rem 0; }
    .filters button[aria-pressed='true'] { background: #e7eff1; border-color: var(--brand, #1f4e5a); font-weight: 700; }
    .empty { color: #5b6770; }
  `;

  render() {
    const store = this.store;
    if (!store) return nothing;
    const { status, comments } = store.state;
    const selected = this.blocks.find((b) => b.id === this.selectedId);
    const shown = this._filter === 'open' ? comments.filter((c) => !c.resolved) : comments;

    return html`
      <section aria-labelledby="decision-h">
        <h2 id="decision-h">Review decision</h2>
        <div class="status">
          <span class="pill ${status}" role="status">${STATUS_TEXT[status]}</span>
          <button class="primary" ?disabled=${!store.canApprove} @click=${() => this.#setStatus('approved')}
            aria-describedby=${store.openCount ? 'approve-hint' : nothing}>Approve</button>
          <button ?disabled=${status === 'changes-requested'} @click=${() => this.#setStatus('changes-requested')}>Request changes</button>
        </div>
        ${store.openCount ? html`<p id="approve-hint" class="empty">Resolve ${store.openCount} open comment${store.openCount > 1 ? 's' : ''} to approve.</p>` : nothing}
      </section>

      ${selected ? html`
        <form @submit=${this.#submit} aria-labelledby="form-h">
          <h2 id="form-h">Comment on ${selected.label}</h2>
          <p class="excerpt">“${selected.excerpt}”</p>
          <label for="comment">Your comment</label>
          <textarea id="comment" name="comment" maxlength="2000" required></textarea>
          ${this._error ? html`<p class="error" role="alert">${this._error}</p>` : nothing}
          <div class="row">
            <button type="button" @click=${this.#cancel}>Cancel</button>
            <button type="submit" class="primary">Add comment</button>
          </div>
        </form>` : html`<p class="empty">Choose the <strong>+</strong> button beside any paragraph, step or note to comment on it.</p>`}

      <section aria-labelledby="comments-h">
        <h2 id="comments-h">Comments (${store.openCount} open of ${comments.length})</h2>
        <div class="filters" role="group" aria-label="Filter comments">
          <button aria-pressed=${this._filter === 'open'} @click=${() => (this._filter = 'open')}>Open</button>
          <button aria-pressed=${this._filter === 'all'} @click=${() => (this._filter = 'all')}>All</button>
        </div>
        ${shown.length ? html`<ul>${shown.map((c) => html`
          <li class=${c.resolved ? 'resolved' : ''}>
            <div class="meta">
              <button class="jump" @click=${() => this.#jump(c.blockId)}>${c.blockLabel}</button>
              <span>${c.author} · <time datetime=${c.createdAt}>${new Date(c.createdAt).toLocaleString()}</time></span>
            </div>
            <p class="text">${c.text}</p>
            <div class="row">
              <button @click=${() => store.deleteComment(c.id)} aria-label="Delete comment on ${c.blockLabel}">Delete</button>
              <button @click=${() => store.setResolved(c.id, !c.resolved)}>${c.resolved ? 'Reopen' : 'Resolve'}</button>
            </div>
          </li>`)}</ul>` : html`<p class="empty">${this._filter === 'open' ? 'No open comments.' : 'No comments yet.'}</p>`}
      </section>
    `;
  }

  updated(changed: Map<string, unknown>) {
    // Move focus into the form when a block is chosen, so keyboard users land where they can type.
    if (changed.has('selectedId') && this.selectedId) {
      this.renderRoot.querySelector<HTMLTextAreaElement>('#comment')?.focus();
      if (this._error) this._error = '';
    }
  }

  #submit(e: SubmitEvent) {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    const text = (form.elements.namedItem('comment') as HTMLTextAreaElement).value;
    const block = this.blocks.find((b) => b.id === this.selectedId);
    if (!block || !this.store) return;
    try {
      this.store.addComment(block.id, block.label, text, this.reviewer);
      form.reset();
      this._error = '';
      this.#emit('selection-clear', {});
    } catch (err) {
      this._error = err instanceof ReviewError ? err.message : 'Could not save the comment.';
    }
  }

  #cancel() {
    this._error = '';
    this.#emit('selection-clear', {});
  }

  #setStatus(status: ReviewStatus) {
    try {
      this.store?.setStatus(status, this.reviewer);
    } catch (err) {
      this._error = err instanceof Error ? err.message : String(err);
    }
  }

  #jump(blockId: string) {
    this.#emit('block-jump', { blockId });
  }

  #emit(name: string, detail: object) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }
}

customElements.define('review-panel', ReviewPanel);

declare global {
  interface HTMLElementTagNameMap { 'review-panel': ReviewPanel }
}
