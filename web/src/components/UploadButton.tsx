import { useState } from "react";
import { t } from "../lib/i18n";

interface Props {
  onUpload: (file: File) => Promise<string | null>;
  onDone: (path: string) => void;
}

export function UploadButton({ onUpload, onDone }: Props) {
  const [busy, setBusy] = useState(false);

  return (
    <label className="btn btn-sm" style={{ cursor: "pointer" }}>
      {busy ? t("editor.uploading") : t("editor.upload")}
      <input
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml,image/avif"
        style={{ display: "none" }}
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          setBusy(true);
          const path = await onUpload(file);
          setBusy(false);
          if (path) onDone(path);
          event.target.value = "";
        }}
      />
    </label>
  );
}
