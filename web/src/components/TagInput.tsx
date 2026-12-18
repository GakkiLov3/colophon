import { useMemo, useRef, useState } from "react";
import { t } from "../lib/i18n";

interface Props {
  value: string[];
  onChange: (tags: string[]) => void;
  maxLength?: number;
}

/**
 * 标签输入：回车 / 逗号 / 顿号 / 失焦都把一个标签变成块，点 × 删除。
 * 中文输入法选词时按回车不能算提交（isComposing），否则会切出半个标签。
 */
export function TagInput({ value, onChange, maxLength = 30 }: Props) {
  const [draft, setDraft] = useState("");
  const [overLimit, setOverLimit] = useState(false);
  const composing = useRef(false);

  const commit = (raw: string) => {
    const parts = raw
      .split(/[,，、\t\n]/)
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    const tooLongPart = parts.find((part) => part.length > maxLength);
    if (tooLongPart) {
      setOverLimit(true);
      setDraft(tooLongPart);
      return;
    }
    setOverLimit(false);
    const next = [...value];
    for (const part of parts) {
      if (!next.includes(part)) next.push(part);
    }
    onChange(next);
    setDraft("");
  };

  const remove = (index: number) => onChange(value.filter((_, i) => i !== index));

  const tooLong = useMemo(() => overLimit || draft.trim().length > maxLength, [overLimit, draft, maxLength]);

  return (
    <div className="tag-input" onClick={() => document.getElementById("tag-entry")?.focus()}>
      {value.map((tag, index) => (
        <span className="tag-chip" key={`${tag}-${index}`}>
          {tag}
          <button
            type="button"
            className="tag-chip-x"
            aria-label={`${t("editor.tagRemove")} ${tag}`}
            onClick={(event) => {
              event.stopPropagation();
              remove(index);
            }}
          >
            ×
          </button>
        </span>
      ))}
      <input
        id="tag-entry"
        className="tag-entry"
        aria-label={t("editor.tags")}
        aria-invalid={tooLong || undefined}
        name="tags"
        autoComplete="off"
        spellCheck={false}
        value={draft}
        placeholder={value.length === 0 ? t("editor.tagPlaceholder") : ""}
        onChange={(event) => {
          const raw = event.target.value;
          // 打上分隔符就地提交，粘贴一串也能拆开
          if (/[,，、\n]/.test(raw)) commit(raw);
          else {
            setDraft(raw);
            setOverLimit(false);
          }
        }}
        onKeyDown={(event) => {
          if (composing.current || event.nativeEvent.isComposing) return;
          if (event.key === "Enter") {
            event.preventDefault();
            commit(draft);
            return;
          }
          if (event.key === "Backspace" && draft === "" && value.length > 0) {
            event.preventDefault();
            remove(value.length - 1);
          }
        }}
        onCompositionStart={() => {
          composing.current = true;
        }}
        onCompositionEnd={() => {
          composing.current = false;
        }}
        onBlur={() => commit(draft)}
        onPaste={(event) => {
          const text = event.clipboardData.getData("text");
          if (/[,，、\n]/.test(text)) {
            event.preventDefault();
            commit(text);
          }
        }}
      />
      {tooLong && <span className="hint" role="status" aria-live="polite" style={{ flexBasis: "100%" }}>{t("editor.tagTooLong")}</span>}
    </div>
  );
}
