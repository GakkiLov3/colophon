import type { UploadContext } from "@colophon/core";
import { useState } from "react";
import { t } from "../lib/i18n";

interface Props {
  onUpload: (file: File, context?: UploadContext) => Promise<string | null>;
  onDone: (path: string) => void;
  /** 可选上传上下文（标题 / 日期），用于生成可读文件名；老调用忽略即可 */
  context?: UploadContext;
}

export function UploadButton({ onUpload, onDone, context }: Props) {
  const [busy, setBusy] = useState(false);

  return (
    <label className="btn btn-sm upload-btn" aria-busy={busy} style={{ cursor: busy ? "wait" : "pointer" }}>
      {busy ? t("editor.uploading") : t("editor.upload")}
      <input
        type="file"
        className="sr-only"
        disabled={busy}
        accept="image/png,image/jpeg,image/gif,image/webp,image/avif"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          setBusy(true);
          const path = context ? await onUpload(file, context) : await onUpload(file);
          setBusy(false);
          if (path) onDone(path);
          event.target.value = "";
        }}
      />
    </label>
  );
}
