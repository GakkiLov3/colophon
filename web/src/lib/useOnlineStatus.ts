import { useEffect, useState } from "react";
import { isBrowserOnline } from "./pwa-policy";

function currentOnline(): boolean {
  if (typeof navigator === "undefined") return true;
  return isBrowserOnline(navigator.onLine);
}

/** 监听浏览器在线状态；navigator.onLine 只是提示，真实请求失败仍由网络错误处理兜底。 */
export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(currentOnline);
  useEffect(() => {
    const update = () => setOnline(currentOnline());
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    update();
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}
