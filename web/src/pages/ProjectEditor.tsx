import { useEffect, useId, useMemo, useState } from "react";
import { validateProject, type Issue, type Project } from "@colophon/core";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ContentLanguageBar } from "../components/ContentLanguageBar";
import { MarkdownField } from "../components/MarkdownField";
import { UploadButton } from "../components/UploadButton";
import { focusFirstIssue, useFocusField } from "../lib/focus-field";
import { issueTargetsField, projectSlugFromTitle, translationLocaleFromPath, uniqueSlug } from "../lib/editor-issues";
import { t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";
import { dismissUnsavedGuard, useUnsavedGuard } from "../lib/useUnsavedGuard";
import {
  PRIMARY_VIEW,
  addTranslationCopy,
  removeTranslation,
  resolvePrimaryLanguage,
  updateTranslation,
} from "../lib/content-localization";

interface Props {
  app: AppApi;
  slug: string | null;
  go: (path: string) => void;
}

export function ProjectEditor({ app, slug, go }: Props) {
  const existing = slug ? app.state?.projects.find((project) => project.slug === slug) : undefined;
  const [project, setProject] = useState<Project>(existing ?? blankProject());
  const [draftSlug, setDraftSlug] = useState(existing?.slug ?? "");
  const [lastEnd, setLastEnd] = useState(existing?.end && existing.end !== "present" ? existing.end : "");
  const [issues, setIssues] = useState<Issue[]>([]);
  const [pendingRemoveLocale, setPendingRemoveLocale] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [activeLanguage, setActiveLanguage] = useState(PRIMARY_VIEW);
  const issuesId = useId();
  const datesIssuesId = useId();
  const themeLanguages = app.site?.manifest.languages ?? [];
  const siteLang = typeof app.state?.options?.lang === "string"
    ? app.state.options.lang
    : themeLanguages[0];
  const primaryLang = resolvePrimaryLanguage(project.lang, siteLang, themeLanguages);
  const translations = project.translations ?? {};
  const translationLocale = activeLanguage !== PRIMARY_VIEW && translations[activeLanguage] ? activeLanguage : "";
  const translation = translationLocale ? translations[translationLocale]! : null;

  useUnsavedGuard(dirty, persist);
  useFocusField();
  useEffect(() => app.beginFormSession(), [app.beginFormSession]);

  const hasError = (field: string) =>
    issueTargetsField(issues.filter((issue) => issue.level === "error"), field, translationLocale);
  const hasIssue = (field: string) => issueTargetsField(issues, field, translationLocale);
  const missing = Boolean(slug) && app.state !== null && !existing;
  const defaultSlug = useMemo(() => {
    const base = projectSlugFromTitle(project.title);
    return uniqueSlug(
      base,
      (app.state?.projects ?? []).filter((item) => item.slug !== slug).map((item) => item.slug),
    );
  }, [project.title, app.state?.projects, slug]);

  // 日期顺序之类的提醒在保存前就要看得见，所以直接按当前值校验 start / end 两个字段
  const dateIssues = validateProject({
    ...project,
    slug: draftSlug || project.slug || "project",
    order: 0,
  }).filter((issue) => issue.path.endsWith("#start") || issue.path.endsWith("#end"));
  const dateHasError = (field: string) =>
    dateIssues.some((issue) => issue.level === "error" && issue.path.endsWith(`#${field}`));
  const dateDescribedBy = (field: string) => {
    const ids: string[] = [];
    if (dateIssues.some((issue) => issue.path.endsWith(`#${field}`))) ids.push(datesIssuesId);
    if (hasIssue(field)) ids.push(issuesId);
    return ids.length > 0 ? ids.join(" ") : undefined;
  };
  const present = project.end === "present";

  const set = <K extends keyof Project>(key: K, value: Project[K]) => {
    setProject((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const setLocalized = (field: "title" | "description" | "body", value: string) => {
    if (translationLocale) {
      setProject((prev) => ({
        ...prev,
        translations: updateTranslation(prev.translations, translationLocale, { [field]: value }),
      }));
      setDirty(true);
    } else {
      set(field, value);
    }
  };

  const changePrimaryLanguage = (lang: string) => {
    setProject((prev) => ({ ...prev, lang }));
    setDirty(true);
  };

  const addLanguage = (locale: string) => {
    const next = addTranslationCopy(project, project.translations, locale);
    if (!next) return;
    setProject((prev) => ({ ...prev, translations: next }));
    setActiveLanguage(locale);
    setDirty(true);
  };

  const removeLanguage = (locale: string) => {
    setPendingRemoveLocale(locale);
  };

  const confirmRemoveLanguage = (locale: string) => {
    setProject((prev) => ({ ...prev, translations: removeTranslation(prev.translations, locale) }));
    if (activeLanguage === locale) setActiveLanguage(PRIMARY_VIEW);
    setDirty(true);
  };

  function persist(): boolean {
    const nextTranslations = project.translations && Object.keys(project.translations).length > 0 ? project.translations : undefined;
    const candidate: Project = {
      ...project,
      slug: (draftSlug || slug || defaultSlug).trim(),
      order: Number(project.order) || 0,
      lang: primaryLang,
      translations: nextTranslations,
    };
    const found = validateProject(candidate);
    if ((app.state?.projects ?? []).some((item) => item.slug === candidate.slug && item.slug !== slug)) {
      found.push({
        level: "error",
        path: `projects/${candidate.slug}.md#slug`,
        code: "slug_taken",
        message: t("editor.slugTaken"),
      });
    }
    setIssues(found);
    if (found.some((issue) => issue.level === "error")) {
      const first = found.find((issue) => issue.level === "error");
      const locale = first ? translationLocaleFromPath(first.path) : null;
      if (locale && project.translations?.[locale]) {
        setActiveLanguage(locale);
        requestAnimationFrame(() => focusFirstIssue(found));
      } else {
        focusFirstIssue(found);
      }
      return false;
    }
    if (!app.saveProject(candidate, slug)) return false;
    setDirty(false);
    dismissUnsavedGuard();
    return true;
  }

  const save = () => {
    if (persist()) go("projects");
  };

  if (missing) {
    return (
      <>
        <div className="row" style={{ marginBottom: 6 }}>
          <h1 className="grow" style={{ margin: 0 }}>{t("editor.notFoundTitle")}</h1>
          <button className="btn btn-sm" onClick={() => go("projects")}>{t("editor.backToList")}</button>
        </div>
        <div className="card"><p style={{ margin: 0 }}>{t("editor.notFoundProject")}</p></div>
      </>
    );
  }

  return (
    <>
      <div className="row" style={{ marginBottom: 6 }}>
        <h1 className="grow" style={{ margin: 0 }}>
          {slug ? t("common.edit") : t("projects.new")}
        </h1>
        <button className="btn btn-sm" onClick={() => go("projects")}>
          {t("editor.cancel")}
        </button>
      </div>
      <p className="lede">{t("overview.tip")}</p>

      <section className="card stack" id="language-fields" role="tabpanel" aria-label={t("editor.language")}>
        <ContentLanguageBar
          primaryLang={primaryLang}
          translations={translations}
          active={translationLocale || PRIMARY_VIEW}
          supported={themeLanguages}
          onPrimaryChange={changePrimaryLanguage}
          onActiveChange={setActiveLanguage}
          onAdd={addLanguage}
          onRemove={removeLanguage}
        />

        <div className="field">
          <label htmlFor="title">{t("editor.title")}</label>
          <input autoComplete="off" name="title"
            id="title"
            className="input"
            value={translation ? translation.title : project.title}
            aria-invalid={hasError("title") || undefined}
            aria-describedby={hasIssue("title") ? issuesId : undefined}
            onChange={(e) => setLocalized("title", e.target.value)}
          />
        </div>

        <div className="row" style={{ alignItems: "flex-start" }}>
          <div className="field grow">
            <label htmlFor="slug">{t("editor.slug")}</label>
            <input autoComplete="off" name="slug"
              id="slug"
              className="input mono"
              value={draftSlug}
              placeholder={defaultSlug}
              aria-invalid={hasError("slug") || undefined}
              aria-describedby={hasIssue("slug") ? issuesId : undefined}
              onChange={(e) => {
                setDraftSlug(e.target.value.toLowerCase());
                setDirty(true);
              }}
            />
          </div>
          <div className="field" style={{ width: 120 }}>
            <label htmlFor="order">{t("projects.order")}</label>
            <input autoComplete="off" name="order"
              id="order"
              className="input"
              type="number"
              value={project.order}
              aria-invalid={hasError("order") || undefined}
              aria-describedby={hasIssue("order") ? issuesId : undefined}
              onChange={(e) => set("order", Number(e.target.value))}
            />
          </div>
        </div>

        <div className="project-dates-block">
          <div className="project-dates">
            <div className="field">
              <label htmlFor="start-month">{t("projects.start")}</label>
              <input autoComplete="off" name="start-month"
                id="start-month"
                className="input"
                type="month"
                value={project.start ?? ""}
                aria-invalid={dateHasError("start") || hasError("start") || undefined}
                aria-describedby={dateDescribedBy("start")}
                onChange={(e) => set("start", e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="end-month">{t("projects.end")}</label>
              <input autoComplete="off" name="end-month"
                id="end-month"
                className="input"
                type="month"
                value={present ? lastEnd : project.end ?? ""}
                disabled={present}
                aria-invalid={dateHasError("end") || hasError("end") || undefined}
                aria-describedby={dateDescribedBy("end")}
                onChange={(e) => {
                  setLastEnd(e.target.value);
                  set("end", e.target.value);
                }}
              />
            </div>
            <label className="check-label" htmlFor="end-present">
              <input autoComplete="off" name="end-present"
                id="end-present"
                type="checkbox"
                checked={present}
                onChange={(e) => {
                  if (e.target.checked) {
                    if (project.end && project.end !== "present") setLastEnd(project.end);
                    set("end", "present");
                  } else {
                    set("end", lastEnd);
                  }
                }}
              />
              <span>{t("projects.present")}</span>
            </label>
          </div>
          <span className="hint">{t("projects.datesHint")}</span>
          {dateIssues.length > 0 && (
            <div
              id={datesIssuesId}
              className="date-issues"
              role={dateIssues.some((issue) => issue.level === "error") ? "alert" : "status"}
            >
              {dateIssues.map((issue, index) => (
                <span key={index} className={issue.level === "error" ? "error-text" : "warn-text"}>
                  {issue.message}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="field">
          <label htmlFor="link">{t("projects.link")}</label>
          <input autoComplete="off" name="link"
            id="link"
            className="input"
            value={project.link}
            placeholder="https://…"
            aria-invalid={hasError("link") || undefined}
            aria-describedby={hasIssue("link") ? issuesId : undefined}
            onChange={(e) => set("link", e.target.value)}
          />
        </div>

        <div className="row" style={{ alignItems: "flex-start" }}>
          <div className="field grow">
            <label htmlFor="desc">{t("projects.desc")}</label>
            <input autoComplete="off" name="desc"
              id="desc"
              className="input"
              value={translation ? translation.description : project.description}
              onChange={(e) => setLocalized("description", e.target.value)}
            />
          </div>
          <div className="field grow">
            <label htmlFor="cover">{t("projects.cover")}</label>
            <div className="row">
              <input autoComplete="off" name="cover"
                id="cover"
                className="input grow"
                value={project.cover}
                placeholder="https://…"
                aria-invalid={hasError("cover") || undefined}
                aria-describedby={hasIssue("cover") ? issuesId : undefined}
                onChange={(e) => set("cover", e.target.value)}
              />
              <UploadButton
                unavailableReason={app.remoteBlockedReason}
                context={{ title: project.title }}
                onUpload={app.uploadImage}
                onDone={(path) => set("cover", path)}
              />
            </div>
          </div>
        </div>

        <div className="field">
          <label id="project-body-label">{t("projects.body")}</label>
          <div id="body" tabIndex={-1} className="focus-anchor" role="group" aria-labelledby="project-body-label">
            <MarkdownField
              key={`body-${translationLocale || "primary"}`}
              value={translation ? translation.body : project.body}
              onChange={(body) => setLocalized("body", body)}
              onUpload={app.remoteReady ? app.uploadImage : undefined}
              uploadContext={{ title: translation ? translation.title : project.title }}
              placeholder={t("editor.bodyPlaceholder")}
              site={app.site}
            />
          </div>
        </div>
      </section>

      {issues.length > 0 && (
        <div id={issuesId} className="banner bad" role="alert" style={{ marginTop: 14 }}>
          {issues.map((issue, index) => (
            <div key={index}>· {issue.message}</div>
          ))}
        </div>
      )}

      <div className="row" style={{ marginTop: 16 }}>
        <button className="btn btn-primary" onClick={save}>
          {t("editor.save")}
        </button>
      </div>
      <ConfirmDialog
        open={pendingRemoveLocale !== null}
        title={t("editor.removeLanguageConfirm")}
        message={t("editor.removeLanguageConfirm")}
        onCancel={() => setPendingRemoveLocale(null)}
        onConfirm={() => {
          const locale = pendingRemoveLocale;
          setPendingRemoveLocale(null);
          if (locale) confirmRemoveLanguage(locale);
        }}
      />
    </>
  );
}

function blankProject(): Project {
  return { slug: "", title: "", cover: "", link: "", description: "", order: 1, start: "", end: "", body: "" };
}
