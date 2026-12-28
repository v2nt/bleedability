# Scoop bucket

1. Create the repository `v2nt/scoop-bucket`.
2. Copy `bleedability.json` from the GitHub release to `bucket/bleedability.json`.
3. Run `scoop install` with the path of that file. The manifest has not been run through Scoop yet.

Text for the bucket's README:

> ```powershell
> scoop bucket add v2nt https://github.com/v2nt/scoop-bucket
> scoop install v2nt/bleedability
> ```
>
> bleedability extracts the readable article from HTML as Markdown, HTML, text or JSON. The manifest installs the 64-bit Windows program from the GitHub release.
