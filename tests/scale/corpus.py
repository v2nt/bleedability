"""Builds a page set from random ranges of Common Crawl WARC files. Standard library only.

  py -I tests/scale/corpus.py fetch   --out DIR --crawl CC-MAIN-2026-51 --seed N --ranges 300 --pages 10000
  py -I tests/scale/corpus.py restore --out DIR --manifest FILE
  py -I tests/scale/corpus.py scan    --out DIR

`fetch` reads one range from each of --ranges WARC files, lists the HTML responses in them, picks
--pages of them spread over size, language and charset, and writes pages/ and manifest.jsonl in a
seeded random order. `restore` downloads the pages of a manifest again and checks their hashes.
Both end with `scan`: Microsoft Defender checks the folder and removes what it flags. A page that is
gone gets `excluded` in the manifest and is never downloaded again. manifest.jsonl, which the runner
needs, appears only after the scan.
Both continue where they stopped. Pages are data: nothing here follows a link or runs a page.
"""
import argparse, collections, concurrent.futures, gzip, hashlib, json, os, random, re, subprocess, sys, threading, time, urllib.error, urllib.parse, urllib.request, zlib

HOST = "https://data.commoncrawl.org/"
AGENT = "Mozilla/5.0 (compatible; warc-range-reader/1.0)"
CLASSES = [("<5KB", 5_000), ("5-50KB", 50_000), ("50-500KB", 500_000), ("0.5-5MB", 5_000_000), (">5MB", 1 << 62)]
SHARE = {"<5KB": 0.10, "5-50KB": 0.30, "50-500KB": 0.45, "0.5-5MB": 0.14, ">5MB": 0.01}
PER_HOST = 3
used = 0
lock = threading.Lock()


def get(path, first=None, last=None, cap=0):
    """One polite request: waits longer after each error, gives up after six."""
    global used
    headers = {"User-Agent": AGENT}
    if first is not None:
        headers["Range"] = f"bytes={first}-{last}"
    for attempt in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(HOST + path, headers=headers), timeout=120) as r:
                if first is not None and r.status != 206:
                    raise OSError(f"status {r.status} for a range")
                data = r.read()
                total = r.headers.get("Content-Range", "/0").rsplit("/", 1)[1]
            with lock:
                used += len(data)
                if cap and used > cap:
                    sys.exit(f"stopped: more than {cap} bytes downloaded")
            return data, int(total)
        except (urllib.error.URLError, OSError) as e:
            wait = 5 * 2 ** attempt + random.random() * 3
            print(f"  {e}; waiting {wait:.0f}s", flush=True)
            time.sleep(wait)
    raise SystemExit(f"gave up on {path}")


def members(data):
    """(offset, length, bytes) of each whole gzip member that is a WARC record."""
    at = 0
    while True:
        at = data.find(b"\x1f\x8b\x08", at)
        if at < 0:
            return
        d, end, out = zlib.decompressobj(31), at, []
        try:
            while not d.eof and end < len(data):
                out.append(d.decompress(data[end:end + 65536]))
                end += 65536
        except zlib.error:
            at += 1
            continue
        if not d.eof:
            at += 1  # Cut off by the end of the range, or a chance match.
            if out and out[0].startswith(b"WARC/"):
                return
            continue
        end = min(end, len(data)) - len(d.unused_data)
        body = b"".join(out)
        if body.startswith(b"WARC/"):
            yield at, end - at, body
            at = end
        else:
            at += 1


def split_headers(block):
    head, _, rest = block.partition(b"\r\n\r\n")
    lines = head.decode("latin-1").split("\r\n")
    fields = {}
    for line in lines[1:]:
        k, _, v = line.partition(":")
        fields.setdefault(k.strip().lower(), v.strip())
    return lines[0], fields, rest


def response(record):
    """(WARC fields, HTTP fields, page bytes) of an HTML answer with status 200, else None."""
    _, warc, rest = split_headers(record)
    if warc.get("warc-type") != "response":
        return None
    block = rest[:int(warc.get("content-length", 0))]
    status, http, page = split_headers(block)
    parts = status.split(" ")
    if len(parts) < 2 or parts[1] != "200" or "content-encoding" in http or not page:
        return None
    kind = (warc.get("warc-identified-payload-type") or http.get("content-type", "")).lower()
    return (warc, http, page) if "html" in kind else None


META = re.compile(rb"<meta[^>]{0,200}charset\s*=\s*[\"']?\s*([A-Za-z0-9_:.\-]+)", re.I)
TOKEN = re.compile(r"charset\s*=\s*[\"']?\s*([A-Za-z0-9_:.\-]+)", re.I)


