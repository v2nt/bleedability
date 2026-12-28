# Security policy

bleedability parses untrusted HTML from arbitrary websites, so parser safety and output handling matter.

## Reporting a vulnerability

Do not open a public issue for security bugs (denial of service, stack overflow, memory safety issues, path traversal in `--dir`, or XSS bypasses in sanitized HTML/Markdown output).

Use GitHub's private vulnerability reporting on the repository (Security tab -> Report a vulnerability). Include:

- The bleedability version and OS/architecture
- Exact command-line flags used
- A minimal input file or steps to reproduce
- Expected vs. actual behavior

## Scope and limitations

To set accurate expectations, see the **Untrusted input** and **Known gaps** sections of [README.md](README.md):

- **Not a complete HTML sanitizer.** Scripts, event handlers, and `javascript:`-style URLs are stripped, and Markdown escapes markup-like text. Always run untrusted output through a dedicated sanitizer and Content-Security-Policy before displaying it to users.
- **Remote embeds remain.** Iframes, videos, and remote images can still contact their hosts when rendered. `--no-images` does not block non-image embeds.
- **Recommended limits for services:** run with `--max-bytes`, `--max-nodes`, and an external process timeout.
- **Hostile nesting:** cleanup caps candidate checks at 2 million node visits and emits a warning on stderr if hit. Input is read into memory whole, not streamed.
- **File operations:** `--no-clobber` writes directly rather than via temp-file rename, so a crash can leave a partial file. Existing symbolic links at an output path are replaced by a regular file rather than followed.

## Supported versions

Only the latest tagged release (`0.1.x` / `main`) receives security fixes.
