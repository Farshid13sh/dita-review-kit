import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseDita, DitaParseError, textOf } from '../src/lib/dita';

const sample = (name: string) => readFileSync(resolve(process.cwd(), 'src/samples', name), 'utf8');

describe('parseDita', () => {
  it('reads the topic type, id and title', () => {
    const t = parseDita(sample('task-calibrate.dita'));
    expect(t.topicType).toBe('task');
    expect(t.id).toBe('calibrate-gripper');
    expect(t.title).toBe('Calibrating the gripper on the RX-200 robot arm');
  });

  it('labels each step as its own reviewable block, and does not double-count nested content', () => {
    const t = parseDita(sample('task-calibrate.dita'));
    const steps = t.blocks.filter((b) => b.tag === 'step');
    expect(steps.map((s) => s.label)).toEqual(['Step 1', 'Step 2', 'Step 3', 'Step 4', 'Step 5']);
    // The warning note lives inside step 1, so it belongs to that block, not a block of its own.
    expect(t.blocks.some((b) => b.tag === 'note')).toBe(false);
  });

  it('gives every block a unique id', () => {
    for (const f of ['task-calibrate.dita', 'concept-safety-zones.dita', 'reference-api.dita']) {
      const ids = parseDita(sample(f)).blocks.map((b) => b.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('builds an outline from section titles', () => {
    const t = parseDita(sample('concept-safety-zones.dita'));
    expect(t.outline.map((o) => o.title)).toEqual(['Safety zones', 'Zone types', 'Designing zones']);
  });

  it('keeps whitespace inside code blocks', () => {
    const t = parseDita(sample('reference-api.dita'));
    const code = t.blocks.find((b) => b.tag === 'codeblock');
    expect(code).toBeDefined();
    const json = JSON.stringify(t.root);
    expect(json).toContain('\\n  \\"mode\\": \\"run\\"');
  });

  it('uses the DITA @id for block ids when present', () => {
    const t = parseDita('<topic id="t"><title>T</title><body><p id="intro">Hi</p><p>There</p></body></topic>');
    expect(t.blocks.map((b) => b.id)).toEqual(['b-intro', 'b-p-2']);
  });

  it('rejects XML that is not a DITA topic', () => {
    expect(() => parseDita('<html><body/></html>')).toThrow(DitaParseError);
    expect(() => parseDita('<map><topicref href="a.dita"/></map>')).toThrow(/root element is <map>/);
  });

  it('rejects empty input', () => {
    expect(() => parseDita('   ')).toThrow(/empty/);
  });

  it('flattens inline markup to text', () => {
    const t = parseDita('<concept id="c"><title>Use <b>bold</b>   text</title></concept>');
    expect(t.title).toBe('Use bold text');
    expect(textOf(t.root)).toContain('Use bold text');
  });
});
