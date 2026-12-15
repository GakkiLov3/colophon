import { lazy, Suspense } from "react";
import type { Site, UploadContext } from "@colophon/core";
import { t } from "../lib/i18n";

// Milkdown is split into its own chunk; the editor opens lazily with the post form.
const WysiwygEditor = lazy(() => import("../editor/WysiwygEditor").then((module) => ({ default: module.WysiwygEditor })));

interface Props {
  value: string;
  onChange: (value: string) => void;
  onUpload?: (file: File, context?: UploadContext) => Promise<string | null>;
  uploadContext?: UploadContext;
  placeholder?: string;
  site?: Pick<Site, "owner" | "repo" | "branch" | "url"> | null;
}

/**
 * Colophon body editor: default is a direct WYSIWYG surface (Milkdown/ProseMirror).
 * The raw Markdown source editor is available as an opt-in mode for debugging.
 */
export function MarkdownField({ value, onChange, onUpload, uploadContext, placeholder, site }: Props) {
  return (
    <Suspense fallback={<div className="md-loading">{t("editor.loadingEditor")}</div>}>
      <WysiwygEditor
        value={value}
        onChange={onChange}
        onUpload={onUpload}
        uploadContext={uploadContext}
        placeholder={placeholder}
        site={site}
      />
    </Suspense>
  );
}
