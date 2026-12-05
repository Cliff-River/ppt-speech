import { describe, expect, it, vi } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import VoiceFilters from "./VoiceFilters";
import type { VoiceFilters as VoiceFiltersType } from "@/lib/types/voice";
import type { VoiceFilterOptions } from "@/lib/utils/voiceFilter";
import { DEFAULT_VOICE_FILTERS } from "@/lib/utils/voiceFilter";

const options: VoiceFilterOptions = {
  genders: ["Female", "Male"],
  languages: ["zh", "en"],
  regions: ["CN", "US"],
  categories: ["News"],
  personalities: ["Friendly"],
};

describe("VoiceFilters", () => {
  it("渲染搜索框、重置按钮与四个筛选项（不限）", () => {
    const onChange = vi.fn();
    renderWithProviders(
      <VoiceFilters
        filters={DEFAULT_VOICE_FILTERS}
        options={options}
        onChange={onChange}
        onReset={() => {}}
      />,
    );
    expect(screen.getByLabelText("搜索")).toBeInTheDocument();
    expect(screen.getByLabelText("重置筛选")).toBeInTheDocument();
    expect(screen.getAllByText("不限").length).toBeGreaterThanOrEqual(4);
  });

  it("触发器显示「维度：不限」", () => {
    renderWithProviders(
      <VoiceFilters
        filters={DEFAULT_VOICE_FILTERS}
        options={options}
        onChange={() => {}}
        onReset={() => {}}
      />,
    );
    expect(screen.getByLabelText("性别")).toHaveTextContent("性别：不限");
    expect(screen.getByLabelText("语言")).toHaveTextContent("语言：不限");
    expect(screen.getByLabelText("地区")).toHaveTextContent("地区：不限");
    expect(screen.getByLabelText("风格")).toHaveTextContent("风格：不限");
  });

  it("输入关键字触发 onChange", () => {
    const onChange = vi.fn();
    renderWithProviders(
      <VoiceFilters
        filters={DEFAULT_VOICE_FILTERS}
        options={options}
        onChange={onChange}
        onReset={() => {}}
      />,
    );
    fireEvent.change(screen.getByLabelText("搜索"), { target: { value: "晓" } });
    expect(onChange).toHaveBeenCalledWith({ keyword: "晓" });
  });

  it("点击重置触发 onReset", () => {
    const onReset = vi.fn();
    renderWithProviders(
      <VoiceFilters
        filters={DEFAULT_VOICE_FILTERS}
        options={options}
        onChange={() => {}}
        onReset={onReset}
      />,
    );
    fireEvent.click(screen.getByLabelText("重置筛选"));
    expect(onReset).toHaveBeenCalled();
  });

  it("已设置的筛选值显示在下拉中", () => {
    const filters: VoiceFiltersType = {
      ...DEFAULT_VOICE_FILTERS,
      gender: "Female",
      language: "zh",
      region: "CN",
      personality: "Friendly",
    };
    renderWithProviders(
      <VoiceFilters filters={filters} options={options} onChange={() => {}} onReset={() => {}} />,
    );
    expect(screen.getAllByText("Female").length).toBeGreaterThan(0);
    // 语言触发器显示显示名 + 语言码，而不是裸语言码
    expect(screen.getAllByText("中文 (zh)").length).toBeGreaterThan(0);
    expect(screen.getAllByText("CN").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Friendly").length).toBeGreaterThan(0);
  });

  it("打开性别下拉并选择 Male 触发 onChange", () => {
    const onChange = vi.fn();
    renderWithProviders(
      <VoiceFilters
        filters={DEFAULT_VOICE_FILTERS}
        options={options}
        onChange={onChange}
        onReset={() => {}}
      />,
    );
    fireEvent.click(screen.getByLabelText("性别"));
    const maleOption = screen.getByRole("option", { name: "Male" });
    fireEvent.click(maleOption);
    expect(onChange).toHaveBeenCalledWith({ gender: "Male" });
  });

  it("语言下拉使用置顶顺序与显示名", () => {
    renderWithProviders(
      <VoiceFilters
        filters={DEFAULT_VOICE_FILTERS}
        options={options}
        onChange={() => {}}
        onReset={() => {}}
      />,
    );
    fireEvent.click(screen.getByLabelText("语言"));
    expect(screen.getByRole("option", { name: "中文 (zh)" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "English (en)" })).toBeInTheDocument();
  });

  it("勾选「仅多语言」触发 onChange", () => {
    const onChange = vi.fn();
    renderWithProviders(
      <VoiceFilters
        filters={DEFAULT_VOICE_FILTERS}
        options={options}
        onChange={onChange}
        onReset={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("checkbox"));
    expect(onChange).toHaveBeenCalledWith({ multilingualOnly: true });
  });
});
