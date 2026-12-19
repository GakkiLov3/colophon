import type { UploadContext } from "@colophon/core";
import { useState } from "react";
import { t } from "../lib/i18n";
import { useOnlineStatus } from "../lib/useOnlineStatus";

interface Props {
  onUpload: (file: File, context?: UploadContext) => Promise<string | null>;
  onDone: (path: string) => void;
  /** 可选上传上下文（标题 / 日期），用于生成可读文件名；老调用忽略即可 */
  context?: UploadContext;
  /** 离线 / 未登录时阻止上传的提示；现代码在 AppApi.remoteBlockedReason 统一给出。 */
  unavailableReason?: string | null;
}

export function UploadButton({ onUpload, onDone, context, unavailableReason }: Props) {
  const [busy, setBusy] = useState(false);
  const online = useOnlineStatus();
  const blockedReason = unavailableReason ?? (online ? null : t("offline.blocked"));
  const available = !blockedReason;

  return (
    <label
      className="btn btn-sm upload-btn"
      aria-busy={busy}
      aria-disabled={busy || !available}
      title={blockedReason ?? undefined}
      style={{ cursor: busy ? "wait" : available ? "pointer" : "not-allowed", opacity: available ? 1 : 0.55 }}
    >
      {busy ? t("editor.uploading") : t("editor.upload")}
      <input autoComplete="off" name="uploadbutton-field-0"
        type="file"
        className="sr-only"
        disabled={busy || !available}
        accept="image/png,image/jpeg,image/gif,image/webp,image/avif"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          setBusy(true);
          try {
            const path = context ? await onUpload(file, context) : await onUpload(file);
            if (path) onDone(path);
          } finally {
            setBusy(false);
            event.target.value = "";
          }
        }}
      />
    </label>
  );
}
