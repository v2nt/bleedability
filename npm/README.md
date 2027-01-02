# bleedability

Extracts the readable article from an HTML page as Markdown, HTML, text or JSON. It is a port of [Mozilla Readability](https://github.com/mozilla/readability), compiled to WebAssembly. It needs no DOM library and has no dependencies.

The package is not on the npm registry. Install the tarball attached to a [GitHub release](https://github.com/v2nt/bleedability/releases):

```sh
npm install https://github.com/v2nt/bleedability/releases/download/v0.2.0/bleedability-v0.2.0-npm.tgz
```

It is an ES module with TypeScript types. From CommonJS, `require('bleedability')` needs Node 20.19, 22.12 or newer; older versions can use `await import('bleedability')`.

```js
import { load } from 'bleedability';

const { extract, convert, isReaderable } = await load();

const article = extract(html, { url: 'https://example.com/post' });
article.title;     // also byline, siteName, excerpt, image, publishedTime, lang, dir
article.markdown;  // also content (HTML) and textContent

convert(html, 'markdown', { url });  // one format only, faster
isReaderable(html);                  // does it look like an article?
```

`html` is a string, or the bytes as they came from the server; for bytes, pass the encoding of the HTTP header as `charset`. Only `load()` is asynchronous. After that every call runs to the end, so use a worker for large pages on a page that must stay responsive.

By default the result includes fixes for problems reported to Readability. `{ compat: true }` returns what Readability itself returns.

## Options

| Option | Meaning |
|---|---|
| `url` | Address of the page, for relative links |
| `charset` | Encoding from the HTTP header, for bytes only |
| `compat` | Reproduce Readability exactly |
| `images`, `jsonLd` | Set to `false` to leave out images or ignore JSON-LD |
| `charThreshold`, `topCandidates`, `linkDensityModifier`, `keepClasses`, `classesToPreserve` | As `charThreshold`, `nbTopCandidates` and so on in Readability |
| `videoHosts` | More hosts whose embeds are kept |
| `maxBytes`, `maxNodes`, `maxElements` | Refuse larger pages |
| `minContentLength`, `minScore` | For `isReaderable` |
| `onWarning` | Called with a message when the result may be incomplete or characters were lost |

Wrong options throw a `TypeError`. Pages that cannot be read throw a `BleedabilityError` whose `code` is `limit`, `input`, `memory` or `trap`. The next call works again after any of them. A page without an article does not throw: `article.ok` is `false`.

## Pages from strangers

Scripts, event handlers and `javascript:` addresses are removed, but this is not a complete sanitiser. Pass the HTML through a dedicated one before you show it. Set `maxBytes` and `maxNodes` in a service: a call cannot be interrupted, except by ending the worker it runs in.

## Where it runs

Node 20 or newer, Bun, browsers and Cloudflare Workers, each through its own entry file. The module needs WebAssembly SIMD. To load it in another way, compile `bleedability/bleedability.wasm` yourself and pass the module to `createExtractor` from `bleedability/core`.

Tested in Node 24 on Windows and Node 22 on Linux, and briefly in Microsoft Edge. Bun 1.5.0 and the local Workers runtime (Miniflare 4) gave the same results as Node on all 130 test pages; it has not been tried in a deployed Worker.

This package has no glibc requirement of its own, only that of your Node or Bun. The separate command-line programs for Linux (x64 and arm64) need glibc 2.34 or newer: Ubuntu 22.04, Debian 12, RHEL 9 or later.
