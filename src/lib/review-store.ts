/**
 * Review state for one topic: comments on blocks plus an overall decision.
 *
 * A plain class (no framework code) that extends EventTarget, so any UI layer
 * can subscribe to 'change'. Persists to any Storage-like object (localStorage
 * in the app, an in-memory map in tests).
 */

export type ReviewStatus = 'in-review' | 'changes-requested' | 'approved';

export interface ReviewComment {
  id: string;
  blockId: string;
  blockLabel: string;
  text: string;
  author: string;
  createdAt: string;
  resolved: boolean;
}

export interface ReviewState {
  status: ReviewStatus;
  comments: ReviewComment[];
  history: { status: ReviewStatus; at: string; by: string }[];
}

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class ReviewError extends Error {}

const emptyState = (): ReviewState => ({ status: 'in-review', comments: [], history: [] });

export class ReviewStore extends EventTarget {
  #state: ReviewState;
  readonly #key: string;
  readonly #storage: KeyValueStorage;
  readonly #now: () => Date;

  constructor(topicId: string, storage: KeyValueStorage, now: () => Date = () => new Date()) {
    super();
    this.#key = `dita-review:${topicId}`;
    this.#storage = storage;
    this.#now = now;
    this.#state = this.#load();
  }

  get state(): Readonly<ReviewState> {
    return this.#state;
  }

  get openCount(): number {
    return this.#state.comments.filter((c) => !c.resolved).length;
  }

  /** Approval is only allowed once every comment is resolved. */
  get canApprove(): boolean {
    return this.openCount === 0 && this.#state.status !== 'approved';
  }

  commentsFor(blockId: string): ReviewComment[] {
    return this.#state.comments.filter((c) => c.blockId === blockId);
  }

  addComment(blockId: string, blockLabel: string, text: string, author: string): ReviewComment {
    const body = text.trim();
    if (!body) throw new ReviewError('A comment cannot be empty.');
    if (body.length > 2000) throw new ReviewError('A comment can be at most 2000 characters.');
    const comment: ReviewComment = {
      id: `c-${this.#now().getTime().toString(36)}-${this.#state.comments.length}`,
      blockId,
      blockLabel,
      text: body,
      author: author.trim() || 'Reviewer',
      createdAt: this.#now().toISOString(),
      resolved: false,
    };
    // A new comment reopens an approved topic.
    const status: ReviewStatus = this.#state.status === 'approved' ? 'in-review' : this.#state.status;
    this.#commit({ ...this.#state, status, comments: [...this.#state.comments, comment] });
    return comment;
  }

  setResolved(commentId: string, resolved: boolean): void {
    if (!this.#state.comments.some((c) => c.id === commentId)) {
      throw new ReviewError(`No comment with id ${commentId}.`);
    }
    this.#commit({
      ...this.#state,
      comments: this.#state.comments.map((c) => (c.id === commentId ? { ...c, resolved } : c)),
    });
  }

  deleteComment(commentId: string): void {
    this.#commit({ ...this.#state, comments: this.#state.comments.filter((c) => c.id !== commentId) });
  }

  setStatus(status: ReviewStatus, by: string): void {
    if (status === 'approved' && this.openCount > 0) {
      throw new ReviewError(`Resolve the ${this.openCount} open comment(s) before approving.`);
    }
    this.#commit({
      ...this.#state,
      status,
      history: [...this.#state.history, { status, at: this.#now().toISOString(), by: by.trim() || 'Reviewer' }],
    });
  }

  reset(): void {
    this.#storage.removeItem(this.#key);
    this.#state = emptyState();
    this.dispatchEvent(new Event('change'));
  }

  #commit(next: ReviewState): void {
    this.#state = next;
    this.#storage.setItem(this.#key, JSON.stringify(next));
    this.dispatchEvent(new Event('change'));
  }

  #load(): ReviewState {
    const raw = this.#storage.getItem(this.#key);
    if (!raw) return emptyState();
    try {
      const parsed = JSON.parse(raw) as Partial<ReviewState>;
      if (!Array.isArray(parsed.comments)) return emptyState();
      return {
        status: parsed.status ?? 'in-review',
        comments: parsed.comments,
        history: Array.isArray(parsed.history) ? parsed.history : [],
      };
    } catch {
      // Corrupt saved data should never break the app.
      return emptyState();
    }
  }
}

/** In-memory storage, used in tests and when localStorage is unavailable (private mode). */
export class MemoryStorage implements KeyValueStorage {
  #map = new Map<string, string>();
  getItem(key: string) { return this.#map.get(key) ?? null; }
  setItem(key: string, value: string) { this.#map.set(key, value); }
  removeItem(key: string) { this.#map.delete(key); }
}
