import { describe, expect, it, vi } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import VoiceFilters from "@/components/CreateTaskPage/VoicePicker/VoiceFilters";
import type { VoiceFilters as VoiceFiltersType } from "@/lib/types/voice";
import type { VoiceFilterOptions } from "@/lib/utils/voiceFilter";
import { DEFAULT_VOICE_FILTERS } from "@/lib/utils/voiceFilter";

const options: VoiceFilterOptions = {
  genders: ["Female", "Male"],
  languages: ["zh", "en"],
  locales: ["zh-CN", "en-US"],
  categories: ["News"],
  personalities: ["Friendly"],
};

describe("VoiceFilters", () => {
  it("渲染搜索框、重置按钮与四个筛选项（全部）", () => {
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
    expect(screen.getByText("重置筛选")).toBeInTheDocument();
    expect(screen.getAllByText("全部").length).toBeGreaterThanOrEqual(4);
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
    fireEvent.click(screen.getByText("重置筛选"));
    expect(onReset).toHaveBeenCalled();
  });

  it("已设置的筛选值显示在下拉中", () => {
    const filters: VoiceFiltersType = {
      ...DEFAULT_VOICE_FILTERS,
      gender: "Female",
      language: "zh",
      locale: "zh-CN",
      personality: "Friendly",
    };
    renderWithProviders(
      <VoiceFilters filters={filters} options={options} onChange={() => {}} onReset={() => {}} />,
    );
    expect(screen.getAllByText("Female").length).toBeGreaterThan(0);
    expect(screen.getAllByText("zh").length).toBeGreaterThan(0);
    expect(screen.getAllByText("zh-CN").length).toBeGreaterThan(0);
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
});
