import { describe, expect, it, vi } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/tests/renderWithProviders";
import FileUpload from "@/components/CreateTaskPage/FileUpload";

const pptxFile = new File(["content"], "demo.pptx", {
  type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
});

describe("FileUpload", () => {
  it("未选文件时渲染拖拽区文案", () => {
    renderWithProviders(
      <FileUpload file={null} error={null} onSelect={() => {}} onClear={() => {}} />,
    );
    expect(screen.getByText("拖拽文件到此处，或点击选择")).toBeInTheDocument();
    expect(screen.getByText("支持 .pptx 格式，单个文件不超过 100 MB")).toBeInTheDocument();
  });

  it("已选文件时渲染文件名、大小与移除按钮", () => {
    renderWithProviders(
      <FileUpload file={pptxFile} error={null} onSelect={() => {}} onClear={() => {}} />,
    );
    expect(screen.getByText("demo.pptx")).toBeInTheDocument();
    expect(screen.getByText("0.0 MB")).toBeInTheDocument();
    expect(screen.getByLabelText("移除文件")).toBeInTheDocument();
  });

  it("点击移除按钮调用 onClear", () => {
    const onClear = vi.fn();
    renderWithProviders(
      <FileUpload file={pptxFile} error={null} onSelect={() => {}} onClear={onClear} />,
    );
    fireEvent.click(screen.getByLabelText("移除文件"));
    expect(onClear).toHaveBeenCalled();
  });

  it("error 时渲染提示", () => {
    renderWithProviders(
      <FileUpload file={null} error="仅支持 .pptx 格式的文件" onSelect={() => {}} onClear={() => {}} />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("仅支持 .pptx 格式的文件");
  });

  it("disabled 时拖拽区与移除按钮禁用", () => {
    const { container } = renderWithProviders(
      <FileUpload file={pptxFile} error={null} onSelect={() => {}} onClear={() => {}} disabled />,
    );
    const input = container.querySelector("input[type='file']") as HTMLInputElement;
    expect(input).toBeDisabled();
    expect(screen.getByLabelText("移除文件")).toBeDisabled();
  });

  it("点击拖拽区触发文件选择", () => {
    renderWithProviders(
      <FileUpload file={null} error={null} onSelect={() => {}} onClear={() => {}} />,
    );
    const input = document.querySelector("input[type='file']") as HTMLInputElement;
    const clickSpy = vi.spyOn(input, "click").mockImplementation(() => {});
    fireEvent.click(screen.getByText("拖拽文件到此处，或点击选择"));
    expect(clickSpy).toHaveBeenCalled();
    clickSpy.mockRestore();
  });

  it("选择文件后调用 onSelect 并重置 input", () => {
    const onSelect = vi.fn();
    const { container } = renderWithProviders(
      <FileUpload file={null} error={null} onSelect={onSelect} onClear={() => {}} />,
    );
    const input = container.querySelector("input[type='file']") as HTMLInputElement;
    fireEvent.change(input, { target: { files: [pptxFile] } });
    expect(onSelect).toHaveBeenCalledWith(pptxFile);
    expect(input.value).toBe("");
  });

  it("拖拽放置文件触发 onSelect", () => {
    const onSelect = vi.fn();
    renderWithProviders(
      <FileUpload file={null} error={null} onSelect={onSelect} onClear={() => {}} />,
    );
    const dropzone = screen.getByText("拖拽文件到此处，或点击选择");
    fireEvent.dragOver(dropzone);
    fireEvent.dragLeave(dropzone);
    fireEvent.drop(dropzone, { dataTransfer: { files: [pptxFile] } });
    expect(onSelect).toHaveBeenCalledWith(pptxFile);
  });
});
