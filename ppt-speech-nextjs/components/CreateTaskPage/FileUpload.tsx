"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@heroui/react";
import { FileText, UploadCloud, X } from "lucide-react";
import { formatFileSizeMB } from "@/lib/constants/createTask";

interface FileUploadProps {
  file: File | null;
  error: string | null;
  onSelect: (file: File) => void;
  onClear: () => void;
  disabled?: boolean;
}

/**
 * PPTX 文件上传区：支持点击选择与拖拽；选中后显示文件名/大小与移除按钮。
 * 校验逻辑（扩展名 / 大小）由父组件通过 onSelect 统一处理，本组件只负责交互与展示。
 */
export default function FileUpload({
  file,
  error,
  onSelect,
  onClear,
  disabled,
}: FileUploadProps) {
  const t = useTranslations("upload");
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const pick = () => inputRef.current?.click();

  const handleFiles = (files: FileList | null) => {
    const f = files?.[0];
    if (f) onSelect(f);
    // 重置 input，允许重复选择同一文件
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept=".pptx"
        className="hidden"
        disabled={disabled}
        onChange={(e) => handleFiles(e.target.files)}
      />

      {file ? (
        <div className="flex items-center gap-3 rounded-xl border border-default-200 bg-content1 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FileText className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium text-foreground">{file.name}</p>
            <p className="text-sm text-default-500">
              {t("sizeHint", { size: formatFileSizeMB(file.size) })}
            </p>
          </div>
          <Button
            isIconOnly
            variant="tertiary"
            size="sm"
            className="rounded-full"
            onPress={onClear}
            isDisabled={disabled}
            aria-label={t("remove")}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={pick}
          disabled={disabled}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
            dragging
              ? "border-primary bg-primary/5"
              : "border-default-300 hover:border-primary hover:bg-default-50"
          } ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
        >
          <UploadCloud className="h-8 w-8 text-default-400" aria-hidden="true" />
          <p className="font-medium text-foreground">{t("dropzone")}</p>
          <p className="text-sm text-default-500">{t("dropHint")}</p>
        </button>
      )}

      {error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
