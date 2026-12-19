import type { Site, SiteSummary } from "@colophon/core";
import { useEffect, useId, useRef, useState } from "react";
import { t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";
import { runGuardedAction } from "../lib/unsaved-guard";

/**
 * 顶栏站点切换：列出同一账号下所有带 .site.json 的公开仓库，
 * 并保留进入「新建网站」的入口。
 */
export function SiteSwitcher({ app, site }: { app: AppApi; site: Site }) {
  const [open, setOpen] = useState(false);
  const [sites, setSites] = useState<SiteSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const { listSites } = app;

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setLoading(true);
    setLoadError(false);
    listSites()
      .then((list) => {
        if (alive) setSites(list);
      })
      .catch(() => {
        if (alive) setLoadError(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [open, listSites]);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => menuRef.current?.focus());
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (event.key !== "Tab") return;
      const items = Array.from(
        rootRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), [href], [tabindex]:not([tabindex="-1"])') ?? [],
      ).filter((item) => item.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !items.includes(active as HTMLElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !items.includes(active as HTMLElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const sameSite = (candidate: { owner: string; repo: string }) =>
    candidate.owner.toLowerCase() === site.owner.toLowerCase() &&
    candidate.repo.toLowerCase() === site.repo.toLowerCase();

  const switchTo = async (summary: SiteSummary) => {
    setSwitching(summary.repo);
    setLoadError(false);
    const ok = await app.openSite(summary.owner, summary.repo);
    setSwitching(null);
    if (!ok) {
      setLoadError(true);
      return;
    }
    if (location.hash !== "" && location.hash !== "#/") location.hash = "#/";
  };

  const choose = (summary: SiteSummary) => {
    setOpen(false);
    if (sameSite(summary)) return;
    runGuardedAction(`switch-site:${summary.owner}/${summary.repo}`, () => {
      void switchTo(summary);
    });
  };

  const startNew = () => {
    setOpen(false);
    runGuardedAction("new-site", () => {
      void app.startSetup();
    });
  };

  const active = app.busy !== "" || switching !== null;

  return (
    <div className="site-picker" ref={rootRef}>
      <a className="site-picker__link" href={site.url} target="_blank" rel="noreferrer" title={site.url}>
        <span className="site-picker__url">{site.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}</span>
      </a>
      <button
        ref={triggerRef}
        type="button"
        className="site-picker__toggle"
        aria-label={t("sites.switch")}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        disabled={!app.remoteReady}
        title={app.remoteBlockedReason ?? t("sites.switch")}
        onClick={() => setOpen((value) => !value)}
      >
        <span>{t("sites.switch")}</span>
        <svg className="site-picker__chevron" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
          <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="site-menu" id={menuId} ref={menuRef} role="dialog" aria-label={t("sites.switch")} tabIndex={-1}>
          <div className="site-menu__head">
            <span>{t("sites.switch")}</span>
            {!loading && !loadError && <span className="site-menu__count">{sites.length}</span>}
          </div>
          <div className="site-menu__list">
            {loading && <p className="site-menu__empty">{t("sites.loading")}</p>}
            {!loading && loadError && (
              <p className="site-menu__empty" role="alert">
                {switching ? t("sites.switchFailed") : t("sites.error")}
              </p>
            )}
            {!loading && !loadError && sites.length === 0 && <p className="site-menu__empty">{t("sites.empty")}</p>}
            {!loading &&
              !loadError &&
              sites.map((summary) => {
                const current = sameSite(summary);
                return (
                  <button
                    key={`${summary.owner}/${summary.repo}`}
                    type="button"
                    className={`site-menu__item${current ? " is-current" : ""}`}
                    aria-current={current ? "true" : undefined}
                    disabled={active && !current}
                    onClick={() => void choose(summary)}
                  >
                    <span className="site-menu__repo">{summary.repo}</span>
                    {current ? (
                      <span className="badge">{t("sites.current")}</span>
                    ) : switching === summary.repo ? (
                      <span className="site-menu__busy">{t("sites.switching")}</span>
                    ) : null}
                    <span className="site-menu__url">{summary.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}</span>
                  </button>
                );
              })}
          </div>
          <button type="button" className="site-menu__new" disabled={active} onClick={() => void startNew()}>
            <span aria-hidden="true">＋</span> {t("sites.new")}
          </button>
        </div>
      )}
    </div>
  );
}
