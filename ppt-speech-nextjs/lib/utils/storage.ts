/**
 * SSR 安全的 localStorage JSON 读写工具。
 *
 * Next.js 组件在服务端渲染时无 `window`；统一在此处兜底，避免各 hook 重复
 * 判断。写入失败（配额超限 / 隐私模式）静默忽略，不阻断主流程。
 */

function hasStorage(): boolean {
  return (
    typeof window !== "undefined" && typeof window.localStorage !== "undefined"
  );
}

/** 读取并 JSON.parse；缺失或解析失败返回 fallback。 */
export function readJSON<T>(key: string, fallback: T): T {
  if (!hasStorage()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw == null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** JSON.stringify 后写入。 */
export function writeJSON(key: string, value: unknown): void {
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 忽略写入失败
  }
}

/** 删除某个 key。 */
export function removeItem(key: string): void {
  if (!hasStorage()) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // 忽略
  }
}
