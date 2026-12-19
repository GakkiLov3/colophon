import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { SiteActivity } from "@colophon/core";
import {
  buildActivityCalendar,
  formatActivityTooltip,
  readActivityCache,
  shiftActivityDate,
  writeActivityCache,
  type ActivityDay,
} from "../lib/activity";
import { getLocale, t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";

interface ActivityHeatmapProps {
  app: AppApi;
}

interface LoadedActivity {
  key: string;
  headSha: string;
  data: SiteActivity;
}

interface TooltipState {
  text: string;
  anchorX: number;
  anchorTop: number;
  anchorBottom: number;
}

const SHOWN_WEEKDAYS = new Set([1, 3, 5]);

function LoadingChart() {
  return (
    <div className="activity-loading">
      <div className="activity-skeleton" aria-hidden="true">
        <span className="activity-skeleton__months" />
        <span className="activity-skeleton__days" />
        <span className="activity-skeleton__cells" />
      </div>
      <span className="sr-only">{t("activity.loading")}</span>
    </div>
  );
}

/**
 * 概览主列里的过去一年每日提交热力图。
 * 首屏先用固定高度的惰性骨架占位，组件挂载后再在下一轮事件循环读取
 * localStorage 缓存或 GitHub；headSha 变化（发布 / 设置 / 换主题 / 回退）
 * 会使缓存失效，重新读取后当天提交数即刷新。
 */
export function ActivityHeatmap({ app }: ActivityHeatmapProps) {
  const titleId = useId();
  const [loaded, setLoaded] = useState<LoadedActivity | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [reloadToken, setReloadToken] = useState(0);
  const [activeDate, setActiveDate] = useState("");
  const [tip, setTip] = useState<TooltipState | null>(null);
  const [tipPos, setTipPos] = useState<{ left: number; top: number } | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const tipRef = useRef<HTMLDivElement | null>(null);
  const tipFrameRef = useRef<number | null>(null);

  const owner = app.site?.owner ?? "";
  const repo = app.site?.repo ?? "";
  const headSha = app.state?.headSha ?? "";
  const siteKey = owner && repo ? `${owner}/${repo}` : "";
  const locale = getLocale();

  const data = loaded && loaded.key === siteKey ? loaded.data : null;

  useEffect(() => {
    if (!siteKey) {
      setLoaded(null);
      setStatus("idle");
      return;
    }
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const cached = readActivityCache(owner, repo, headSha);
    if (cached) {
      setLoaded({ key: siteKey, headSha, data: cached });
      setStatus("ready");
    } else {
      setStatus("loading");
      const load = async () => {
        try {
          const next = await app.loadActivity();
          if (!alive) return;
          writeActivityCache(owner, repo, headSha, next);
          setLoaded({ key: siteKey, headSha, data: next });
          setStatus("ready");
        } catch {
          if (!alive) return;
          setStatus("error");
        }
      };
      // 不阻塞启动 / 首屏：先让浏览器完成工作台绘制，再开始读取活动。
      timer = setTimeout(() => {
        void load();
      }, 0);
    }

    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [owner, repo, siteKey, headSha, app.loadActivity, reloadToken]);

  useEffect(() => {
    if (!tip) return;
    const hide = () => setTip(null);
    const onScroll = (event: Event) => {
      const target = event.target;
      // 热力图容器滚动由 onGridScroll 处理：若焦点仍在格子上需重新定位 tooltip，
      // 否则键盘聚焦/方向键自动滚动会把刚显示的 tooltip 立刻隐藏。
      if (target instanceof HTMLElement && target.classList.contains("activity-scroll")) return;
      hide();
    };
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", hide);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", hide);
    };
  }, [tip]);

  useEffect(
    () => () => {
      if (tipFrameRef.current !== null) cancelAnimationFrame(tipFrameRef.current);
    },
    [],
  );

  // tooltip 宽度可变，按实际尺寸夹在视口内；上方放不下时翻到格子下方。
  useLayoutEffect(() => {
    if (!tip) {
      setTipPos(null);
      return;
    }
    const node = tipRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const pad = 8;
    const gap = 8;
    const left = Math.min(
      Math.max(tip.anchorX - rect.width / 2, pad),
      Math.max(pad, window.innerWidth - rect.width - pad),
    );
    let top = tip.anchorTop - rect.height - gap;
    if (top < pad) {
      top = Math.min(
        Math.max(tip.anchorBottom + gap, pad),
        Math.max(pad, window.innerHeight - rect.height - pad),
      );
    }
    setTipPos({ left, top });
  }, [tip]);

  const calendar = useMemo(
    () => buildActivityCalendar(data?.commits ?? [], new Date(), locale),
    [data, locale],
  );
  const focusDate =
    activeDate && activeDate >= calendar.startDate && activeDate <= calendar.endDate
      ? activeDate
      : calendar.today;

  const showTip = (element: HTMLElement, day: ActivityDay) => {
    const rect = element.getBoundingClientRect();
    setTip({
      text: formatActivityTooltip(day, locale),
      anchorX: rect.left + rect.width / 2,
      anchorTop: rect.top,
      anchorBottom: rect.bottom,
    });
  };

  const hideTip = () => setTip(null);

  const showFocusedCellTip = () => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || !gridRef.current?.contains(el) || !el.dataset.date) {
      setTip(null);
      return;
    }
    showTip(el, {
      date: el.dataset.date,
      count: Number(el.dataset.count ?? "0"),
      level: Number(el.dataset.level ?? "0") as ActivityDay["level"],
    });
  };

  const onGridScroll = () => {
    const active = document.activeElement as HTMLElement | null;
    if (!active || !gridRef.current?.contains(active) || !active.dataset.date) {
      setTip(null);
      return;
    }
    if (tipFrameRef.current !== null) cancelAnimationFrame(tipFrameRef.current);
    tipFrameRef.current = requestAnimationFrame(() => {
      tipFrameRef.current = null;
      showFocusedCellTip();
    });
  };

  const onGridKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    const current = target?.dataset?.date;
    if (!current) return;
    let delta = 0;
    if (event.key === "ArrowLeft") delta = -7;
    else if (event.key === "ArrowRight") delta = 7;
    else if (event.key === "ArrowUp") delta = -1;
    else if (event.key === "ArrowDown") delta = 1;
    else return;
    const next = shiftActivityDate(current, delta);
    if (next < calendar.startDate || next > calendar.endDate) return;
    const cell = gridRef.current?.querySelector<HTMLElement>(`[data-date="${next}"]`);
    if (!cell) return;
    event.preventDefault();
    cell.focus();
  };

  const retry = () => setReloadToken((value) => value + 1);
  const remoteBlocked = !app.remoteReady;
  const blockedMessage = app.online ? t("activity.loginRequired") : t("activity.offline");
  const errorMessage = remoteBlocked ? blockedMessage : t("activity.error");

  const errorBlock = (
    <div className="activity-error" role="status">
      <span>{errorMessage}</span>
      {!remoteBlocked && (
        <button className="btn btn-secondary btn-sm activity-retry" type="button" onClick={retry}>
          {t("activity.retry")}
        </button>
      )}
    </div>
  );

  return (
    <section className="activity-panel" aria-labelledby={titleId} aria-busy={status === "loading"}>
      <div className="activity-panel__head">
        <h2 id={titleId} className="activity-title">
          {t("activity.title")}
        </h2>
        {data && (
          <p className="activity-total">
            {t(calendar.total === 1 ? "activity.totalOne" : "activity.total", { n: calendar.total })}
          </p>
        )}
      </div>

      {!data ? (
        status === "error" ? (
          errorBlock
        ) : (
          <LoadingChart />
        )
      ) : (
        <>
          <div className="activity-scroll" onScroll={onGridScroll}>
            <div className="activity-chart">
              <div className="activity-chart__months" aria-hidden="true">
                {calendar.months.map((month) => (
                  <span
                    key={`${month.week}-${month.label}`}
                    className="activity-month-label"
                    style={{
                      gridColumn: month.week + 1,
                      gridRow: 1,
                      justifySelf: month.align === "end" ? "end" : undefined,
                    }}
                  >
                    {month.label}
                  </span>
                ))}
              </div>
              <div className="activity-chart__weekdays" aria-hidden="true">
                {calendar.weekdays.map((label, index) => (
                  <span key={index}>{SHOWN_WEEKDAYS.has(index) ? label : ""}</span>
                ))}
              </div>
              <div
                ref={gridRef}
                className="activity-chart__cells"
                role="grid"
                aria-label={t("activity.calendar")}
                aria-rowcount={7}
                aria-colcount={53}
                onKeyDown={onGridKeyDown}
              >
                {Array.from({ length: 7 }, (_, weekday) => (
                  <div role="row" key={weekday} className="activity-row">
                    {Array.from({ length: 53 }, (_, week) => {
                      const day = calendar.weeks[week]?.[weekday] ?? null;
                      if (!day) {
                        return (
                          <span
                            key={`${week}-${weekday}`}
                            className="activity-day is-empty"
                            aria-hidden="true"
                          />
                        );
                      }
                      const label = formatActivityTooltip(day, locale);
                      return (
                        <span
                          key={day.date}
                          role="gridcell"
                          aria-label={label}
                          aria-rowindex={weekday + 1}
                          aria-colindex={week + 1}
                          data-date={day.date}
                          data-count={day.count}
                          data-level={day.level}
                          tabIndex={day.date === focusDate ? 0 : -1}
                          className={`activity-day level-${day.level}${day.date === calendar.today ? " is-today" : ""}`}
                          onMouseEnter={(event) => showTip(event.currentTarget, day)}
                          onMouseLeave={hideTip}
                          onFocus={(event) => {
                            setActiveDate(day.date);
                            showTip(event.currentTarget, day);
                          }}
                          onBlur={hideTip}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="activity-panel__foot">
            <div className="activity-legend">
              <span>{t("activity.less")}</span>
              {[0, 1, 2, 3, 4].map((level) => (
                <span key={level} className={`activity-day level-${level}`} aria-hidden="true" />
              ))}
              <span>{t("activity.more")}</span>
              <span className="sr-only">{t("activity.legend")}</span>
            </div>
            {data.commits.length === 0 && <p className="activity-note">{t("activity.empty")}</p>}
            {data.truncated && (
              <p className="activity-note">{t("activity.truncated", { n: data.commits.length })}</p>
            )}
            {status === "loading" && <p className="activity-note">{t("activity.loading")}</p>}
            {status === "error" && (
              <div className="activity-inline-error" role="status">
                <span>{errorMessage}</span>
                {!remoteBlocked && (
                  <button className="activity-retry-link" type="button" onClick={retry}>
                    {t("activity.retry")}
                  </button>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {tip && (
        <div
          ref={tipRef}
          className="activity-tooltip"
          role="tooltip"
          style={{
            left: tipPos?.left ?? 0,
            top: tipPos?.top ?? 0,
            visibility: tipPos ? "visible" : "hidden",
            transform: "none",
          }}
        >
          {tip.text}
        </div>
      )}
    </section>
  );
}
