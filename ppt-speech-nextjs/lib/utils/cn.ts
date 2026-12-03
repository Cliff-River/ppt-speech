import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** 拼接类名并合并冲突的 Tailwind 工具类（后者优先）。 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
