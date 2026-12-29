import { Component, type ErrorInfo, type ReactNode } from "react";
import { reloadAfterRenderFailure } from "../lib/pwa";

interface Props {
  children: ReactNode;
}

interface State {
  failed: boolean;
}

/** 渲染异常时保留可恢复界面，避免整个工作台白屏。 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Colophon workspace failed to render", error, info);
  }

  render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="center" role="alert">
        <div className="card auth-card" style={{ maxWidth: 560 }}>
          <h1>页面出现了问题 / Something went wrong</h1>
          <p className="hint">
            工作台渲染失败，你的站点内容没有被修改。可以重新加载页面再试。
            <br />
            The workspace failed to render. Your site content was not changed. Reload to try again.
          </p>
          <button type="button" className="btn btn-primary" onClick={() => void reloadAfterRenderFailure()}>
            重新加载 / Reload
          </button>
        </div>
      </main>
    );
  }
}
