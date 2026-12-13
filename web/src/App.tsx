import { useEffect, useRef, useState } from "react";
import { BootSkeleton } from "./components/BootSkeleton";
import { Layout } from "./components/Layout";
import { getLocale, setLocale, type Locale } from "./lib/i18n";
import { useApp } from "./lib/useApp";
import { Login } from "./pages/Login";
import { Overview } from "./pages/Overview";
import { PostEditor } from "./pages/PostEditor";
import { Posts } from "./pages/Posts";
import { ProfileEditor } from "./pages/ProfileEditor";
import { ProjectEditor } from "./pages/ProjectEditor";
import { Projects } from "./pages/Projects";
import { Setup } from "./pages/Setup";
import { Site } from "./pages/Site";
import { History } from "./pages/History";
import { Theme } from "./pages/Theme";

function useRoute(): string {
  const read = () => location.hash.replace(/^#\/?/, "").replace(/\/+$/, "");
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}

const go = (path: string) => {
  location.hash = path === "" ? "#/" : `#/${path}`;
};

export function App() {
  const app = useApp();
  const route = useRoute();
  const [locale, setLocaleState] = useState<Locale>(getLocale());

  const changeLocale = (next: Locale) => {
    setLocale(next);
    setLocaleState(next);
  };

  useEffect(() => {
    document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
  }, [locale]);

  // 落地页的按钮带 ?signin=1 过来：不用再点一次，直接去 GitHub
  const signinStarted = useRef(false);
  useEffect(() => {
    if (app.phase !== "login" || signinStarted.current) return;
    const wants = new URLSearchParams(location.search).get("signin") === "1";
    if (!wants) return;
    signinStarted.current = true;
    history.replaceState({}, "", location.pathname + location.hash);
    app.login();
  }, [app.phase, app.login]);

  if (app.phase === "boot") {
    return <BootSkeleton />;
  }

  if (app.phase === "login") {
    return <Login app={app} />;
  }

  if (app.phase === "setup") {
    return <Setup app={app} />;
  }

  return (
    <Layout app={app} route={route} go={go} locale={locale} onLocale={changeLocale}>
      <Router app={app} route={route} />
    </Layout>
  );
}

function Router({ app, route }: { app: ReturnType<typeof useApp>; route: string }) {
  const [first, second] = route.split("/");

  if (first === "profile") return <ProfileEditor app={app} />;

  if (first === "posts") {
    if (!second) return <Posts app={app} go={go} />;
    return <PostEditor app={app} key={second} slug={second === "new" ? null : second} go={go} />;
  }

  if (first === "theme") return <Theme app={app} />;

  if (first === "site") return <Site app={app} />;

  if (first === "history") return <History app={app} />;

  if (first === "projects") {
    if (!second) return <Projects app={app} go={go} />;
    return <ProjectEditor app={app} key={second} slug={second === "new" ? null : second} go={go} />;
  }

  return <Overview app={app} go={go} />;
}
