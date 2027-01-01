# Upstream issues and pull requests

How bleedability covers [mozilla/readability](https://github.com/mozilla/readability). Compared with upstream commit `ab4027a8b37669745016869a37a504727992b2ba`. Written 2026-12-27, with the pull requests up to 1061 added 2026-12-31.

Listed: every issue, and every pull request that was open or closed without merging. Merged pull requests are contained in that commit and are not listed.

- **Not fixed:** the request applies, and the reported case is still not handled.
- **Declined:** it applies, and we chose not to change it.
- **Not verified:** the linked page is gone or no page was given, so the report could not be checked.
- **Implemented:** bleedability adds it. "Default" means `--compat` turns it off; "both" means it works in both modes. The test shows the rule works on a small case, not that every reported page is fixed.
- **Already covered:** upstream main behaviour, ported, that handles the report.
- **Not applicable:** browser, JavaScript, packaging or project questions.

## Counts

| Status | Issues | Open PRs | Closed PRs | Total |
| --- | ---: | ---: | ---: | ---: |
| Not fixed | 0 | 0 | 0 | 0 |
| Declined | 41 | 3 | 21 | 65 |
| Not verified | 74 | 0 | 0 | 74 |
| Implemented | 98 | 22 | 8 | 128 |
| Already covered | 261 | 6 | 35 | 302 |
| Not applicable | 168 | 3 | 22 | 193 |
| **Total** | 642 | 34 | 86 | 762 |

## Declined (65)

| # | Kind | Title | Reason |
| --- | --- | --- | --- |
| [3](https://github.com/mozilla/readability/issues/3) | issue | Let Readability.parse() also return the uri | JSON has no uri (tested keys); caller already passes --url and upstream no longer returns it |
| [12](https://github.com/mozilla/readability/issues/12) | issue | Support multi-page articles | single-document extractor, no fetching; stitching pages is out of scope |
| [83](https://github.com/mozilla/readability/issues/83) | PR, closed | Remove deeply nested markup aggressively. | Self-described experimental aggressive nesting removal, "do not merge" |
| [89](https://github.com/mozilla/readability/issues/89) | issue | Site-specific rules | per-site rules contradict generic design |
| [106](https://github.com/mozilla/readability/issues/106) | issue | Specific pages from wikipedia.org are also displaying the right-han... | Wiki copy keeps infobox table as upstream does; it is article data, removal would harm other pages |
| [127](https://github.com/mozilla/readability/issues/127) | PR, closed | Improved detection "algorithm", distinct tests for extraction and d... | Search-page/experimental readerability heuristics, not in upstream |
| [142](https://github.com/mozilla/readability/issues/142) | PR, closed | Better detection of natural main content node. | Trusting &lt;main&gt;/&lt;article&gt; outright is site-dependent; upstream scores instead (tested article kept) |
| [146](https://github.com/mozilla/readability/issues/146) | PR, closed | Detect search engine results pages and make sure isProbablyReaderab... | Search-page/experimental readerability heuristics, not in upstream |
| [178](https://github.com/mozilla/readability/issues/178) | issue | CleanPrint toolbar not removed on Wordpress site | Lemonde copy is clean; synthetic print-button images survive, but plugin is dead and upstream closed it |
| [203](https://github.com/mozilla/readability/issues/203) | PR, closed | Remove nav tags from article content. | Tested: &lt;nav&gt; in content survives; blanket removal can drop in-article TOCs, upstream rejected |
| [217](https://github.com/mozilla/readability/issues/217) | PR, closed | Fixes #216 - Limit counted commas score. | Tested: comma spam can win scoring, but a cap changes scores vs upstream; adversarial only |
| [223](https://github.com/mozilla/readability/issues/223) | PR, closed | Fixes #220 - Use article content when a single one exists in the page. | Trusting &lt;main&gt;/&lt;article&gt; outright is site-dependent; upstream scores instead (tested article kept) |
| [224](https://github.com/mozilla/readability/issues/224) | PR, closed | Fixes #220 - ignore on-air-board and slider things | on-air-board/slider names are site-specific (tested: sibling block still appended) |
| [255](https://github.com/mozilla/readability/issues/255) | PR, closed | Create a "NOT-Parse Code" &lt;=&gt; Duplicate Content (Copy) - Big Issue... | Site-owner anti-extraction opt-out; not an extractor concern |
| [258](https://github.com/mozilla/readability/issues/258) | PR, closed | set direction to rtl in RTL articles | Inferring rtl from title language is guessing; upstream uses dir attributes |
| [266](https://github.com/mozilla/readability/issues/266) | issue | How can I get Content readability score in response? | JSON has no score; maintainers: internal score is not a meaningful confidence or reading level |
| [295](https://github.com/mozilla/readability/issues/295) | issue | The title of the article is truncated on some webpages | Page is an error page; 'X: long subtitle' title still cut to subtitle, as upstream; metadata title preferred |
| [296](https://github.com/mozilla/readability/issues/296) | issue | Pager links are stripped out on faz.net | Tested: div.pagination links removed; pager chrome is not article text and matches upstream |
| [307](https://github.com/mozilla/readability/issues/307) | issue | Problem with Reader View on www.dw.com website | Hover popups hidden only by external CSS; no stylesheet engine, site-specific otherwise |
| [349](https://github.com/mozilla/readability/issues/349) | issue | Remove elements with headline class | Removing class=headline broke upstream testcases; PR closed |
| [350](https://github.com/mozilla/readability/issues/350) | PR, closed | Issue 349 - Remove elements with headline class | Removing class "headline" elements would drop real headings (tested: kept) |
| [359](https://github.com/mozilla/readability/issues/359) | issue | Remove elements unused attributes in readability result | Tested data-is/riot-tag survive; harmless, stripping breaks upstream parity and data-\* consumers |
| [364](https://github.com/mozilla/readability/issues/364) | issue | Should get correct byline on yahoo.co.jp | Tested yahoo.co.jp p.source gives byline null; a site class rule would misfire elsewhere |
| [446](https://github.com/mozilla/readability/issues/446) | PR, closed | Remove size attrs for iframe, img and video | width/height are useful to renderers; upstream keeps them |
| [468](https://github.com/mozilla/readability/issues/468) | issue | Footer is too often included on non-English websites | Tested: Russian footer div kept; per-language footer word lists are fragile and risk dropping content |
| [487](https://github.com/mozilla/readability/issues/487) | issue | Better handling of `<aside>` content | Tested: aside removed as upstream does; keeping asides would readd promos on Engadget/Verge; maintainers unresolved |
| [540](https://github.com/mozilla/readability/issues/540) | issue | New York Times glossary spans should be removed from reader mode | Tested: glossary definition kept; hiding is CSS-only, a class rule would be NYT-specific |
| [543](https://github.com/mozilla/readability/issues/543) | issue | New York Times article stops at "Show Full Article" | Rest of article is not in the DOM until a button is clicked; cannot be recovered without a site rule |
| [549](https://github.com/mozilla/readability/issues/549) | issue | Ancestor scoring logic looks wrong | Three-level ancestor scoring is intentional upstream; changing it breaks parity across pages |
| [550](https://github.com/mozilla/readability/issues/550) | issue | Reader View fails on snorl.ax | Short link-only ToC kept in snippet; dropping link-dense lists is intended; snorl.ax gone |
| [556](https://github.com/mozilla/readability/issues/556) | issue | Remove Font Awesome icons | Snippet: empty fa icon spans stay in html (invisible without CSS, absent in md); class rule risks real content |
| [598](https://github.com/mozilla/readability/issues/598) | issue | Side-by-side column with images not included in reader view of touh... | Side-column images are outside article DOM; maintainer agrees; pulling sidebars would harm others |
| [684](https://github.com/mozilla/readability/issues/684) | PR, closed | Add iframe support for cdn.embedly.com in REGEXPS.videos | Embedly is a generic wrapper, not a default video host; `--video-host` can allow it. |
| [702](https://github.com/mozilla/readability/issues/702) | issue | Wiki article missing table of contents | Wikipedia ToC is link navigation outside content; upstream drops it by design |
| [719](https://github.com/mozilla/readability/issues/719) | issue | Multiple issues with wikipedia article | Tested: Notable ideas text and captions present; table widths are viewer CSS, TOC and template notices are intentionally stripped |
| [736](https://github.com/mozilla/readability/issues/736) | issue | Extract structured data for microdata and/or RDFa | Itemprop author byline works (tested); full microdata/RDFa is a feature beyond Readability parity, JSON-LD covers most |
| [737](https://github.com/mozilla/readability/issues/737) | PR, closed | Updated Readability Title Parsing | Forcing document.title would undo title cleanup |
| [750](https://github.com/mozilla/readability/issues/750) | PR, closed | Optimize scanning process and prevent HTML element from being stripped | Trusting &lt;main&gt;/&lt;article&gt; outright is site-dependent; upstream scores instead (tested article kept) |
| [780](https://github.com/mozilla/readability/issues/780) | issue | Don't Show display: none elements | Display:none via external stylesheet needs a CSS engine; inline style is honoured (tested) |
| [781](https://github.com/mozilla/readability/issues/781) | issue | How to handle opacity: 0 images with long alt text | Opacity:0 from stylesheet not evaluable; image with alt is kept (tested), removing by opacity risks lazy-fade images |
| [787](https://github.com/mozilla/readability/issues/787) | issue | Video regex should be configurable to allow videos from other sites... | Gfycat iframe dropped (tested), youtube kept; configurable regex is API surface and gfycat is defunct |
| [807](https://github.com/mozilla/readability/issues/807) | issue | Readability Aggressively Strips Important Content If an HTML Elemen... | Class-word stripping is core scoring with retry fallback; blanket change harms boilerplate removal |
| [815](https://github.com/mozilla/readability/issues/815) | issue | anyway to include a list of keywords in output? | No keywords field (tested); not part of Readability output contract |
| [834](https://github.com/mozilla/readability/issues/834) | issue | Can we get a list of images in the article as part of the json resp... | No images list in JSON; callers can read img from content/markdown |
| [841](https://github.com/mozilla/readability/issues/841) | PR, closed | Update headline-title similarity threshold for dropping the headlin... | 0.95 threshold would keep near-duplicate headlines; upstream keeps 0.75 |
| [846](https://github.com/mozilla/readability/issues/846) | issue | Add `articleBody` to the metadata when found in the Article Schema... | articleBody copy duplicates extraction and loses markup; maintainers not adopted |
| [848](https://github.com/mozilla/readability/issues/848) | PR, closed | Changing class and id check to node name check to follow more seman... | Replacing class/id heuristics with node names would lose most signals |
| [853](https://github.com/mozilla/readability/issues/853) | PR, open | Numerical Commas Fix | Its regex also drops real commas after digits; scoring-only change that breaks upstream parity |
| [862](https://github.com/mozilla/readability/issues/862) | PR, open | strip out navigational and other superfluous elements | Broad unlikely-regex additions (date, hide, credentials); risks removing content, not merged upstream |
| [863](https://github.com/mozilla/readability/issues/863) | issue | H1 is converted into H2? | h1 becomes h2 (tested) by design, matching upstream: title is returned separately |
| [864](https://github.com/mozilla/readability/issues/864) | issue | The Luddite articles aren't readerable | Article is rendered by client script; we do not execute JS and the HTML holds only a noscript message |
| [897](https://github.com/mozilla/readability/issues/897) | issue | Fetch multipage articles | Multipage following needs fetching; extractor handles one document. arstechnica page matches upstream |
| [920](https://github.com/mozilla/readability/issues/920) | issue | Hopefully the minimum string length is configurable. | 25-char paragraph minimum is an upstream scoring constant; changing it shifts all results, short text still kept via siblings |
| [923](https://github.com/mozilla/readability/issues/923) | issue | ASCII RFC headers, footers & pagination not removed | rfc4594 keeps 57 '\[Page n\]' lines; rewriting &lt;pre&gt; text would corrupt preformatted content and is format-specific |
| [924](https://github.com/mozilla/readability/issues/924) | issue | Save all the images, not just the first one | Article images are already kept; harvesting images outside the article is not extraction. NYT page not in corpus |
| [926](https://github.com/mozilla/readability/issues/926) | issue | MSN article returns NULL due to (at least) not recursing into open... | Msn page is an empty app shell; content is in runtime shadow DOM, absent from static HTML |
| [949](https://github.com/mozilla/readability/issues/949) | issue | Remove broken textContent functionality | textContent is part of the output contract; --format text already gives separated text |
| [968](https://github.com/mozilla/readability/issues/968) | issue | Proposal: make Readability understand Mastodon posts | Mastodon page is an empty JS app; needs script or site-specific API |
| [979](https://github.com/mozilla/readability/issues/979) | PR, closed | Consider blockquote in article scoring | Counting blockquote diverges from upstream readerable; rejected upstream |
| [984](https://github.com/mozilla/readability/issues/984) | issue | Reader mode on Royal Road stories shows CSS-hidden messages | Text is hidden by a stylesheet class; requires CSS cascade, which maintainers and we do not implement |
| [1004](https://github.com/mozilla/readability/issues/1004) | issue | \[Question\]: Custom support for some websites? | Site-specific rules/APIs are against the generic design |
| [1006](https://github.com/mozilla/readability/issues/1006) | PR, closed | Optionally keep original title headers for main content extraction... | Opt-in h1 preservation not in upstream API; tested: h1 becomes h2, text kept |
| [1022](https://github.com/mozilla/readability/issues/1022) | PR, open | Fix plain text links in citations | Test: body kept despite plain-URL reference list; counting plain URLs as links changes scoring and parity |
| [1025](https://github.com/mozilla/readability/issues/1025) | PR, closed | Sync upstream mozilla/readability + add keepImgImportantStyles option | Fork-specific keepImgImportantStyles/WeChat sizing; data-src loading already works (tested) |
| [1027](https://github.com/mozilla/readability/issues/1027) | PR, closed | wechat image sizing | Fork-specific keepImgImportantStyles/WeChat sizing; data-src loading already works (tested) |

## Not verified (74)

| # | Kind | Title | Reason |
| --- | --- | --- | --- |
| [13](https://github.com/mozilla/readability/issues/13) | issue | Firefox offers Reader View for hg pushlogs | No saved copy of the hg pushlog page, so `--check` could not be run on it. |
| [74](https://github.com/mozilla/readability/issues/74) | issue | No readability results on www.dromble.com | No saved copy of dromble and no markup to derive a rule |
| [75](https://github.com/mozilla/readability/issues/75) | issue | Fast Company inline images are pulled into article | Fastcompany page unavailable; which inline images are unwanted is not described as markup |
| [98](https://github.com/mozilla/readability/issues/98) | issue | Unexpected readability results from msn.com article | Msn copy is an empty JS shell (len 0) |
| [112](https://github.com/mozilla/readability/issues/112) | issue | Specific pages from ehow.com are displaying the navigation menu in... | Linked page was not saved; a short bare `ul.nav` inside an article is still kept. |
| [119](https://github.com/mozilla/readability/issues/119) | issue | Most of the pages from time.com either fail or can't be displayed i... | time.com pages not saved; failure not described as markup |
| [131](https://github.com/mozilla/readability/issues/131) | issue | Inconsistent results when trying to get readability view for imgur.com | Imgur is JS-rendered, no saved copy, no testable rule |
| [139](https://github.com/mozilla/readability/issues/139) | issue | No reader view results for (link) | Mozilla customize page not saved; only the class 'fails to load' tested via fallback |
| [179](https://github.com/mozilla/readability/issues/179) | issue | (link) pages offers Enter Reader View option | The reported download page (2015) is gone and no usable archived copy was found; its address now serves an FAQ, for which `--check` is rightly true. |
| [181](https://github.com/mozilla/readability/issues/181) | issue | Text and images missing from specific imdb.com pages in Reader View | Imdb copy is empty (len 0, blocked); no markup given |
| [202](https://github.com/mozilla/readability/issues/202) | issue | Blank page when trying to open (link) in reader mode | Teslamotors page not saved; only non-empty fallback on thin pages was tested |
| [208](https://github.com/mozilla/readability/issues/208) | issue | bbs.kafan.cn - see bug description | Kafan forum page not saved; first-paragraph loss has no markup to test |
| [209](https://github.com/mozilla/readability/issues/209) | issue | Bad parse results for blog.sfgate.com | today's copy no longer holds article text; synthetic MsoNormal body beside gallery keeps both |
| [216](https://github.com/mozilla/readability/issues/216) | issue | HTTP/2 spec shows only the appendix in reader mode | No corpus page; synthetic multi-section doc keeps all sections, spec itself untested |
| [221](https://github.com/mozilla/readability/issues/221) | issue | Photos in Reader View do not render on iPhone | iOS image rendering, closed for lack of info; no page |
| [226](https://github.com/mozilla/readability/issues/226) | issue | Huffington-post article is not correctly displayed in reader view | Article is 404; category/'Around the web' junk not testable |
| [235](https://github.com/mozilla/readability/issues/235) | issue | Article text/media all missing in Reader View (Firefox for iOS) | iOS failure without details; no page |
| [244](https://github.com/mozilla/readability/issues/244) | issue | Parse appears to fail on SF Gate mobile article | SFGate mobile article is 404 |
| [249](https://github.com/mozilla/readability/issues/249) | issue | cannot parse www.geek.com | geek.com article unavailable; reported working later |
| [251](https://github.com/mozilla/readability/issues/251) | issue | iab.com article has Reader View button but displays "Failed to load... | iab.com failed load; no corpus page, fixed upstream by #252 |
| [265](https://github.com/mozilla/readability/issues/265) | issue | Not working properly in "(link) | LinkedIn URL now a login wall; TOI link reported working |
| [271](https://github.com/mozilla/readability/issues/271) | issue | Reader View not displaying BBC news articles as expected (only on iOS) | BBC iOS header image; no page, expected fixed by #300 |
| [277](https://github.com/mozilla/readability/issues/277) | issue | Nearly identical markup on two pages. One fails to render, wonder why? | Simplyfound pages gone; fixed upstream by #278 |
| [279](https://github.com/mozilla/readability/issues/279) | issue | Reader mode not proposed for site dhnet.be | Dhnet page unavailable; detection-only report |
| [290](https://github.com/mozilla/readability/issues/290) | issue | reader-mode-button visibility in (link) | MDN locale landing pages of that era; button detection only |
| [308](https://github.com/mozilla/readability/issues/308) | issue | Cannot be used in Reader View for any article in this web page | Domain now a law firm site |
| [334](https://github.com/mozilla/readability/issues/334) | issue | Breitbart.com | Breitbart pages not in corpus; no testable rule in text |
| [367](https://github.com/mozilla/readability/issues/367) | issue | All www.businesstoday.in artilces are failing | adblock-wall pages; reported all working later |
| [403](https://github.com/mozilla/readability/issues/403) | issue | Can't read wordpress salient theme | Demo page unavailable; reported working later |
| [433](https://github.com/mozilla/readability/issues/433) | issue | eBay search result pages show up as reader-mode friendly | The eBay page gave no saved copy. |
| [436](https://github.com/mozilla/readability/issues/436) | issue | Mobile Wikipedia site is broken | Mobile Wikipedia unavailable (429); no testable rule in text |
| [450](https://github.com/mozilla/readability/issues/450) | issue | Reader View mode removes top images from Guardian articles | Guardian page 403; missing top image not reproducible |
| [470](https://github.com/mozilla/readability/issues/470) | issue | Hackernoon.com article misses paragraphs | Corpus copy is now a HackerNoon listing, not the article |
| [492](https://github.com/mozilla/readability/issues/492) | issue | Bad parses on blick.ch | blick.ch page 404; sidebar selection not testable |
| [495](https://github.com/mozilla/readability/issues/495) | issue | Reader view only shows first story on page | School page 404; synthetic two sibling articles keep both |
| [499](https://github.com/mozilla/readability/issues/499) | issue | Some quora.com pages do not pass isProbablyReaderable (don't show r... | Quora pages gave 403, so `--check` could not be run on them. |
| [522](https://github.com/mozilla/readability/issues/522) | issue | Graphs inside New York Times articles are parsed incorrectly | NYT page 403; graphs are script-drawn, no testable rule for output |
| [539](https://github.com/mozilla/readability/issues/539) | issue | Half way (?) on fixing readability for StackExchanges pages | StackExchange pages 403; maintenance note without a concrete rule |
| [547](https://github.com/mozilla/readability/issues/547) | issue | Reader View fails on thepointsguy.com | Thepointsguy page not in corpus; reporter confirmed fixed upstream, not testable here |
| [571](https://github.com/mozilla/readability/issues/571) | issue | missing beginning paragraphs (www.politico.com) | Politico page unavailable; no markup in report |
| [585](https://github.com/mozilla/readability/issues/585) | issue | Wrong part of page selected for archiveofourown.org | AO3 page unavailable; upstream reports fix merged, untested here |
| [622](https://github.com/mozilla/readability/issues/622) | issue | The reader view of this springer article only contains the references | Springer page unavailable; report gives no markup |
| [623](https://github.com/mozilla/readability/issues/623) | issue | (link) articles show information on cookies | Hellogiggles unavailable; cookie-banner case untested on real markup |
| [670](https://github.com/mozilla/readability/issues/670) | issue | Images in medium / qvault article don't get included | qvault/web.dev copies are changed sites; original figure markup not available to test |
| [674](https://github.com/mozilla/readability/issues/674) | issue | Reader cuts off article on hollywoodreporter.com before ad | Hollywoodreporter page unavailable; no markup |
| [678](https://github.com/mozilla/readability/issues/678) | issue | Bug in showing/extracting images from NewYorkTimes website | NYT page unavailable; no markup |
| [685](https://github.com/mozilla/readability/issues/685) | issue | Body content (lyrics) not detected on lyricsfreak.com | Lyricsfreak page unavailable (corpus copy is reddit) |
| [686](https://github.com/mozilla/readability/issues/686) | issue | Content on lyricsfreak.com (lyrics) not correctly extracted | Duplicate of 685; lyricsfreak unavailable |
| [723](https://github.com/mozilla/readability/issues/723) | issue | Reader view on HBR article has extra content at the top | Corpus copy is a security-incident block (404 chars); no testable rule |
| [751](https://github.com/mozilla/readability/issues/751) | issue | Firefox Reader View cuts off some Mozilla blog posts | No page copy; text only says posts are cut off |
| [754](https://github.com/mozilla/readability/issues/754) | issue | reader view works for the URL mentioned below, except for some line... | URL now serves a DigitalOcean landing page, not the tutorial |
| [760](https://github.com/mozilla/readability/issues/760) | issue | Catapult Articles Not Rendering | Today copy lacks the article (no "writing cohort" in source) |
| [800](https://github.com/mozilla/readability/issues/800) | issue | European commission news do not display the reader view | EC presscorner is a JS shell; static HTML has no article (empty output) |
| [808](https://github.com/mozilla/readability/issues/808) | issue | Main article content at guykawasaki.com stripped | Guykawasaki page 403; text gives no rule |
| [809](https://github.com/mozilla/readability/issues/809) | issue | fitchratings.com article pages display unformatted lists of currenc... | Fitch page is a JS shell; only footer in source |
| [810](https://github.com/mozilla/readability/issues/810) | issue | bleepingcomputer issue from ad content cnx-player-wrapper | No cnx-player-wrapper in today copy (JS-injected ad); no generic rule testable |
| [844](https://github.com/mozilla/readability/issues/844) | issue | Readability doesn't extract the right article for some pages on lgb... | Lgbtqnation pages 403; no structural detail |
| [877](https://github.com/mozilla/readability/issues/877) | issue | nature article do not process correctly | nature.com page not in corpus; issue gives no markup to derive a rule |
| [909](https://github.com/mozilla/readability/issues/909) | issue | Toronto Star articles don't work with Reader Mode in Firefox | thestar.com not in corpus; blank page cause not stated |
| [925](https://github.com/mozilla/readability/issues/925) | issue | Firefox Reader View discards parts of the website | Domain now serves unrelated casino content |
| [955](https://github.com/mozilla/readability/issues/955) | issue | First part of article is missing from Reader View: (link) | Bloomberg interactive not in corpus; scrollytelling content likely script-driven |
| [967](https://github.com/mozilla/readability/issues/967) | issue | Main article content simply stripped out | Ctvnews copy is a promo/nav page (640 chars of section links, same as upstream); reported article body not testable |
| [970](https://github.com/mozilla/readability/issues/970) | issue | Reader mode button doesn't show up on Plus Minus articles on rp.pl | rp.pl copies are section/teaser pages (790/516 chars, paywall); complaint is the reader button |
| [972](https://github.com/mozilla/readability/issues/972) | issue | GitHub issue not processed properly with readability | Copies are a bluedot course page, not the GitHub issue; no testable rule for comment threads here |
| [977](https://github.com/mozilla/readability/issues/977) | issue | too slow parse | Attached html.zip not available; deep-nesting timing tested under #1055 |
| [991](https://github.com/mozilla/readability/issues/991) | issue | Part of MDN article cut out by reader mode | MDN page not in corpus; simple notecard snippet is kept, reported highlight not identifiable |
| [992](https://github.com/mozilla/readability/issues/992) | issue | Does not include answer on dba.stackexchange.com | dba.stackexchange not in corpus; no markup to test answer exclusion |
| [1012](https://github.com/mozilla/readability/issues/1012) | issue | knowablemagazine.org - Does not show the article, republish message... | Knowablemagazine not in corpus; republish block markup not given |
| [1016](https://github.com/mozilla/readability/issues/1016) | issue | understandingwar.org shows end notes instead of main body | Understandingwar page not in corpus; no markup to test |
| [1020](https://github.com/mozilla/readability/issues/1020) | issue | Does not work on blog posts at www.thedroptimes.com. | Thedroptimes not in corpus; symptom unspecified |
| [1021](https://github.com/mozilla/readability/issues/1021) | issue | Reader View Omits "Basic Information" and "Quick Answers" on Fandom... | Fandom pages not in corpus; infobox markup not provided |
| [1029](https://github.com/mozilla/readability/issues/1029) | issue | macworld.com rendering problems | Macworld copy is another revision; missing/junk items are only screenshots. Output keeps 22/25 long paragraphs |
| [1031](https://github.com/mozilla/readability/issues/1031) | issue | seekingalpha.com - Reverts back to normal when enabling reader mode | Seekingalpha copy has no article paragraphs (bot shell), output empty |
| [1043](https://github.com/mozilla/readability/issues/1043) | issue | de.wikifur.com - Reverts back to normal when enabling reader mode | de.wikifur not in corpus; reader button symptom only |

## Implemented (128)

| # | Kind | Title | Mode | Test or note |
| --- | --- | --- | --- | --- |
| [118](https://github.com/mozilla/readability/issues/118) | issue | Hero image is missing from specific wordpress blogs | default | `lead figure before the body is kept when the result has no image` |
| [158](https://github.com/mozilla/readability/issues/158) | issue | Specific pages from tumblr.com are displaying their headline twice... | default | `a leading bold paragraph repeating the title is dropped` |
| [161](https://github.com/mozilla/readability/issues/161) | issue | The pages from cnet.com are partially missing byline information in... | default | `issue 161: authors listed side by side are all in the byline` (reported pages not saved; checked on a snippet) |
| [162](https://github.com/mozilla/readability/issues/162) | issue | Pages from cnet.com with video content are displaying player-relate... | default | `consent boxes, player bars, modals and clipped text are dropped` |
| [166](https://github.com/mozilla/readability/issues/166) | issue | The pages from techspot.com are missing their hero image | default | `lead figure before the body is kept when the result has no image` |
| [171](https://github.com/mozilla/readability/issues/171) | issue | Chromium blog does not offer readability mode | default | `body held in a template script is recovered and sanitised` |
| [180](https://github.com/mozilla/readability/issues/180) | issue | Images missing from specific buzfeed.com pages in Reader View | default | `lazy images and media take data sources without an extension` |
| [239](https://github.com/mozilla/readability/issues/239) | PR, closed | Ignore script tags when calculating whether something is readable | both | `readerable follows the upstream scoring and visibility rules` |
| [247](https://github.com/mozilla/readability/issues/247) | issue | isProbablyReadable false positive when page uses &lt;br&gt; instead of &lt;p&gt; | both | `readerable follows the upstream scoring and visibility rules` |
| [248](https://github.com/mozilla/readability/issues/248) | PR, closed | Fix issue 247: detect brs in text to create readerable content | both | `readerable follows the upstream scoring and visibility rules` |
| [276](https://github.com/mozilla/readability/issues/276) | issue | &lt;br&gt; breaks readability | both | `readerable follows the upstream scoring and visibility rules` |
| [304](https://github.com/mozilla/readability/issues/304) | issue | How do I assess if a link isProbablyReaderable? | both | `readerable follows the upstream scoring and visibility rules` |
| [363](https://github.com/mozilla/readability/issues/363) | issue | Should strip "Yahoo!..." at end of the title | default | `cjk title drops short site suffixes` |
| [366](https://github.com/mozilla/readability/issues/366) | issue | Should strip "_探索者 _光明网" at end of the title | default | `cjk title drops short site suffixes` |
| [369](https://github.com/mozilla/readability/issues/369) | issue | Should strip "教育频道_中国青年网" at end of the title | default | `cjk title drops short site suffixes` |
| [371](https://github.com/mozilla/readability/issues/371) | issue | Should get the correct byline on WordPress blogs | default | `DOM byline drops the date` |
| [388](https://github.com/mozilla/readability/issues/388) | issue | Missing content on article generated with Microsoft FrontPage | default | `overflow-hidden and Office classes carry no negative weight` |
| [398](https://github.com/mozilla/readability/issues/398) | issue | WordPress emoji are enormous on Android | default | `emoji images become their alt text` |
| [424](https://github.com/mozilla/readability/issues/424) | issue | Hide "edit source" from wikipedia headlines when in Reader View | default | `section headings with a header class or wrapper survive` |
| [427](https://github.com/mozilla/readability/issues/427) | issue | Image missing on TheVerge article | default | `issue 427: an icon in the text does not stop the lead picture` |
| [451](https://github.com/mozilla/readability/issues/451) | issue | Invalid HTML in test cases | default | `orphan table parts are retagged` |
| [460](https://github.com/mozilla/readability/issues/460) | issue | Copy IDs (and preserved classes) across when eliminating single-chi... | default | `issue 460: the paragraph replacing a wrapper keeps its id` |
| [461](https://github.com/mozilla/readability/issues/461) | PR, closed | Add some title separators "«&lt;" | default | `left guillemet separates titles but keeps quotations` |
| [473](https://github.com/mozilla/readability/issues/473) | issue | Wrong article is displayed in the reader view | default | `the story carrying the title wins over another article` |
| [479](https://github.com/mozilla/readability/issues/479) | issue | Remove anchor links to #comments | default | `issue 479: a lone comment count link is dropped` |
| [498](https://github.com/mozilla/readability/issues/498) | issue | Readability mode strips blockquote | default | `issue 498: loose text and a quote inside a font element survive` |
| [510](https://github.com/mozilla/readability/issues/510) | issue | only some images loaded in a Discourse forum post | default | `issue 510: a forum topic held only in a noscript under the body is read` (checked on the saved topic; emoji become their names) |
| [563](https://github.com/mozilla/readability/issues/563) | issue | missing paragraph (emacspeak.blogspot.com) | default | `issue 563: numbered sections holding one paragraph each stay with the longest one` |
| [570](https://github.com/mozilla/readability/issues/570) | issue | Stackoverflow author/byline information should only contain username | default | `an itemprop name is the byline of its author block` |
| [576](https://github.com/mozilla/readability/issues/576) | issue | Mozilla blog post hero image not shown in reader mode | default | `issue 576: a wide picture in the post header leads the article` (reported page not saved; checked on a snippet) |
| [583](https://github.com/mozilla/readability/issues/583) | issue | kron4.com - Reader picked the privacy statement as the main article | default | `a consent panel does not win over a short article`. The reported page gave 403, so a test page with the same kind of panel stands in for it |
| [584](https://github.com/mozilla/readability/issues/584) | issue | Images and multiple paragraphs of content missing from buzzfeed pag... | default | `blocks built like the winner under other wrappers are kept` |
| [594](https://github.com/mozilla/readability/issues/594) | issue | h2 headings not appearing in reader mode for nymag.com | default | `a subheading classed header survives` |
| [595](https://github.com/mozilla/readability/issues/595) | issue | Google security blog doesn't get parsed correctly | default | `body held in noscript is recovered and sanitised` |
| [596](https://github.com/mozilla/readability/issues/596) | issue | Bug: All data of SVG images will be removed by readability | default | `hidden body is used when nothing else is left` |
| [603](https://github.com/mozilla/readability/issues/603) | issue | Readability fails to keep body of content from major article | default | `issue 603: an article built from unlike blocks is kept whole` (also checked on the saved page) |
| [610](https://github.com/mozilla/readability/issues/610) | issue | Best Buy Recycling Information site only shows State-specific recyc... | default | `issue 603: an article built from unlike blocks is kept whole` (same rule as #603; checked on the saved page) |
| [613](https://github.com/mozilla/readability/issues/613) | issue | Form labels are not left out when form input elements are removed | default | `orphan form labels go with their fields` |
| [632](https://github.com/mozilla/readability/issues/632) | issue | Content mixed up on page with multiple articles | default | `the story carrying the title wins over another article` |
| [651](https://github.com/mozilla/readability/issues/651) | issue | Excerpt detection sometimes picks irrelevant first paragraph | default | `excerpt skips a trivial first paragraph` |
| [652](https://github.com/mozilla/readability/issues/652) | issue | Readability does not display text from above the TOC | default | `a prose block ahead of the winner is kept as its introduction, not in compat` |
| [655](https://github.com/mozilla/readability/issues/655) | issue | div id="preamble" dropped from reader mode for article on plato.sta... | default | `a prose block ahead of the winner is kept as its introduction, not in compat` |
| [657](https://github.com/mozilla/readability/issues/657) | issue | Recognize `data-src` and `data-srcset` attributes even if the URL d... | default | `lazy images and media take data sources without an extension` (images only; a lazy video div is still dropped) |
| [669](https://github.com/mozilla/readability/issues/669) | issue | Readability removed real content impropeerly | default | `issue 669: an introduction above lists of links is kept` |
| [696](https://github.com/mozilla/readability/issues/696) | issue | Drop Caps missing from reader view | default | `a subheading classed header survives` |
| [697](https://github.com/mozilla/readability/issues/697) | issue | Lists of images not showing | default | `figure galleries survive conditional cleaning` |
| [701](https://github.com/mozilla/readability/issues/701) | issue | (link) should not be renderable (navigational page) | default | `issue 701: a news index of teaser cards is not readerable` |
| [703](https://github.com/mozilla/readability/issues/703) | issue | Raw PDF contents shown as readable contents | both | PDF, ZIP, gzip and image input is rejected (`tests/cli/cli.mjs`) |
| [704](https://github.com/mozilla/readability/issues/704) | issue | Content from 1st div nested in another div is missing in Readabilit... | default | `issue 704: the first step of a nested list of steps is kept` (reported page not saved; checked on a snippet) |
| [705](https://github.com/mozilla/readability/issues/705) | issue | Images not shown | default | `issue 705: a captioned picture in a media wrapper is kept` |
| [709](https://github.com/mozilla/readability/issues/709) | issue | Don't replace `br`s inside `pre` elements | default | `br chains inside pre are left alone` |
| [710](https://github.com/mozilla/readability/issues/710) | issue | Reader View fails on Some Articles on thepointsguy.com | default | `hidden body is used when nothing else is left` |
| [711](https://github.com/mozilla/readability/issues/711) | issue | main images on "Sound on Sound" magazine articles don't get included | default | `captioned figure wrapper with a media class is kept` |
| [715](https://github.com/mozilla/readability/issues/715) | PR, closed | Improve isProbablyReaderable() | both | `readerable follows the upstream scoring and visibility rules` |
| [718](https://github.com/mozilla/readability/issues/718) | issue | Missing section in extracted article | default | `issue 718: a bibliography after the article is kept` |
| [720](https://github.com/mozilla/readability/issues/720) | PR, closed | make isProbablyReaderable include article tags/content | both | `readerable follows the upstream scoring and visibility rules` |
| [741](https://github.com/mozilla/readability/issues/741) | issue | Embedded gists (common on medium.com) invisible in readability | default | `issue 741: medium frames become links by default only`, `issue 741: gist scripts and frames become links`. The embed becomes a link; its code is not in the page, so it cannot be recovered offline. |
| [744](https://github.com/mozilla/readability/issues/744) | issue | Support ShadowDOM | default | `declarative shadow root is flattened with its slots` |
| [745](https://github.com/mozilla/readability/issues/745) | issue | Large dot point list discarded (mdavis.xyz) | default | `issue 603: an article built from unlike blocks is kept whole` (same rule as #603; checked on the saved page) |
| [747](https://github.com/mozilla/readability/issues/747) | issue | DokuWiki pages missing elements | default | `issue 747: a list item wrapper with a link and words of its own is kept` (the saved page is a bot check; checked on a snippet) |
| [759](https://github.com/mozilla/readability/issues/759) | issue | Content missing in reader view | default | `issue 759: an article inside a main column called sidebar is found` |
| [766](https://github.com/mozilla/readability/issues/766) | issue | contentkingapp.com: Reader mode shows contents of cookie dialog whe... | default | `hidden body is used when nothing else is left` |
| [771](https://github.com/mozilla/readability/issues/771) | issue | Images not included in article | default | `issue 771: a gallery of pictures is kept` |
| [776](https://github.com/mozilla/readability/issues/776) | issue | Missing paragraphs for spiegel.de article | default | `issue 776: text blocks inside unclassed wrappers are joined by the classed block they hold` |
| [799](https://github.com/mozilla/readability/issues/799) | issue | H2 with strong inside is being eaten... | default | `issue 799: a heading whose id repeats its words is not unlikely` |
| [819](https://github.com/mozilla/readability/issues/819) | issue | Reader mode cuts off the main content | default | `issue 819: modules whose later classes are unique to each one are read as one body` |
| [820](https://github.com/mozilla/readability/issues/820) | issue | Not all HTML Entities are unescaped from title and other metadata (... | default | `named references in meta values are decoded once` |
| [821](https://github.com/mozilla/readability/issues/821) | issue | Missing section titles from substack.com | default | `section headings with a header class or wrapper survive` |
| [832](https://github.com/mozilla/readability/issues/832) | issue | Text attached to the input form displayed | default | `small email signup blocks are dropped whole` |
| [839](https://github.com/mozilla/readability/issues/839) | issue | Over focusing on a pre-formatted code block | default | `issue 603: an article built from unlike blocks is kept whole` (same rule as #603; checked on the saved page) |
| [845](https://github.com/mozilla/readability/issues/845) | issue | too much content cut on europarl.europa.eu | default | `blocks built like the winner under other wrappers are kept` |
| [854](https://github.com/mozilla/readability/issues/854) | issue | Paragraph is ignored on (link) accessibility statement page | default | `issue 854: a mostly linked sentence under a heading is kept` (reported page not saved; checked on a snippet) |
| [855](https://github.com/mozilla/readability/issues/855) | issue | H1 Headers ignored/skipped on (link) | default | `issue 855: a post title above its subtitle stays` |
| [860](https://github.com/mozilla/readability/issues/860) | issue | Incomplete rendering of page in reading mode | default | `issue 603: an article built from unlike blocks is kept whole` (same rule as #603; checked on the saved page) |
| [868](https://github.com/mozilla/readability/issues/868) | PR, open | fix: relax filtering of heading elements with classnames that inclu... | default | `a subheading classed header survives` |
| [871](https://github.com/mozilla/readability/issues/871) | PR, open | add citation, prism, and dc metadata | default | `academic tags are the last fallbacks` |
| [875](https://github.com/mozilla/readability/issues/875) | issue | Phrasing elements - incomplete list | default | `s, u and bdi stay inside their paragraph` |
| [876](https://github.com/mozilla/readability/issues/876) | PR, open | Add S and U phrasing elements | default | `s, u and bdi stay inside their paragraph` |
| [878](https://github.com/mozilla/readability/issues/878) | issue | Readability mode drops hyperlinked paragraph | default | `a linked sentence between paragraphs is kept` |
| [887](https://github.com/mozilla/readability/issues/887) | issue | `isProbablyReaderable` returns true on a unreadable page | default | `issue 887: many article cards padded by indentation are not readerable` |
| [888](https://github.com/mozilla/readability/issues/888) | issue | No separators or title headers for separation between articles in a... | default | `a subheading classed header survives` (the index page keeps its titles) |
| [895](https://github.com/mozilla/readability/issues/895) | issue | JW player hidden accessibility data is displayed | default | `issue 895: hidden video player text is dropped` (the saved page no longer has the text; checked on a snippet) |
| [903](https://github.com/mozilla/readability/issues/903) | issue | The negative regex used for class weight calculation may remove con... | default | `overflow-hidden and Office classes carry no negative weight` |
| [904](https://github.com/mozilla/readability/issues/904) | issue | missing sections on rfc-editor.org/rfc | default | `issue 904: a wrapper of titled sections is kept whatever its id says` |
| [910](https://github.com/mozilla/readability/issues/910) | PR, open | Enhance detection of lazy image | default | `lazy images and media take data sources without an extension` |
| [911](https://github.com/mozilla/readability/issues/911) | issue | Missing sections of gfi.org page | default | `issue 603: an article built from unlike blocks is kept whole` (same rule as #603; checked on the saved page) |
| [919](https://github.com/mozilla/readability/issues/919) | issue | Gift modal appears in reader mode output for lemonde.fr articles | default | `consent boxes, player bars, modals and clipped text are dropped` |
| [922](https://github.com/mozilla/readability/issues/922) | issue | Content with normal paragraphs being ignored by reader mode | default | No dedicated test; intro checked on the saved page |
| [928](https://github.com/mozilla/readability/issues/928) | issue | Article on substack skips the headings | default | `section headings with a header class or wrapper survive` |
| [930](https://github.com/mozilla/readability/issues/930) | issue | Hidden text passed to Readablity | default | `consent boxes, player bars, modals and clipped text are dropped` |
| [931](https://github.com/mozilla/readability/issues/931) | issue | Improper parsing of text on Reuters - two paragraphs in the result... | default | `issue 931: a link with an icon stays inside its sentence` (reported pages not saved; checked on a snippet) |
| [932](https://github.com/mozilla/readability/issues/932) | issue | Suggestion: follow links in json-ld to find author name | default | `json-ld resolves @id references inside @graph` |
| [946](https://github.com/mozilla/readability/issues/946) | issue | BUG: Missing data from `cedardb.com/blog` | default | `issue 946: a section heading about pagination stays` |
| [948](https://github.com/mozilla/readability/issues/948) | issue | Missing first article's section for decolonizepalestine.com/myth/a-... | default | `issue 948: the opening section in another numbered module is kept` |
| [957](https://github.com/mozilla/readability/issues/957) | issue | Preserve videos in paragraphs | default | `paragraph holding only video or audio is kept` |
| [963](https://github.com/mozilla/readability/issues/963) | issue | Readability strips out too much HTML, breaking anchor links | default | `issue 963: the id of a removed subhead moves to what it introduced` (targets inside removed sections stay unresolved; a subhead that the text links to stays, see #1060) |
| [964](https://github.com/mozilla/readability/issues/964) | issue | Page is computed as "probably readerable" but parsing results in no... | default | `hidden body is used when nothing else is left` |
| [965](https://github.com/mozilla/readability/issues/965) | issue | Anchor permalinks display issues | default | `icon permalinks leave headings` |
| [975](https://github.com/mozilla/readability/issues/975) | PR, open | Extract image URL | default | `metadata image order and address check` (relative addresses need --url) |
| [982](https://github.com/mozilla/readability/issues/982) | PR, open | WIP permalink anchor stripping | default | `icon permalinks leave headings` |
| [986](https://github.com/mozilla/readability/issues/986) | issue | Wikipedia's h2s aren't included. | default | `issue 986: a one-word wiki heading with an edit link stays (History)` |
| [987](https://github.com/mozilla/readability/issues/987) | PR, open | Fix #986: Preserve Wikipedia &lt;h2&gt; headings | default | `issue 987: a one-word wiki heading with an edit link stays (Etymology)` |
| [997](https://github.com/mozilla/readability/issues/997) | issue | PHRASING_ELEMS missing &lt;u&gt;, &lt;s&gt;, and &lt;bdi&gt; elements causes paragrap... | default | `s, u and bdi stay inside their paragraph` |
| [998](https://github.com/mozilla/readability/issues/998) | issue | \[bug\] Single word Wikipedia headers are removed while multiple word... | default | `issue 998: a one-word wiki heading with an edit link stays (Origins)` |
| [1005](https://github.com/mozilla/readability/issues/1005) | issue | BBC news articles not containing full article body | default | `issue 1005: a captioned picture between two parts of an article is kept` |
| [1011](https://github.com/mozilla/readability/issues/1011) | PR, open | fix(Readability): treat S, BDI and U as phrasing content | default | `s, u and bdi stay inside their paragraph` |
| [1013](https://github.com/mozilla/readability/issues/1013) | PR, open | Fix: handle JSON-LD `@type` as array in _getJSONLD | default | `json-ld accepts a list of types` |
| [1019](https://github.com/mozilla/readability/issues/1019) | issue | www.archives.gov - "Transcript" section is not displayed in reader... | default | `issue 1019: a transcript in a page builder's column widget is kept` |
| [1030](https://github.com/mozilla/readability/issues/1030) | PR, open | Select JSON-LD metadata across scripts and support non-article types | default | `json-ld recipe is only a fallback` |
| [1032](https://github.com/mozilla/readability/issues/1032) | PR, closed | Treat u, s, and bdi as phrasing content (fixes #997) | default | `s, u and bdi stay inside their paragraph` |
| [1033](https://github.com/mozilla/readability/issues/1033) | PR, open | Fix title prefix removal when the prefix contains a hyphen | default | `title prefix is cut at a spaced separator only` |
| [1034](https://github.com/mozilla/readability/issues/1034) | PR, open | Tokenize titles on Unicode letters so non-ASCII titles can match | default | `titles in other scripts are compared by their words` |
| [1036](https://github.com/mozilla/readability/issues/1036) | issue | Data tables are removed as "unlikely candidates" when a class name... | default | `a data table with a header class survives` |
| [1037](https://github.com/mozilla/readability/issues/1037) | issue | Comments are included in readable content on lesswrong.js | default | `streamed segments move to their placeholders` |
| [1038](https://github.com/mozilla/readability/issues/1038) | PR, open | Don't remove tables as unlikely candidates based on their class names | default | `a data table with a header class survives` |
| [1039](https://github.com/mozilla/readability/issues/1039) | issue | Beginning of Ars Technica articles missing a large chunk | default | `blocks built like the winner under other wrappers are kept` |
| [1040](https://github.com/mozilla/readability/issues/1040) | PR, closed | Superseded by #1041: preserve videos in paragraphs | default | `paragraph holding only video or audio is kept` |
| [1041](https://github.com/mozilla/readability/issues/1041) | PR, open | Preserve videos in paragraphs without text | default | `paragraph holding only video or audio is kept` |
| [1042](https://github.com/mozilla/readability/issues/1042) | PR, open | Preserve content in overflow-hidden containers | default | `overflow-hidden and Office classes carry no negative weight` |
| [1044](https://github.com/mozilla/readability/issues/1044) | PR, closed | Preserve short MediaWiki section headings | default | `issue 1044: a one-word wiki heading with an edit link stays (Notes)` |
| [1045](https://github.com/mozilla/readability/issues/1045) | PR, open | Don't leave table rows and cells without a table | default | `orphan table parts are retagged` |
| [1048](https://github.com/mozilla/readability/issues/1048) | issue | Data table reduced to its rows without &lt;table&gt; when cells hold 25+... | default | `a data table with a header class survives` |
| [1053](https://github.com/mozilla/readability/issues/1053) | PR, open | Preserve enclosing table when row or section becomes topCandidate | default | `a data table that won stays whole and top_candidates is honoured` |
| [1056](https://github.com/mozilla/readability/issues/1056) | PR, open | Keep footnotes linked from a sibling block of article text | default | `cited footnotes beside the article are kept` |
| [1057](https://github.com/mozilla/readability/issues/1057) | PR, open | Preserve publisher-marked articles before relaxing comment filters | default | `default mode looks along the body marked for read-later services before comments come back` |
| [1058](https://github.com/mozilla/readability/issues/1058) | PR, open | Keep the best-scoring section inside a layout wrapper | default | `issue 1058: default mode keeps the best section inside a layout widget` |
| [1059](https://github.com/mozilla/readability/issues/1059) | PR, open | Recover article sections split by nested layout wrappers | default | `issue 1059: default mode joins the text sections of one article split by layout wrappers` |
| [1060](https://github.com/mozilla/readability/issues/1060) | PR, open | Preserve self-linked subheadings referenced from article text | default | `default mode keeps a subheading that links to itself when the text links to it` |

## Not from an upstream report

| Change | Mode | Test |
| --- | --- | --- |
| Give up a page without any text before the first attempt; the result is the same | both | `a page without text has no article` |
| Drop a list of cards under a heading such as "Related products" after running text | default | `a list of related products after the text goes, not in compat`, `a list of related articles goes in other languages too, not in compat` |
| Return all of `<main>` when it has almost no running text, the article found is under 30% of it, and most items of its longest list are missing | default | `a page that lists stories gives all of its main block, not one section, not in compat` |
| Return the body without its header, footer and menus when nothing marks a main block, the article found is under 500 characters with almost no running text, and the page has at least 30 links | default | `a page that lists items without a main block gives them without its header and menu, not in compat` |
| Return the posts of a page whose `<body>` has the class `archive`, after its description, when the article found has under a third of the names of at least 5 `<article>` elements | default | `an archive keeps its description and the posts below it, not in compat` |
| Keep a block classed "header" that holds only subheadings and elements without text, such as a picture | default | `a header with a picture and a subheading is kept, not in compat` |
| Take the only block with a class that a site builder gives the whole post (such as `elementor-widget-theme-post-content` or `et_pb_post_content`), from 500 characters with few links | default | `the text a site builder marks as the post wins over longer comments, not in compat` |
| Drop a list of goods although a label such as "Sponsored" stands beside its heading | default | `a list of goods with a label beside its heading is dropped, not in compat` |
| Keep the text of a post in a XenForo thread (`bbWrapper`) however short it is, and drop post numbers, ranks and edit dates | default | `a short post of a XenForo thread is kept without the links around it, not in compat` |
| Drop buyers' reviews with ratings below a longer description of goods, unless `--keep-comments` | default | `the reviews of buyers below the description of goods go, not in compat` |
| Drop thread status, phpBB writer details and old Reddit vote counts and buttons around posts | default | `the labels around the posts of a forum go, not in compat` |
| Find a discussion on old Reddit or Lemmy by its page classes | default | `a discussion on old Reddit is found without its address, not in compat` |
| Drop reviews under headings that only shops write, such as `Customer reviews for ...`, without ratings too | default | `the scores of buyers under a heading that only shops write go without ratings, not in compat` |
| Drop the topic summary of Invision forums (`cTopicOverview`) | default | `the summary that Invision puts above a topic goes, not in compat` |
| Drop a list of links to sections of the same page, with its heading | default | `a list of the sections of the page goes with its heading, not in compat` |
| Keep the class of a block named as furniture when its only paragraph replaces it | default | `a block that is named as furniture goes when it holds one paragraph, not in compat` |
| Keep the button that opens an answer or a section as its heading | default | `the button that opens an answer stays as its heading, other buttons go, not in compat` |
| Keep a section heading that resembles the title, or whose generated id names page furniture | default | `a section heading stays when it resembles the title or its id names furniture, not in compat` |
| Drop button labels that stand alone, such as "Back to top" | default | `button labels that stand alone go, the same words in a sentence stay, not in compat` |
| Drop blocks that hold only the JSON of a widget | default | `a block that holds only the JSON of a widget goes, JSON shown to the reader stays, not in compat` |
| Drop similar threads below short posts, like counts and sort controls | default | `similar threads and like counts go from a thread however short its posts are, not in compat` |
| Keep sections that stand two by two, and those of a post | default | `sections that stand two by two stay, in a post too, not in compat` |
| Keep the first picture of each card when six or more cards on a page have a row of pictures | default | `a card that leafs through pictures keeps the first, in a list of many, not in compat` |
| Write `[image: ...]` once in text output when the description repeats or stands beside the picture as text | default | `text says once what a picture shows when its description repeats, not in compat` |
| Fill an empty `publishedTime` from `itemprop="datePublished"`, Dublin Core tags, or the only day in `<time>` elements when it stands near the `h1` and is not called an update | default | `a date in the page fills an empty one, not in compat` |
| Read JSON-LD that has raw control characters, such as a line break, inside a string | default | `JSON-LD with a line break inside a string is read, not in compat` |
| Return the main block, or the body without its header, footer and menus, when the article found is under 1,300 bytes and under 55% of it, and it has more headings. Not on a dated page, a thread, a page with one `<article>` or one marked post body, a page whose JSON-LD describes a product, or where the article has five paragraphs | default | `a short result that is one section of a page gives way to the whole page, not in compat` |
| Treat an element with the class `d-none` as hidden when it holds 500 bytes or less, unless it has another `d-` class such as `d-md-block` | default | `a small element with the class d-none is hidden, not in compat` |
| Drop the later copy of a block whose text is the same as an earlier one, when it has two texts or more and 300 bytes or more. Not a single paragraph, not in code, formulas, tables or quotations, and not where the later copy has more pictures | default | `the second copy of a block goes, not in compat` |
| Drop a related list whose heading stands in a wrapper of its own | default | `a related list goes when its heading stands in a wrapper of its own, not in compat` |
| Drop a list of other goods, such as "Similar items", beside a short description, also with several wrappers around its heading | default | `a list of other goods beside a short description is dropped` |
| Keep a sentence of at least 40 characters in a link or paragraph with `aria-hidden="true"`, unless it is named as a menu, dialog or cookie notice | default | `a sentence with aria-hidden is kept, not in compat` |
| Find a thread by `DiscussionForumPosting` in its JSON-LD, and its replies by ids such as `reply-body-12` | default | `a thread is found by its JSON-LD and the ids of its replies` |
| Show a hidden element that holds more than two thirds of the page's nodes, unless it is a dialog, menu, header, footer or sidebar | default | `a hidden element that holds most of the page is shown, not in compat` |
| Keep one of two equal titles in a row, a heading and another heading or a link; links must lead to the same page and stand alone in their block | default | `a title given twice in a row is kept once, not in compat` |
| Drop a short box about the author, unless it is most of the page | default | `a box about the writer goes unless the page is about the writer, not in compat` |
| Drop the counts beside a forum post and the prompt to log in | default | `a forum post loses the counts of its writer and the prompt to log in, not in compat` |
| Do not take a sentence about the author, or badge counts after the name, as the byline | default | `a sentence about the writer is not the byline, and counts do not follow a name, not in compat` |
| Drop the narrow one of two columns that fill a row of 12, when it is mostly links | default | `a narrow column of links beside the article goes, not in compat` |
| Drop the list of sections, each under 30 characters, that a page of linked stories starts with | default | `a front page does not start with a list of its sections, not in compat` |
| Take a block with `role="main"` or the id `main`, `content` or `main-content` for `<main>` on a page of few words | default | `the few words of a block marked as the main one go before those of the header, not in compat` |
| Keep the opening post of a GitHub issue however short, and history lines that link a commit, a pull request or an issue | default | `a short opening post and the linked commits of an issue are kept, not in compat` |
| Return the few words of the one `<main>` instead of those of the header | default | `the few words of main go before those of the header, not in compat` |
| Convert `mfenced`, `menclose`, `mmultiscripts`, `munderover`, `mlabeledtr`, `merror` and `maction` | default | `math less common mathml` |
| Move sidenotes without a checkbox to a paragraph below | default | `a note in the margin without a checkbox leaves its sentence, not in compat` |
| Keep an article in a block named `extra` | default | `an article in a block named extra is kept beside related cards, not in compat` |
| Know the notices of more consent services (`gdpr-banner`, CookieYes, Complianz, Moove, iubenda, Osano, Termly, Borlabs, Klaro, tarteaucitron), which are not article text on a retry either | default | `the notice of a consent service is not taken for the article of a short page, not in compat` |
| Open a hidden block that follows a short line ending in a question mark, as an answer whose reader has yet to open it. Do not take `with-media` in a class for a media block, or `seofooter` for a footer | default | `a closed answer right after its question is kept, a closed block after another line is not, not in compat`, `text named for a layout with media or for a category is kept, not in compat` |
| Give no weight to class names about a hidden label or a closed panel (`field--label-hidden`, `kt-accordion-panel-hidden`) or about the place of a heading (`header-alignment`), and keep a block named `header` that is a run of paragraphs, as one named `banner` | default | `a class about a hidden label or the place of a heading does not cost a block its text, not in compat` |
| Keep a block of at least 1,000 characters in paragraphs although its class or id says `media` | default | `prose in a block named media is kept, a row of captions is not, not in compat` |
| Find a main column whose block is named for a header, under the same conditions as one named for a footer | default | `a main column in a block named for a header is found, not in compat` |
| End an `<iframe>` without an end tag at the `</noscript>` around it, as in `<noscript><iframe src="…" /></noscript>`, instead of reading the rest of the page as its text | default | `a frame left open in a noscript does not hide the rest of the page, not in compat` |
| Find a main column whose block is named for a footer, when it has at least 2,000 characters in paragraphs, half of the page's visible text, and does not stand outside a `<main>`. Measure a main column named as a sidebar against the visible text only | default | `a list of reviews in a block named for a footer is found, the footer of a shop is not`, `a hidden copy of the text does not hide a main column named as a sidebar` |
| Keep a block named `banner` that holds at least three paragraphs side by side with 1,000 characters | default | `an article in a block named banner is kept beside related cards, not in compat` |
| Keep a block named `community` that holds at least three paragraphs side by side with 1,000 characters | default | `an article in a block named community is kept beside related cards, not in compat` |
| Keep a hidden block that holds at least twice the running text that can be seen: a main column that a script would show. Hidden dialogs and menus stay out | default | `a main column that waits for a script is kept, a hidden dialog or copy is not, not in compat`, `a hidden block in a modal stays hidden` |
| Move sidenotes and margin notes marked up as in Tufte CSS below their paragraph, numbered ones as footnotes | default | `notes in the margin become notes below their paragraph, not in compat`, `a sidenote in something hidden stays hidden` |
| On a page whose address, host or schema.org type marks it as a discussion, keep the opening post and the replies even when the post reads like an article, and keep comments written inside forms | default | `a thread whose opening post is an article keeps its replies`, `comments written inside forms are kept on a discussion page` |
| Keep the closed parts of accordions and tabs, but not hidden menus, dialogs or transcripts | default | `the closed parts of an accordion and of tabs are kept, menus and dialogs are not, not in compat` |
| Keep Elementor's heading and text blocks at any length, although their names contain `widget` | default | `short texts and headings in Elementor blocks of their own are kept, not in compat` |
| Retry without dropping comment blocks when a dropped one holds an element with the id `description` whose paragraphs, at least 500 characters, are longer than the result | default | `a product description in a block named for comments is not lost to the related products` |
| Keep groups of at least five similar entries when most link out, the groups hold at least half of the text, and little unlinked text sits outside them. A post with 500 characters of its own text keeps no such groups | default | `the entries of a list page all stay`, `the cards of a list page with a short introduction stay`, `related entries under an article still go`, `related cards do not drown out an article of short paragraphs` |
| Leave a space when removing a visible separator, icon or control between words. Ignore hidden text inside a word | default | `a word next to a dropped separator, icon or control stays apart`, `invisible markup inside a word takes no space` |
| Keep one trailing break inside inline markup when a run of breaks would become an empty paragraph | default | `trailing breaks in an inline element still separate words` |
| Write the address of a link wrapping a code listing below the fence | default (Markdown only) | `md a link around a listing is written below it`, `tests/markdown/roundtrip.mjs` |
| Show text when a short `--max-chars` cut would leave only a thematic break | both (Markdown only) | `a character limit never shows a thematic break alone` |
| Markdown table values stay under their headers across row groups, spans and several header rows | both (Markdown only) | `md rowspans end with their row group`, `md header rows become one` |
| Entities in Markdown titles, blank last lines of listings | both (Markdown only) | `md titles keep entities as text`, `md listings keep blank last lines` |
| Listing language from a GitHub `highlight-source-*` box or `data-lang` | default | `md listing languages from a GitHub box and data-lang` |
| Inlined pictures over 1024 bytes leave only their alt text in Markdown | default | `md large inlined pictures leave their alt text` |
| `--no-links`: text and structure without addresses; an image, linked or not, is its alt text | option | `md without links keeps text and structure` |
| `--outline`: metadata and headings with their character offsets | option | `an outline gives the place of each heading in the full output` |
| `--max-chars`: cut between blocks, or between words when the next block is long; never more than the limit, and the note only when it takes at most half of it | option | `a character limit cuts between blocks and counts its note`, `a first paragraph over the limit is cut between words`, `small limits still return text, never more than asked for` |
| `--max-chars`: a footnote marker goes when its note is cut off | option (Markdown) | `a cut leaves no note marker without its note` |
| `--no-links`: a video or embed leaves its kind, `(video)` | option | `md without links names an embed` |
| Listing language from `data-language`, a `language-*` box, `sp-*`, or a known name as a class (`highlight ruby`, `rust item-decl`) | default | `md listing languages from wrappers, prefixes and known names` |
| Task list boxes as `[x]` and `[ ]`; `data-task` on those items in the HTML | default | `md task lists keep their boxes` |
| No address on links from a heading to itself | default (Markdown only) | `md headings drop links to themselves` |
| Trailing `#` of a heading stays text | both (Markdown only) | `md headings keep a closing hash` |
| List numbers that jump start a new list instead of becoming bullets | default (Markdown only) | `md list numbers jump by starting a new list` |
| No `- - ` for an item that holds only a list, or a row whose first cell has text | default (Markdown only) | `md bullets that say nothing are left out` |
| A table with only one header row and one footer row (a page's running header) is left out | default (Markdown and text) | `md a page's running header is not a table` |
| `--outline` and `--max-chars` read lists written with `* ` and `1) ` | option | `an outline and a cut read lists with the other marker` |
| Tabs between the cells of a table inside a listing | default (Markdown and text) | `table cells inside a listing stay apart` |
| A space between two words that a drawing kept apart | default (Markdown and text) | `a drawing between words leaves a space` |
| `--with-title` and `--outline` write titles and metadata as text on one line | option, both modes | `a title is one line of text in both modes`, `a hostile page title stays text on one line` |
| Labels for screen readers help to choose the article and are then left out of it | default | `labels for screen readers help to choose the article and are left out of it` |
| A tooltip that holds a whole description, as in a calendar of events, is kept | default | `a described event in a tooltip is content` |
| A contact form or a list of common questions is not taken for a discussion | default | `a contact form and common questions are not a discussion` |
| On a page made of sections, three or more blocks side by side with an unlinked heading and mostly unlinked text are not cleaned away for being short or holding pictures and lists. Sections beside a post, or beside prose with a third of the text, are cleaned as before | default | `the short sections of a service page all stay`, `sections beside a post or headed by links are still cleaned`, `a section on its own is still cleaned` |
| A list split over several tables of the same shape keeps every row | default | `a list split over several tables keeps every row` |
| Text slotted into a closed panel of a shadow root is kept, but not into a dialog or menu | default | `text slotted into a closed panel is kept, but not into a dialog` |
| Emphasis markers stand where CommonMark reads them: outside a link, picture or code at the edge, and beside CJK punctuation | both (Markdown only) | `tests/markdown/roundtrip.mjs`, `src/render_tests.blood` |
| A bare address holding `*` or `_` is written as `<address>`; closing signs stay outside it | both (Markdown only) | `md a bare address takes no backslashes` |
| ELF, EXE, WASM, MP4, WebP, SQLite and PDF after white space are refused as binary | both | `tests/cli/cli.mjs` |
| Footnotes are found by percent-decoded fragment and by `doc-footnote`/`doc-endnote` role | default | `a footnote is found by its decoded address and by its role` |
| "Commentary" and "unrelated" in a name are not taken for comments or related links | default | `a block named a commentary is not taken for comments` |
| Each shadow host fills only its own slots | default | `each shadow host fills its own slots` |
| A `<base>` in a shadow tree does not change the page's addresses | default | `a base in a shadow tree is not the page's` |
| The page's first `<base href>` counts even when the article holds it. `--compat` follows Readability, which ignores it once the article took it and counts it again when every attempt was too short | both | `a base inside the article counts as Readability reads the page` |
| JSON-LD authors given by `@id` with a `url` are looked up; an unnamed first author does not hide later ones | default | `json-ld authors are found through references` |
| JSON-LD authors given as plain names, not as objects, make the byline when the page has no `<meta>` author; addresses, fillers such as `null` and the publisher's name do not | default | `json-ld authors given as plain names are found, not in compat` |
| A frame written into the page with `srcdoc` leaves no empty `<iframe>` once `srcdoc` is removed | default | `a frame written into the page itself does not leave an empty frame` |
| Words stay apart where an icon, a control or a hidden element between them was dropped | default | `words of any spaced script stay apart where an icon or control was` |
| A mark that divides one word (a soft break or a syllable mark) leaves no space behind | default | `a mark that divides one word leaves no space, and a separator does` |
| Touching links, dates, small print, keys and pictures are separate words in Markdown and text | default | `links, dates, small print and custom elements that touch are separate words` |
| Emphasis nested the other way round stays one run in Markdown | default | `emphasis that goes on nested the other way round stays one run` |
| A code link inside a labelled table cell keeps its words, and a list alone in a cell takes no second bullet | default | `a link around a listing in a labelled cell keeps its words` |
| A main column marked for automatic paging (`autopagerize_page_element`) is not taken for a pager | default | `a main column marked for automatic paging is not taken for a pager` |
| A block with an email field stays when it is most of the article, not counting text in forms | default | `a short article with an email field is not taken for a prompt` |
| Names of typeface weights such as `font-extrabold` do not count as extras of the page | default | `text in an extra bold typeface stays` |
| Hidden data for a script stays hidden when a page without visible text is read again | default | `hidden data for a script is not shown on a short page` |
| A list in a heading keeps its items when they stand in formatting (`<ul><strong><li>`) | default (Markdown only) | `a list in a heading keeps its items when they stand in formatting` |
| A post that Drupal marks `node-promoted` is not taken for a promotion, unless it is a teaser or a card | default | `a part of the text that Drupal marks as promoted is no promotion` |
| `srcset` candidates are split as browsers split them | default | `srcset addresses are found whatever the descriptor` |
| Comments in an `<aside>` are kept with `--keep-comments` | option | `comments in an aside are kept when asked for` |
| A `section`, `article` or `div` label of up to 500 characters meant for screen readers only is left out, also with a heading in it | default | `a section or article for screen readers only is left out` |
| Before each retry the body is written out and parsed again, as Readability does | compat | `compat: a rule inside bold text ends the paragraph made around it when the page is read again` |
| `--check` accepts an essay set in one `font`, table cell or similar and parted by double breaks: three paragraphs of 100 characters, or ten of 50 | default | `an essay parted by double breaks in a font or a cell is readerable, not in compat`, `an essay of one sentence paragraphs in a font or a cell is readerable, not in compat` |
| A charset name in a `<meta>` that byte 1024 cuts in two is read whole | both | `a charset name that byte 1024 cuts in two is read whole` |

## Already covered (302)

| # | Kind | Title | Reason |
| --- | --- | --- | --- |
| [30](https://github.com/mozilla/readability/issues/30) | PR, closed | Fix regex issues | Tested: boolean attributes (disabled, controls, autoplay) parse |
| [33](https://github.com/mozilla/readability/issues/33) | issue | Update videos regex to allow for optional https | Tested: https youtube iframe kept |
| [38](https://github.com/mozilla/readability/issues/38) | issue | No readability results on www.psmag.com | Psmag copy: article with byline and image, len 3523 |
| [39](https://github.com/mozilla/readability/issues/39) | issue | No readability results on www.visir.is | Visir copy: full article, 3 images, len 3820 |
| [45](https://github.com/mozilla/readability/issues/45) | issue | Recursively check to see if child nodes are a byline before removin... | Tested: author nested inside removed share div is still reported as byline |
| [47](https://github.com/mozilla/readability/issues/47) | PR, closed | Drop whitespace-only textnodes immediately | Tested: whitespace-only paragraph and text nodes dropped |
| [53](https://github.com/mozilla/readability/issues/53) | issue | Fix _fixRelativeUris() to handle more cases | Tested relative, ./, root, //, ?q, #f, ../ URLs all resolve correctly |
| [54](https://github.com/mozilla/readability/issues/54) | issue | Incorrect title on Medium articles | Page not saved; tested og:title beats suffixed &lt;title&gt; |
| [55](https://github.com/mozilla/readability/issues/55) | issue | JSDOMParser doesn't handle boolean attributes | Tested: allowfullscreen kept as allowfullscreen="" |
| [56](https://github.com/mozilla/readability/issues/56) | issue | Most recent Youtube embedded markup isn't supported | Tested: youtube-nocookie iframe kept in content |
| [58](https://github.com/mozilla/readability/issues/58) | issue | &lt;embed&gt; tags aren't stripped out | Tested: &lt;embed src=foo.swf&gt; stripped, youtube embed kept |
| [59](https://github.com/mozilla/readability/issues/59) | issue | _setNodeTag should handle nested tags properly | Tested: nested &lt;font&gt; becomes nested &lt;span&gt; with text intact |
| [66](https://github.com/mozilla/readability/issues/66) | issue | We shouldn't strip tables agressively, as they're most often actual... | Tested: 12-row data table with thead kept |
| [67](https://github.com/mozilla/readability/issues/67) | PR, closed | Fixes #66 - Keep tabular data as they're most likely to be part of... | Tested: data table with th/thead kept |
| [72](https://github.com/mozilla/readability/issues/72) | issue | Avoid using and/or provide alternative implementation for _setNodeTag | Tested: font retagging keeps all children (own arena DOM) |
| [73](https://github.com/mozilla/readability/issues/73) | issue | Wordpress and Dotclear blogging platforms, random or no reader mode | Both saved mozfr posts extract (len 4351, 1236); detection part n/a |
| [76](https://github.com/mozilla/readability/issues/76) | issue | Lifehacker article missing lots of content | Lifehacker copy: len 15021, 16 list items |
| [77](https://github.com/mozilla/readability/issues/77) | issue | JSDOMParser errors on (link) | Newyorker copy parses with inline SVG: len 89824, 10 images |
| [78](https://github.com/mozilla/readability/issues/78) | PR, closed | Fix readability to work with real dom (fixes #72) | Tested: uppercase tag names parsed |
| [79](https://github.com/mozilla/readability/issues/79) | PR, closed | Bug 1147584 - Don't remove unlikely &lt;a&gt; tags, and replace &lt;a&gt; tags... | Tested: &lt;a class="comment-link"&gt; inside paragraph kept |
| [81](https://github.com/mozilla/readability/issues/81) | issue | Some images are still erroneously stripped out from content | Tested medium figure markup: graf image and caption kept |
| [85](https://github.com/mozilla/readability/issues/85) | issue | Add the "simple check" script to the repo | `--check` provides the simple readability check. |
| [92](https://github.com/mozilla/readability/issues/92) | issue | No readability results on www.mashable.com | Mashable copy: full article len 1391, equals upstream |
| [93](https://github.com/mozilla/readability/issues/93) | issue | Unordered lists are displayed as ordered lists | Tested ul stays ul; alistapart copy has 24 ul, 0 ol |
| [97](https://github.com/mozilla/readability/issues/97) | issue | A bunch of stray bullets on thepostgame.com blog post (slideshow?) | Tested: empty li / ul are removed |
| [99](https://github.com/mozilla/readability/issues/99) | issue | Readabily fails at parsing pages using svg camel-cased tags | Tested: svg clipPath keeps camel case and nesting |
| [101](https://github.com/mozilla/readability/issues/101) | issue | JSDOMParser should handle uppercase tag names | Tested: uppercase &lt;P&gt;/&lt;DIV&gt; parsed as p/div |
| [102](https://github.com/mozilla/readability/issues/102) | PR, closed | Fixes #101 - JSDOMParser should handle uppercase tag names. | Tested: uppercase tag names parsed |
| [103](https://github.com/mozilla/readability/issues/103) | issue | Readability fails on a Gawker/Kinja/Deadspin article. | Tested: article chosen over longer comment block (page not saved) |
| [107](https://github.com/mozilla/readability/issues/107) | issue | Superscript characters from wikipedia.org are always displayed at t... | Tested: &lt;sup&gt; refs preserved so superscript renders; wiki copy has sup refs, no 'Jump up' label today |
| [108](https://github.com/mozilla/readability/issues/108) | issue | Pages with reasonable amount of text from \*.blogspot.com can't be d... | Blogspot copy: text and 3 images extracted |
| [111](https://github.com/mozilla/readability/issues/111) | issue | The pages from huffingtonpost.com are missing their byline informat... | Tested byline from .byline/rel=author/header author; huffpost page not saved |
| [113](https://github.com/mozilla/readability/issues/113) | issue | Specific pages from ehow.com can't be displayed in Reader View | Ehow copy: article len 2747 with images and list |
| [114](https://github.com/mozilla/readability/issues/114) | issue | Most of the pages from theverge.com can't be displayed in Reader View | Theverge copy: text and list extracted, len 1930 |
| [115](https://github.com/mozilla/readability/issues/115) | issue | Specific pages from bbc.com cannot be displayed in Reader View | Bbc copy: len 4208, 5 images |
| [116](https://github.com/mozilla/readability/issues/116) | issue | Reader View is available for wordpress.com/fresh although it shouldn't | `--check` returns false on the saved listing page. |
| [117](https://github.com/mozilla/readability/issues/117) | issue | Reader View displays strings related to social widgets for specific... | Tested: sharedaddy share block removed |
| [125](https://github.com/mozilla/readability/issues/125) | issue | Specific pages from usatoday.com are displaying image captions but... | Tested: lazy data-src figure image restored beside caption |
| [136](https://github.com/mozilla/readability/issues/136) | issue | Implement relaxed, fallback parsing strategy | Tested: short/nav-only pages still return content |
| [137](https://github.com/mozilla/readability/issues/137) | issue | Text wrapping issue on some msn.com pages | Tested: &lt;br&gt;&lt;br&gt; text split into paragraphs; msn copy is JS shell (len 0) |
| [138](https://github.com/mozilla/readability/issues/138) | issue | Some wikipedia pages don't display in reader mode at all (icon does... | Wikipedia New Zealand (len 154852) and Sonic X (58383) extract |
| [143](https://github.com/mozilla/readability/issues/143) | issue | No readability results for (link) | Page not saved; tested fallback returns content instead of failing on thin pages |
| [145](https://github.com/mozilla/readability/issues/145) | issue | No reader mode offered for IETF draft spec page | Ietf draft copy: len 43977 |
| [147](https://github.com/mozilla/readability/issues/147) | issue | Error reporting on failures isn't helpful | Tested: --strict on empty doc exits 1 with 'no readable article' message |
| [148](https://github.com/mozilla/readability/issues/148) | issue | 'Failed to load article from page' when entering Reader View via wi... | Wikipedia Phoenicia copy: len 90645, 37 images |
| [149](https://github.com/mozilla/readability/issues/149) | issue | 'Failed to load article from page' when entering Reader View via bb... | Bbc culture and sport copies return content, no failure |
| [150](https://github.com/mozilla/readability/issues/150) | issue | LWN.net missing article headers | Lwn copy keeps article headings (8 checked) |
| [151](https://github.com/mozilla/readability/issues/151) | issue | Pages from arstechnica.com are missing their subtitles in Reader View | Ars copy: deck returned as excerpt, equals upstream; tested h2.subtitle kept |
| [152](https://github.com/mozilla/readability/issues/152) | issue | Specific pages from techcrunch.com are displaying the wrong headlin... | Techcrunch copy: correct headline |
| [153](https://github.com/mozilla/readability/issues/153) | issue | Pages from techcrunch.com are partially missing byline information... | Techcrunch copies: both authors in byline |
| [154](https://github.com/mozilla/readability/issues/154) | issue | Reader View is unavailable for pages with reasonable amount of text... | Engadget copies: full text to image credit, equals upstream length |
| [155](https://github.com/mozilla/readability/issues/155) | issue | Hero image is missing from specific engadget.com pages in Reader View | Engadget copy: 2 images kept including lead image |
| [156](https://github.com/mozilla/readability/issues/156) | issue | Byline information missing from engadget.com pages in Reader View | Engadget copy byline Mariella Moon; tested author inside &lt;header&gt; |
| [159](https://github.com/mozilla/readability/issues/159) | issue | Specific pages from tumblr.com are displaying incorrect headlines | Page not saved; tested site-suffix handling and og:title priority |
| [160](https://github.com/mozilla/readability/issues/160) | issue | The pages from cnet.com are missing their subtitles in Reader View | Tested: h2.subtitle kept in content; cnet page not saved |
| [163](https://github.com/mozilla/readability/issues/163) | issue | The pages from makeuseof.com are displaying their byline twice in R... | Makeuseof copies: author name appears at most once in content |
| [164](https://github.com/mozilla/readability/issues/164) | issue | Specific pages from makeuseof.com are displaying the wrong headline... | Makeuseof copies: correct headlines |
| [165](https://github.com/mozilla/readability/issues/165) | issue | The pages from techspot.com are missing their byline in Reader View | Tested: author span inside &lt;header&gt; reported as byline; page not saved |
| [168](https://github.com/mozilla/readability/issues/168) | issue | Specific pages from businessinsider.com are displaying incorrect he... | Businessinsider copies: correct headlines |
| [174](https://github.com/mozilla/readability/issues/174) | issue | Parts of the headline are missing in Reader View for pages from web... | Tested: 'Superbugs: What They Are' kept whole |
| [182](https://github.com/mozilla/readability/issues/182) | issue | Daring Fireball archive page has readability view icon, but fails t... | Daringfireball archive copy returns content (len 107276) |
| [183](https://github.com/mozilla/readability/issues/183) | issue | Daring Fireball "Colophon" readable version misses list items | Colophon copy: 8 list items and image kept |
| [184](https://github.com/mozilla/readability/issues/184) | issue | Don't strip class names and ids from article content | Classes are stripped by default, as upstream; `--keep-classes` or `--keep-class` keeps them. |
| [186](https://github.com/mozilla/readability/issues/186) | PR, closed | Bug 800165 - Remove hidden elements from readability output | Tested: display:none, hidden, visibility:hidden removed |
| [192](https://github.com/mozilla/readability/issues/192) | issue | Pull in images if they or the container have 'photo' in the className | Tested: image and caption in .story-photo container kept |
| [195](https://github.com/mozilla/readability/issues/195) | issue | Missing subtitle & images on some liberation.fr articles | Tested: dailymotion iframe and h2 subtitle kept, empty Related block removed |
| [198](https://github.com/mozilla/readability/issues/198) | issue | Bulleted lists disappear when switching to reader view on pocket To... | Pocket tos copy has 27 li; tested link-only internal ul kept between prose |
| [210](https://github.com/mozilla/readability/issues/210) | issue | m.thepaper.cn - text is not visible | today's page: 3662 chars of article, not the agreement; equals upstream snap |
| [212](https://github.com/mozilla/readability/issues/212) | PR, closed | Refs #209 - Increase score for elements containing large amount of... | Tested long paragraphs score and are selected; upstream main has length-based bonus |
| [213](https://github.com/mozilla/readability/issues/213) | PR, closed | Fixes #198 - Avoid stripping linked list items. | Tested: list items with long linked text kept |
| [215](https://github.com/mozilla/readability/issues/215) | issue | reader mode for stickermule.com/custom-stickers | today's page: 3417 chars of product copy, which the report accepts; equals snap |
| [218](https://github.com/mozilla/readability/issues/218) | issue | Specific pages from washingtonpost.com are missing their byline inf... | today's page: byline 'E.J. Dionne Jr.' |
| [220](https://github.com/mozilla/readability/issues/220) | issue | France24.com missing content | today's page: mid-article text present, no house img in content |
| [228](https://github.com/mozilla/readability/issues/228) | issue | References section is empty or misses items for some wikipedia pages | Synthetic mw ol.references inside div.reflist: both refs kept (live page not tested) |
| [232](https://github.com/mozilla/readability/issues/232) | issue | Stack Exchange pages seem to show only the question or one answer i... | Synthetic question + 3 .answer divs: all kept (live SE page not tested) |
| [233](https://github.com/mozilla/readability/issues/233) | issue | Make phpBB2 Boards viewable in Reader | today's phpBB2 page: 15140 of 16098 visible chars extracted |
| [234](https://github.com/mozilla/readability/issues/234) | issue | Missing content on leanpub.com | today's leanpub page yields chapter list, its current content; equals snap |
| [242](https://github.com/mozilla/readability/issues/242) | issue | Missing content on some llvm.org documentation pages | Both LLVM pages today: 57527 and 10318 chars, chapter 7 from intro to end |
| [261](https://github.com/mozilla/readability/issues/261) | issue | Bad readability detection when no filename/dirname in URI | --url with ?param and bare host resolves a.html and i.png correctly; pages extract 11345 chars |
| [263](https://github.com/mozilla/readability/issues/263) | issue | Missing content (crosscite.org) | today's page: 7218 of 8103 visible chars |
| [264](https://github.com/mozilla/readability/issues/264) | issue | Failed to parse texinfo generated pages | today's texinfo page: 1551 of 1759 visible chars |
| [267](https://github.com/mozilla/readability/issues/267) | issue | Readability does not treat same-page anchor links correctly | Tested: '#s1' stays relative, p.html#s1 resolves, target id kept |
| [269](https://github.com/mozilla/readability/issues/269) | issue | Reader mode not proposed for site bortzmeyer.org | today's page: 8995 of 9913 visible chars |
| [281](https://github.com/mozilla/readability/issues/281) | issue | Missing opening paragraph on CNN articles | Synthetic lead div beside story body: lead kept (CNN page not tested) |
| [282](https://github.com/mozilla/readability/issues/282) | PR, closed | Fix #280 and #271 by being more careful about how we iterate over n... | Tested: four consecutive &lt;font&gt; all converted to span (no skipping) |
| [283](https://github.com/mozilla/readability/issues/283) | issue | Shouldn't show display:none elements | Tested display:none, hidden, aria-hidden all dropped |
| [284](https://github.com/mozilla/readability/issues/284) | issue | Reader mode is not triggered on nextplatform.com | today's page: 11674 chars, byline found |
| [286](https://github.com/mozilla/readability/issues/286) | issue | First paragraph not rendered for nytimes.com | Synthetic p.lead in separate wrapper kept (NYT page not tested) |
| [291](https://github.com/mozilla/readability/issues/291) | issue | reader mode button not offered on Firefox for Android for article | today's page: 4432 chars, byline Larry Altman |
| [292](https://github.com/mozilla/readability/issues/292) | issue | asciidoctor-generated documents omit most content | Page now redirects; synthetic 8 asciidoc sect1 blocks with listings all kept |
| [293](https://github.com/mozilla/readability/issues/293) | issue | Reader mode unavailable on mobile version of economictimes.com | today's page: 2349 chars with title and byline |
| [298](https://github.com/mozilla/readability/issues/298) | PR, closed | Support boolean attributes (closes #55) | Tested: boolean attributes (disabled, controls, autoplay) parse |
| [299](https://github.com/mozilla/readability/issues/299) | issue | Images missing from medium.com articles | Tested data-src/data-hidpi-src placeholders become src (Medium page not tested) |
| [305](https://github.com/mozilla/readability/issues/305) | issue | Articles on Zerohedge should be readerable | today's page extracts 1795 chars of teaser with title and author |
| [313](https://github.com/mozilla/readability/issues/313) | PR, closed | Bug fix: _prepDocument removes every other &lt;font&gt; element | Tested: four consecutive &lt;font&gt; all converted to span (no skipping) |
| [315](https://github.com/mozilla/readability/issues/315) | PR, closed | Bug 1173823 - Use base tag's href, r=Gijs | Tested: &lt;base href&gt; used for links and images |
| [318](https://github.com/mozilla/readability/issues/318) | issue | www.eternalgod.org - see bug description | today's page: 133157 chars extracted |
| [321](https://github.com/mozilla/readability/issues/321) | issue | Author and title correct but wrong article text is shown for newsta... | today's page: the titled article (John Gray), no second story |
| [333](https://github.com/mozilla/readability/issues/333) | issue | New York Times article is missing the first few paragraphs. | Synthetic split story-body with ad between: both parts kept (NYT page not tested) |
| [343](https://github.com/mozilla/readability/issues/343) | issue | Reduce down singly nested containers when returning final content f... | Tested 4 nested single-child divs collapse in output |
| [344](https://github.com/mozilla/readability/issues/344) | issue | Remove `<img>` elements with no `src` attribute before removing the... | Tested img with only data-hidpi-src gets src and is kept |
| [355](https://github.com/mozilla/readability/issues/355) | issue | Use the unicode ellipsis character instead of 3 periods | today's crosscite JSON excerpt has no appended '...' |
| [356](https://github.com/mozilla/readability/issues/356) | PR, closed | Fixes #232 - Stack Exchange pages seem to show only the question or... | Tested: question and both answers kept |
| [357](https://github.com/mozilla/readability/issues/357) | PR, closed | Remove general part of title when viewing websites with hierarchica... | Tested: "A &gt; Chapter 1" title drops the trailing general part |
| [360](https://github.com/mozilla/readability/issues/360) | issue | Help me to understand where `iframe` is removed | Tested YouTube embed iframe kept in output |
| [372](https://github.com/mozilla/readability/issues/372) | issue | Should strip " - WordPress Tavern" at end of the title | today's page: title has no ' - WordPress Tavern' |
| [373](https://github.com/mozilla/readability/issues/373) | issue | Reader mode not detected on Wix blog | today's Wix page: 9199 chars with title and byline |
| [374](https://github.com/mozilla/readability/issues/374) | issue | very short &lt;pre&gt; sections are skipped in reader mode | Tested &lt;pre&gt;hi()&lt;/pre&gt; and nested one-char pre kept (corpus page unusable) |
| [378](https://github.com/mozilla/readability/issues/378) | issue | Not detected on this blog | today's page: 7340 of 7931 visible chars |
| [379](https://github.com/mozilla/readability/issues/379) | issue | Popular Mechanics | today's page: 22235 of 25855 visible chars |
| [380](https://github.com/mozilla/readability/issues/380) | issue | CSS is stripped, but stylesheet links are preserved | Tested link rel=stylesheet removed |
| [381](https://github.com/mozilla/readability/issues/381) | issue | Fails to detect article content | Both hukumusume pages extract title and story (787 and 1176 chars) |
| [383](https://github.com/mozilla/readability/issues/383) | issue | Strip bgcolor attributes | Tested bgcolor and width stripped; jwz page output has no bgcolor |
| [384](https://github.com/mozilla/readability/issues/384) | issue | Deficient article content | Tested article under 40 nested divs fully extracted (jbc page not tested) |
| [389](https://github.com/mozilla/readability/issues/389) | issue | Is it possible to extract text from local html instead of providing... | CLI reads a local file or stdin |
| [390](https://github.com/mozilla/readability/issues/390) | issue | Suggestion: Configurable Word Threshold? | --char-threshold option present and documented in --help |
| [391](https://github.com/mozilla/readability/issues/391) | issue | Reader Mode only shows comments on my website, not the main content | Tested short main text plus long #comments keeps main text (site page not tested) |
| [392](https://github.com/mozilla/readability/issues/392) | issue | Uncaught DOMException on (link) | Tested element with invalid attribute name processes without error |
| [393](https://github.com/mozilla/readability/issues/393) | PR, closed | Fixes #372 - Should strip " - WordPress Tavern" at end of the title | Tested: " - WordPress Tavern" suffix stripped |
| [395](https://github.com/mozilla/readability/issues/395) | PR, closed | Fixes #363 - Should strip "Yahoo!..." at end of the title | Tested: "\| Yahoo! News" and "- Yahoo Finance" suffixes stripped |
| [396](https://github.com/mozilla/readability/issues/396) | PR, closed | Fixes #363 Should strip "Yahoo!..." at end of the title | Tested: "\| Yahoo! News" and "- Yahoo Finance" suffixes stripped |
| [397](https://github.com/mozilla/readability/issues/397) | PR, closed | Fixes Remove elements unused attributes in readability result #359 | Tested: style, class and align attributes stripped |
| [400](https://github.com/mozilla/readability/issues/400) | issue | Title is wrong | today's page: full correct title |
| [404](https://github.com/mozilla/readability/issues/404) | issue | Is element.innerHTML = Readability DOM from a webextension secure? | Tested javascript:/data:text/html hrefs, object, srcdoc removed; README says not a full sanitiser |
| [407](https://github.com/mozilla/readability/issues/407) | issue | Telegraph articles failing | Synthetic split body containers: both kept (Telegraph page not tested) |
| [410](https://github.com/mozilla/readability/issues/410) | issue | Embedded youtube videos not displayed | Tested: YouTube iframe inside &lt;p&gt; kept |
| [420](https://github.com/mozilla/readability/issues/420) | issue | CNN.com pages don't get detected | Ran CNN corpus page: 6714 chars with title and article text |
| [421](https://github.com/mozilla/readability/issues/421) | PR, closed | Return longest text after failing to detect text longer than the co... | Tested: page below char threshold still returns its longest text |
| [422](https://github.com/mozilla/readability/issues/422) | PR, closed | Fix relative URL's for pages with a &lt;base/&gt; element. | Tested: &lt;base href&gt; used for links and images |
| [429](https://github.com/mozilla/readability/issues/429) | issue | Improvement to the `isProbablyReaderable` heuristic for Japanese we... | Text is extracted and `--check` returns true on the saved page. |
| [432](https://github.com/mozilla/readability/issues/432) | PR, closed | Handle itemprop articles more fluidly | Tested: itemprop articleBody plus sibling text both kept |
| [434](https://github.com/mozilla/readability/issues/434) | PR, closed | Fix absoule and data src in 'toAbsoluteURI', check for 'data-lazy-src… | Tested: data-src, data-original, data-lazy-src, data-lazy-srcset images resolved |
| [435](https://github.com/mozilla/readability/issues/435) | issue | "Cannot read property tagName of null" for this blog | Ran both ACLU pages: full text, no crash |
| [437](https://github.com/mozilla/readability/issues/437) | issue | Missing content on engadget.com | Ran Engadget pages: Buick first paragraph present, both extract |
| [452](https://github.com/mozilla/readability/issues/452) | issue | Expected title in test case is wrong | Tested: h1/title with trailing space gives correct title |
| [453](https://github.com/mozilla/readability/issues/453) | issue | conversion of image src from relative URL to absolute URL fails on... | Tested: relative img src/srcset resolved against --url; handelsblatt page is only a redirect |
| [464](https://github.com/mozilla/readability/issues/464) | issue | H1 tags within the article's body are removed | Tested: in-body h1s kept (as h2) |
| [465](https://github.com/mozilla/readability/issues/465) | issue | Reading mode doesn't work on these sites | Ran samlib page: 247k chars; mojibake is in corpus copy; cp1251 decoding tested ok |
| [466](https://github.com/mozilla/readability/issues/466) | issue | Only the header is displayed on Mercurial docs | Ran Mercurial docs page: 26644 chars, full sections |
| [472](https://github.com/mozilla/readability/issues/472) | issue | Standalone version strips some parts compared to the Firefox version | Ran Engadget page: all article paragraphs checked are present |
| [474](https://github.com/mozilla/readability/issues/474) | issue | Upworthy.com's article not found | Ran Upworthy page: article extracted (3976 chars), not the SVG |
| [476](https://github.com/mozilla/readability/issues/476) | issue | embeds are removed | Tested: tweet blockquote and YouTube iframe kept; empty JS-only fb-video div is dropped |
| [480](https://github.com/mozilla/readability/issues/480) | issue | Incorrect excerpt and title even if the meta tag exist | Tested: og:description used as excerpt |
| [484](https://github.com/mozilla/readability/issues/484) | issue | Hide section on read mode | Tested: display:none, hidden and aria-hidden content removed |
| [485](https://github.com/mozilla/readability/issues/485) | issue | srcset attribute and &lt;source&gt; src attribute urls should be replaced... | Tested: img/source src and srcset made absolute |
| [488](https://github.com/mozilla/readability/issues/488) | issue | byline not extracted for many sites eg medium | Tested: JSON-LD author gives byline; Medium page 403 |
| [489](https://github.com/mozilla/readability/issues/489) | issue | article content removed | Ran Pitchfork page: 46/47 long paragraphs kept; only copyright footer missing |
| [490](https://github.com/mozilla/readability/issues/490) | issue | readability mode does not work on dailymail.co.uk | Ran Daily Mail page: readable article, 7182 chars |
| [491](https://github.com/mozilla/readability/issues/491) | issue | Datatables with more than one picture are removed | Tested: 5x4 data table with images in cells kept |
| [493](https://github.com/mozilla/readability/issues/493) | issue | Readability throws error during parse - Readability._isProbablyVisi... | Ran gwern page with MathML: no crash, full text |
| [503](https://github.com/mozilla/readability/issues/503) | issue | Reader mode button doesn't appear on Project Zero blogspot post | Text is extracted and `--check` returns true on the saved page. |
| [512](https://github.com/mozilla/readability/issues/512) | issue | "Failed to load article from page" on long page at astronomy.com | Tested: meta without content does not fail |
| [514](https://github.com/mozilla/readability/issues/514) | issue | Reader view returns cookie privacy policy instead of article for th... | Tested: cookie dialog and privacy banner skipped, article chosen |
| [524](https://github.com/mozilla/readability/issues/524) | issue | Reader View fail: worldwide101.com blog | Ran worldwide101 page: article with 4 images, no form |
| [528](https://github.com/mozilla/readability/issues/528) | issue | Some seemingly-random small portions of large GNU manual pages are... | Ran GRUB manual: '# grub-install /dev/sda' present |
| [532](https://github.com/mozilla/readability/issues/532) | issue | Breaks formatting and syntax highlighting on embedded code blocks | Tested: pre whitespace and language-js fence kept; colour styling and gist embeds are viewer/JS |
| [534](https://github.com/mozilla/readability/issues/534) | issue | Missing images on The Guardian | Tested: figure with fig--has-shares and image in block-share kept |
| [541](https://github.com/mozilla/readability/issues/541) | issue | Items with aria-hidden="true" (e.g. font awesome icons) should be r... | Tested: aria-hidden icons removed |
| [544](https://github.com/mozilla/readability/issues/544) | issue | Make lazy loaded images detection optional | Tested: existing img src is not overwritten by data-src |
| [546](https://github.com/mozilla/readability/issues/546) | issue | Readability fails when top candidate is not a child of &lt;body&gt; element | Tested: content sibling of &lt;body&gt; extracts without error |
| [548](https://github.com/mozilla/readability/issues/548) | issue | Reader view omits &lt;h2&gt; with description on ntv.ru | Ran ntv.ru page: h2 lead is included |
| [554](https://github.com/mozilla/readability/issues/554) | PR, closed | Fixes #541 Items with aria-hidden="true" (like Font Awesome icons)... | Tested: aria-hidden="true" icon removed |
| [559](https://github.com/mozilla/readability/issues/559) | issue | Why is this not readable? | Page run: CNN article extracted, 4679 chars through final advice sentence |
| [561](https://github.com/mozilla/readability/issues/561) | issue | Wikipedia math rendering broken after #555 | Snippet: math fallback img kept with alt; hidden MathML dropped |
| [562](https://github.com/mozilla/readability/issues/562) | PR, closed | Proper null check on removeChild | Tested: empty div document returns empty, no crash |
| [564](https://github.com/mozilla/readability/issues/564) | issue | Blog (link) removes most content in reader view due to 'contentWith... | Snippet: id=contentWithSidebar body kept; blog index page also extracts fully |
| [566](https://github.com/mozilla/readability/issues/566) | issue | Under node: ReferenceError: document is not defined | Page run: 188864 chars extracted, no crash |
| [567](https://github.com/mozilla/readability/issues/567) | issue | Github.com pages: "Failed to load article from page" | Snippet: GitHub markdown-body with code extracted (Firefox block is UI only) |
| [568](https://github.com/mozilla/readability/issues/568) | issue | Table not read properly from sheldownbrown.com | Page run: table kept (193 tr in output), 21 imgs |
| [569](https://github.com/mozilla/readability/issues/569) | issue | bizjournals.com articles aren't registered as reader-able | Both saved CNN pages extract and pass `--check`; bizjournals was unavailable. |
| [573](https://github.com/mozilla/readability/issues/573) | issue | Numbered lists displayed as a one line text | Snippet: text format keeps ol items on separate lines |
| [574](https://github.com/mozilla/readability/issues/574) | issue | Missing beginning paragraphs (www.netbits.us) | Snippet of netbits markup keeps intro blockquote and later sections |
| [575](https://github.com/mozilla/readability/issues/575) | issue | NHK Easy News: Ruby tags sometimes stripped and resulting in invali... | Snippet: ruby kept, javascript: link unwrapped to span, no &lt;p&gt; split |
| [577](https://github.com/mozilla/readability/issues/577) | issue | readability picks comments rather than main article text on some pa... | Both krone pages return the article text, not comments (532 and 3357 chars) |
| [580](https://github.com/mozilla/readability/issues/580) | issue | Readability freezes with 100% CPU on specific URL | Page run: large SEC filing returns 998k chars, no hang |
| [582](https://github.com/mozilla/readability/issues/582) | issue | Reader picks only first paragraph on engadget article | Page run: all 3 long engadget paragraphs present |
| [593](https://github.com/mozilla/readability/issues/593) | issue | \[FR\] Add a sample node script with the required security considerat... | CLI exists; snippet shows javascript: links neutralised |
| [597](https://github.com/mozilla/readability/issues/597) | issue | Articles on dilemaveche.ro not being detected as readerable | Page run: 9665 chars, no long paragraph missing |
| [599](https://github.com/mozilla/readability/issues/599) | issue | Images on medium.com appear twice | Snippet of medium placeholder+noscript: one image only, no duplicate (low-res variant kept) |
| [600](https://github.com/mozilla/readability/issues/600) | issue | github.com markdown files not detected as readerable | Snippet: GitHub markdown-body extracted |
| [615](https://github.com/mozilla/readability/issues/615) | issue | Headings and dds missing from Google SRE book website | Snippet: in-body h1 become h2 and dt/dd kept |
| [616](https://github.com/mozilla/readability/issues/616) | issue | Exclude elements with role=navigation | Snippet: role=navigation and role=menu removed |
| [617](https://github.com/mozilla/readability/issues/617) | issue | The author object in JSON-LD may be an array | ACLU page run: byline 'Daniel Kahn Gillmor' extracted |
| [620](https://github.com/mozilla/readability/issues/620) | issue | Article truncated on theatlantic.com | Snippet: text after pullquote aside retained |
| [621](https://github.com/mozilla/readability/issues/621) | issue | Reader Mode can't convert page with 2-column table to 1-column page | lua.org page: full text extracted; md/text linearise the layout table (html keeps &lt;table&gt;) |
| [624](https://github.com/mozilla/readability/issues/624) | issue | threadreaderapp.com threads are not detected as readerable (plain d... | Snippet: 8 div-only tweets all extracted |
| [626](https://github.com/mozilla/readability/issues/626) | issue | Reader mode does not include codemirror code samples from kotlinlan... | Snippet: CodeMirror pre lines kept as code blocks (one block per line) |
| [628](https://github.com/mozilla/readability/issues/628) | issue | Readability is not reliably detected on royalroad.com | Snippet: div-only paragraphs are extracted; `--check` reports readability. |
| [631](https://github.com/mozilla/readability/issues/631) | issue | h1 text elements not being extracted on medium.com | Snippet: hashed-class h1 kept as h2 |
| [635](https://github.com/mozilla/readability/issues/635) | issue | is it possible to get just the text only? | textContent in json and --format text exist (ran both) |
| [643](https://github.com/mozilla/readability/issues/643) | issue | Table of content removed | Page run: hakibenita 32k chars, 'Table of Contents' present |
| [648](https://github.com/mozilla/readability/issues/648) | issue | Reader View constantly pulls up the same wrong article on sg.yahoo.com | Both yahoo pages return their own article (title matches URL) |
| [649](https://github.com/mozilla/readability/issues/649) | issue | JSDOMparser fails to parse nymag.com due to bogus XML cdata seriali... | Nymag page with CDATA script parses; 24.5k chars |
| [653](https://github.com/mozilla/readability/issues/653) | issue | Reader cuts off article on technologyreview.com before embedded tweet | Page run: techreview text runs to article end (followed only by share/popular) |
| [654](https://github.com/mozilla/readability/issues/654) | issue | Footnotes (as generated by Jekyll with kramdown) not included in re... | Both footnote pages keep footnotes with back-arrows |
| [660](https://github.com/mozilla/readability/issues/660) | issue | Reader View displays only about half of the article on the New York... | Page run: New Yorker 39.9k chars through final line |
| [662](https://github.com/mozilla/readability/issues/662) | issue | isProbablyReaderable should include `article` tags | `--check` scores `<article>` elements, as upstream main does. |
| [664](https://github.com/mozilla/readability/issues/664) | issue | yahoo articles don't contain paragraphs | Page run: yahoo output has 12 &lt;p&gt; |
| [665](https://github.com/mozilla/readability/issues/665) | issue | `<font>` tags transformed into `<span>` still change inner `<br>` t... | Snippet font+br keeps all words; Treister page paragraph present |
| [666](https://github.com/mozilla/readability/issues/666) | issue | GDPR overlay/modal is selected instead of the actual meaningful con... | Sputnik page run returns article, no cookie/privacy text |
| [671](https://github.com/mozilla/readability/issues/671) | issue | How to include full url of images when calling `.content`? | Snippet: /images/image.jpg resolved against --url |
| [675](https://github.com/mozilla/readability/issues/675) | issue | How to allow extracting YouTube videos or &lt;iframe&gt; tags? | Snippet: youtube/vimeo iframes kept; lazy data-src iframe dropped (see #657) |
| [679](https://github.com/mozilla/readability/issues/679) | issue | Bug in showing/extracting images from People.com website | Snippet: lazyload data-src .jpg plus noscript yields one real image |
| [680](https://github.com/mozilla/readability/issues/680) | issue | Bug in using library versus FF reader mode on cnn.com website | CNN page run: no data: gif src in output, real media URLs |
| [681](https://github.com/mozilla/readability/issues/681) | issue | Bug if page initially opened through about:reader gets small image... | CNN page run: images use large w_2300/w_4500 URLs |
| [682](https://github.com/mozilla/readability/issues/682) | issue | Bug in showing correct content for page with load more showing comp... | Both arabnews pages return the article matching their URL |
| [688](https://github.com/mozilla/readability/issues/688) | issue | reader view works for the URL mentioned below, but I did manage to... | Exim page run: 'senders = user`@domain` :' line present |
| [690](https://github.com/mozilla/readability/issues/690) | issue | No reader mode for specific blog entry at craftcms.com | Both saved craftcms pages extract and pass `--check`. |
| [692](https://github.com/mozilla/readability/issues/692) | issue | Washington Post article missing first paragraph | WaPo copy (paywall-truncated) starts at first paragraph; rest of article not testable |
| [693](https://github.com/mozilla/readability/issues/693) | PR, closed | Improve images detection | Tested: data-src, data-original, data-lazy-src, data-lazy-srcset images resolved |
| [698](https://github.com/mozilla/readability/issues/698) | issue | No Reader Mode for kumparan.com | Kumparan page run: 1404-char article extracted |
| [699](https://github.com/mozilla/readability/issues/699) | issue | Bootstrap4 article page with multiple authors/contributors, makes a... | Snippet: author media block removed, title/lead/body clean |
| [700](https://github.com/mozilla/readability/issues/700) | issue | Malformed images and paragraphs (safari gets it right) | Page run: real https images, no blank svg data: URIs |
| [706](https://github.com/mozilla/readability/issues/706) | PR, closed | Fix text element grouping for FONT tag when cleaning up redundant B... | Tested: &lt;font&gt; text after double &lt;br&gt; groups into one &lt;p&gt; |
| [708](https://github.com/mozilla/readability/issues/708) | issue | reader mode not available on blogs created with writefreely | Page extracts 3710 chars, 4 img (no readerable gate here) |
| [717](https://github.com/mozilla/readability/issues/717) | issue | Is it possible to provide an option to show images in content? | Images kept by default: img present in outputs across corpus pages |
| [722](https://github.com/mozilla/readability/issues/722) | issue | (link) articles show cookies information | CNBC page: article text out, zero "cookie" matches |
| [727](https://github.com/mozilla/readability/issues/727) | issue | Reader view not extracting full page | Ars page: 13/16 p present through final sentence; missing ones are dek, image credit, site footer |
| [733](https://github.com/mozilla/readability/issues/733) | issue | Reader failing on newsmemory page | Newsmemory iframe page extracts 5577 chars of article |
| [735](https://github.com/mozilla/readability/issues/735) | issue | Missing footnotes on danluu.com | Danluu page: footnote refs and 4 id=fn anchors present in output |
| [739](https://github.com/mozilla/readability/issues/739) | issue | Some tweets are not parsed | Both tweet pages keep twitter status links in output |
| [740](https://github.com/mozilla/readability/issues/740) | issue | divs for some code snippets on realpython.com removed in readabilit... | Snippet: div.highlight.sh and .python code blocks both kept; page 403 |
| [742](https://github.com/mozilla/readability/issues/742) | PR, closed | fix linkedom svg parse | Tested: inline svg with trailing text extracts, no crash |
| [743](https://github.com/mozilla/readability/issues/743) | issue | Reader mode hides image figcaption descriptions on gwern.net | Gwern page: all 3 figcaptions present; snippet keeps caption |
| [748](https://github.com/mozilla/readability/issues/748) | issue | Lazy-loaded images don't always appear, especially on reloads | Latimes page keeps images; snippet: data-src/data-srcset lazy images resolved |
| [752](https://github.com/mozilla/readability/issues/752) | issue | Publication date | publishedTime returned from article:published_time meta (tested) |
| [753](https://github.com/mozilla/readability/issues/753) | issue | Readability arbitrarily prefixes img src urls which start with a //... | Tested: protocol-relative img src resolves to https from --url |
| [755](https://github.com/mozilla/readability/issues/755) | issue | Substack Images are removed | Substack page: 4 img in output |
| [757](https://github.com/mozilla/readability/issues/757) | issue | parentNode could be null | Detached/single-p snippets parse without error; page unavailable |
| [758](https://github.com/mozilla/readability/issues/758) | issue | Ruby-annotated characters are invisible in reader view | Snippet: ruby/rt text kept (corpus page is an unrelated JS shell) |
| [764](https://github.com/mozilla/readability/issues/764) | issue | Table of image with links completely removed | TFT page: 2 tables with 12 img kept; image-link table snippet kept |
| [765](https://github.com/mozilla/readability/issues/765) | issue | Firefox reader view not offered for adamsilver.io/blog/ | Page extracts 5424 chars, 6 img (no readerable gate) |
| [768](https://github.com/mozilla/readability/issues/768) | issue | Figure out why MIT Iliad is not readerable | MIT Iliad page extracts 30708 chars |
| [769](https://github.com/mozilla/readability/issues/769) | issue | NYT articles with images duplicate the images | Snippet: inline visibility:hidden and display:none duplicates removed |
| [773](https://github.com/mozilla/readability/issues/773) | issue | Parse page got \[DOMException \[InvalidCharacterError\]: """ did not m... | Snippet with invalid attribute names parses, text kept, no crash |
| [775](https://github.com/mozilla/readability/issues/775) | issue | `<table>` tag can be mistakenly trimmed | Wikipedia page: data table kept with 90 rows, well-formed; thead/tbody snippet keeps &lt;table&gt; |
| [777](https://github.com/mozilla/readability/issues/777) | issue | Custom output formats | --format md/html/text/json covers the output need; custom templates are caller side |
| [779](https://github.com/mozilla/readability/issues/779) | issue | Text content depends on whitespace in source HTML | Minified snippet: text output keeps paragraphs separated |
| [784](https://github.com/mozilla/readability/issues/784) | issue | Reader mode cuts off last 11 paragraphs of "ChatGPT Is a Blurry JPE... | New Yorker page: runs through final paragraph; missing p are sidebar teasers |
| [786](https://github.com/mozilla/readability/issues/786) | issue | Error during parse \| TypeError: Cannot read properties of null | Snippet with contentless meta and null JSON-LD parses fine |
| [791](https://github.com/mozilla/readability/issues/791) | issue | Error during parsing \| ReferenceError: li_count is not defined | BBC page extracts 4959 chars, 10 img, no error |
| [801](https://github.com/mozilla/readability/issues/801) | issue | libc++abi: terminating due to uncaught exception of type std::out_o... | Pandas page extracts 86k chars, no crash |
| [803](https://github.com/mozilla/readability/issues/803) | issue | Images missing from medium.com articles | Snippet: lazy data-src/srcset images resolved |
| [805](https://github.com/mozilla/readability/issues/805) | issue | Articles on Macrumors.com display privacy / cookie warnings instead... | MacRumors page: article output, no cookie text |
| [806](https://github.com/mozilla/readability/issues/806) | issue | Articles on nypost.com sometimes display privacy / cookie warnings... | Nypost page: article output, no cookie/privacy text |
| [816](https://github.com/mozilla/readability/issues/816) | issue | Why doesn't _isProbablyVisible check visibility: hidden? | Snippet: inline visibility:hidden content is removed |
| [822](https://github.com/mozilla/readability/issues/822) | issue | YouTube videos not being extracted. | Snippet: youtube embed iframe kept in article body |
| [828](https://github.com/mozilla/readability/issues/828) | PR, closed | Image lazy loading | Tested: data-src, data-original, data-lazy-src, data-lazy-srcset images resolved |
| [830](https://github.com/mozilla/readability/issues/830) | issue | bug: &lt;ul&gt; element removed, yet children &lt;li&gt; are preserved, resulti... | Snippet: removed ul takes its li with it, no orphan li (gist page not in corpus) |
| [835](https://github.com/mozilla/readability/issues/835) | issue | Don’t remove &lt;html&gt; element from DOM tree | Rust book page: 914k chars out; html.sidebar-visible not removed |
| [836](https://github.com/mozilla/readability/issues/836) | issue | Crashes on all Pinterest and many other websites, minimal reproduction | Issue repro snippet and both Pinterest pages run without crash |
| [838](https://github.com/mozilla/readability/issues/838) | issue | About clipping tables in web pages | Snippet table renders as Markdown pipe table |
| [840](https://github.com/mozilla/readability/issues/840) | issue | tagName is case-sensitive in XHTML docs | XHTML and uppercase-tag snippets extract normally |
| [842](https://github.com/mozilla/readability/issues/842) | issue | any idea why it can't parse this page's job description? | Greenhouse page: 6684 chars of job description, no form |
| [847](https://github.com/mozilla/readability/issues/847) | issue | The verge: first sentence is skipped | Verge page: "Welcome to hell" opening sentence present |
| [849](https://github.com/mozilla/readability/issues/849) | issue | BBC News articles aren't readerable | Both BBC pages extract 20000/30855 chars (no readerable gate) |
| [850](https://github.com/mozilla/readability/issues/850) | issue | Some of the lazy loaded images in "The Conversation" are not shown... | The Conversation pages keep figures; lazy data-src snippet resolved |
| [851](https://github.com/mozilla/readability/issues/851) | issue | Discrepancy between firefox reader mode to readability library. | PMC page: full 26k-char article with METHODS and References |
| [852](https://github.com/mozilla/readability/issues/852) | issue | The Montreal Gazette's secondary navbar menu shows up as a list in... | Snippet of the reported header__after secondary nav is removed |
| [859](https://github.com/mozilla/readability/issues/859) | issue | Problem handling invalid HTML attributes | Snippet with malformed attributes parses, img and text kept |
| [861](https://github.com/mozilla/readability/issues/861) | issue | Short sentence standalone paragraphs missing from reader view of (l... | Snippet: one-word paragraphs (No./Yes.) all kept; page unavailable |
| [872](https://github.com/mozilla/readability/issues/872) | issue | spiegel.de not readerable any more | Both spiegel pages extract article text (1389/1021 chars), no certificate banner |
| [879](https://github.com/mozilla/readability/issues/879) | issue | apnews.com - "What to know" block in the middle of articles | Snippet: AP RelatedList 'What to know' block removed from output |
| [886](https://github.com/mozilla/readability/issues/886) | issue | Crashes when encountering weird tags (&lt;div 1&gt;, &lt;div 2&gt;) | Snippet with &lt;div 1&gt;/&lt;div 2 &lt;3&gt; and the virginia.edu page parse, text kept |
| [889](https://github.com/mozilla/readability/issues/889) | PR, closed | Fix cloning attributes to use setAttributeNode to fix #859 | Tested: odd attribute names (`@click`, :foo, a"b) do not crash |
| [900](https://github.com/mozilla/readability/issues/900) | issue | Hero image removed on some (but not all) bbc.com articles | Both BBC pages keep the ichef hero image in HTML output |
| [901](https://github.com/mozilla/readability/issues/901) | issue | Paragraphs missing in readability output | Quantamagazine page output 7237 chars starting with the intro paragraphs ('A new proof...') |
| [908](https://github.com/mozilla/readability/issues/908) | issue | if JSONLD is array of objects, its metadata are not processed | Snippet: JSON-LD top-level array yields byline 'Jan Array' |
| [912](https://github.com/mozilla/readability/issues/912) | issue | Images are not shown on some sites (including wired.com) in reader... | Straitstimes page keeps article images in HTML output; wired URL not in corpus |
| [913](https://github.com/mozilla/readability/issues/913) | issue | &lt;ol&gt; tag is dropped from an ordered list | Snippet &lt;ol&gt;&lt;li&gt;&lt;p&gt; keeps the &lt;ol&gt; |
| [916](https://github.com/mozilla/readability/issues/916) | issue | missing listitem | Scaler page: Haskell/Elixir/MATLAB counts equal source |
| [921](https://github.com/mozilla/readability/issues/921) | issue | Almost lost all content on mp.weixin.qq.com | Weixin page yields only what upstream does (22 chars); body needs script rendering, reporter confirmed headless render fixes it; tested |
| [933](https://github.com/mozilla/readability/issues/933) | issue | this.REGEXPS.jsonLdArticleTypes bug | Snippet: `@graph` with string `@type` Article yields byline 'Graph Str'; no crash (array `@type` gives none, as upstream) |
| [934](https://github.com/mozilla/readability/issues/934) | issue | `_getJSONLD` doesn't handle context objects | Snippet: object `@context` with `@vocab` yields byline 'Ctx Obj' |
| [935](https://github.com/mozilla/readability/issues/935) | issue | Extracting author from DOM could be more surgical if we detected it... | Snippet: itemprop=author with nested itemprop=name gives only 'Rochelle Name' |
| [936](https://github.com/mozilla/readability/issues/936) | issue | _getJSONLD doesn't handle '(link) with trailing / | Snippet: `@context` https://schema.org/ yields byline |
| [938](https://github.com/mozilla/readability/issues/938) | issue | Suggestion: consider article:author meta tag as a source of author... | Snippet: meta article:author 'Stella Kim' used as byline |
| [939](https://github.com/mozilla/readability/issues/939) | issue | Adjacent tags result in merged text. | Snippet: --format text separates Foo / Bar; json textContent concatenates like DOM textContent (upstream behaviour) |
| [945](https://github.com/mozilla/readability/issues/945) | issue | BUG: Footnotes are not displayed in any blog powered by `mataroa.blog` | Both mataroa pages end with the footnote texts and return arrows in output |
| [950](https://github.com/mozilla/readability/issues/950) | issue | Code blocks missing from somg Ghost websites | Both Ghost pages keep all &lt;pre&gt; blocks (25/25, 19/19) |
| [951](https://github.com/mozilla/readability/issues/951) | issue | Preserve mathjax when processing content with readability | Snippet: &lt;my-custom-tag&gt;, &lt;math&gt;, &lt;mjx-container&gt; preserved |
| [952](https://github.com/mozilla/readability/issues/952) | PR, closed | feat: Preserve custom element tags | Tested: &lt;my-widget&gt; element and attribute preserved |
| [954](https://github.com/mozilla/readability/issues/954) | issue | Handle en dashes ( - ) and em dashes ( - ) in titles | Snippet: ' - Site' and ' - Site' stripped from title |
| [961](https://github.com/mozilla/readability/issues/961) | issue | Add a baseURI option to resolve to arbitrary absolute URLs | --url sets arbitrary base; rel link resolved against &lt;base href&gt; in snippet |
| [980](https://github.com/mozilla/readability/issues/980) | issue | Trailing slash added to urls in href when using linkedom | Snippet: href path without trailing slash is preserved |
| [989](https://github.com/mozilla/readability/issues/989) | PR, open | Preserve images within figure elements | Tested: img/noscript and img nested in figure divs are kept |
| [993](https://github.com/mozilla/readability/issues/993) | PR, open | Remove deeply nested divs around img/noscript combinations | Tested: img/noscript and img nested in figure divs are kept |
| [995](https://github.com/mozilla/readability/issues/995) | issue | Wikipedia output includes multiple empty bullets/lines | de/en.wikipedia pages have 0 empty &lt;li&gt; in output; simplified snippet keeps empty li but real pages are clean |
| [999](https://github.com/mozilla/readability/issues/999) | issue | Part of the headings missing from Claude Docs | Claude docs page: 11/11 h2 headings kept |
| [1002](https://github.com/mozilla/readability/issues/1002) | issue | Add options to set max title length or false not to limit at all | Snippet: 300-char &lt;title&gt; is returned untruncated (with and without a short h1) |
| [1003](https://github.com/mozilla/readability/issues/1003) | issue | cybersport.ru - missing content in &lt;article&gt; after h2 tag | Cybersport page keeps all paragraphs and the h2; the lineup after it is empty in the source (script loaded) |
| [1008](https://github.com/mozilla/readability/issues/1008) | PR, closed | Fix sibling selection logic and bbc-reader-bug test | Source: upstream main sibling logic; brief reports exact match on 130 fixtures incl. BBC |
| [1015](https://github.com/mozilla/readability/issues/1015) | PR, closed | Fix #1012: Prevent aggressive stripping of below/bellow header cont... | Tested: below-header-content and bellow-header wrappers keep article text |
| [1024](https://github.com/mozilla/readability/issues/1024) | issue | Reader View Fails on (link) | spectrum.ieee page extracts 9328 chars of article |
| [1028](https://github.com/mozilla/readability/issues/1028) | PR, closed | Add a lang accessor to JSDOMParser's Element | Tested: &lt;html lang=ar&gt; yields lang "ar" |
| [1035](https://github.com/mozilla/readability/issues/1035) | PR, open | Add lang property reflection to JSDOMParser | Tested: &lt;html lang=ar&gt; yields lang "ar" |
| [1049](https://github.com/mozilla/readability/issues/1049) | issue | Parser Cursor Rewind in `JSDOMParser.prototype.discardTo` Causes In... | Unterminated comment/CDATA/doctype snippets terminate instantly |
| [1050](https://github.com/mozilla/readability/issues/1050) | PR, open | Fix JSDOMParser looping forever on an unclosed comment | Tested: unclosed comment terminates and article extracts |
| [1051](https://github.com/mozilla/readability/issues/1051) | PR, closed | fix(JSDOMParser): prevent cursor rewind on unterminated comments in... | Tested: unclosed comment terminates and article extracts |
| [1054](https://github.com/mozilla/readability/issues/1054) | PR, open | Guard against null parentOfTopCandidate when topCandidate is outsid... | Tested: content in head or outside body extracts, no crash |
| [1055](https://github.com/mozilla/readability/issues/1055) | issue | parse() is very slow on deeply nested pages with little text (_getT... | 2000 and 8000 nested divs finish under 0.5s with a depth-limit warning |
| [1061](https://github.com/mozilla/readability/issues/1061) | PR, open | Cache text lengths in _cleanConditionally to avoid rereading subtrees | Same report as #1055: 100, 2000 and 8000 nested divs finish under 0.1 s in both modes |

## Not applicable (193)

| # | Kind | Title | Reason |
| --- | --- | --- | --- |
| [1](https://github.com/mozilla/readability/issues/1) | issue | Replace occurrences of let with var | JS engine compatibility of upstream source |
| [5](https://github.com/mozilla/readability/issues/5) | issue | Create test web page for easy Readability.js hacking | Upstream dev tooling |
| [8](https://github.com/mozilla/readability/issues/8) | issue | Clarify licence situation | Licensing question |
| [9](https://github.com/mozilla/readability/issues/9) | issue | Document how the algorithm works | Upstream documentation request |
| [10](https://github.com/mozilla/readability/issues/10) | issue | Add example API usage to the README | JS API usage docs |
| [11](https://github.com/mozilla/readability/issues/11) | issue | Cannot scrape/display certain domains due to cross-origin or framin... | Upstream compare-view tool |
| [16](https://github.com/mozilla/readability/issues/16) | issue | demo page for working with CSS | Demo page for Firefox reader CSS |
| [17](https://github.com/mozilla/readability/issues/17) | issue | Add library to npm and bower? | npm/bower publishing |
| [18](https://github.com/mozilla/readability/issues/18) | issue | Add ESLint or something to lint the Readability.js file | Linting the JS source |
| [29](https://github.com/mozilla/readability/issues/29) | issue | Add method to convert a URI string to a uri object? | JS uri object API; ours takes a URL string (relative resolution tested) |
| [43](https://github.com/mozilla/readability/issues/43) | issue | Publish to npm | Npm publishing |
| [48](https://github.com/mozilla/readability/issues/48) | PR, closed | Package is now in a publishable state. | Packaging, CI, tooling, README or JSDOMParser-only maintenance |
| [57](https://github.com/mozilla/readability/issues/57) | issue | Investigate why we're setting script tags nodeValue before removing... | JS internals question about script nodeValue |
| [60](https://github.com/mozilla/readability/issues/60) | issue | Getting the excerpt from the first paragraph shouldn't call getElem... | JS performance internals |
| [62](https://github.com/mozilla/readability/issues/62) | issue | Add support for querySelectorAll() to JSDOMParser? | JSDOMParser querySelectorAll API |
| [71](https://github.com/mozilla/readability/issues/71) | issue | Run our tests suite against a real-world DOMParser implementation | JS DOM implementation testing |
| [84](https://github.com/mozilla/readability/issues/84) | issue | Have a look at the Ruby port | Suggestion to study ruby port |
| [88](https://github.com/mozilla/readability/issues/88) | PR, closed | Create a quick way to measure performance | Packaging, CI, tooling, README or JSDOMParser-only maintenance |
| [104](https://github.com/mozilla/readability/issues/104) | issue | Readability fails on pages from nytimes.com with query string param... | Firefox fetch failure with query string |
| [105](https://github.com/mozilla/readability/issues/105) | issue | Shorter articles from news.yahoo.com can't be displayed in Reader View | reader-button detection on short article; no isProbablyReaderable, extraction has no gate |
| [109](https://github.com/mozilla/readability/issues/109) | issue | Pages with reasonable amount of text from \*.about.com can't be disp... | reader-button detection for list-heavy page; no page copy |
| [110](https://github.com/mozilla/readability/issues/110) | issue | Pages with reasonable amount of text from \*.craigslist.com can't be... | Craigslist reader-button detection; no isProbablyReaderable |
| [121](https://github.com/mozilla/readability/issues/121) | PR, closed | Fixed test result output was sent at once. | Packaging, CI, tooling, README or JSDOMParser-only maintenance |
| [122](https://github.com/mozilla/readability/issues/122) | issue | Specific pages from mozilla.org that should be available in Reader... | reader-button detection on non-article page |
| [124](https://github.com/mozilla/readability/issues/124) | issue | Pages from reddit.com fail to be displayed in Reader View | should-not-be-readerable reddit; copy is JS shell |
| [126](https://github.com/mozilla/readability/issues/126) | issue | Specific pages from buzzfeed.com can't be displayed in Reader View | reader-button detection; pages not saved |
| [128](https://github.com/mozilla/readability/issues/128) | issue | Add an options parameter to Readability constructor | JS constructor options; CLI has flags such as --char-threshold |
| [130](https://github.com/mozilla/readability/issues/130) | issue | Consider switching from html to js-beautify for HTML prettification | Test tooling HTML prettifier |
| [133](https://github.com/mozilla/readability/issues/133) | issue | Readability enabled for IRCCloud, but says "Failed to load article... | should-not-be-readerable private IRCCloud app |
| [134](https://github.com/mozilla/readability/issues/134) | issue | Reader View available for vimeo.com pages, but fails to display them | should-not-be-readerable vimeo; copies now produce non-empty output |
| [140](https://github.com/mozilla/readability/issues/140) | issue | No reader view results for (link) | reader-button detection; page not saved |
| [141](https://github.com/mozilla/readability/issues/141) | issue | Reader view available for Twitter, fails to load content | should-not-be-readerable twitter JS shell |
| [144](https://github.com/mozilla/readability/issues/144) | issue | Cannot add page to reading list | Firefox reading list UI |
| [157](https://github.com/mozilla/readability/issues/157) | issue | Reader View is available for specific tumblr.com index pages | should-not-be-readerable tumblr index |
| [170](https://github.com/mozilla/readability/issues/170) | PR, closed | Added support for getElementsByClassName to JSDOMParser. | Packaging, CI, tooling, README or JSDOMParser-only maintenance |
| [173](https://github.com/mozilla/readability/issues/173) | issue | Reader View should not be available for the \*.yahoo.com index page | should-not-be-readerable yahoo index |
| [176](https://github.com/mozilla/readability/issues/176) | issue | Investigate using sizzle in/along JSDOMParser to emulate querySelec... | JS selector library |
| [177](https://github.com/mozilla/readability/issues/177) | PR, closed | Add User-Agent when generating the test case | Packaging, CI, tooling, README or JSDOMParser-only maintenance |
| [199](https://github.com/mozilla/readability/issues/199) | issue | Confusing reader view results from GitHub Pull Request | should-not-be-readerable GitHub PR page |
| [200](https://github.com/mozilla/readability/issues/200) | issue | No readability results for theonion | reader-button detection; page not saved |
| [201](https://github.com/mozilla/readability/issues/201) | issue | Reader view available for getpocket.com articles | Firefox button on Pocket reader page |
| [205](https://github.com/mozilla/readability/issues/205) | issue | Intermittent parse issues in Nightly | Intermittent Firefox Nightly glitch; espn copy extracts fine |
| [206](https://github.com/mozilla/readability/issues/206) | issue | Failed to load article from store.makerbot.com | should-not-be-readerable store page |
| [214](https://github.com/mozilla/readability/issues/214) | issue | No reader view for Kickstarter "Updates" page | Reader-button offering only (403 page); bleedability is a CLI that always extracts on request |
| [219](https://github.com/mozilla/readability/issues/219) | issue | Image is scaled differently for same washingtonpost article | Firefox image scaling; article no longer has the second image |
| [222](https://github.com/mozilla/readability/issues/222) | issue | Charts figures are displayed below the pictures on specific nytimes... | Firefox rendering of chart placement; closed as unclear, no page |
| [225](https://github.com/mozilla/readability/issues/225) | issue | reader mode offered for restmail.net JSON blob | Firefox offering reader on a JSON blob; JSON viewer solved it |
| [227](https://github.com/mozilla/readability/issues/227) | issue | Reader View is available for various websites although it shouldn't | Firefox offering the button on index pages |
| [229](https://github.com/mozilla/readability/issues/229) | issue | Previously reader view page is displayed when switching through you... | YouTube SPA stale view in Firefox |
| [230](https://github.com/mozilla/readability/issues/230) | issue | Index page shows reader view icon in navigation toolbar | Firefox button on an index page; site gone |
| [231](https://github.com/mozilla/readability/issues/231) | issue | Mobile reader article doesn't reflow correctly | Mobile viewport CSS reflow |
| [236](https://github.com/mozilla/readability/issues/236) | issue | Reader View works poorly on biostars.org | Complaint is Firefox offering button on Q&amp;A; synthetic Q&A keeps all answers |
| [237](https://github.com/mozilla/readability/issues/237) | issue | All Wikipedia/BBC News/Other pages show only their title in reader... | Firefox iOS integration showed only titles |
| [238](https://github.com/mozilla/readability/issues/238) | PR, closed | jsdom dependency version update | Packaging, CI, tooling, README or JSDOMParser-only maintenance |
| [240](https://github.com/mozilla/readability/issues/240) | issue | Bad readability detection on nvidia.com | Button on nvidia country selector; site changed, closed incomplete |
| [241](https://github.com/mozilla/readability/issues/241) | issue | Bad readability on cbc.ca | Button on cbc.ca home; articles later worked |
| [243](https://github.com/mozilla/readability/issues/243) | issue | Bad readability detection on aircanada.com | Button on a check-in form |
| [245](https://github.com/mozilla/readability/issues/245) | issue | Reader View of page is wider than original, adding a horizontal scr... | Reader view CSS horizontal scroll |
| [246](https://github.com/mozilla/readability/issues/246) | issue | Error Cannot read property 'parsingMode' of null | Wrong npm package installed |
| [250](https://github.com/mozilla/readability/issues/250) | issue | The parse function scrambles the document | parse() mutating caller's DOM; CLI never modifies input |
| [253](https://github.com/mozilla/readability/issues/253) | issue | Bad readability on Google search results | iOS offering reader on search results |
| [257](https://github.com/mozilla/readability/issues/257) | issue | Is it possible to disable Readability for my website? | Webmaster asking how to disable reader mode |
| [259](https://github.com/mozilla/readability/issues/259) | PR, closed | Refactor to be more modular to work with node | Packaging, CI, tooling, README or JSDOMParser-only maintenance |
| [272](https://github.com/mozilla/readability/issues/272) | issue | location var in README usage example | README JS example variable name |
| [273](https://github.com/mozilla/readability/issues/273) | issue | SyntaxError: in strict mode code, functions may be declared only at... | JS strict-mode lint error |
| [280](https://github.com/mozilla/readability/issues/280) | issue | calls that iterate over nodes with HTMLCollection should not mutate... | JS live HTMLCollection mutation; arena DOM has no equivalent |
| [287](https://github.com/mozilla/readability/issues/287) | issue | _getAllNodesWithTag() method fallback returns HTMLCollection array | JS NodeList fallback |
| [294](https://github.com/mozilla/readability/issues/294) | issue | Reader mode unavailable for Italian news website | No example URL; Firefox button availability on repubblica |
| [297](https://github.com/mozilla/readability/issues/297) | issue | How is it supposed to work in nodejs? (Readability is not a constru... | How to import in Node |
| [302](https://github.com/mozilla/readability/issues/302) | issue | Reader View | Firefox reader popup |
| [306](https://github.com/mozilla/readability/issues/306) | issue | The most visited Bulgarian reading websites (Chitanka.info and Slov... | Library listing sites; no article URL to test, button availability |
| [322](https://github.com/mozilla/readability/issues/322) | issue | Entertainment Weekly hack no longer needed? | Upstream code cleanup of EW title hack |
| [324](https://github.com/mozilla/readability/issues/324) | issue | Don't export .textContent property into expected-metadata.json | Test generator metadata |
| [325](https://github.com/mozilla/readability/issues/325) | issue | blogger testcase: test run returns readerable: true, but generate-t... | Test generator script behaviour |
| [327](https://github.com/mozilla/readability/issues/327) | issue | I have no idea about JSDOMParser.js | Question about JSDOMParser and README |
| [335](https://github.com/mozilla/readability/issues/335) | issue | How can I use this in iOS with Objective-C? | iOS Objective-C integration question |
| [341](https://github.com/mozilla/readability/issues/341) | issue | Feature request: highlighting | Firefox highlighting feature |
| [346](https://github.com/mozilla/readability/issues/346) | issue | Allow JSDOMParser to be loaded as a "proper" CommonJS module | CommonJS module loading |
| [351](https://github.com/mozilla/readability/issues/351) | issue | Add new eslint rules and clean up the code | Eslint cleanup |
| [361](https://github.com/mozilla/readability/issues/361) | issue | Publish Readability.js on npmjs.com | Npm publishing |
| [375](https://github.com/mozilla/readability/issues/375) | issue | Missing guide on how to test Readability on random pages | Documentation request for testing random pages |
| [376](https://github.com/mozilla/readability/issues/376) | issue | Got: Cannot read property 'firstElementChild' of undefined | JS error from caller usage |
| [382](https://github.com/mozilla/readability/issues/382) | issue | alternativeCandidateAncestors\[ancestorIndex\].includes is not a func... | Old Node lacks Array.includes |
| [387](https://github.com/mozilla/readability/issues/387) | issue | Node is not defined | Node global missing under jsdom |
| [394](https://github.com/mozilla/readability/issues/394) | PR, closed | fixing a couple of typos | Packaging, CI, tooling, README or JSDOMParser-only maintenance |
| [402](https://github.com/mozilla/readability/issues/402) | issue | On the web | Why JSDOMParser exists |
| [412](https://github.com/mozilla/readability/issues/412) | issue | "node.className.split is not a function" | JS DOM className type error; no equivalent in Blood |
| [414](https://github.com/mozilla/readability/issues/414) | issue | Node is not defined | Node global / JS packaging |
| [417](https://github.com/mozilla/readability/issues/417) | issue | Scale text in &lt;pre&gt; tags to fit horizontally | Code scaling is viewer CSS; &lt;pre&gt; content is preserved in output |
| [418](https://github.com/mozilla/readability/issues/418) | issue | Reader View makes it impossible to use sign-up form | Firefox showing reader mode on a sign-up page; no readerable check or UI here |
| [426](https://github.com/mozilla/readability/issues/426) | issue | Can I get only the link of the images, if its possible please tell... | Usage question |
| [440](https://github.com/mozilla/readability/issues/440) | PR, closed | Remove parsesuccessful flag | JS internal refactor, no extraction behaviour required |
| [441](https://github.com/mozilla/readability/issues/441) | issue | Should test the incoming arguments and check that the document pass... | JS argument validation; CLI takes bytes |
| [444](https://github.com/mozilla/readability/issues/444) | issue | jsdom version issues | Jsdom version bug; nzz page extracts (1731 chars) |
| [457](https://github.com/mozilla/readability/issues/457) | issue | Add more eslint rules | ESLint maintenance |
| [463](https://github.com/mozilla/readability/issues/463) | issue | Reader mode shows "Failed to load article from page" for Economist | Firefox-only failure (bugzilla 1394941); page 403 |
| [467](https://github.com/mozilla/readability/issues/467) | issue | Page not getting formatted after parsing the Readability object | Usage question about styling |
| [475](https://github.com/mozilla/readability/issues/475) | PR, closed | Pull in Mozilla's changes | Old upstream repository sync |
| [477](https://github.com/mozilla/readability/issues/477) | issue | Dependency "readability" has no shared framework schemes for any of... | Carthage/iOS packaging |
| [496](https://github.com/mozilla/readability/issues/496) | issue | Sorting relies on a boolean return value | JS sort comparator code bug |
| [500](https://github.com/mozilla/readability/issues/500) | issue | How to use it with Google app script for NewsAPI urls | Apps Script usage question |
| [501](https://github.com/mozilla/readability/issues/501) | issue | Reader Mode should update time (length) when narration speed is cha... | Firefox narration UI |
| [502](https://github.com/mozilla/readability/issues/502) | issue | request addition to README: guide for website makers | Request for webmaster guide |
| [505](https://github.com/mozilla/readability/issues/505) | PR, closed | example added | Packaging, CI, tooling, README or JSDOMParser-only maintenance |
| [506](https://github.com/mozilla/readability/issues/506) | issue | readable with standalone but not with Firefox? | Firefox reader button heuristic question |
| [508](https://github.com/mozilla/readability/issues/508) | issue | Can't require this library in node | Node require error |
| [515](https://github.com/mozilla/readability/issues/515) | issue | Evaluate adopting some fixes/techniques from Mercury Parser | Proposal to adopt Mercury Parser |
| [517](https://github.com/mozilla/readability/issues/517) | issue | Replace deprecated methods used in generate-testcase.js | JS test tooling |
| [518](https://github.com/mozilla/readability/issues/518) | PR, closed | fix(util): fix generate testcase tool | Packaging, CI, tooling, README or JSDOMParser-only maintenance |
| [520](https://github.com/mozilla/readability/issues/520) | issue | Using Readability is not a function in Node | Wrong npm package |
| [529](https://github.com/mozilla/readability/issues/529) | issue | \[Accessibility - Visually Impaired\] Text-to-speech feature not avai... | PDF viewer text-to-speech |
| [531](https://github.com/mozilla/readability/issues/531) | issue | Embedded images are wrongly aligned with text | Android reader CSS image alignment |
| [533](https://github.com/mozilla/readability/issues/533) | issue | document the install procedure | Npm install docs |
| [535](https://github.com/mozilla/readability/issues/535) | PR, closed | added npm install instructions from github | Packaging, CI, tooling, README or JSDOMParser-only maintenance |
| [536](https://github.com/mozilla/readability/issues/536) | issue | Close old issues | Close old issues |
| [537](https://github.com/mozilla/readability/issues/537) | issue | CODE_OF_CONDUCT.md file missing | Code of conduct file |
| [553](https://github.com/mozilla/readability/issues/553) | issue | Best practice | Request for author guidance doc; title-from-metadata is by design |
| [557](https://github.com/mozilla/readability/issues/557) | issue | Interest check for separate readability project | Unrelated project interest check |
| [558](https://github.com/mozilla/readability/issues/558) | issue | Reader view for forum etc? | Firefox reader mode for forums, product question |
| [572](https://github.com/mozilla/readability/issues/572) | issue | How the FF ReaderMode configures Readability? | Question on Firefox configuration |
| [586](https://github.com/mozilla/readability/issues/586) | issue | Tests still passed even though some expected result doesn't valid a... | Upstream test fixtures maintenance |
| [591](https://github.com/mozilla/readability/issues/591) | issue | NodeJs Problems | Node packaging/import problem |
| [592](https://github.com/mozilla/readability/issues/592) | issue | Reader mode not available of first load | Firefox reader button timing on first load |
| [601](https://github.com/mozilla/readability/issues/601) | issue | How to use it in React or Angular | React/Angular usage question |
| [602](https://github.com/mozilla/readability/issues/602) | issue | Problem with readabilty function in firefox. | Screen reader in Firefox UI |
| [604](https://github.com/mozilla/readability/issues/604) | issue | Is there is a way to add custom themes ?? | Firefox custom themes |
| [605](https://github.com/mozilla/readability/issues/605) | issue | Send custom serializer through options object to enable XHTML output | JS serializer option; no DOM serializer in Blood CLI |
| [612](https://github.com/mozilla/readability/issues/612) | issue | can I open in Read-View ,and after using the Extension Translate to... | Translate extension in Firefox |
| [614](https://github.com/mozilla/readability/issues/614) | issue | special characters are included if you use it on a github url | GitHub DOM glyphs, not reproducible, reporter closed |
| [625](https://github.com/mozilla/readability/issues/625) | issue | Question on `hasChildBlockElement` | Question about JS internal function |
| [627](https://github.com/mozilla/readability/issues/627) | issue | New York Times Readability not working | Reporter's own implementation error |
| [629](https://github.com/mozilla/readability/issues/629) | issue | Question on `nextElement` implementation | Question on JS internals, fixed upstream |
| [630](https://github.com/mozilla/readability/issues/630) | issue | Infinite while loop | Body is only a line reference, no reproducible input |
| [636](https://github.com/mozilla/readability/issues/636) | PR, closed | Run linter and tests on pull request | Packaging, CI, tooling, README or JSDOMParser-only maintenance |
| [640](https://github.com/mozilla/readability/issues/640) | issue | Establish NPM release process | NPM release process |
| [641](https://github.com/mozilla/readability/issues/641) | PR, closed | Adding package lock.json | Packaging, CI, tooling, README or JSDOMParser-only maintenance |
| [644](https://github.com/mozilla/readability/issues/644) | issue | Block reader mode | Site wants to block reader mode |
| [656](https://github.com/mozilla/readability/issues/656) | issue | Reader View is almost nonexistent on aljazeera.com | Firefox button on SPA navigation |
| [659](https://github.com/mozilla/readability/issues/659) | issue | Automated tests are failing since #650 (removing an `h2` that wasn'... | Upstream CI test failure |
| [661](https://github.com/mozilla/readability/issues/661) | issue | Travis CI free usage ends Dec 3; mozilla repos should switch to oth... | Travis CI notice |
| [672](https://github.com/mozilla/readability/issues/672) | issue | Reorganize README | README reorganisation |
| [676](https://github.com/mozilla/readability/issues/676) | issue | code/pre blocks use sans-serif/serif instead of monospace | Firefox CSS monospace |
| [683](https://github.com/mozilla/readability/issues/683) | issue | doc.selectFirst("html") returns null | Different library (Java selectFirst) |
| [691](https://github.com/mozilla/readability/issues/691) | issue | Reader mode toggle not immediately available for articles on telegr... | Firefox toggle timing |
| [707](https://github.com/mozilla/readability/issues/707) | issue | readability | Unclear, empty report |
| [714](https://github.com/mozilla/readability/issues/714) | issue | any chance of getting this to work in Deno? | Deno support question (JS packaging) |
| [716](https://github.com/mozilla/readability/issues/716) | issue | Readability's .parse() hangs when using deno-dom against the bbc ho... | deno-dom hang, JS DOM library |
| [728](https://github.com/mozilla/readability/issues/728) | issue | How to run with string? | JS usage question |
| [729](https://github.com/mozilla/readability/issues/729) | issue | Why hasn't there been a release in the last year? | Release cadence question |
| [731](https://github.com/mozilla/readability/issues/731) | issue | Public design documents or research | Design docs question |
| [749](https://github.com/mozilla/readability/issues/749) | issue | reader.parse can return null | TS/JS return type of parse() |
| [756](https://github.com/mozilla/readability/issues/756) | issue | Reader view Listen feature doesn't work on Turkish articles anymore | Firefox Listen button availability |
| [761](https://github.com/mozilla/readability/issues/761) | issue | Unable to apply reader mode on nytimes.com | Question about Firefox reader button |
| [763](https://github.com/mozilla/readability/issues/763) | issue | Use without NPM? | Use without NPM question |
| [767](https://github.com/mozilla/readability/issues/767) | issue | Library doesn't like pages with web components | JS DOM choking on live web components |
| [772](https://github.com/mozilla/readability/issues/772) | issue | Brave search results is considered reader-able | Firefox readerable button on search results; no readerable API here |
| [774](https://github.com/mozilla/readability/issues/774) | issue | Reader Mode is incomplete until reload | Firefox reader before page finished loading |
| [778](https://github.com/mozilla/readability/issues/778) | PR, closed | Separate regexes | JS internal refactor, no extraction behaviour required |
| [782](https://github.com/mozilla/readability/issues/782) | issue | Cannot read properties of undefined (reading 'concat') | JS/JSDOM runtime TypeError in caller setup |
| [783](https://github.com/mozilla/readability/issues/783) | issue | Add a LICENSE file | Add LICENSE file upstream |
| [790](https://github.com/mozilla/readability/issues/790) | issue | Read | Empty issue |
| [794](https://github.com/mozilla/readability/issues/794) | PR, closed | fix: delete needless this._debug | JS internal refactor, no extraction behaviour required |
| [795](https://github.com/mozilla/readability/issues/795) | issue | i'm getting errors logged by the library even though I use try/catch | JS console.log noise |
| [804](https://github.com/mozilla/readability/issues/804) | issue | I | Empty issue |
| [814](https://github.com/mozilla/readability/issues/814) | issue | anyway to ignore css? | JSDOM CSS parse errors |
| [837](https://github.com/mozilla/readability/issues/837) | issue | Parsing Issue with DOMPurify and Readability.js | DOMPurify stripping metadata before parsing |
| [856](https://github.com/mozilla/readability/issues/856) | issue | Feature: Callback like `onRemoveNode` before a node is being removed | JS callback API request |
| [873](https://github.com/mozilla/readability/issues/873) | issue | Conflict with package versions | nwsapi/jsdom dependency versions; we use our own parser |
| [880](https://github.com/mozilla/readability/issues/880) | PR, closed | Bump the npm_and_yarn group across 1 directory with 4 updates | Npm dependency bump |
| [882](https://github.com/mozilla/readability/issues/882) | issue | Remove polyfill.io from test code | polyfill.io in upstream test code |
| [884](https://github.com/mozilla/readability/issues/884) | PR, closed | rm polyfill io script (fixes #882) | Removes polyfill.io script from an upstream test fixture |
| [898](https://github.com/mozilla/readability/issues/898) | issue | ?? | Empty issue '??' |
| [917](https://github.com/mozilla/readability/issues/917) | issue | asa | Spam 'asa' |
| [927](https://github.com/mozilla/readability/issues/927) | issue | Copyright Infringement | Spam |
| [929](https://github.com/mozilla/readability/issues/929) | issue | Xin | Spam |
| [937](https://github.com/mozilla/readability/issues/937) | issue | TypeScript type returned by `parse` is misleading | TypeScript typings |
| [941](https://github.com/mozilla/readability/issues/941) | issue | Request: publish new version of npm package | Npm release request |
| [956](https://github.com/mozilla/readability/issues/956) | issue | FEATURE: Add an option to avoid adding quotes in field values | Obsidian plugin YAML quoting, wrong repo |
| [966](https://github.com/mozilla/readability/issues/966) | issue | Missing type definition for `linkDensityModifier` | TypeScript typings |
| [969](https://github.com/mozilla/readability/issues/969) | issue | Configured font disrespected | Firefox reader font setting |
| [983](https://github.com/mozilla/readability/issues/983) | issue | Output doesn't match Firefox Reader View | Usage question about console script versus Firefox |
| [988](https://github.com/mozilla/readability/issues/988) | issue | Cannot read properties of null (reading 'tagName') when using happy... | happy-dom DOM implementation crash; we use own parser |
| [994](https://github.com/mozilla/readability/issues/994) | issue | is there any way to disable? | Question about disabling Firefox reader mode |
| [996](https://github.com/mozilla/readability/issues/996) | PR, closed | Update CODE_OF_CONDUCT.md | Contributor docs, licence or conduct text only |
| [1000](https://github.com/mozilla/readability/issues/1000) | issue | feature request: Add Rapid Serial Visual Presentation to Reader View | RSVP reader feature request |
| [1009](https://github.com/mozilla/readability/issues/1009) | PR, closed | Revise LICENSE.md to include full Apache License 2.0 | Contributor docs, licence or conduct text only |
| [1014](https://github.com/mozilla/readability/issues/1014) | issue | XML Name validation | Dev dependency suggestion |
| [1017](https://github.com/mozilla/readability/issues/1017) | PR, closed | Bump the npm_and_yarn group across 1 directory with 10 updates | Npm dependency bump |
| [1023](https://github.com/mozilla/readability/issues/1023) | PR, open | Bump brace-expansion from 1.1.11 to 1.1.18 in the npm_and_yarn grou... | Npm dependency bump |
| [1026](https://github.com/mozilla/readability/issues/1026) | issue | JSDOMParser: Element is missing a lang accessor | JSDOMParser lang accessor; our json output reports html lang (snippet 'fr') |
| [1046](https://github.com/mozilla/readability/issues/1046) | PR, open | Parse pages that require Trusted Types | Browser Trusted Types for innerHTML; no DOM injection here |
| [1047](https://github.com/mozilla/readability/issues/1047) | issue | Document a command-line way to capture dynamic pages for test cases? | Contributor tooling/docs question |
| [1052](https://github.com/mozilla/readability/issues/1052) | PR, open | Document how to capture JavaScript-rendered articles for Readabilit... | Contributor docs, licence or conduct text only |
