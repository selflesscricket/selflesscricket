import sanitizeHtml from "sanitize-html";

/**
 * Allow-list for article bodies. Editors are trusted, but HTML still passes through here on every
 * save so a compromised session or pasted content cannot inject scripts into public pages.
 */
const ARTICLE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "br", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s", "a", "ul", "ol", "li",
    "blockquote", "hr", "figure", "figcaption", "img", "code", "pre", "div",
  ],
  allowedAttributes: {
    a: ["href", "title", "rel", "target"],
    img: ["src", "alt", "width", "height", "title"],
    div: ["data-x-embed", "data-media", "data-video", "data-poster", "data-loop"],
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesByTag: { img: ["https"] },
  transformTags: {
    a: (tagName, attribs) => {
      const external = /^https?:\/\//.test(attribs.href ?? "");
      return {
        tagName,
        attribs: external ? { ...attribs, rel: "noopener noreferrer nofollow", target: "_blank" } : attribs,
      };
    },
  },
  exclusiveFilter: (frame) =>
    frame.tag === "div" &&
    ((!!frame.attribs["data-x-embed"] && !isXPostUrl(frame.attribs["data-x-embed"])) ||
      ("data-video" in frame.attribs && !isVideoUrl(frame.attribs["data-video"]))),
};

export function sanitizeArticleHtml(html: string): string {
  return sanitizeHtml(html, ARTICLE_OPTIONS);
}

export function isXPostUrl(value: string): boolean {
  return /^https:\/\/(x|twitter)\.com\/[A-Za-z0-9_]{1,15}\/status\/\d{5,25}\/?$/.test(value);
}

/** Videos play only from our Cloudinary account. */
export function isVideoUrl(value: string | undefined): boolean {
  return !!value && /^https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/video\/upload\/[^"'<>\s]+$/i.test(value);
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Plain text (e.g. an X post) → paragraphs, with bare URLs linked. */
export function textToHtml(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((para) => para.trim())
    .filter(Boolean)
    .map((para) => {
      const linked = escapeHtml(para)
        .replace(/https?:\/\/[^\s<]+/g, (url) => `<a href="${url}">${url}</a>`)
        .replace(/\n/g, "<br>");
      return `<p>${linked}</p>`;
    })
    .join("");
}

type LexicalNode = {
  type: string;
  text?: string;
  format?: number | string;
  tag?: string;
  url?: string;
  fields?: { url?: string };
  listType?: string;
  children?: LexicalNode[];
};

/** Converts the old Payload CMS Lexical JSON into HTML. Covers the node types Payload emits. */
export function lexicalToHtml(root: LexicalNode | null | undefined): string {
  if (!root) return "";
  const render = (node: LexicalNode): string => {
    const inner = (node.children ?? []).map(render).join("");
    switch (node.type) {
      case "root":
        return inner;
      case "paragraph":
        return inner.trim() ? `<p>${inner}</p>` : "";
      case "heading":
        return `<${node.tag === "h1" ? "h2" : (node.tag ?? "h2")}>${inner}</${node.tag === "h1" ? "h2" : (node.tag ?? "h2")}>`;
      case "quote":
        return `<blockquote><p>${inner}</p></blockquote>`;
      case "list":
        return node.listType === "number" ? `<ol>${inner}</ol>` : `<ul>${inner}</ul>`;
      case "listitem":
        return `<li>${inner}</li>`;
      case "link":
      case "autolink": {
        const href = node.fields?.url ?? node.url ?? "";
        return `<a href="${escapeHtml(href)}">${inner}</a>`;
      }
      case "linebreak":
        return "<br>";
      case "text": {
        let t = escapeHtml(node.text ?? "").replace(/\n/g, "<br>");
        const f = typeof node.format === "number" ? node.format : 0;
        if (f & 1) t = `<strong>${t}</strong>`;
        if (f & 2) t = `<em>${t}</em>`;
        if (f & 4) t = `<s>${t}</s>`;
        if (f & 8) t = `<u>${t}</u>`;
        return t;
      }
      default:
        return inner;
    }
  };
  return sanitizeArticleHtml(render(root));
}
