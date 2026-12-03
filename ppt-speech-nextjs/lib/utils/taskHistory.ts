/**
 * 本地任务历史（localStorage）。
 *
 * 无登录/鉴权体系：「我的历史」靠本浏览器记录的 task_id 列表
 * （ADR-0002），列表页据此做批量快照。最新创建的排在最前。
 */

import { readJSON, removeItem, writeJSON } from "./storage";

export const MY_TASK_IDS_KEY = "ppt_speech_my_task_ids";

function sanitize(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  return ids.filter((id): id is string => typeof id === "string" && id.length > 0);
}

/** 读取本地记录的 task_id 列表（最新在前）。 */
export function getMyTaskIds(): string[] {
  return sanitize(readJSON<string[]>(MY_TASK_IDS_KEY, []));
}

/** 新增一条记录（已存在则不重复），返回更新后的列表。 */
export function addMyTaskId(taskId: string): string[] {
  if (!taskId) return getMyTaskIds();
  const ids = getMyTaskIds();
  if (ids.includes(taskId)) return ids;
  const next = [taskId, ...ids];
  writeJSON(MY_TASK_IDS_KEY, next);
  return next;
}

/** 移除一条记录，返回更新后的列表。 */
export function removeMyTaskId(taskId: string): string[] {
  const next = getMyTaskIds().filter((id) => id !== taskId);
  writeJSON(MY_TASK_IDS_KEY, next);
  return next;
}

/** 清空本地记录。 */
export function clearMyTaskIds(): void {
  removeItem(MY_TASK_IDS_KEY);
}
