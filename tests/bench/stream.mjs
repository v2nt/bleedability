// Keeps one `bleedability --stream` process open and sends it pages. A small client to copy.
import { spawn } from "node:child_process";

export const open = (bin, args = []) => {
  const child = spawn(bin, ["--stream", ...args], { stdio: ["pipe", "pipe", "inherit"] });
  const waiting = [];
  let chunks = [];
  let held = 0;
  let need = 0;
  const take = () => {
    while (waiting.length && held >= need) {
      const all = chunks.length === 1 ? chunks[0] : Buffer.concat(chunks);
      const line = all.indexOf(10);
      const [word, size] = line < 0 ? [] : all.toString("latin1", 0, line).split(" ");
      const end = line + 1 + Number(size);
      chunks = [all];
      if (line < 0 || held < end) {
        need = line < 0 ? held + 1 : end;
        return;
      }
      chunks = [all.subarray(end)];
      held -= end;
      need = 1;
      const { resolve, reject } = waiting.shift();
      const text = all.toString("utf8", line + 1, end);
      if (word === "ok") resolve(text);
      else reject(new Error(text));
    }
  };
  child.stdout.on("data", (d) => {
    chunks.push(d);
    held += d.length;
    take();
  });
  const stop = (why) => {
    for (const w of waiting.splice(0)) w.reject(new Error(why));
  };
  child.on("error", (e) => stop(e.message));
  child.on("exit", (code) => stop(`bleedability ended with ${code}`));
  child.stdin.on("error", () => {});
  const ended = new Promise((done) => child.once("close", done));
  return {
    /** Resolves to the output for `html`, or rejects with the reason. */
    extract: (html, url = "-", charset = "") =>
      new Promise((resolve, reject) => {
        const body = Buffer.from(html);
        waiting.push({ resolve, reject });
        child.stdin.write(`${body.length} ${url} ${charset}\n`);
        child.stdin.write(body);
      }),
    // Resolves when the process has ended, so its file can be deleted.
    close: () => { child.stdin.end(); return ended; },
  };
};
