import { useState } from "react";
import { validateProject, type Issue, type Project } from "@colophon/core";
import { MarkdownField } from "../components/MarkdownField";
import { UploadButton } from "../components/UploadButton";
import { t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";

interface Props {
  app: AppApi;
  slug: string | null;
  go: (path: string) => void;
}

export function ProjectEditor({ app, slug, go }: Props) {
  const existing = slug ? app.state?.projects.find((project) => project.slug === slug) : undefined;
  const [project, setProject] = useState<Project>(existing ?? blankProject());
  const [draftSlug, setDraftSlug] = useState(existing?.slug ?? "");
  const [issues, setIssues] = useState<Issue[]>([]);

  const set = <K extends keyof Project>(key: K, value: Project[K]) =>
    setProject((prev) => ({ ...prev, [key]: value }));

  const save = () => {
    const candidate: Project = {
      ...project,
      slug: (draftSlug || slug || `project-${Math.random().toString(36).slice(2, 6)}`).trim(),
      order: Number(project.order) || 0,
    };
    const found = validateProject(candidate);
    setIssues(found);
    if (found.some((issue) => issue.level === "error")) return;
    app.saveProject(candidate);
    go("projects");
  };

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

      <section className="card stack">
        <div className="field">
          <label htmlFor="title">{t("editor.title")}</label>
          <input id="title" className="input" value={project.title} onChange={(e) => set("title", e.target.value)} />
        </div>

        <div className="row" style={{ alignItems: "flex-start" }}>
          <div className="field grow">
            <label htmlFor="slug">{t("editor.slug")}</label>
            <input
              id="slug"
              className="input mono"
              value={draftSlug}
              onChange={(e) => setDraftSlug(e.target.value.toLowerCase())}
            />
          </div>
          <div className="field" style={{ width: 120 }}>
            <label htmlFor="order">{t("projects.order")}</label>
            <input
              id="order"
              className="input"
              type="number"
              value={project.order}
              onChange={(e) => set("order", Number(e.target.value))}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="link">{t("projects.link")}</label>
          <input
            id="link"
            className="input"
            value={project.link}
            placeholder="https://…"
            onChange={(e) => set("link", e.target.value)}
          />
        </div>

        <div className="row" style={{ alignItems: "flex-start" }}>
          <div className="field grow">
            <label htmlFor="desc">{t("projects.desc")}</label>
            <input
              id="desc"
              className="input"
              value={project.description}
              onChange={(e) => set("description", e.target.value)}
            />
          </div>
          <div className="field grow">
            <label htmlFor="cover">{t("projects.cover")}</label>
            <div className="row">
              <input
                id="cover"
                className="input grow"
                value={project.cover}
                placeholder="https://…"
                onChange={(e) => set("cover", e.target.value)}
              />
              <UploadButton onUpload={app.uploadImage} onDone={(path) => set("cover", path)} />
            </div>
          </div>
        </div>

        <div className="field">
          <label>{t("projects.body")}</label>
          <MarkdownField
            value={project.body}
            onChange={(body) => set("body", body)}
            onUpload={app.uploadImage}
            placeholder={t("editor.bodyPlaceholder")}
          />
        </div>
      </section>

      {issues.length > 0 && (
        <div className="banner bad" style={{ marginTop: 14 }}>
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
    </>
  );
}

function blankProject(): Project {
  return { slug: "", title: "", cover: "", link: "", description: "", order: 1, body: "" };
}
