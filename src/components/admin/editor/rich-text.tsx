"use client";

import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { EditorContent, mergeAttributes, Node, NodeViewWrapper, ReactNodeViewRenderer, useEditor, type Editor, type NodeViewProps } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Clapperboard, Heading2, Heading3, ImagePlus, Italic, Link2, List, ListOrdered, Loader2, Minus, Quote, Redo2, Undo2 } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { VideoPlayer } from "@/components/articles/video-player";
import { alertDialog, promptDialog } from "@/components/ui/confirm";
import { MediaPicker } from "@/components/admin/media/media-picker";
import { useVideoUpload } from "@/components/admin/media/use-upload";
import type { MediaItem } from "@/features/media/service";
import { tweetEmbedAction } from "@/features/x-import/actions";
import { cn } from "@/lib/utils";

const X_URL = /^https:\/\/(x|twitter)\.com\/[A-Za-z0-9_]{1,15}\/status\/\d{5,25}\/?$/;

/** Block node stored as <div data-x-embed="url">; the public page turns it into an official X embed. */
const XEmbed = Node.create({
  name: "xEmbed",
  group: "block",
  atom: true,
  addAttributes() {
    return {
      url: { default: null, parseHTML: (el) => el.getAttribute("data-x-embed") },
      media: { default: null, parseHTML: (el) => el.getAttribute("data-media") },
    };
  },
  parseHTML() {
    return [{ tag: "div[data-x-embed]" }];
  },
  renderHTML({ HTMLAttributes }) {
    const url = String(HTMLAttributes.url ?? "");
    return ["div", mergeAttributes({ "data-x-embed": url }, HTMLAttributes.media ? { "data-media": "hidden" } : {}), `Embedded X post: ${url}`];
  },
});

/** Block node stored as <div data-video="mp4" data-poster="jpg">; the public page renders the site's video player. */
const Video = Node.create({
  name: "video",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      src: { default: null, parseHTML: (el) => el.getAttribute("data-video") },
      poster: { default: null, parseHTML: (el) => el.getAttribute("data-poster") },
      loop: { default: null, parseHTML: (el) => el.getAttribute("data-loop") },
    };
  },
  parseHTML() {
    return [{ tag: "div[data-video]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ "data-video": HTMLAttributes.src, "data-poster": HTMLAttributes.poster ?? "" }, HTMLAttributes.loop ? { "data-loop": "1" } : {})];
  },
  addNodeView() {
    // Presses inside the player belong to its buttons, not to the editor (which would select or start dragging the block).
    return ReactNodeViewRenderer(VideoNodeView, { stopEvent: ({ event }) => !(event.type.startsWith("drag") || event.type === "drop") });
  },
});

/** Same player as the public page, so editors get the same controls (±10 s, seek, mute, full screen). */
function VideoNodeView({ node }: NodeViewProps) {
  const src = String(node.attrs.src ?? "");
  const poster = node.attrs.poster ? String(node.attrs.poster) : undefined;
  return (
    <NodeViewWrapper contentEditable={false} className="max-w-full">
      {node.attrs.loop ? (
        <video src={src} poster={poster} autoPlay muted loop playsInline preload="metadata" className="my-4 block max-h-[420px] w-full rounded-xl bg-black" />
      ) : (
        <VideoPlayer src={src} poster={poster} />
      )}
    </NodeViewWrapper>
  );
}

