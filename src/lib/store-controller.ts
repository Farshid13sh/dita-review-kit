import type { ReactiveController, ReactiveControllerHost } from 'lit';
import type { ReviewStore } from './review-store.js';

/**
 * Lit reactive controller: re-renders its host whenever the store changes,
 * and unsubscribes automatically when the host leaves the DOM.
 */
export class StoreController implements ReactiveController {
  #host: ReactiveControllerHost;
  #store?: ReviewStore;
  #onChange = () => this.#host.requestUpdate();

  constructor(host: ReactiveControllerHost) {
    this.#host = host;
    host.addController(this);
  }

  set store(store: ReviewStore | undefined) {
    if (store === this.#store) return;
    this.#store?.removeEventListener('change', this.#onChange);
    this.#store = store;
    this.#store?.addEventListener('change', this.#onChange);
    this.#host.requestUpdate();
  }

  get store(): ReviewStore | undefined {
    return this.#store;
  }

  hostDisconnected(): void {
    this.#store?.removeEventListener('change', this.#onChange);
  }

  hostConnected(): void {
    this.#store?.addEventListener('change', this.#onChange);
  }
}
