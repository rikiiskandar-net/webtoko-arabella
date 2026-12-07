"use client";

import { useState, useEffect, useRef } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import ImageExtension from "@tiptap/extension-image";
import LinkExtension from "@tiptap/extension-link";
import Underline from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Code,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Minus,
  ImagePlus,
  Link2,
  Highlighter,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Undo2,
  Redo2,
  RemoveFormatting,
  FolderOpen,
} from "lucide-react";
import styles from "./BlogAdmin.module.css";

async function uploadImageFile(file) {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body: formData });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Gagal upload gambar");
  return data.url;
}

export default function TiptapEditor({ value, onChange, onOpenMediaLibrary }) {
  const fileInputRef = useRef(null);
  const [slashOpen, setSlashOpen] = useState(false);
  const [uploadingInline, setUploadingInline] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Underline,
      Highlight,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      LinkExtension.configure({ openOnClick: false }),
      ImageExtension.configure({ inline: false, allowBase64: false }),
      Placeholder.configure({
        placeholder: "Mulai menulis artikel... Ketik '/' untuk perintah cepat, atau paste/drop gambar.",
      }),
    ],
    content: value || "",
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      onChange(html);

      const { from } = ed.state.selection;
      const textBefore = ed.state.doc.textBetween(Math.max(0, from - 1), from, "\n");
      setSlashOpen(textBefore === "/");
    },
    editorProps: {
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files || []).filter((f) =>
          f.type.startsWith("image/")
        );
        if (files.length > 0) {
          event.preventDefault();
          handleInsertFiles(files);
          return true;
        }
        return false;
      },
      handleDrop: (_view, event) => {
        const files = Array.from(event.dataTransfer?.files || []).filter((f) =>
          f.type.startsWith("image/")
        );
        if (files.length > 0) {
          event.preventDefault();
          handleInsertFiles(files);
          return true;
        }
        return false;
      },
    },
  });

  useEffect(() => {
    if (editor && value !== undefined && editor.getHTML() !== value) {
      editor.commands.setContent(value || "", false);
    }
  }, [editor, value]);

  const handleInsertFiles = async (files) => {
    if (!editor || files.length === 0) return;
    setUploadingInline(true);
    try {
      for (const file of files) {
        const url = await uploadImageFile(file);
        editor.chain().focus().setImage({ src: url, alt: file.name }).run();
      }
    } catch (err) {
      alert(err.message);
    } finally {
      setUploadingInline(false);
    }
  };

  const runSlashCommand = (action) => {
    if (!editor) return;
    const { from } = editor.state.selection;
    editor.chain().focus().deleteRange({ from: Math.max(0, from - 1), to: from }).run();
    setSlashOpen(false);
    action();
  };

  const handleAddLink = () => {
    if (!editor) return;
    const url = prompt("Masukkan URL link (https://...):");
    if (url) {
      editor.chain().focus().setLink({ href: url }).run();
    }
  };

  if (!editor) return null;

  return (
    <div className={styles.tiptapContainer}>
      <div className={styles.tiptapToolbar}>
        <button type="button" className={styles.toolBtn} onClick={() => editor.chain().focus().undo().run()} title="Undo">
          <Undo2 size={16} strokeWidth={1.75} />
        </button>
        <button type="button" className={styles.toolBtn} onClick={() => editor.chain().focus().redo().run()} title="Redo">
          <Redo2 size={16} strokeWidth={1.75} />
        </button>
        <span className={styles.toolDivider} />

        <button type="button" className={`${styles.toolBtn} ${editor.isActive("heading", { level: 1 }) ? styles.activeTool : ""}`} onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} title="Heading 1">
          <Heading1 size={16} strokeWidth={1.75} />
        </button>
        <button type="button" className={`${styles.toolBtn} ${editor.isActive("heading", { level: 2 }) ? styles.activeTool : ""}`} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} title="Heading 2">
          <Heading2 size={16} strokeWidth={1.75} />
        </button>
        <button type="button" className={`${styles.toolBtn} ${editor.isActive("heading", { level: 3 }) ? styles.activeTool : ""}`} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} title="Heading 3">
          <Heading3 size={16} strokeWidth={1.75} />
        </button>
        <span className={styles.toolDivider} />

        <button type="button" className={`${styles.toolBtn} ${editor.isActive("bold") ? styles.activeTool : ""}`} onClick={() => editor.chain().focus().toggleBold().run()} title="Bold">
          <Bold size={16} strokeWidth={1.75} />
        </button>
        <button type="button" className={`${styles.toolBtn} ${editor.isActive("italic") ? styles.activeTool : ""}`} onClick={() => editor.chain().focus().toggleItalic().run()} title="Italic">
          <Italic size={16} strokeWidth={1.75} />
        </button>
        <button type="button" className={`${styles.toolBtn} ${editor.isActive("underline") ? styles.activeTool : ""}`} onClick={() => editor.chain().focus().toggleUnderline().run()} title="Underline">
          <UnderlineIcon size={16} strokeWidth={1.75} />
        </button>
        <button type="button" className={`${styles.toolBtn} ${editor.isActive("strike") ? styles.activeTool : ""}`} onClick={() => editor.chain().focus().toggleStrike().run()} title="Strikethrough">
          <Strikethrough size={16} strokeWidth={1.75} />
        </button>
        <button type="button" className={`${styles.toolBtn} ${editor.isActive("highlight") ? styles.activeTool : ""}`} onClick={() => editor.chain().focus().toggleHighlight().run()} title="Highlight">
          <Highlighter size={16} strokeWidth={1.75} />
        </button>
        <button type="button" className={`${styles.toolBtn} ${editor.isActive("code") ? styles.activeTool : ""}`} onClick={() => editor.chain().focus().toggleCode().run()} title="Inline Code">
          <Code size={16} strokeWidth={1.75} />
        </button>
        <span className={styles.toolDivider} />

        <button type="button" className={`${styles.toolBtn} ${editor.isActive("bulletList") ? styles.activeTool : ""}`} onClick={() => editor.chain().focus().toggleBulletList().run()} title="Bullet List">
          <List size={16} strokeWidth={1.75} />
        </button>
        <button type="button" className={`${styles.toolBtn} ${editor.isActive("orderedList") ? styles.activeTool : ""}`} onClick={() => editor.chain().focus().toggleOrderedList().run()} title="Numbered List">
          <ListOrdered size={16} strokeWidth={1.75} />
        </button>
        <button type="button" className={`${styles.toolBtn} ${editor.isActive("blockquote") ? styles.activeTool : ""}`} onClick={() => editor.chain().focus().toggleBlockquote().run()} title="Blockquote">
          <Quote size={16} strokeWidth={1.75} />
        </button>
        <button type="button" className={styles.toolBtn} onClick={() => editor.chain().focus().setHorizontalRule().run()} title="Divider">
          <Minus size={16} strokeWidth={1.75} />
        </button>
        <span className={styles.toolDivider} />

        <button type="button" className={styles.toolBtn} onClick={() => editor.chain().focus().setTextAlign("left").run()} title="Align Left">
          <AlignLeft size={16} strokeWidth={1.75} />
        </button>
        <button type="button" className={styles.toolBtn} onClick={() => editor.chain().focus().setTextAlign("center").run()} title="Align Center">
          <AlignCenter size={16} strokeWidth={1.75} />
        </button>
        <button type="button" className={styles.toolBtn} onClick={() => editor.chain().focus().setTextAlign("right").run()} title="Align Right">
          <AlignRight size={16} strokeWidth={1.75} />
        </button>
        <span className={styles.toolDivider} />

        <button type="button" className={styles.toolBtn} onClick={handleAddLink} title="Insert Link">
          <Link2 size={16} strokeWidth={1.75} />
        </button>
        <button type="button" className={styles.toolBtn} onClick={() => fileInputRef.current?.click()} title="Upload Inline Image">
          <ImagePlus size={16} strokeWidth={1.75} />
        </button>
        {onOpenMediaLibrary && (
          <button type="button" className={styles.toolBtn} onClick={() => onOpenMediaLibrary((url) => editor.chain().focus().setImage({ src: url }).run())} title="Media Library">
            <FolderOpen size={16} strokeWidth={1.75} />
          </button>
        )}
        <button type="button" className={styles.toolBtn} onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()} title="Clear Formatting">
          <RemoveFormatting size={16} strokeWidth={1.75} />
        </button>

        {uploadingInline && <span className={styles.uploadingTag}>Uploading image...</span>}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          style={{ display: "none" }}
          onChange={(e) => handleInsertFiles(Array.from(e.target.files || []))}
        />
      </div>

      {slashOpen && (
        <div className={styles.slashMenu}>
          <button type="button" onClick={() => runSlashCommand(() => editor.chain().focus().toggleHeading({ level: 2 }).run())}>/heading — Heading 2</button>
          <button type="button" onClick={() => runSlashCommand(() => fileInputRef.current?.click())}>/image — Upload Image</button>
          <button type="button" onClick={() => runSlashCommand(() => editor.chain().focus().toggleCodeBlock().run())}>/code — Code Block</button>
          <button type="button" onClick={() => runSlashCommand(() => editor.chain().focus().toggleBlockquote().run())}>/quote — Blockquote</button>
          <button type="button" onClick={() => runSlashCommand(() => editor.chain().focus().setHorizontalRule().run())}>/divider — Horizontal Rule</button>
        </div>
      )}

      <EditorContent editor={editor} className={styles.tiptapCanvas} />
    </div>
  );
}
