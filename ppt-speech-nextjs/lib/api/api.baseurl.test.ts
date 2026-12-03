import { describe, expect, it } from "vitest";

// 必须在首次 import ./api 之前设置环境变量：API_BASE_URL 在模块加载时由
// resolveBaseUrl() 计算。本文件独立模块注册表，设 env 后动态导入可覆盖
// 「env 存在 → 去除末尾斜杠」分支，且不会污染 api.test.ts 中对 request 的覆盖。
process.env.NEXT_PUBLIC_API_BASE_URL = "http://api.test:9000/";

describe("API_BASE_URL 环境配置", () => {
  it("读取 NEXT_PUBLIC_API_BASE_URL 并去除末尾斜杠", async () => {
    const mod = await import("./api");
    expect(mod.API_BASE_URL).toBe("http://api.test:9000");
  });
});
