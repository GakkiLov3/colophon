import { useCallback, useRef, useState } from "react";
import { loadChangelog, type ChangelogEntry } from "../lib/changelog";
import { t } from "../lib/i18n";
import { UpdatesDialog } from "./UpdatesDialog";

interface Props {
  className?: string;
}

/** 右上角“更新日志”入口；点击后打开完整更新历史。 */
export function UpdatesButton({ className = "icon-btn" }: Props) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<ChangelogEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const loadingRef = useRef(false);

  const load = useCallback(() => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setFailed(false);
    loadChangelog()
      .then((list) => setEntries(list))
      .catch(() => setFailed(true))
      .finally(() => {
        loadingRef.current = false;
      });
  }, []);

  const show = () => {
    setOpen(true);
    if (entries === null) load();
  };

  return (
    <>
      <button
        type="button"
        className={`updates-trigger ${className}`.trim()}
        aria-label={t("updates.button")}
        title={t("updates.button")}
        onClick={show}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 4.5h11a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3V4.5Z" />
          <path d="M8 8.5h7M8 12h7M8 15.5h4" />
        </svg>
        <span className="updates-trigger-label">{t("updates.button")}</span>
      </button>
      <UpdatesDialog
        open={open}
        mode="log"
        entries={entries ?? []}
        loading={entries === null && !failed}
        error={failed && entries === null}
        onRetry={load}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
