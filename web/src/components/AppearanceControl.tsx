import { useEffect, useState } from "react";
import { t } from "../lib/i18n";
import { getMode, setMode, watchSystem, type Mode } from "../lib/theme";

const MODES: Mode[] = ["light", "dark", "system"];

/** 三态外观控件：日间 / 夜间 / 跟随系统，不把“跟随系统”藏在循环按钮后面。 */
export function AppearanceControl() {
  const [mode, setModeState] = useState<Mode>(() => getMode());

  useEffect(() => {
    setModeState(getMode());
    return watchSystem(() => setModeState(getMode()));
  }, []);

  const choose = (next: Mode) => {
    setMode(next);
    setModeState(next);
  };

  return (
    <div className="appearance-control" role="group" aria-label={t("mode.label")}>
      {MODES.map((item) => (
        <button
          key={item}
          type="button"
          className="appearance-option"
          aria-pressed={mode === item}
          onClick={() => choose(item)}
        >
          {t(`mode.${item}`)}
        </button>
      ))}
    </div>
  );
}
