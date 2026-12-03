// 注册 jest-dom 自定义匹配器（toBeInTheDocument 等）。
import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// 每个用例后卸载组件，避免 DOM 累积导致多匹配。
afterEach(() => {
  cleanup();
});

/**
 * Vitest 环境补丁：为 jsdom 提供内存版 localStorage / sessionStorage。
 *
 * 背景：Node 22+ 的实验性全局 `localStorage` 需要 `--localstorage-file`
 * 才启用，且当前 vitest + jsdom 组合下 `window.localStorage` 可能为
 * `undefined`（控制台会出现 `localStorage is not available because
 * --localstorage-file was not provided` 警告）。依赖 localStorage 的单元
 * 测试（storage / taskHistory / hooks）在此打补丁后可正常运行。
 */
function createMemoryStorage(): Storage {
  let store: Record<string, string> = {};
  return {
    get length() {
      return Object.keys(store).length;
    },
    clear() {
      store = {};
    },
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
    },
    key(index: number) {
      return Object.keys(store)[index] ?? null;
    },
    removeItem(key: string) {
      delete store[key];
    },
    setItem(key: string, value: string) {
      store[key] = String(value);
    },
  };
}

if (typeof window !== "undefined") {
  // jsdom 未实现 window.matchMedia，HeroUI 的 useMediaQuery / ToastProvider 等依赖它。
  if (typeof window.matchMedia !== "function") {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }),
    });
  }
  if (!window.localStorage) {
    Object.defineProperty(window, "localStorage", {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  }
  if (!window.sessionStorage) {
    Object.defineProperty(window, "sessionStorage", {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  }
  // 与 globalThis 对齐（部分工具可能读取全局 localStorage）。
  if (typeof (globalThis as { localStorage?: unknown }).localStorage === "undefined") {
    (globalThis as { localStorage: Storage }).localStorage = window.localStorage;
  }
}