def describe(warc, http, page):
    url = warc["warc-target-uri"]
    host = (urllib.parse.urlsplit(url).hostname or "").lower()
    named = TOKEN.search(http.get("content-type", ""))
    meta = META.search(page[:4096])
    return {
        "url": url, "host": host, "tld": host.rsplit(".", 1)[-1], "bytes": len(page),
        "sha256": hashlib.sha256(page).hexdigest(), "payloadDigest": warc.get("warc-payload-digest"),
        "truncated": warc.get("warc-truncated"), "httpCharset": named.group(1).lower() if named else None,
        "metaCharset": meta.group(1).decode("ascii").lower() if meta else None,
        "contentType": http.get("content-type"), "lang": None,
    }


def size_class(n):
    return next(name for name, top in CLASSES if n < top)


def index_range(out, i, warc_path, seed, size, cap):
    raw, idx = os.path.join(out, "ranges", f"{i:05}.bin"), os.path.join(out, "ranges", f"{i:05}.jsonl")
    if os.path.exists(idx):
        return
    rng = random.Random(f"{seed}/range/{i}")
    # The length is unknown before the first answer; files hold about 1 GB.
    first = rng.randrange(0, 700_000_000)
    data, _ = get(warc_path, first, first + size - 1, cap)
    rows, last = [], None
    for at, length, record in members(data):
        if record.startswith(b"WARC/1.0\r\nWARC-Type: metadata") and last:
            m = re.search(rb"languages-cld2: (\{.*\})", record)
            if m and last["url"].encode() in record:
                try:
                    langs = json.loads(m.group(1)).get("languages") or [{}]
                    last["lang"] = langs[0].get("code")
                except ValueError:
                    pass
            continue
        found = response(record)
        if not found:
            last = last if not record.startswith(b"WARC/1.0\r\nWARC-Type: response") else None
            continue
        last = describe(*found) | {"warc": warc_path, "offset": first + at, "length": length, "range": i, "at": at}
        rows.append(last)
    with open(raw, "wb") as f:
        f.write(data)
    with open(idx + ".part", "w", encoding="utf-8") as f:
        f.writelines(json.dumps(r) + "\n" for r in rows)
    os.replace(idx + ".part", idx)
    print(f"range {i}: {len(rows)} pages, {used / 1e6:.0f} MB so far", flush=True)


def charset_of(row):
    c = row["httpCharset"] or row["metaCharset"] or "none"
    return "utf-8" if c in ("utf-8", "utf8") else c


def choose(rows, pages, seed):
    """Seeded weighted choice per size class; rarer language and charset pairs weigh more."""
    rng = random.Random(f"{seed}/choose")
    rows.sort(key=lambda r: (r["warc"], r["offset"]))
    seen, unique = set(), []
    for r in rows:
        if r["sha256"] not in seen:
            seen.add(r["sha256"])
            unique.append(r)
    by_class = collections.defaultdict(list)
    for r in unique:
        by_class[size_class(r["bytes"])].append(r)
    hosts, picked, spare = collections.Counter(), [], []
    def take(name, want):
        got = 0
        for r in ranked[name]:
            if got >= want:
                break
            if r.get("picked") or hosts[r["host"]] >= PER_HOST:
                continue
            hosts[r["host"]] += 1
            r["picked"] = True
            picked.append(r)
            got += 1
        return got
    ranked = {}
    for name, _ in reversed(CLASSES):
        group = by_class[name]
        n = collections.Counter((r["lang"], charset_of(r)) for r in group)
        # Weight 1/sqrt(size of the pair): English UTF-8 stays the largest group, not the only one.
        ranked[name] = sorted(group, key=lambda r: rng.random() ** (n[(r["lang"], charset_of(r))] ** 0.5), reverse=True)
        want = round(pages * SHARE[name])
        missing = want - take(name, want)
        if missing > 0:
            print(f"{name}: {missing} fewer than wanted")
    take("50-500KB", pages - len(picked))
    take("5-50KB", pages - len(picked))
    rng.shuffle(picked)
    return picked


def page_path(i):
    return f"pages/{i // 1000:04}/{i:07}.html"


