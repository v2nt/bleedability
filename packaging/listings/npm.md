# npm

The package page shows `npm/README.md`. Description and keywords are in `npm/package.json`.

To publish, take `bleedability-v0.1.0-npm.tgz` from the GitHub release, check it against `SHA256SUMS.txt`, and run:

```sh
npm publish ./bleedability-v0.1.0-npm.tgz --access public
```

Check first that the name is still free: `npm view bleedability` should answer 404.

## Announcement

> **bleedability**: Mozilla Readability as WebAssembly, without a DOM library
>
> It extracts the article from an HTML page as Markdown, HTML, text or JSON. It has no dependencies and ships TypeScript types. With `compat: true` it gives the same output as the native program, which is checked against Readability on the 130 test pages.
>
> On one Windows PC with Node 26, all 130 pages took 0.6 s in one pass, against 1.8 s for Readability on linkedom and 9.2 s on jsdom. The difference from linkedom is smaller on small pages.
>
> Tested in Node 22 and 24. There are entries for Bun, Cloudflare Workers and browsers. Bun and the local Workers runtime gave the same results as Node on 130 test pages; it has not been tried in a deployed Worker, so reports are welcome.
