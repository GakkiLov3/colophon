import { useId, useState, useSyncExternalStore } from "react";
import { t } from "../lib/i18n";
import { Modal } from "./Modal";
import { getPwaSnapshot, promptInstall, subscribePwa } from "../lib/pwa";

/** 工作台左下角安装入口：Chromium 走原生提示，Safari 给真实菜单引导，其余环境不渲染。 */
export function InstallAppButton({ compact = false }: { compact?: boolean } = {}) {
  const snapshot = useSyncExternalStore(subscribePwa, getPwaSnapshot, getPwaSnapshot);
  const [guideOpen, setGuideOpen] = useState(false);
  const [installing, setInstalling] = useState(false);
  const titleId = useId();
  const descId = useId();

  if (snapshot.installMode === "hidden" || snapshot.installMode === "installed") return null;

  const onClick = async () => {
    if (snapshot.installMode === "guide") {
      setGuideOpen(true);
      return;
    }
    if (installing) return;
    setInstalling(true);
    try {
      await promptInstall();
    } finally {
      setInstalling(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className={compact ? "btn btn--secondary btn--sm publish-done__install" : "side-install"}
        onClick={() => void onClick()}
        disabled={installing}
        aria-haspopup={snapshot.installMode === "guide" ? "dialog" : undefined}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3.5v11" />
          <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
          <path d="M4.5 17.5v1a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-1" />
        </svg>
        <span>{installing ? t("pwa.installing") : t("pwa.install")}</span>
      </button>
      <Modal open={guideOpen} onClose={() => setGuideOpen(false)} labelledBy={titleId} describedBy={descId}>
        <h2 id={titleId} style={{ marginTop: 0 }}>{t("pwa.safariTitle")}</h2>
        <p id={descId} className="lede">{t("pwa.safariDesc")}</p>
        <ol className="pwa-guide-steps">
          <li>{t("pwa.safariStep1")}</li>
          <li>{t("pwa.safariStep2")}</li>
          <li>{t("pwa.safariStep3")}</li>
        </ol>
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 18 }}>
          <button type="button" className="btn btn-primary btn--sm" onClick={() => setGuideOpen(false)}>
            {t("common.close")}
          </button>
        </div>
      </Modal>
    </>
  );
}
