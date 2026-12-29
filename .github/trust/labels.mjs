// Run only from main in the base repository. Never load files from the PR.
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const roles = ["role:owner", "role:contributor"];
const trust = ["vouch:trusted", "vouch:unvouched"];
const valid = id => Number.isSafeInteger(id) && id > 0;

export function changes(item, owner, vouched) {
  if (!valid(owner) || !Array.isArray(vouched) || !vouched.every(valid))
    throw Error("Expected positive GitHub account IDs");
  const id = item.user?.id;
  const labels = item.labels.map(label => label.name);
  const desired = [id === owner ? roles[0] : roles[1],
    id === owner || vouched.includes(id) ? trust[0] : trust[1]];
  return {
    remove: [...roles, ...trust].filter(name => labels.includes(name) && !desired.includes(name)),
    add: desired.filter(name => !labels.includes(name)),
  };
}

function sync() {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH));
  const vouched = JSON.parse(readFileSync(new URL("./vouched.json", import.meta.url)));
  const repo = process.env.GITHUB_REPOSITORY;
  if (repo !== "v2nt/bleedability" || event.repository.full_name !== repo)
    throw Error("Unexpected repository");
  const api = (path, ...args) => execFileSync("gh", ["api", `repos/${repo}/issues${path}`, ...args],
    { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
  const number = event.issue?.number ?? event.pull_request?.number;
  // Issues endpoints also cover PRs. Fetch current labels instead of trusting stale events.
  for (let page = 1; ; page++) {
    const items = number ? [JSON.parse(api("/" + number))]
      : JSON.parse(api(`?state=open&per_page=100&sort=created&direction=asc&page=${page}`));
    for (const item of items) {
      const { remove, add } = changes(item, event.repository.owner.id, vouched);
      const path = `/${item.number}/labels`;
      for (const name of remove) api(path + "/" + encodeURIComponent(name), "-X", "DELETE");
      if (add.length) api(path, "-X", "POST", ...add.flatMap(name => ["-f", "labels[]=" + name]));
    }
    if (number || items.length < 100) break;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) sync();
