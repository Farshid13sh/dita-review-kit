# DITA Review Kit

A small single page application for reviewing DITA XML topics in the browser, built with **Lit web components** and **TypeScript**.

Load a DITA concept, task or reference topic, comment on any paragraph, step, note, table or code block, resolve comments, and approve the topic once every comment is resolved. Reviews are saved in the browser.

**Live demo:** https://farshid13sh.github.io/dita-review-kit/

## Why I built it

Structured content teams review DITA topics in the browser, and I wanted to learn Lit and W3C Web Components on a real problem instead of a to-do list. This project covers the parts I find interesting: parsing XML safely, rendering it as accessible HTML, and keeping review state predictable.

## Features

- Parses DITA XML in the browser with `DOMParser` and turns it into a typed tree (no live DOM kept around)
- Renders topics as semantic HTML: steps as ordered lists, notes as labelled `role="note"` regions, simple tables with header cells, code blocks with preserved whitespace
- Comment on any block with mouse or keyboard; focus moves to the comment box, and comment counts appear on each block
- Review decision: **Approve** stays disabled until every comment is resolved; a new comment reopens an approved topic; every decision is kept in a history
- Load your own topic by pasting XML or choosing a file, with clear errors for malformed XML or non-topic files such as maps
- Review state persists to `localStorage`, falls back to memory in private browsing, and survives corrupt saved data
- Responsive layout, visible focus styles, reduced-motion support, and no axe-core violations on any sample topic

## Architecture

```mermaid
classDiagram
  class DrApp { <<LitElement>> loads topic, routes events }
  class TopicOutline { <<LitElement>> section navigation }
  class DitaTopicElement { <<LitElement>> renders DITA as HTML; fires block-select }
  class ReviewPanel { <<LitElement>> comment form, list, decision }
  class StoreController { <<ReactiveController>> re-renders host on change }
  class ReviewStore { <<EventTarget>> comments, status, history; persists }
  class parseDita { <<function>> XML to typed tree, blocks, outline }
  DrApp --> TopicOutline
  DrApp --> DitaTopicElement
  DrApp --> ReviewPanel
  DrApp ..> parseDita
  ReviewPanel --> StoreController
  DrApp --> StoreController
  StoreController --> ReviewStore
```

- **`src/lib/dita.ts`** parses XML into plain objects and marks reviewable blocks. Nested blocks (a note inside a step) belong to their parent, so comments never double up.
- **`src/lib/review-store.ts`** is framework-free review logic (an `EventTarget`), easy to unit test and reuse with any UI.
- **`src/lib/store-controller.ts`** is a Lit `ReactiveController` that connects any component to the store and cleans up on disconnect.
- **`src/components/`** holds the four custom elements. They talk through bubbling, composed `CustomEvent`s, so they work across Shadow DOM boundaries.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest)
npm run test:e2e   # browser + accessibility tests (Playwright + axe-core)
npm run build      # type-check and production build to dist/
```

## Tests

- **16 unit tests** (Vitest + happy-dom): parsing, block ids, outline, whitespace handling, error cases, and the review rules (approval blocked by open comments, persistence, corrupt data, change events)
- **6 end-to-end tests** (Playwright): axe-core scan of every sample topic, a keyboard-only comment → resolve → approve flow, persistence across reload, and error handling for non-topic XML

CI runs type-check, unit tests, build and end-to-end tests on every push (`.github/workflows/ci.yml`).

## Built with AI assistance

I used Claude Code as a pair programmer for scaffolding, test ideas and refactoring. I reviewed and tested every change.

## Sample content

The sample topics describe a fictional "RX-200" robot arm. They are made up for this demo.
