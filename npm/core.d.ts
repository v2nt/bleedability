export interface Article {
  /** False when there is no article text. */
  ok: boolean;
  title: string | null;
  byline: string | null;
  siteName: string | null;
  /** Address of the lead image. */
  image: string | null;
  publishedTime: string | null;
  excerpt: string | null;
  lang: string | null;
  dir: string | null;
  /** UTF-16 units of `textContent`. */
  length: number;
  readingTimeMin: number;
  textContent: string;
  /** HTML. Not a complete sanitiser: see the README before you show pages from strangers. */
  content: string;
  markdown: string;
}

export interface CommonOptions {
  /** Address of the page, for relative links. */
  url?: string | URL;
  /** Encoding from the HTTP header. Used for bytes only: a string is already decoded. */
  charset?: string;
  /** Reproduce Mozilla Readability exactly, without the improvements. */
  compat?: boolean;
  /** Refuse larger input. 0, the default, means no limit. */
  maxBytes?: number;
  maxNodes?: number;
  maxElements?: number;
  /** Called for lossy character sets and for internal limits that may have changed the result. */
  onWarning?: (message: string) => void;
}

export interface ExtractOptions extends CommonOptions {
  /** Article length below which extraction retries with looser rules. Default 500. */
  charThreshold?: number;
  topCandidates?: number;
  linkDensityModifier?: number;
  keepClasses?: boolean;
  classesToPreserve?: string[];
  /** More hosts whose embeds are kept. */
  videoHosts?: string[];
  /** Default true. */
  images?: boolean;
  /** Read JSON-LD metadata. Default true. */
  jsonLd?: boolean;
}

export interface CheckOptions extends CommonOptions {
  /** Default 140. */
  minContentLength?: number;
  /** Default 20. */
  minScore?: number;
}

export type Html = string | ArrayBuffer | ArrayBufferView;

export interface Extractor {
  extract(html: Html, options?: ExtractOptions): Article;
  /** One format only, which is faster than `extract`. Empty when there is no article. */
  convert(html: Html, format: 'markdown' | 'html' | 'text', options?: ExtractOptions): string;
  isReaderable(html: Html, options?: CheckOptions): boolean;
}

/** Wrong option names and values throw a `TypeError` instead. */
export class BleedabilityError extends Error {
  /**
   * `limit`: over `maxBytes`, `maxNodes` or `maxElements`. `input`: not HTML, such as a PDF.
   * `memory`: no room for the page. `trap`: the extractor crashed; the next call starts afresh.
   */
  code: 'limit' | 'input' | 'memory' | 'trap';
}

// Not `WebAssembly.Module` by name: TypeScript declares that only with the DOM library or a recent @types/node.
type WasmModule = typeof globalThis extends { WebAssembly: { Module: new (...args: never[]) => infer M } } ? M : object;

export function createExtractor(module: WasmModule): Extractor;
