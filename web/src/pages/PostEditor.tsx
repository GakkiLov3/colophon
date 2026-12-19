import { useEffect, useId, useMemo, useState } from "react";
import { validatePost, type Issue, type Post } from "@colophon/core";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ContentLanguageBar } from "../components/ContentLanguageBar";
import { MarkdownField } from "../components/MarkdownField";
import { TagInput } from "../components/TagInput";
import { UploadButton } from "../components/UploadButton";
import { focusFirstIssue, useFocusField } from "../lib/focus-field";
import { issueTargetsField, translationLocaleFromPath, uniqueSlug } from "../lib/editor-issues";
import { t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";
import { dismissUnsavedGuard, useUnsavedGuard } from "../lib/useUnsavedGuard";
import { localDateString } from "../lib/notes-view";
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

export function PostEditor({ app, slug, go }: Props) {
  const existing = slug ? app.state?.posts.find((post) => post.slug === slug) : undefined;
  const [post, setPost] = useState<Post>(existing ?? blankPost());
  const [issues, setIssues] = useState<Issue[]>([]);
  const [pendingRemoveLocale, setPendingRemoveLocale] = useState<string | null>(null);
  const [draftSlug, setDraftSlug] = useState(existing?.slug ?? "");
  const [dirty, setDirty] = useState(false);
  const [activeLanguage, setActiveLanguage] = useState(PRIMARY_VIEW);
  const issuesId = useId();
  const themeLanguages = app.site?.manifest.languages ?? [];
  const siteLang = typeof app.state?.options?.lang === "string"
    ? app.state.options.lang
    : themeLanguages[0];
  const primaryLang = resolvePrimaryLanguage(post.lang, siteLang, themeLanguages);
  const translations = post.translations ?? {};
  const translationLocale = activeLanguage !== PRIMARY_VIEW && translations[activeLanguage] ? activeLanguage : "";
  const translation = translationLocale ? translations[translationLocale]! : null;

  useUnsavedGuard(dirty, persist);
  useFocusField();
  useEffect(() => app.beginFormSession(), [app.beginFormSession]);

  const hasError = (field: string) =>
    issueTargetsField(issues.filter((issue) => issue.level === "error"), field, translationLocale);
  const hasIssue = (field: string) => issueTargetsField(issues, field, translationLocale);
  const missing = Boolean(slug) && app.state !== null && !existing;
  const baseDefaultSlug = useMemo(() => makeSlug(post.published, post.title), [post.published, post.title]);
  const defaultSlug = useMemo(
    () => uniqueSlug(baseDefaultSlug, (app.state?.posts ?? []).filter((item) => item.slug !== slug).map((item) => item.slug)),
    [baseDefaultSlug, app.state?.posts, slug],
  );

  const set = <K extends keyof Post>(key: K, value: Post[K]) => {
    setPost((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  const setLocalized = (field: "title" | "description" | "body", value: string) => {
    if (translationLocale) {
      setPost((prev) => ({
        ...prev,
        translations: updateTranslation(prev.translations, translationLocale, { [field]: value }),
      }));
      setDirty(true);
    } else {
      set(field, value);
    }
  };

  const changePrimaryLanguage = (lang: string) => {
    setPost((prev) => ({ ...prev, lang }));
    setDirty(true);
  };

  const addLanguage = (locale: string) => {
    const next = addTranslationCopy(post, post.translations, locale);
    if (!next) return;
    setPost((prev) => ({ ...prev, translations: next }));
    setActiveLanguage(locale);
    setDirty(true);
  };

  const removeLanguage = (locale: string) => {
    setPendingRemoveLocale(locale);
  };

  const confirmRemoveLanguage = (locale: string) => {
    setPost((prev) => ({ ...prev, translations: removeTranslation(prev.translations, locale) }));
    if (activeLanguage === locale) setActiveLanguage(PRIMARY_VIEW);
    setDirty(true);
  };

  function persist(): boolean {
    const nextTranslations = post.translations && Object.keys(post.translations).length > 0 ? post.translations : undefined;
    const candidate: Post = {
      ...post,
      slug: (draftSlug || slug || defaultSlug).trim(),
      lang: primaryLang,
      translations: nextTranslations,
    };
    const found = validatePost(candidate);
    if ((app.state?.posts ?? []).some((item) => item.slug === candidate.slug && item.slug !== slug)) {
      found.push({
        level: "error",
        path: `posts/${candidate.slug}.md#slug`,
        code: "slug_taken",
        message: t("editor.slugTaken"),
      });
    }
    setIssues(found);
    if (found.some((issue) => issue.level === "error")) {
      const first = found.find((issue) => issue.level === "error");
      const locale = first ? translationLocaleFromPath(first.path) : null;
      if (locale && post.translations?.[locale]) {
        setActiveLanguage(locale);
        requestAnimationFrame(() => focusFirstIssue(found));
      } else {
        focusFirstIssue(found);
      }
      return false;
    }
    if (!app.savePost(candidate, slug)) return false;
    setDirty(false);
    dismissUnsavedGuard();
    return true;
  }

  const save = () => {
    if (persist()) go("posts");
  };

  if (missing) {
    return (
      <>
        <div className="row" style={{ marginBottom: 6 }}>
          <h1 className="grow" style={{ margin: 0 }}>{t("editor.notFoundTitle")}</h1>
          <button className="btn btn-sm" onClick={() => go("posts")}>{t("editor.backToList")}</button>
        </div>
        <div className="card"><p style={{ margin: 0 }}>{t("editor.notFoundPost")}</p></div>
      </>
    );
  }

  return (
    <>
      <div className="row" style={{ marginBottom: 6 }}>
        <h1 className="grow" style={{ margin: 0 }}>
          {slug ? t("editor.edit") : t("editor.new")}
        </h1>
        <button className="btn btn-sm" onClick={() => go("posts")}>
          {t("editor.cancel")}
        </button>
      </div>
      <p className="lede">{t("overview.tip")}</p>

      <section className="card stack" id="language-fields" data-tour="editor-form" role="tabpanel" aria-label={t("editor.language")}>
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
            value={translation ? translation.title : post.title}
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
            <span className="hint">{t("editor.slugHint")}</span>
          </div>
          <div className="field">
            <label htmlFor="date">{t("editor.date")}</label>
            <input autoComplete="off" name="date"
              id="date"
              className="input"
              type="date"
              value={post.published}
              aria-invalid={hasError("published") || undefined}
              aria-describedby={hasIssue("published") ? issuesId : undefined}
              onChange={(e) => set("published", e.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="desc">{t("editor.desc")}</label>
          <input autoComplete="off" name="desc"
            id="desc"
            className="input"
            value={translation ? translation.description : post.description}
            aria-describedby={hasIssue("description") ? issuesId : undefined}
            onChange={(e) => setLocalized("description", e.target.value)}
          />
        </div>

        <div className="row" style={{ alignItems: "flex-start" }}>
          <div className="field grow">
            <label htmlFor="tag-entry">{t("editor.tags")}</label>
            <TagInput value={post.tags} onChange={(tags) => set("tags", tags)} />
            <span className="hint">{t("editor.tagsHint")}</span>
          </div>
          <div className="field grow">
            <label htmlFor="cover">{t("editor.cover")}</label>
            <div className="row">
              <input autoComplete="off" name="cover"
                id="cover"
                className="input grow"
                value={post.cover}
                placeholder="https://…"
                aria-invalid={hasError("cover") || undefined}
                aria-describedby={hasIssue("cover") ? issuesId : undefined}
                onChange={(e) => set("cover", e.target.value)}
              />
              <UploadButton
                unavailableReason={app.remoteBlockedReason}
                context={{ title: post.title, date: post.published }}
                onUpload={app.uploadImage}
                onDone={(path) => set("cover", path)}
              />
            </div>
          </div>
        </div>

        <div className="field">
          <label id="post-body-label">{t("editor.body")}</label>
          <div id="body" tabIndex={-1} className="focus-anchor" role="group" aria-labelledby="post-body-label">
            <MarkdownField
              key={`body-${translationLocale || "primary"}`}
              value={translation ? translation.body : post.body}
              onChange={(body) => setLocalized("body", body)}
              onUpload={app.remoteReady ? app.uploadImage : undefined}
              uploadContext={{ title: translation ? translation.title : post.title, date: post.published }}
              placeholder={t("editor.bodyPlaceholder")}
              site={app.site}
            />
          </div>
        </div>
      </section>

      {issues.length > 0 && (
        <div id={issuesId} className="banner bad" role="alert" style={{ marginTop: 14 }}>
          {issues.map((issue, index) => (
            <div key={index}>
              · {issue.message}
              {issue.hint ? <span className="hint"> — {issue.hint}</span> : null}
            </div>
          ))}
        </div>
      )}

      <div className="row" style={{ marginTop: 16 }}>
        <button type="button" className="btn btn-primary" data-tour="post-save" onClick={save}>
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

function blankPost(): Post {
  const today = localDateString(new Date());
  return { slug: "", title: "", published: today, description: "", tags: [], cover: "", body: "" };
}

function makeSlug(date: string, title: string): string {
  // 同一个标题与日期始终给出同一个可读候选 slug，避免创建后或重渲染时 placeholder 抖动。
  let hash = 2166136261;
  const source = `${title.trim().toLowerCase()}|${date}`;
  for (let i = 0; i < source.length; i += 1) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `post-${date.replace(/-/g, "")}-${(hash >>> 0).toString(36).slice(0, 4).padStart(4, "0")}`;
}
