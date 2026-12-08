/**
 * 浏览器端触发 Blob 下载。
 *
 * 复用项目既有范式（见 useTaskResult）：object URL → 临时 <a download> →
 * click → 延迟 revoke。延迟 1s revoke 是为了兼容部分浏览器在 click 同步
 * 返回前尚未开始读取资源的情况。
 */
export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
