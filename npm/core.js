// Runs the WebAssembly module. Has no way to find the module itself: node.js, browser.js and
// workerd.js pass it in.

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { ignoreBOM: true });
// Memory never shrinks, so an instance that grew past this for a huge page is not kept.
const KEEP_BYTES = 64 * 1024 * 1024;

export class BleedabilityError extends Error {
  /** @param {string} code @param {string} message @param {ErrorOptions} [options] */
  constructor(code, message, options) {
    super(message, options);
    this.name = 'BleedabilityError';
    this.code = code;
  }
}

const bool = (flag) => (name, value) => {
  if (typeof value !== 'boolean') throw new TypeError(`${name} must be a boolean`);
  return value ? [flag] : [];
};
const count = (flag, least = 0) => (name, value) => {
  if (!Number.isSafeInteger(value) || value < least) throw new TypeError(`${name} must be an integer of at least ${least}`);
  return [`${flag}=${value}`];
};
const decimal = (flag) => (name, value) => {
  if (typeof value !== 'number' || !(Math.abs(value) < 1e9)) throw new TypeError(`${name} must be a number between -1e9 and 1e9`);
  return [`${flag}=${value.toFixed(9)}`];
};
const word = (flag) => (name, value) => {
  if (typeof value !== 'string' || value.includes('\0')) throw new TypeError(`${name} must be a string without NUL`);
  return value === '' ? [] : [`${flag}=${value}`];
};
const words = (flag) => (name, value) => {
  if (!Array.isArray(value)) throw new TypeError(`${name} must be an array of strings`);
  return value.flatMap((v) => word(flag)(name, v));
};

const COMMON = {
  url: (name, value) => word('--url')(name, value instanceof URL ? value.href : value),
  charset: word('--charset'),
  compat: bool('--compat'),
  maxBytes: count('--max-bytes'),
  maxNodes: count('--max-nodes'),
  maxElements: count('--max-elements'),
};
const EXTRACT = {
  ...COMMON,
  charThreshold: count('--char-threshold'),
  topCandidates: count('--top-candidates', 1),
  linkDensityModifier: decimal('--link-density-modifier'),
  keepClasses: bool('--keep-classes'),
  classesToPreserve: words('--keep-class'),
  videoHosts: words('--video-host'),
  images: (name, value) => bool('--no-images')(name, typeof value === 'boolean' ? !value : value),
  jsonLd: (name, value) => bool('--no-json-ld')(name, typeof value === 'boolean' ? !value : value),
};
const CHECK = { ...COMMON, minContentLength: count('--check-min-length'), minScore: decimal('--check-min-score') };
const FORMATS = ['markdown', 'html', 'text'];

function argumentsFor(table, options, isText) {
  if (options === null || typeof options !== 'object') throw new TypeError('options must be an object');
  if (options.onWarning !== undefined && typeof options.onWarning !== 'function') throw new TypeError('onWarning must be a function');
  const args = [];
  for (const [name, value] of Object.entries(options)) {
    if (value === undefined || name === 'onWarning') continue;
    if (!Object.hasOwn(table, name)) throw new TypeError(`unknown option ${name}`);
    // A string is already decoded, whatever its <meta> or HTTP header said.
    const made = table[name](name, value);
    if (name !== 'charset' || !isText) args.push(...made);
  }
  if (isText) args.push('--charset=utf-8');
  return args;
}

function bytesOf(html) {
  if (typeof html === 'string') return encoder.encode(html);
  // By tag, not instanceof: a buffer may come from another realm (a frame, a vm context, a test runner).
  if (Object.prototype.toString.call(html) === '[object ArrayBuffer]') return new Uint8Array(html);
  if (ArrayBuffer.isView(html)) return new Uint8Array(html.buffer, html.byteOffset, html.byteLength);
  throw new TypeError('html must be a string, an ArrayBuffer or a view of one');
}

/** @param {WebAssembly.Module} module */
export function createExtractor(module) {
  let live = null;

  function start() {
    const state = { out: '', err: '', exports: null };
    const text = (at, length) => decoder.decode(new Uint8Array(state.exports.memory.buffer, at >>> 0, length >>> 0));
    const instance = new WebAssembly.Instance(module, {
      env: {
        bleedability_reply(outAt, outLength, errAt, errLength) {
          state.out = text(outAt, outLength);
          state.err = text(errAt, errLength);
        },
      },
    });
    state.exports = instance.exports;
    instance.exports.__wasm_call_ctors?.();
    return state;
  }

  function place(exports, bytes) {
    if (bytes.length === 0) return 0;
    const at = exports.blood_alloc(bytes.length, 16) >>> 0;
    if (at === 0) throw new BleedabilityError('memory', `cannot allocate ${bytes.length} bytes`);
    // Allocating may have replaced memory.buffer, so take the view after it.
    new Uint8Array(exports.memory.buffer).set(bytes, at);
    return at;
  }

  function call(args, page) {
    const words = encoder.encode(args.join('\0'));
    const state = live ?? start();
    // Kept again only after a clean finish: a trapped instance is in an unknown state.
    live = null;
    const { exports } = state;
    let status;
    try {
      const wordsAt = place(exports, words);
      const pageAt = place(exports, page);
      status = exports.bleedability_run(wordsAt, words.length, pageAt, page.length);
      if (wordsAt) exports.blood_free(wordsAt, words.length);
      if (pageAt) exports.blood_free(pageAt, page.length);
    } catch (cause) {
      if (cause instanceof BleedabilityError) throw cause;
      throw new BleedabilityError('trap', 'the extractor stopped on this page', { cause });
    }
    const { out, err } = state;
    state.out = state.err = '';
    if (exports.memory.buffer.byteLength <= KEEP_BYTES) live = state;
    return { status, out, err };
  }

  function run(table, html, options, extra) {
    const page = bytesOf(html);
    const args = [...argumentsFor(table, options, typeof html === 'string'), ...extra];
    const { status, out, err } = call(args, page);
    const lines = err.split('\n').filter(Boolean).map((line) => line.replace(/^bleedability: (warning: )?(stdin: )?/, '').replace(/^stdin /, 'the page '));
    // --check answers false with status 1; only a refusal leaves the output empty.
    if (status !== 0 && out === '') {
      const why = (lines.at(-1) ?? `status ${status}`).replace(/ \(see --help\)$/, '');
      if (status === 2) throw new TypeError(why);
      throw new BleedabilityError(/exceeds --max-/.test(why) ? 'limit' : 'input', why);
    }
    if (options.onWarning) for (const line of lines) options.onWarning(line);
    return out;
  }

  return {
    extract: (html, options = {}) => JSON.parse(run(EXTRACT, html, options, ['--format=json'])),
    convert(html, format, options = {}) {
      if (!FORMATS.includes(format)) throw new TypeError(`format must be one of ${FORMATS.join(', ')}`);
      return run(EXTRACT, html, options, [`--format=${format}`]);
    },
    isReaderable: (html, options = {}) => run(CHECK, html, options, ['--check']) === 'true\n',
  };
}
