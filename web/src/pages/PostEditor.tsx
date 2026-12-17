import { useEffect, useId, useState } from "react";
import { validatePost, type Issue, type Post } from "@colophon/core";
import { MarkdownField } from "../components/MarkdownField";
import { TagInput } from "../components/TagInput";
import { UploadButton } from "../components/UploadButton";
import { useFocusField } from "../lib/focus-field";
import { t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";
import { dismissUnsavedGuard, useUnsavedGuard } from "../lib/useUnsavedGuard";
import { localDateString } from "../lib/notes-view";

interface Props {
  app: AppApi;
  slug: string | null;
  go: (path: string) => void;
}

export function PostEditor({ app, slug, go }: Props) {
  const existing = slug ? app.state?.posts.find((post) => post.slug === slug) : undefined;
  const [post, setPost] = useState<Post>(existing ?? blankPost());
  const [issues, setIssues] = useState<Issue[]>([]);
  const [draftSlug, setDraftSlug] = useState(existing?.slug ?? "");
  const [dirty, setDirty] = useState(false);
  const issuesId = useId();

  useUnsavedGuard(dirty, persist);
  useFocusField();
  useEffect(() => app.beginFormSession(), [app.beginFormSession]);

  const hasError = (field: string) => issues.some((issue) => issue.level === "error" && issue.path.endsWith(`#${field}`));
  const hasIssue = (field: string) => issues.some((issue) => issue.path.endsWith(`#${field}`));
  const missing = Boolean(slug) && app.state !== null && !existing;

  const set = <K extends keyof Post>(key: K, value: Post[K]) => {
    setPost((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };

  function persist(): boolean {
    const candidate: Post = {
      ...post,
      slug: (draftSlug || slug || makeSlug(post.published)).trim(),
    };
    const found = validatePost(candidate);
    setIssues(found);
    if (found.some((issue) => issue.level === "error")) return false;
    if (!app.savePost(candidate)) return false;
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

      <section className="card stack">
        <div className="field">
          <label htmlFor="title">{t("editor.title")}</label>
          <input
            id="title"
            className="input"
            value={post.title}
            aria-invalid={hasError("title") || undefined}
            aria-describedby={hasIssue("title") ? issuesId : undefined}
            onChange={(e) => set("title", e.target.value)}
          />
        </div>

        <div className="row" style={{ alignItems: "flex-start" }}>
          <div className="field grow">
            <label htmlFor="slug">{t("editor.slug")}</label>
            <input
              id="slug"
              className="input mono"
              value={draftSlug}
              placeholder={makeSlug(post.published)}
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
            <input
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
          <input
            id="desc"
            className="input"
            value={post.description}
            aria-describedby={hasIssue("description") ? issuesId : undefined}
            onChange={(e) => set("description", e.target.value)}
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
              <input
                id="cover"
                className="input grow"
                value={post.cover}
                placeholder="https://…"
                aria-invalid={hasError("cover") || undefined}
                aria-describedby={hasIssue("cover") ? issuesId : undefined}
                onChange={(e) => set("cover", e.target.value)}
              />
              <UploadButton
                context={{ title: post.title, date: post.published }}
                onUpload={app.uploadImage}
                onDone={(path) => set("cover", path)}
              />
            </div>
          </div>
        </div>

        <div className="field">
          <label>{t("editor.body")}</label>
          <div id="body" tabIndex={-1} className="focus-anchor">
            <MarkdownField
              value={post.body}
              onChange={(body) => set("body", body)}
              onUpload={app.uploadImage}
              uploadContext={{ title: post.title, date: post.published }}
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
        <button className="btn btn-primary" onClick={save}>
          {t("editor.save")}
        </button>
      </div>
    </>
  );
}

function blankPost(): Post {
  const today = localDateString(new Date());
  return { slug: "", title: "", published: today, description: "", tags: [], cover: "", body: "" };
}

function makeSlug(date: string): string {
  const suffix = Math.random().toString(36).slice(2, 6);
  return `post-${date.replace(/-/g, "")}-${suffix}`;
}
