"use client";

import { useRef, useEffect } from "react";
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  Quote,
  Code,
  Heading1,
  Heading2,
  RemoveFormatting,
} from "lucide-react";
import styles from "./Notes.module.css";

export default function RichTextEditor({ value, onChange, placeholder = "Tulis isi dokumen di sini..." }) {
  const editorRef = useRef(null);

  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== (value || "")) {
      editorRef.current.innerHTML = value || "";
    }
  }, [value]);

  const exec = (command, arg = null) => {
    editorRef.current?.focus();
    document.execCommand(command, false, arg);
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  };

  const handleInput = () => {
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  };

  return (
    <div className={styles.editorWrapper}>
      <div className={styles.editorToolbar}>
        <button type="button" className={styles.toolBtn} onClick={() => exec("formatBlock", "H1")} title="Heading 1">
          <Heading1 size={16} />
        </button>
        <button type="button" className={styles.toolBtn} onClick={() => exec("formatBlock", "H2")} title="Heading 2">
          <Heading2 size={16} />
        </button>
        <span className={styles.toolDivider} />
        <button type="button" className={styles.toolBtn} onClick={() => exec("bold")} title="Bold">
          <Bold size={16} />
        </button>
        <button type="button" className={styles.toolBtn} onClick={() => exec("italic")} title="Italic">
          <Italic size={16} />
        </button>
        <button type="button" className={styles.toolBtn} onClick={() => exec("underline")} title="Underline">
          <Underline size={16} />
        </button>
        <button type="button" className={styles.toolBtn} onClick={() => exec("strikeThrough")} title="Strikethrough">
          <Strikethrough size={16} />
        </button>
        <span className={styles.toolDivider} />
        <button type="button" className={styles.toolBtn} onClick={() => exec("insertUnorderedList")} title="Bullet List">
          <List size={16} />
        </button>
        <button type="button" className={styles.toolBtn} onClick={() => exec("insertOrderedList")} title="Numbered List">
          <ListOrdered size={16} />
        </button>
        <button type="button" className={styles.toolBtn} onClick={() => exec("formatBlock", "BLOCKQUOTE")} title="Quote">
          <Quote size={16} />
        </button>
        <button type="button" className={styles.toolBtn} onClick={() => exec("formatBlock", "PRE")} title="Code Block">
          <Code size={16} />
        </button>
        <span className={styles.toolDivider} />
        <button type="button" className={styles.toolBtn} onClick={() => exec("removeFormat")} title="Clear Formatting">
          <RemoveFormatting size={16} />
        </button>
      </div>

      <div
        ref={editorRef}
        className={styles.editorCanvas}
        contentEditable
        suppressContentEditableWarning
        onInput={handleInput}
        data-placeholder={placeholder}
      />
    </div>
  );
}
