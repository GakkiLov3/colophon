import { t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";

export function Posts({ app, go }: { app: AppApi; go: (path: string) => void }) {
  const posts = app.state?.posts ?? [];

  return (
    <>
      <div className="row" style={{ marginBottom: 6 }}>
        <h1 className="grow" style={{ margin: 0 }}>
          {t("posts.title")}
        </h1>
        <button className="btn btn-primary btn-sm" onClick={() => go("posts/new")}>
          {t("posts.new")}
        </button>
      </div>
      <p className="lede">{t("overview.tip")}</p>

      {posts.length === 0 ? (
        <div className="card muted">{t("posts.empty")}</div>
      ) : (
        <div className="list">
          {posts.map((post) => (
            <div className="item" key={post.slug}>
              <div className="grow">
                <div className="title">{post.title || t("posts.untitled")}</div>
                <div className="meta">
                  {post.published} · {post.slug}
                  {post.tags.length > 0 ? ` · ${post.tags.join(" / ")}` : ""}
                </div>
              </div>
              <button className="btn btn-sm" onClick={() => go(`posts/${post.slug}`)}>
                {t("common.edit")}
              </button>
              <button
                className="btn btn-sm btn-ghost btn-danger"
                onClick={() => {
                  if (confirm(t("posts.confirmDelete", { title: post.title || post.slug }))) {
                    app.deletePost(post.slug);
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
