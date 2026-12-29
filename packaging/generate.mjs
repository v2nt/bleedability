#!/usr/bin/env node
// Writes the Homebrew formula and the Scoop manifest for one release.
// Usage: node packaging/generate.mjs --sums SHA256SUMS.txt --out DIR
// Version and checksums come only from SHA256SUMS.txt; a missing or doubtful line is an error.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const HOSTS = { 'linux-x86_64': 'tar.gz', 'linux-arm64': 'tar.gz', 'macos-arm64': 'tar.gz', 'windows-x86_64': 'zip' };
const REPO = 'https://github.com/v2nt/bleedability';
const ABOUT = 'Extract the readable article from HTML as Markdown, HTML, text or JSON';

function read(text) {
  const found = {};
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^([0-9a-f]{64}) [ *]bleedability-v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.]+)?)-((?:linux|macos|windows)-(?:x86_64|arm64))\.(tar\.gz|zip)$/);
    if (!match) continue;
    const [, sha256, version, host, ext] = match;
    if (HOSTS[host] !== ext) throw new Error(`unexpected archive: ${line}`);
    if (found[host]) throw new Error(`two archives for ${host}`);
    found[host] = { sha256, version, url: `${REPO}/releases/download/v${version}/bleedability-v${version}-${host}.${ext}` };
  }
  const missing = Object.keys(HOSTS).filter((host) => !found[host]);
  if (missing.length) throw new Error(`no archive for ${missing.join(', ')}`);
  const versions = new Set(Object.values(found).map((entry) => entry.version));
  if (versions.size !== 1) throw new Error(`several versions: ${[...versions].join(', ')}`);
  return { version: [...versions][0], found };
}

function formula({ found }) {
  const source = (host, indent) => `${indent}url "${found[host].url}"\n${indent}sha256 "${found[host].sha256}"`;
  return `class Bleedability < Formula
  desc "${ABOUT}"
  homepage "${REPO}"
  license "MIT"

  on_macos do
    depends_on arch: :arm64
    on_arm do
${source('macos-arm64', '      ')}
    end
  end

  on_linux do
    on_arm do
${source('linux-arm64', '      ')}
    end
    on_intel do
${source('linux-x86_64', '      ')}
    end
  end

  def install
    bin.install "bleedability"
    prefix.install "THIRD-PARTY-NOTICES.md"
  end

  test do
    page = "<title>Rivers</title><article><p>#{"Rivers carry water to the sea. " * 20}</p></article>"
    assert_match "Rivers carry water", pipe_output(bin/"bleedability", page, 0)
    assert_match version.to_s, shell_output("#{bin}/bleedability --version")
  end
end
`;
}

function manifest({ version, found }) {
  const name = `bleedability-v${version}-windows-x86_64`;
  return `${JSON.stringify({
    version,
    description: ABOUT,
    homepage: REPO,
    license: 'MIT',
    architecture: { '64bit': { url: found['windows-x86_64'].url, hash: found['windows-x86_64'].sha256, extract_dir: name } },
    bin: 'bleedability.exe',
    checkver: 'github',
    autoupdate: {
      architecture: { '64bit': { url: `${REPO}/releases/download/v$version/bleedability-v$version-windows-x86_64.zip`, extract_dir: 'bleedability-v$version-windows-x86_64' } },
      hash: { url: '$baseurl/SHA256SUMS.txt' },
    },
  }, null, 4)}\n`;
}

const { values } = parseArgs({ options: { sums: { type: 'string' }, out: { type: 'string' } } });
if (!values.sums || !values.out) {
  console.error('usage: generate.mjs --sums SHA256SUMS.txt --out DIR');
  process.exit(2);
}
try {
  const release = read(readFileSync(values.sums, 'utf8'));
  mkdirSync(values.out, { recursive: true });
  writeFileSync(join(values.out, 'bleedability.rb'), formula(release));
  writeFileSync(join(values.out, 'bleedability.json'), manifest(release));
  console.log(`wrote bleedability.rb and bleedability.json for ${release.version}`);
} catch (error) {
  console.error(`generate.mjs: ${error.message}`);
  process.exit(1);
}
