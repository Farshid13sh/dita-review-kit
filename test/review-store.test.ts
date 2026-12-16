import { describe, it, expect, vi } from 'vitest';
import { ReviewStore, MemoryStorage, ReviewError } from '../src/lib/review-store';

const fixedNow = () => new Date('2026-12-16T12:00:00Z');

describe('ReviewStore', () => {
  it('adds comments and counts open ones', () => {
    const s = new ReviewStore('t', new MemoryStorage(), fixedNow);
    s.addComment('b-1', 'Step 1', 'Say which mode first.', 'Ana');
    s.addComment('b-2', 'Step 2', 'Add a photo.', 'Ana');
    expect(s.openCount).toBe(2);
    expect(s.commentsFor('b-1')).toHaveLength(1);
  });

  it('refuses empty comments', () => {
    const s = new ReviewStore('t', new MemoryStorage());
    expect(() => s.addComment('b-1', 'Step 1', '   ', 'Ana')).toThrow(ReviewError);
  });

  it('blocks approval until every comment is resolved', () => {
    const s = new ReviewStore('t', new MemoryStorage(), fixedNow);
    const c = s.addComment('b-1', 'Step 1', 'Fix units.', 'Ana');
    expect(s.canApprove).toBe(false);
    expect(() => s.setStatus('approved', 'Ana')).toThrow(/Resolve the 1 open comment/);
    s.setResolved(c.id, true);
    expect(s.canApprove).toBe(true);
    s.setStatus('approved', 'Ana');
    expect(s.state.status).toBe('approved');
    expect(s.state.history).toEqual([{ status: 'approved', at: '2026-12-16T12:00:00.000Z', by: 'Ana' }]);
  });

  it('reopens an approved topic when a new comment arrives', () => {
    const s = new ReviewStore('t', new MemoryStorage());
    s.setStatus('approved', 'Ana');
    s.addComment('b-1', 'Step 1', 'One more thing.', 'Ben');
    expect(s.state.status).toBe('in-review');
  });

  it('persists to storage and reloads', () => {
    const storage = new MemoryStorage();
    new ReviewStore('t', storage).addComment('b-1', 'Paragraph 1', 'Shorter, please.', 'Ana');
    const again = new ReviewStore('t', storage);
    expect(again.state.comments[0].text).toBe('Shorter, please.');
  });

  it('survives corrupt saved data', () => {
    const storage = new MemoryStorage();
    storage.setItem('dita-review:t', '{not json');
    expect(new ReviewStore('t', storage).state.comments).toEqual([]);
  });

  it('fires a change event on every update', () => {
    const s = new ReviewStore('t', new MemoryStorage());
    const spy = vi.fn();
    s.addEventListener('change', spy);
    const c = s.addComment('b-1', 'Step 1', 'x', 'Ana');
    s.setResolved(c.id, true);
    s.deleteComment(c.id);
    expect(spy).toHaveBeenCalledTimes(3);
  });
});
