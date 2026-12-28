// The CLI's deliberate safety removal (clean.blood sanitize), applied to the reference tree only,
// so anything unsafe the CLI lets through still shows up as a difference.
const UNSAFE_TAGS = new Set(["script", "style", "noscript", "template", "link", "meta", "base", "animate", "animatemotion", "animatetransform", "set"]);
const URL_ATTRS = new Set(["href", "src", "poster", "action", "formaction", "xlink:href", "data", "cite", "background"]);
const safeUrl = (value, image) => {
  const url = value.replace(/[\u0000-\u0020]/g, "").toLowerCase();
  const scheme = url.match(/^([^/?#]*?):/)?.[1];
  if (scheme === undefined || ["http", "https", "mailto", "tel", "ftp"].includes(scheme)) return true;
  return image && url.startsWith("data:image/") && !url.startsWith("data:image/svg");
};
const safeAttr = (tag, name, value) => {
  const key = name.toLowerCase();
  if (/[\u0000-\u0020"'<>/=]/.test(name) || key.startsWith("on") || key === "srcdoc" || key === "ping") return false;
  if (key === "srcset" || key === "imagesrcset") {
    return [...value.matchAll(/[\s,]*(\S*[^\s,])(?:,+|[^,]*)/g)].every((m) => safeUrl(m[1], tag === "img"));
  }
  return !URL_ATTRS.has(key) || safeUrl(value, tag === "img" && key === "src");
};
export const sanitized = (root) => {
  for (const el of [...root.querySelectorAll("*")]) {
    if (UNSAFE_TAGS.has(el.localName.toLowerCase())) el.remove();
    else for (const a of [...el.attributes]) if (!safeAttr(el.localName, a.name, a.value)) el.removeAttributeNode(a);
  }
  return root.innerHTML;
};
