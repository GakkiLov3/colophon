import { useSyncExternalStore } from "react";
import { t } from "../lib/i18n";
import { applyUpdate, getPwaSnapshot, subscribePwa } from "../lib/pwa";
import { runGuardedAction } from "../lib/unsaved-guard";

/** 非阻塞离线 / 更新提示条：不抢焦点、不锁滚动、不覆盖主内容。 */
export function OfflineBanner({ online }: { online: boolean }) {
  const pwa = useSyncExternalStore(subscribePwa, getPwaSnapshot, getPwaSnapshot);
  const showUpdate = online && pwa.updateReady;
  if (online && !showUpdate) return null;

  return (
    <div className="pwa-banners" style={{ marginBottom: 16 }}>
      {!online && (
        <div className="banner warn offline-banner" id="offline-status" role="status" aria-live="polite">
          <span className="offline-dot" aria-hidden="true" />
          <span className="grow">{t("offline.banner")}</span>
        </div>
      )}
      {showUpdate && (
        <div className="banner info update-banner" role="status" aria-live="polite">
          <span className="grow">{t("pwa.updateReady")}</span>
          <button
            type="button"
            className="btn btn--sm btn--secondary"
            onClick={() => {
              runGuardedAction("pwa-update", () => {
                void applyUpdate();
              });
            }}
          >
            {t("pwa.updateRefresh")}
          </button>
        </div>
      )}
    </div>
  );
}
