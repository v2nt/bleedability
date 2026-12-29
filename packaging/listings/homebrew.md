# Homebrew tap

1. Create the repository `v2nt/homebrew-tap`.
2. Copy `bleedability.rb` from the GitHub release to `Formula/bleedability.rb`.
3. Run `brew trust --formula v2nt/tap/bleedability`, `brew audit --strict --formula v2nt/tap/bleedability`, `brew install v2nt/tap/bleedability` and `brew test v2nt/tap/bleedability`. All of these passed on macOS arm64 with a local archive; the real download addresses and Linux have not been tried.

Text for the tap's README:

> ```sh
> brew install v2nt/tap/bleedability
> ```
>
> bleedability extracts the readable article from HTML as Markdown, HTML, text or JSON. The formula installs the program from the GitHub release, for Apple silicon Macs and for Linux on x86_64 and arm64. There is no build for Intel Macs.

homebrew-core usually builds from source and expects a project to be widely used, so this text is for a tap of your own.
