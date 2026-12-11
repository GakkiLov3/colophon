import { t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";

export function Projects({ app, go }: { app: AppApi; go: (path: string) => void }) {
  const projects = app.state?.projects ?? [];

  return (
    <>
      <div className="row" style={{ marginBottom: 6 }}>
        <h1 className="grow" style={{ margin: 0 }}>
          {t("projects.title")}
        </h1>
        <button className="btn btn-primary btn-sm" onClick={() => go("projects/new")}>
          {t("projects.new")}
        </button>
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
              <button className="btn btn-sm" onClick={() => go(`projects/${project.slug}`)}>
                {t("common.edit")}
              </button>
              <button
                className="btn btn-sm btn-ghost btn-danger"
                onClick={() => {
                  if (confirm(t("projects.confirmDelete", { title: project.title || project.slug }))) {
                    app.deleteProject(project.slug);
                  }
                }}
              >
                {t("common.delete")}
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
