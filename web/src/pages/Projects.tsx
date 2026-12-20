import { useState } from "react";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";

export function Projects({ app }: { app: AppApi; go?: (path: string) => void }) {
  const projects = app.state?.projects ?? [];
  const [confirmDelete, setConfirmDelete] = useState<{ slug: string; message: string } | null>(null);

  return (
    <>
      <div className="row" style={{ marginBottom: 6 }}>
        <h1 className="grow" style={{ margin: 0 }}>
          {t("projects.title")}
        </h1>
        <a className="btn btn-primary btn-sm" href="#/projects/new" data-tour="new-project">
          {t("projects.new")}
        </a>
      </div>
      <p className="lede">{t("overview.tip")}</p>

      {projects.length === 0 ? (
        <div className="card muted">{t("projects.empty")}</div>
      ) : (
        <div className="list">
          {projects.map((project) => (
            <div className="item" key={project.slug}>
              <div className="grow">
                <div className="title">{project.title || t("posts.untitled")}</div>
                <div className="meta">
                  #{project.order} · {project.slug}
                  {project.link ? ` · ${project.link}` : ""}
                </div>
              </div>
              <a className="btn btn-sm" href={`#/projects/${project.slug}`}>
                {t("common.edit")}
              </a>
              <button
                type="button"
                className="btn btn-sm btn-ghost btn-danger"
                aria-label={`${t("common.delete")} ${project.title || project.slug}`}
                disabled={!app.remoteReady}
                title={app.remoteBlockedReason ?? undefined}
                onClick={() => {
                  const translationCount = Object.keys(project.translations ?? {}).length;
                  const message = translationCount > 0
                    ? t("projects.confirmDeleteWithTranslations", { title: project.title || project.slug, count: translationCount })
                    : t("projects.confirmDelete", { title: project.title || project.slug });
                  setConfirmDelete({ slug: project.slug, message });
                }}
              >
                {t("common.delete")}
              </button>
            </div>
          ))}
        </div>
      )}
      <ConfirmDialog
        open={confirmDelete !== null}
        title={t("common.delete")}
        message={confirmDelete?.message ?? ""}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          const slug = confirmDelete?.slug;
          setConfirmDelete(null);
          if (slug) app.deleteProject(slug);
        }}
      />
    </>
  );
}
