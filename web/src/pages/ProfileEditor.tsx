import { useState } from "react";
import { validateProfile, type Issue, type Profile } from "@colophon/core";
import { UploadButton } from "../components/UploadButton";
import { t } from "../lib/i18n";
import type { AppApi } from "../lib/useApp";

export function ProfileEditor({ app }: { app: AppApi }) {
  const initial = app.state?.profile;
  const [profile, setProfile] = useState<Profile>(initial ?? emptyProfile());
  const [issues, setIssues] = useState<Issue[]>([]);
  const [saved, setSaved] = useState(false);

  if (!initial) return null;

  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => {
    setProfile((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const save = () => {
    const found = validateProfile(profile);
    setIssues(found);
    if (found.some((issue) => issue.level === "error")) return;
    app.saveProfile(profile);
    setSaved(true);
  };

  return (
    <>
      <h1>{t("profile.title")}</h1>
      <p className="lede">{t("overview.tip")}</p>

      <section className="card stack">
        <div className="field">
          <label htmlFor="name">{t("profile.name")}</label>
          <input id="name" className="input" value={profile.name} onChange={(e) => set("name", e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="tagline">{t("profile.tagline")}</label>
          <input
            id="tagline"
            className="input"
            value={profile.tagline}
            onChange={(e) => set("tagline", e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="avatar">{t("profile.avatar")}</label>
          <div className="row">
            <input
              id="avatar"
              className="input grow"
              value={profile.avatar}
              placeholder="https://…"
              onChange={(e) => set("avatar", e.target.value)}
            />
            <UploadButton onUpload={app.uploadImage} onDone={(path) => set("avatar", path)} />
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
            className="input"
            value={profile.email}
            onChange={(e) => set("email", e.target.value)}
          />
        </div>
      </section>

      <section className="card">
        <h2>{t("profile.social")}</h2>
        <div className="list">
          {profile.social.map((link, index) => (
            <div className="item" key={index}>
              <input
                className="input"
                style={{ maxWidth: 140 }}
                value={link.name}
                placeholder={t("profile.linkName")}
                onChange={(e) => {
                  const next = [...profile.social];
                  next[index] = { ...link, name: e.target.value };
                  set("social", next);
                }}
              />
              <input
                className="input grow"
                value={link.url}
                placeholder="https://…"
                onChange={(e) => {
                  const next = [...profile.social];
                  next[index] = { ...link, url: e.target.value };
                  set("social", next);
                }}
              />
              <button
                className="btn btn-sm btn-ghost btn-danger"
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
        {saved && <span className="badge ok">{t("editor.staged")}</span>}
      </div>
    </>
  );
}

function emptyProfile(): Profile {
  return { name: "", tagline: "", avatar: "", bio: "", email: "", social: [] };
}