def fetch(a):
    refuse_finished(a.out)
    if os.path.isdir(a.out) and os.listdir(a.out) and not os.path.exists(os.path.join(a.out, "corpus.json")):
        sys.exit(f"{a.out} exists, is not empty and was not made by this script")
    os.makedirs(os.path.join(a.out, "ranges"), exist_ok=True)
    settings = {k: getattr(a, k) for k in ("crawl", "seed", "ranges", "range_bytes", "pages")}
    with open(os.path.join(a.out, "corpus.json"), "w") as f:
        json.dump(settings, f, indent=1)
    listing = os.path.join(a.out, "warc.paths")
    if not os.path.exists(listing):
        data, _ = get(f"crawl-data/{a.crawl}/warc.paths.gz")
        with open(listing, "wb") as f:
            f.write(gzip.decompress(data))
    with open(listing) as f:
        paths = random.Random(f"{a.seed}/warc").sample(f.read().split(), a.ranges)
    with concurrent.futures.ThreadPoolExecutor(a.parallel) as pool:
        for job in [pool.submit(index_range, a.out, i, p, a.seed, a.range_bytes, a.max_bytes) for i, p in enumerate(paths)]:
            job.result()
    rows = []
    for i in range(a.ranges):
        with open(os.path.join(a.out, "ranges", f"{i:05}.jsonl"), encoding="utf-8") as f:
            rows += [json.loads(line) for line in f]
    print(f"{len(rows)} HTML pages in the ranges:", dict(collections.Counter(size_class(r["bytes"]) for r in rows)))
    picked = choose(rows, a.pages, a.seed)
    for i, r in enumerate(picked):
        r |= {"id": f"{i:07}", "file": page_path(i), "sizeClass": size_class(r["bytes"])}
        r.pop("picked")
    by_range = collections.defaultdict(list)
    for r in picked:
        by_range[r["range"]].append(r)
    for i, group in by_range.items():
        try:
            with open(os.path.join(a.out, "ranges", f"{i:05}.bin"), "rb") as f:
                data = f.read()
        except OSError as e:
            print(f"range {i} cannot be read ({e.strerror}), its {len(group)} pages are left out")
            continue
        for r in group:
            write_page(a.out, r, data[r["at"]:r["at"] + r["length"]])
    write_manifest(a.out, "manifest.part", [{k: v for k, v in r.items() if k not in ("range", "at")} for r in picked])
    print(f"{len(picked)} pages written")
    summary(picked)
    scan(a)


def refuse_finished(out):
    for name in ("manifest.jsonl", "manifest.part"):
        if os.path.exists(os.path.join(out, name)):
            sys.exit(f"{out} has its pages already; use `scan` to check them again")


def write_manifest(out, name, rows):
    path = os.path.join(out, name)
    with open(path + ".new", "w", encoding="utf-8", newline="\n") as f:
        f.writelines(json.dumps(r, ensure_ascii=False) + "\n" for r in rows)
    os.replace(path + ".new", path)


def flagged(out):
    """The files under `out` in Defender's record, with the name of the threat."""
    ask = ("$n = @{}; Get-MpThreat | ForEach-Object { $n[[string]$_.ThreatID] = $_.ThreatName }; Get-MpThreatDetection | "
           "ForEach-Object { foreach ($r in $_.Resources) { $n[[string]$_.ThreatID] + [char]9 + $r } }")
    answer = subprocess.run(["powershell", "-NoProfile", "-Command", "[Console]::OutputEncoding = [Text.Encoding]::UTF8; " + ask],
                            capture_output=True, encoding="utf-8", check=True).stdout
    found, root = {}, os.path.normcase(os.path.abspath(out)) + os.sep
    for line in answer.splitlines():
        name, _, resource = line.partition("\t")
        path = os.path.normcase(resource.partition(":_")[2].partition("->")[0])
        if path.startswith(root):
            found[path[len(root):].replace(os.sep, "/")] = name or "unnamed threat"
    return found


def forget(out, ids):
    """Deletes the copies and result lines of these pages in the runs kept under `out`."""
    runs = os.path.join(out, "runs")
    for run in os.listdir(runs) if os.path.isdir(runs) else []:
        for i in ids:
            for end in (".html", ".json"):
                copy = os.path.join(runs, run, "failures", i + end)
                if os.path.exists(copy):
                    os.remove(copy)
        results = os.path.join(runs, run, "results.jsonl")
        if os.path.exists(results):
            with open(results, encoding="utf-8") as f, open(results + ".new", "w", encoding="utf-8", newline="\n") as new:
                new.writelines(line for line in f if json.loads(line)["id"] not in ids)
            os.replace(results + ".new", results)


