import { useEffect, useId, useMemo, useState } from "react";
import {
  makeNoteSlug,
  manifestNotesDir,
  notesEnabled,
  validateNote,
  type Issue,
  type Note,
} from "@colophon/core";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { MarkdownField } from "../components/MarkdownField";
import { getLocale, t } from "../lib/i18n";
import { renderPreviewHtml } from "../lib/markdown-preview";
import {
  groupNotesByMonth,
  localDateString,
  pendingNoteSlugs,
  shiftDate,
} from "../lib/notes-view";
import { dismissUnsavedGuard, useUnsavedGuard } from "../lib/useUnsavedGuard";
import type { AppApi } from "../lib/useApp";

interface Props {
  app: AppApi;
  slug: string | null;
  go: (path: string) => void;
}

function blankNote(): Note {
  return { slug: "", date: localDateString(new Date()), body: "" };
}

function issueText(issue: Issue): string {
  switch (issue.code) {
    case "note_date_invalid":
      return t("notes.invalidDate");
    case "note_empty":
      return t("notes.emptyBody");
    case "note_slug_invalid":
      return t("notes.slugInvalid");
    default:
      return issue.message;
  }
}

function formatMonth(month: string, locale: string): string {
  const [year, m] = month.split("-").map(Number);
  if (!year || !m) return month;
  return new Date(year, m - 1, 1).toLocaleDateString(locale === "zh" ? "zh-CN" : "en-GB", {
    month: "long",
    year: "numeric",
  });
}

function formatDay(date: string, locale: string): string {
  const [year, month, day] = date.split("-").map(Number);
  if (!year || !month || !day) return date;
  const value = new Date(year, month - 1, day);
  return value.toLocaleDateString(locale === "zh" ? "zh-CN" : "en-GB", {
    month: "short",
    day: "numeric",
    weekday: "short",
  });
}

