# Security policy

bleedability parses untrusted HTML from arbitrary websites, so parser safety and output handling matter.

## Reporting a vulnerability

Do not open a public issue for security bugs (denial of service, stack overflow, memory safety issues, path traversal in `--dir`, or XSS bypasses in sanitized HTML/Markdown output).

Use GitHub’s **Security → Report a vulnerability** if available. If the option is missing, contact the repository owner privately through an existing private channel. Never post sensitive details to request a channel. Include the following in the private report.

- The bleedability version and OS/architecture
- Exact command-line flags used
- A minimal input file or steps to reproduce
- Expected vs. actual behavior

## Scope and limitations

See [untrusted input and known gaps](docs/limits.md) for details.

- **Not a complete HTML sanitizer.** Scripts, event handlers, and `javascript:`-style URLs are stripped, and Markdown escapes markup-like text. Always run untrusted output through a dedicated sanitizer and Content-Security-Policy before displaying it to users.
- **Remote embeds remain.** Iframes, videos, and remote images can still contact their hosts when rendered. `--no-images` does not block non-image embeds.
- **Recommended limits for services:** run with `--max-bytes`, `--max-nodes`, and an external process timeout.
- **Hostile nesting:** cleanup caps candidate checks at 2 million node visits and emits a warning on stderr if hit. Input is read into memory whole, not streamed.
- **File operations** — Single-file `--out` follows symbolic links. Batch mode refuses links below the output directory. On file systems without hard links or exclusive rename, a crash can leave a partial file with `--no-clobber`.

## Supported versions

Security fixes target `main` and the latest tagged release once available.
