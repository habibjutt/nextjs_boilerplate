import DOMPurify from "isomorphic-dompurify";

// One allow-list for everything the Tiptap editor can emit; used when saving AND when rendering a post.
const ALLOWED_TAGS = [
  "p", "br", "hr", "b", "i", "em", "strong", "u", "s", "a", "ul", "ol", "li",
  "h1", "h2", "h3", "h4", "h5", "h6", "img", "blockquote", "code", "pre",
  "table", "thead", "tbody", "tr", "th", "td", "colgroup", "col",
];
const ALLOWED_ATTR = ["href", "src", "alt", "class", "target", "rel", "style", "colspan", "rowspan", "colwidth"];

let hooked = false;
function ensureHooks() {
  if (hooked) return;
  hooked = true;
  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    // Only text alignment survives from inline styles (editor's TextAlign extension)
    const style = node.getAttribute?.("style");
    if (style !== null && style !== undefined) {
      const align = style.match(/text-align:\s*(left|right|center|justify)/i)?.[1];
      if (align) node.setAttribute("style", `text-align: ${align.toLowerCase()}`);
      else node.removeAttribute("style");
    }
    // Links that open a new tab must not get window.opener
    if (node.tagName === "A" && node.getAttribute("target")) {
      node.setAttribute("target", "_blank");
      node.setAttribute("rel", "noopener noreferrer");
    }
  });
}

export function sanitizeBlogHtml(html: string): string {
  ensureHooks();
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto):|[^a-z]|[a-z+.-]+(?:[^a-z+.-:]|$))/i,
  });
}
