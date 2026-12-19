import { useState } from "react";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";

export function Posts({ app }: { app: AppApi; go?: (path: string) => void }) {
  const posts = app.state?.posts ?? [];
  const [confirmDelete, setConfirmDelete] = useState<{ slug: string; message: string } | null>(null);

  return (
    <>
      <div className="row" style={{ marginBottom: 6 }}>
        <h1 className="grow" style={{ margin: 0 }}>
          {t("posts.title")}
        </h1>
        <a className="btn btn-primary btn-sm" href="#/posts/new" data-tour="new-post">
          {t("posts.new")}
        </a>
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
              <a className="btn btn-sm" href={`#/posts/${post.slug}`}>
                {t("common.edit")}
              </a>
              <button
                type="button"
                className="btn btn-sm btn-ghost btn-danger"
                aria-label={`${t("common.delete")} ${post.title || post.slug}`}
                disabled={!app.remoteReady}
                title={app.remoteBlockedReason ?? undefined}
                onClick={() => {
                  const translationCount = Object.keys(post.translations ?? {}).length;
                  const message = translationCount > 0
                    ? t("posts.confirmDeleteWithTranslations", { title: post.title || post.slug, count: translationCount })
                    : t("posts.confirmDelete", { title: post.title || post.slug });
                  setConfirmDelete({ slug: post.slug, message });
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
          if (slug) app.deletePost(slug);
        }}
      />
    </>
  );
}
