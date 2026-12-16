/**
 * DITA XML -> a small, typed tree the UI can render and review.
 *
 * The parser does three jobs:
 *  1. Turns XML text into a tree of plain objects (no live DOM kept around).
 *  2. Marks "reviewable" blocks (paragraphs, steps, notes...) with a stable id,
 *     so comments can be attached to them.
 *  3. Builds an outline (topic title + section titles) for navigation.
 */

export type TopicType = 'concept' | 'task' | 'reference' | 'topic';

export interface DitaElement {
  type: 'el';
  tag: string;
  attrs: Record<string, string>;
  children: DitaContent[];
  /** Set only on reviewable blocks. */
  blockId?: string;
}

export type DitaContent = DitaElement | string;

export interface BlockInfo {
  id: string;
  tag: string;
  /** Human label such as "Step 2" or "Paragraph 4", used by screen readers and the review panel. */
  label: string;
  /** First ~80 characters of the block's text. */
  excerpt: string;
}

export interface OutlineItem {
  id: string;
  title: string;
  level: number;
}

export interface DitaTopic {
  topicType: TopicType;
  id: string;
  title: string;
  root: DitaElement;
  blocks: BlockInfo[];
  outline: OutlineItem[];
}

export class DitaParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DitaParseError';
  }
}

const TOPIC_TYPES: readonly TopicType[] = ['concept', 'task', 'reference', 'topic'];

/** Elements a reviewer can comment on. Nested reviewables inherit their ancestor's block. */
export const REVIEWABLE = new Set([
  'shortdesc', 'p', 'note', 'codeblock', 'step', 'li', 'dlentry', 'simpletable', 'table', 'fig',
]);

const LABELS: Record<string, string> = {
  shortdesc: 'Short description',
  p: 'Paragraph',
  note: 'Note',
  codeblock: 'Code block',
  step: 'Step',
  li: 'List item',
  dlentry: 'Definition',
  simpletable: 'Table',
  table: 'Table',
  fig: 'Figure',
};

/** Elements whose whitespace is meaningful. */
const PRESERVE_SPACE = new Set(['codeblock', 'pre', 'msgblock', 'screen']);

export function parseDita(xml: string): DitaTopic {
  if (!xml.trim()) throw new DitaParseError('The document is empty.');

  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const err = doc.getElementsByTagName('parsererror')[0];
  if (err) {
    throw new DitaParseError(`This is not well-formed XML: ${(err.textContent ?? '').trim().split('\n')[0]}`);
  }

  const rootEl = doc.documentElement;
  if (!rootEl) throw new DitaParseError('The document has no root element.');
  const rootTag = rootEl.tagName.toLowerCase();
  if (!(TOPIC_TYPES as readonly string[]).includes(rootTag)) {
    throw new DitaParseError(
      `Expected a DITA topic (<concept>, <task>, <reference> or <topic>), but the root element is <${rootTag}>.`,
    );
  }

  const blocks: BlockInfo[] = [];
  const outline: OutlineItem[] = [];
  const counters: Record<string, number> = {};
  const usedIds = new Set<string>();

  const uniqueId = (wanted: string): string => {
    let id = wanted;
    let n = 2;
    while (usedIds.has(id)) id = `${wanted}-${n++}`;
    usedIds.add(id);
    return id;
  };

  const convert = (el: Element, insideBlock: boolean, preserve: boolean): DitaElement => {
    const tag = el.tagName.toLowerCase();
    const attrs: Record<string, string> = {};
    for (const a of Array.from(el.attributes)) attrs[a.name] = a.value;

    const node: DitaElement = { type: 'el', tag, attrs, children: [] };
    const reviewable = REVIEWABLE.has(tag) && !insideBlock;
    const keepSpace = preserve || PRESERVE_SPACE.has(tag);

    if (reviewable) {
      counters[tag] = (counters[tag] ?? 0) + 1;
      const label = `${LABELS[tag]} ${counters[tag]}`;
      node.blockId = uniqueId(attrs.id ? `b-${attrs.id}` : `b-${tag}-${counters[tag]}`);
      blocks.push({ id: node.blockId, tag, label, excerpt: excerpt(el.textContent ?? '') });
    }

    for (const child of Array.from(el.childNodes)) {
      if (child.nodeType === 1) {
        node.children.push(convert(child as Element, insideBlock || reviewable, keepSpace));
      } else if (child.nodeType === 3 || child.nodeType === 4) {
        const text = child.nodeValue ?? '';
        if (keepSpace) node.children.push(text);
        else if (text.trim()) node.children.push(text.replace(/\s+/g, ' '));
        else if (text.length && node.children.length) node.children.push(' ');
      }
    }

    if (tag === 'section' || tag === 'example') {
      const t = firstChild(node, 'title');
      const title = t ? textOf(t) : tag === 'example' ? 'Example' : 'Section';
      node.attrs['data-outline-id'] = uniqueId(attrs.id ? `s-${attrs.id}` : `s-${outline.length + 1}`);
      outline.push({ id: node.attrs['data-outline-id'], title, level: 2 });
    }
    return node;
  };

  const root = convert(rootEl, false, false);
  const titleEl = firstChild(root, 'title');
  const title = titleEl ? textOf(titleEl) : 'Untitled topic';
  outline.unshift({ id: 'topic-title', title, level: 1 });

  return {
    topicType: rootTag as TopicType,
    id: root.attrs.id ?? 'topic',
    title,
    root,
    blocks,
    outline,
  };
}

export function firstChild(node: DitaElement, tag: string): DitaElement | undefined {
  return node.children.find((c): c is DitaElement => typeof c !== 'string' && c.tag === tag);
}

export function textOf(node: DitaContent): string {
  if (typeof node === 'string') return node;
  return node.children.map(textOf).join('').replace(/\s+/g, ' ').trim();
}

function excerpt(text: string): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > 80 ? `${clean.slice(0, 79)}…` : clean;
}