export function RichText({ initialHtml, onChange, onCover }: { initialHtml: string; onChange: (html: string, json: unknown) => void; onCover?: (m: MediaItem) => boolean }) {
  const [picker, setPicker] = useState(false);
  const [embedding, setEmbedding] = useState(false);
  const [embedError, setEmbedError] = useState<string | null>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const video = useVideoUpload();
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true, defaultProtocol: "https" },
      }),
      Image.configure({ HTMLAttributes: { loading: "lazy" } }),
      Placeholder.configure({ placeholder: "Write the story…" }),
      XEmbed,
      Video,
    ],
    content: initialHtml,
    editorProps: { attributes: { class: "tiptap prose-article px-4 py-4 sm:px-6", "aria-label": "Article body" } },
    onUpdate: ({ editor: e }) => onChange(e.getHTML(), e.getJSON()),
  });

  if (!editor) return <div className="min-h-[360px] rounded-xl border border-border bg-card" />;

  const onVideo = async (file: File | undefined) => {
    if (!file) return;
    const res = await video.upload(file);
    if (videoInput.current) videoInput.current.value = "";
    if (res) editor.chain().focus().insertContent({ type: "video", attrs: res }).run();
  };
  const embedX = async () => {
    const url = (await promptDialog({ title: "Embed an X post", message: "Paste the link to the post.", placeholder: "https://x.com/user/status/…", confirmLabel: "Embed" }))?.trim().split("?")[0];
    if (!url) return;
    if (!X_URL.test(url.replace("://www.", "://").replace("://mobile.", "://"))) return alertDialog({ title: "That doesn't look like an X post link", message: "Copy the link from the post's Share menu and try again." });
    setEmbedError(null);
    setEmbedding(true);
    const res = await tweetEmbedAction(url).catch(() => null);
    setEmbedding(false);
    if (!res?.ok) {
      // Still embed the post; only its media could not be copied.
      editor.chain().focus().insertContent({ type: "xEmbed", attrs: { url } }).run();
      setEmbedError(`Embedded the post, but its photo/video could not be added${res ? `: ${res.error}` : "."}`);
      return;
    }
    // The photo becomes the cover when the story has none; otherwise it goes in the story (never both).
    const usedAsCover = res.hero ? (onCover?.(res.hero) ?? false) : false;
    const html = (usedAsCover ? "" : res.heroHtml) + res.html;
    editor.chain().focus().insertContent({ type: "xEmbed", attrs: { url: res.url, media: res.hideMedia ? "hidden" : null } }).insertContent(html).run();
  };
  const busy = video.progress !== null || embedding;
  const error = video.error ?? embedError;

  return (
    <div className="rounded-xl border border-border bg-card focus-within:border-brand">
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
      <div className="flex flex-wrap items-center gap-2 border-t border-border p-2.5">
        <span className="mr-1 text-xs font-bold tracking-wide text-subtle uppercase">Add</span>
        <InsertButton icon={<ImagePlus />} label="Image" onClick={() => setPicker(true)} disabled={busy} />
        <InsertButton icon={<Clapperboard />} label={video.progress !== null ? `Uploading ${video.progress}%` : "Video"} onClick={() => videoInput.current?.click()} disabled={busy} loading={video.progress !== null} />
        <InsertButton icon={<XLogo />} label={embedding ? "Adding post…" : "X post"} onClick={embedX} disabled={busy} loading={embedding} />
        <input ref={videoInput} type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm,.m4v" className="hidden" onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // so the same video can be picked again
          void onVideo(file);
        }} />
        {video.progress !== null && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface" aria-hidden>
            <div className="h-full bg-brand transition-all" style={{ width: `${video.progress}%` }} />
          </div>
        )}
        {error && (
          <p role="alert" className="w-full text-xs font-semibold text-danger">
            {error}{" "}
            <button type="button" className="cursor-pointer underline" onClick={() => (video.setError(null), setEmbedError(null))}>Dismiss</button>
          </p>
        )}
      </div>
      <MediaPicker
        open={picker}
        onClose={() => setPicker(false)}
        onSelect={(m) => editor.chain().focus().setImage({ src: m.url, alt: m.alt ?? "" }).run()}
      />
    </div>
  );
}

function InsertButton({ icon, label, onClick, disabled, loading }: { icon: ReactNode; label: string; onClick: () => void; disabled?: boolean; loading?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-surface px-3.5 text-sm font-semibold transition hover:bg-brand-soft hover:text-brand-text disabled:cursor-not-allowed disabled:opacity-60 [&_svg]:h-4 [&_svg]:w-4"
    >
      {loading ? <Loader2 className="animate-spin" /> : icon} {label}
    </button>
  );
}

const XLogo = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78L17.75 3Zm-1.08 16.2h1.7L7.4 4.73H5.58L16.67 19.2Z" /></svg>
);

function Toolbar({ editor }: { editor: Editor }) {
  const setLink = async () => {
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = await promptDialog({ title: prev ? "Edit link" : "Add a link", message: "Leave it empty to remove the link.", defaultValue: prev ?? "https://", confirmLabel: "Save link" });
    if (url === null) return;
    if (!url || url === "https://") editor.chain().focus().extendMarkRange("link").unsetLink().run();
    else if (/^https?:\/\//.test(url)) editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
    else void alertDialog({ title: "Links must start with https://" });
  };

  return (
    <div className="sticky top-14 z-10 flex flex-wrap items-center gap-0.5 border-b border-border bg-card/95 p-1.5 backdrop-blur lg:top-0" role="toolbar" aria-label="Formatting">
      <Tool label="Heading" active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 /></Tool>
      <Tool label="Subheading" active={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}><Heading3 /></Tool>
      <Sep />
      <Tool label="Bold" active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()}><Bold /></Tool>
      <Tool label="Italic" active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic /></Tool>
      <Tool label="Link" active={editor.isActive("link")} onClick={setLink}><Link2 /></Tool>
      <Sep />
      <Tool label="Bullet list" active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()}><List /></Tool>
      <Tool label="Numbered list" active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered /></Tool>
      <Tool label="Quote" active={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()}><Quote /></Tool>
      <Tool label="Divider" onClick={() => editor.chain().focus().setHorizontalRule().run()}><Minus /></Tool>
      <span className="ml-auto flex">
        <Tool label="Undo" onClick={() => editor.chain().focus().undo().run()}><Undo2 /></Tool>
        <Tool label="Redo" onClick={() => editor.chain().focus().redo().run()}><Redo2 /></Tool>
      </span>
    </div>
  );
}

function Tool({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={cn("inline-flex h-9 w-9 items-center justify-center rounded [&_svg]:h-4 [&_svg]:w-4", active ? "bg-brand-soft text-brand-text" : "text-muted hover:bg-surface hover:text-fg")}
    >
      {children}
    </button>
  );
}

const Sep = () => <span className="mx-1 h-5 w-px bg-border" aria-hidden />;
