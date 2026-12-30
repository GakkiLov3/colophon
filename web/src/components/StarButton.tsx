import { useEffect, useRef, useState } from "react";
import { t } from "../lib/i18n";
import { readStarDone, writeStarDone } from "../lib/star";
import type { AppApi } from "../lib/useApp";

/**
 * 登录后顶栏的一次性 Star 邀请：
 * - 已点过 Star（GitHub 查询确认或本机记录）就不再显示；
 * - 点一次即点亮主仓 Star 并永久隐藏入口，不提供取消 Star 的界面。
 */
export function StarButton({ app, online }: { app: AppApi; online: boolean }) {
  const login = !app.needsLogin ? (app.user?.login ?? "") : "";
  const [done, setDone] = useState<boolean>(() => (login ? readStarDone(login) : true));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const checkedLoginRef = useRef<string>("");

  useEffect(() => {
    if (!login) return;
    if (readStarDone(login)) {
      setDone(true);
      return;
    }
    setDone(false);
    if (checkedLoginRef.current === login) return;
    checkedLoginRef.current = login;
    let cancelled = false;
    void app.checkStarred().then((starred) => {
      if (cancelled) return;
      if (starred === true) {
        writeStarDone(login);
        setDone(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [login, app.checkStarred]);

  if (!login || done) return null;

  const label = failed
    ? t("star.failed")
    : busy
      ? t("star.working")
      : online
        ? t("star.button")
        : t("offline.blocked");

  return (
    <button
      type="button"
      className="icon-btn star-trigger"
      aria-label={label}
      title={failed ? t("star.failed") : `${t("star.button")} — ${t("star.hint")}`}
      disabled={busy || !online}
      onClick={() => {
        if (busy || !online) return;
        setBusy(true);
        setFailed(false);
        void app.starRepository().then((result) => {
          if (result.ok) {
            writeStarDone(login);
            setDone(true);
            requestAnimationFrame(() => {
              document.querySelector<HTMLElement>(".help-trigger")?.focus({ preventScroll: true });
            });
          } else {
            setBusy(false);
            setFailed(true);
          }
        });
      }}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m12 3.6 2.5 5.1 5.6.8-4 3.9.9 5.6L12 16.3 7 19l.9-5.6-4-3.9 5.6-.8Z" />
      </svg>
      {failed && <span className="star-trigger__hint">{t("star.failed")}</span>}
    </button>
  );
}