def scan(a):
    """Lets Defender remove what it flags, then deletes every trace of those pages and marks them.

    Defender leaves some flagged pages in place, so its record decides, not only what is missing.
    It does not look into the compressed ranges: a range that held a flagged page goes as a whole."""
    threats = {}
    done, part = (os.path.join(a.out, n) for n in ("manifest.jsonl", "manifest.part"))
    with open(done if os.path.exists(done) else part, encoding="utf-8") as f:
        rows = [json.loads(line) for line in f]
    if sys.platform == "win32":
        exe = os.path.join(os.environ["ProgramFiles"], "Windows Defender", "MpCmdRun.exe")
        code = subprocess.run([exe, "-Scan", "-ScanType", "3", "-File", os.path.abspath(a.out)]).returncode
        if code:
            sys.exit(f"Defender ended with {code}: a threat is left or the scan failed. Do not use the pages; look at Windows Security, then run `scan` again.")
        threats = flagged(a.out)
    else:
        print("no virus scan on this system: scan the folder yourself before using it")
    for r in rows:
        path = os.path.join(a.out, r["file"])
        threat = threats.get(os.path.normcase(r["file"]).replace(os.sep, "/"))
        if threat or not os.path.exists(path):
            r["excluded"] = threat or r.get("excluded") or "missing"
        if r.get("excluded") and os.path.exists(path):
            os.remove(path)
    gone = {r["warc"] for r in rows if r.get("excluded")}
    ranges = os.path.join(a.out, "ranges")
    for name in sorted(os.listdir(ranges)) if os.path.isdir(ranges) else []:
        if name.endswith(".jsonl"):
            with open(os.path.join(ranges, name), encoding="utf-8") as f:
                first = f.readline()
            raw = os.path.join(ranges, name[:-6] + ".bin")
            if first and json.loads(first)["warc"] in gone and os.path.exists(raw):
                os.remove(raw)
                print(f"deleted ranges/{name[:-6]}.bin")
    forget(a.out, {r["id"] for r in rows if r.get("excluded")})
    write_manifest(a.out, "manifest.jsonl", rows)
    if os.path.exists(part):
        os.remove(part)
    print(f"{sum(1 for r in rows if r.get('excluded'))} of {len(rows)} pages excluded")


def write_page(out, row, member):
    page = response(zlib.decompress(member, 31))[2]
    if hashlib.sha256(page).hexdigest() != row["sha256"]:
        raise SystemExit(f"hash differs: {row['url']}")
    path = os.path.join(out, row["file"])
    os.makedirs(os.path.dirname(path), exist_ok=True)
    try:
        with open(path, "wb") as f:
            f.write(page)
    except OSError as e:
        if getattr(e, "winerror", None) != 225:  # ERROR_VIRUS_INFECTED: the page stays missing.
            raise


def restore(a):
    refuse_finished(a.out)
    os.makedirs(a.out, exist_ok=True)
    # Pages that were downloaded once: one that is missing now was removed by the virus scanner.
    log = os.path.join(a.out, "fetched.txt")
    if os.path.exists(log):
        with open(log) as f:
            had = set(f.read().split())
    else:
        had = set()
    with open(a.manifest, encoding="utf-8") as f:
        rows = [json.loads(line) for line in f]
    def one(r):
        if not r.get("excluded") and r["id"] not in had:
            write_page(a.out, r, get(r["warc"], r["offset"], r["offset"] + r["length"] - 1, a.max_bytes)[0])
            with lock, open(log, "a") as f:
                f.write(r["id"] + "\n")
    with concurrent.futures.ThreadPoolExecutor(a.parallel) as pool:
        for job in [pool.submit(one, r) for r in rows]:
            job.result()
    write_manifest(a.out, "manifest.part", rows)
    scan(a)


def summary(rows):
    for name, key in [("size", lambda r: r["sizeClass"]), ("language", lambda r: r["lang"]), ("tld", lambda r: r["tld"]),
                      ("charset", charset_of), ("truncated", lambda r: f"{r['sizeClass']} {r['truncated']}")]:
        c = collections.Counter(map(key, rows))
        print(f"{name} ({len(c)}):", ", ".join(f"{k} {v}" for k, v in c.most_common(25)))


p = argparse.ArgumentParser()
sub = p.add_subparsers(dest="cmd", required=True)
for name in ("fetch", "restore", "scan"):
    s = sub.add_parser(name)
    s.add_argument("--out", required=True)
    if name == "scan":
        continue
    s.add_argument("--parallel", type=int, default=2)
    s.add_argument("--max-bytes", type=int, default=2_900_000_000)
    if name == "fetch":
        s.add_argument("--crawl", required=True)
        s.add_argument("--seed", type=int, default=1)
        s.add_argument("--ranges", type=int, default=300)
        s.add_argument("--range-bytes", type=int, default=5_000_000)
        s.add_argument("--pages", type=int, default=10_000)
    else:
        s.add_argument("--manifest", required=True)
args = p.parse_args()
{"fetch": fetch, "restore": restore, "scan": scan}[args.cmd](args)