function NoteMarkdown({ markdown }: { markdown: string }) {
  const [html, setHtml] = useState<string | null>(null);
  const locale = getLocale();
  useEffect(() => {
    let alive = true;
    setHtml(null);
    void renderPreviewHtml(markdown, {
      copy: t("editor.copy"),
      copyAria: t("editor.copyCode"),
    })
      .then((next) => {
        if (alive) setHtml(next);
      })
      .catch(() => {
        if (alive) setHtml(null);
      });
    return () => {
      alive = false;
    };
  }, [markdown, locale]);

  if (html === null) {
    return <p className="note-card__body note-card__body--plain">{markdown}</p>;
  }
  const onClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = (event.target as HTMLElement | null)?.closest?.("button[data-copy-code]") as HTMLButtonElement | null;
    if (!target) return;
    const code = target.closest(".md-code")?.querySelector("pre > code")?.textContent ?? "";
    if (!code) return;
    void navigator.clipboard?.writeText(code).then(() => {
      const original = target.textContent;
      target.textContent = t("editor.copied");
      setTimeout(() => {
        target.textContent = original;
      }, 1500);
    }).catch(() => undefined);
  };
  return <div className="md-preview note-card__body" onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Notes({ app, slug, go }: Props) {
  const [confirmAction, setConfirmAction] = useState<{ message: string; run: () => void } | null>(null);
  const notes = app.state?.notes ?? [];
  const supported = app.site ? notesEnabled(app.site.manifest) : false;
  const notesDir = app.site ? manifestNotesDir(app.site.manifest) : null;
  const initial = slug ? notes.find((item) => item.slug === slug) ?? null : null;

  const [draft, setDraft] = useState<Note>(() => initial ?? blankNote());
  const [editingSlug, setEditingSlug] = useState<string | null>(initial?.slug ?? null);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);
  const [editorKey, setEditorKey] = useState(0);
  const issuesId = useId();
  const locale = getLocale();
  const pendingSlugs = useMemo(() => pendingNoteSlugs(app.pending, notesDir), [app.pending, notesDir]);
  const grouped = useMemo(() => groupNotesByMonth(notes), [notes]);
  const pendingDeletions = useMemo(
    () => [...pendingSlugs].filter((noteSlug) => !notes.some((note) => note.slug === noteSlug)),
    [pendingSlugs, notes],
  );

  useUnsavedGuard(dirty, persist);
  useEffect(() => app.beginFormSession(), [app.beginFormSession]);

  const hasError = (field: string) =>
    issues.some((issue) => issue.level === "error" && issue.path.endsWith(`#${field}`));
  const errorIssues = issues.filter((issue) => issue.level === "error");
  const warningIssues = issues.filter((issue) => issue.level !== "error");

  const setField = <K extends keyof Note>(key: K, value: Note[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
    setSaved(false);
  };

  const focusError = (found: Issue[]) => {
    const first = found.find((issue) => issue.level === "error");
    if (!first) return;
    const field = first.path.split("#")[1] ?? "";
    window.setTimeout(() => {
      if (field === "body") {
        const wrap = document.getElementById("note-body");
        const editable = wrap?.querySelector<HTMLElement>('[contenteditable="true"], textarea, .ProseMirror');
        (editable ?? wrap)?.focus();
      } else if (field === "date") {
        document.getElementById("note-date")?.focus();
      }
    }, 0);
  };

  function persist(): boolean {
    if (!app.site || !notesEnabled(app.site.manifest)) return false;
    const candidate: Note = {
      ...draft,
      slug: editingSlug ?? makeNoteSlug(new Date(), notes.map((item) => item.slug)),
    };
    const found = validateNote(candidate);
    setIssues(found);
    if (found.some((issue) => issue.level === "error")) {
      setSaved(false);
      focusError(found);
      return false;
    }
    if (!app.saveNote(candidate)) return false;
    setIssues([]);
    setDirty(false);
    return true;
  }

  const save = () => {
    if (!persist()) return;
    if (editingSlug) {
      dismissUnsavedGuard();
      go("notes");
      return;
    }
    // 重新挂载编辑器来清空已保存的新小笺，避免外部改 value 触发编辑器回写把 dirty/saved 弄反
    setSaved(true);
    setEditingSlug(null);
    setDraft((prev) => ({ ...blankNote(), date: prev.date }));
    setEditorKey((key) => key + 1);
  };

  const startEdit = (note: Note) => {
    go(`notes/${note.slug}`);
  };

  const discard = (noteSlug: string) => {
    setConfirmAction({
      message: t("notes.confirmDiscard"),
      run: () => {
        app.discardNoteDraft(noteSlug);
        if (editingSlug === noteSlug) {
          dismissUnsavedGuard();
          go("notes");
        }
      },
    });
  };

  if (!supported) {
    return (
      <>
        <h1>{t("notes.title")}</h1>
        <p className="lede">{t("notes.lede")}</p>
        <section className="card stack" data-tour="notes-composer">
          <h2 style={{ margin: 0 }}>{t("notes.unsupportedTitle")}</h2>
          <p style={{ margin: 0 }}>{t("notes.unsupportedBody")}</p>
          <div className="row">
            <button className="btn btn--primary" onClick={() => go("theme")}>
              {t("notes.goTheme")}
            </button>
          </div>
        </section>
      </>
    );
  }

  if (slug && !initial) {
    return (
      <>
        <h1>{t("notes.title")}</h1>
        <section className="card stack">
          <p style={{ margin: 0 }}>{t("notes.notFound")}</p>
          <div className="row">
            <button className="btn btn--primary" onClick={() => go("notes")}>
              {t("notes.backToList")}
            </button>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <div className="row" style={{ marginBottom: 6 }}>
        <h1 className="grow" style={{ margin: 0 }}>
          {t("notes.title")}
        </h1>
        <span className="badge note-count-badge">{t("notes.count", { n: notes.length })}</span>
      </div>
      <p className="lede">{t("notes.lede")}</p>

      <section className="card stack note-composer" aria-labelledby="note-composer-title" data-tour="notes-composer">
        <div className="row row--between" style={{ alignItems: "baseline" }}>
          <h2 id="note-composer-title" style={{ margin: 0 }}>
            {editingSlug ? t("notes.editTitle") : t("notes.composerTitle")}
          </h2>
          {editingSlug && (
            <button className="btn btn--sm btn--ghost" onClick={() => go("notes")}>
              {t("notes.cancelEdit")}
            </button>
          )}
        </div>

        <div className="field">
          <label htmlFor="note-date">{t("notes.date")}</label>
          <div className="row note-date-row">
            <input autoComplete="off" name="note-date"
              id="note-date"
              className="input"
              type="date"
              value={draft.date}
              aria-invalid={hasError("date") || undefined}
              aria-describedby={hasError("date") ? issuesId : undefined}
              onChange={(event) => setField("date", event.target.value)}
            />
            <button
              type="button"
              className="btn btn--sm btn--secondary"
              onClick={() => setField("date", localDateString(new Date()))}
            >
              {t("notes.today")}
            </button>
            <button
              type="button"
              className="btn btn--sm btn--secondary"
              onClick={() => setField("date", shiftDate(localDateString(new Date()), -1))}
            >
              {t("notes.yesterday")}
            </button>
          </div>
        </div>

        <div className="field">
          <label id="note-body-label">{t("notes.bodyLabel")}</label>
          <div id="note-body" tabIndex={-1} className="focus-anchor" role="group" aria-labelledby="note-body-label">
            <MarkdownField
              key={editorKey}
              value={draft.body}
              onChange={(body) => setField("body", body)}
              onUpload={app.remoteReady ? app.uploadImage : undefined}
              uploadContext={{ title: t("notes.title"), date: draft.date || localDateString(new Date()) }}
              placeholder={t("notes.placeholder")}
              site={app.site}
            />
          </div>
        </div>

        {errorIssues.length > 0 && (
          <div id={issuesId} className="banner bad" role="alert">
            {errorIssues.map((issue, index) => (
              <div key={index}>· {issueText(issue)}</div>
            ))}
          </div>
        )}
        {warningIssues.length > 0 && (
          <div className="banner warn" role="status">
            {warningIssues.map((issue, index) => (
              <div key={index}>· {issueText(issue)}</div>
            ))}
          </div>
        )}

        <div className="row">
          <button className="btn btn--primary" onClick={save}>
            {editingSlug ? t("notes.update") : t("notes.save")}
          </button>
          <span className="small" role="status" aria-live="polite">
            {saved ? t("notes.saved") : ""}
          </span>
        </div>
      </section>

      <section className="notes-book" aria-label={t("notes.title")}>
        {pendingDeletions.length > 0 && (
          <div className="note-ghosts" role="status">
            <span className="small muted">{t("notes.pendingDeletions")}</span>
            {pendingDeletions.map((noteSlug) => (
              <span className="note-ghosts__item" key={noteSlug}>
                <span className="mono small">{noteSlug}</span>
                <button className="btn btn--sm btn--ghost" onClick={() => discard(noteSlug)}>
                  {t("notes.discard")}
                </button>
              </span>
            ))}
          </div>
        )}

        {notes.length === 0 ? (
          <div className="card muted note-empty">{t("notes.empty")}</div>
        ) : (
          grouped.map((month) => (
            <section className="note-month" key={month.month} aria-labelledby={`note-month-${month.month}`}>
              <h2 id={`note-month-${month.month}`} className="note-month__title">
                {formatMonth(month.month, locale)}
              </h2>
              {month.days.map((day) => (
                <div className="note-day" key={day.date}>
                  <time className="note-day__label" dateTime={day.date}>
                    {formatDay(day.date, locale)}
                  </time>
                  <div className="note-day__items">
                    {day.notes.map((note) => {
                      const pending = pendingSlugs.has(note.slug);
                      return (
                        <article className="note-card" key={note.slug} aria-label={note.date}>
                          {pending && (
                            <div className="note-card__meta">
                              <span className="badge pending">{t("notes.pending")}</span>
                            </div>
                          )}
                          <NoteMarkdown markdown={note.body} />
                          <div className="note-card__actions">
                            <button className="btn btn--sm btn--secondary" onClick={() => startEdit(note)}>
                              {t("notes.edit")}
                            </button>
                            {pending && (
                              <button className="btn btn--sm btn--ghost" onClick={() => discard(note.slug)}>
                                {t("notes.discard")}
                              </button>
                            )}
                            <button
                              className="btn btn--sm btn--ghost btn-danger"
                              disabled={!app.remoteReady}
                              title={app.remoteBlockedReason ?? undefined}
                              onClick={() => {
                                setConfirmAction({
                                  message: t("notes.confirmDelete", { date: note.date }),
                                  run: () => {
                                    app.deleteNote(note.slug);
                                    if (editingSlug === note.slug) {
                                      dismissUnsavedGuard();
                                      go("notes");
                                    }
                                  },
                                });
                              }}
                            >
                              {t("notes.delete")}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              ))}
            </section>
          ))
        )}
      </section>
      <ConfirmDialog
        open={confirmAction !== null}
        title={t("common.confirm")}
        message={confirmAction?.message ?? ""}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          const action = confirmAction;
          setConfirmAction(null);
          action?.run();
        }}
      />
    </>
  );
}
