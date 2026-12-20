import { useEffect, useId, useState } from "react";
import { isWechatSocialName, validateProfile, type Issue, type Profile } from "@colophon/core";
import { UploadButton } from "../components/UploadButton";
import { t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";
import { useUnsavedGuard } from "../lib/useUnsavedGuard";
import { focusFirstIssue } from "../lib/focus-field";

export function ProfileEditor({ app }: { app: AppApi }) {
  const initial = app.state?.profile;
  const [profile, setProfile] = useState<Profile>(initial ?? emptyProfile());
  const [issues, setIssues] = useState<Issue[]>([]);
  const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);
  const issuesId = useId();

  useUnsavedGuard(dirty, persist);
  useEffect(() => app.beginFormSession(), [app.beginFormSession]);

  if (!initial) return null;

  const hasError = (path: string) => issues.some((issue) => issue.level === "error" && issue.path === path);
  const hasIssue = (path: string) => issues.some((issue) => issue.path === path);

  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => {
    setProfile((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
    setDirty(true);
  };

  function persist(): boolean {
    const found = validateProfile(profile);
    setIssues(found);
    if (found.some((issue) => issue.level === "error")) { focusFirstIssue(found); return false; }
    if (!app.saveProfile(profile)) return false;
    setDirty(false);
    setSaved(true);
    return true;
  }

  const save = () => {
    persist();
  };

  return (
    <>
      <h1>{t("profile.title")}</h1>
      <p className="lede">{t("overview.tip")}</p>

      <section className="card stack" data-tour="profile-form">
        <div className="field">
          <label htmlFor="name">{t("profile.name")}</label>
          <input autoComplete="off" name="name"
            id="name"
            className="input"
            value={profile.name}
            aria-invalid={hasError("profile.name") || undefined}
            aria-describedby={hasIssue("profile.name") ? issuesId : undefined}
            onChange={(e) => set("name", e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="tagline">{t("profile.tagline")}</label>
          <input autoComplete="off" name="tagline"
            id="tagline"
            className="input"
            value={profile.tagline}
            onChange={(e) => set("tagline", e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="avatar">{t("profile.avatar")}</label>
          <div className="row">
            <input autoComplete="off" name="avatar"
              id="avatar"
              className="input grow"
              value={profile.avatar}
              placeholder="https://…"
              aria-invalid={hasError("profile.avatar") || undefined}
              aria-describedby={hasIssue("profile.avatar") ? issuesId : undefined}
              onChange={(e) => set("avatar", e.target.value)}
            />
            <UploadButton context={{ title: "avatar" }} unavailableReason={app.remoteBlockedReason} onUpload={app.uploadImage} onDone={(path) => set("avatar", path)} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="bio">{t("profile.bio")}</label>
          <textarea
            id="bio"
            className="input"
            style={{ minHeight: 120 }}
            value={profile.bio}
            onChange={(e) => set("bio", e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="email">{t("profile.email")}</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            spellCheck={false}
            className="input"
            value={profile.email}
            aria-invalid={hasError("profile.email") || undefined}
            aria-describedby={hasIssue("profile.email") ? issuesId : undefined}
            onChange={(e) => set("email", e.target.value)}
          />
        </div>
      </section>

      <section className="card">
        <h2>{t("profile.social")}</h2>
        <div className="list">
          {profile.social.map((link, index) => (
            <div className="item" key={index}>
              <input autoComplete="off" name="profileeditor-field-3"
                id={`social-name-${index}`}
                className="input"
                style={{ maxWidth: 140 }}
                value={link.name}
                placeholder={t("profile.linkName")}
                aria-label={`${t("profile.linkName")} ${index + 1}`}
                aria-describedby={hasIssue(`profile.social[${index}].name`) ? issuesId : undefined}
                onChange={(e) => {
                  const next = [...profile.social];
                  next[index] = { ...link, name: e.target.value };
                  set("social", next);
                }}
              />
              <input autoComplete="off" name="profileeditor-field-4"
                id={`social-url-${index}`}
                className="input grow"
                value={link.url}
                placeholder={isWechatSocialName(link.name) ? t("profile.wechatId") : "https://…"}
                aria-label={`${t("profile.linkUrl")} ${index + 1}`}
                aria-invalid={hasError(`profile.social[${index}].url`) || undefined}
                aria-describedby={hasIssue(`profile.social[${index}].url`) ? issuesId : undefined}
                onChange={(e) => {
                  const next = [...profile.social];
                  next[index] = { ...link, url: e.target.value };
                  set("social", next);
                }}
              />
              <button
                type="button"
                className="btn btn-sm btn-ghost btn-danger"
                aria-label={`${t("common.delete")} ${link.name || t("profile.linkUrl")} ${index + 1}`}
                onClick={() => set("social", profile.social.filter((_, i) => i !== index))}
              >
                {t("common.delete")}
              </button>
            </div>
          ))}
        </div>
        <button
          className="btn btn-sm"
          style={{ marginTop: 10 }}
          onClick={() => set("social", [...profile.social, { name: "", url: "" }])}
        >
          + {t("profile.addLink")}
        </button>
        <p className="hint social-hint">{t("profile.wechatHint")}</p>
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
        <span role="status" aria-live="polite">{saved && <span className="badge ok">{t("editor.staged")}</span>}</span>
      </div>
    </>
  );
}

function emptyProfile(): Profile {
  return { name: "", tagline: "", avatar: "", bio: "", email: "", social: [] };
}
