import { useEffect, useRef, useState } from "react";
import { buildAgentConnectPrompt, type Site } from "@colophon/core";
import { getLocale, t } from "../lib/i18n";
import { Modal } from "./Modal";

type CopyState = "idle" | "copied" | "failed";

async function copyText(text: string, trigger: HTMLElement | null): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 某些内嵌浏览器屏蔽 async clipboard；继续尝试选中复制。
  }
  const restoreFocus = () => {
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  };
  const area = document.createElement("textarea");
  try {
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "-1000px";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.remove();
    // 显式使用触发按钮而不是 document.activeElement：Safari 等按下按钮时不一定先聚焦。
    restoreFocus();
  }
}

/** 概览侧栏：一键复制让用户的 AI 客户端自行接入 Colophon MCP 的提示词。 */
export function AgentConnectSection({ site }: { site: Site }) {
  const [status, setStatus] = useState<CopyState>("idle");
  const [fallbackOpen, setFallbackOpen] = useState(false);
  const resetTimer = useRef<number | null>(null);
  const fallbackRef = useRef<HTMLTextAreaElement>(null);
  const prompt = buildAgentConnectPrompt({
    site: { owner: site.owner, repo: site.repo, url: site.url },
    locale: getLocale(),
  });

  useEffect(() => {
    return () => {
      if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
    };
  }, []);

  const copy = async (trigger: HTMLButtonElement | null) => {
    const ok = await copyText(prompt, trigger);
    setStatus(ok ? "copied" : "failed");
    if (!ok) setFallbackOpen(true);
    if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
    if (ok) {
      resetTimer.current = window.setTimeout(() => setStatus("idle"), 5000);
    }
  };

  const statusText = status === "copied" ? t("agent.copied") : status === "failed" ? t("agent.failed") : "";

  return (
    <section data-section="agent" className="agent-connect">
      <p className="label">{t("agent.title")}</p>
      <p className="small muted agent-connect__hint">{t("agent.hint")}</p>
      <button
        type="button"
        className="btn btn--secondary agent-connect__button"
        onClick={(event) => void copy(event.currentTarget)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="8" y="8" width="11" height="11" rx="2" />
          <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
        </svg>
        {t("agent.copy")}
      </button>
      <p className="small muted agent-connect__status" role="status" aria-live="polite">
        {statusText}
      </p>

      <Modal
        open={fallbackOpen}
        onClose={() => setFallbackOpen(false)}
        labelledBy="agent-fallback-title"
        describedBy="agent-fallback-desc"
        className="modal--agent"
      >
        <div className="modal-head agent-head">
          <h2 id="agent-fallback-title">{t("agent.fallbackTitle")}</h2>
          <button
            type="button"
            className="icon-btn modal-close"
            aria-label={t("common.close")}
            title={t("common.close")}
            onClick={() => setFallbackOpen(false)}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <p id="agent-fallback-desc" className="hint agent-fallback-desc">{t("agent.fallbackDesc")}</p>
        <div className="agent-fallback-field">
          <label htmlFor="agent-fallback-text">{t("agent.fallbackLabel")}</label>
          <textarea
            id="agent-fallback-text"
            ref={fallbackRef}
            className="textarea"
            data-autofocus
            readOnly
            value={prompt}
            rows={11}
            onFocus={(event) => event.currentTarget.select()}
            onClick={(event) => event.currentTarget.select()}
          />
        </div>
        <div className="modal-foot modal-foot--updates">
          <button type="button" className="btn btn--secondary" onClick={() => setFallbackOpen(false)}>
            {t("common.close")}
          </button>
        </div>
      </Modal>
    </section>
  );
}
