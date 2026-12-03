/** 详情页 RSC 拉取快照期间的骨架屏。 */
export default function TaskDetailLoading() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <div className="h-5 w-24 animate-pulse rounded bg-default-200" />
      <div className="h-20 animate-pulse rounded-2xl bg-default-200" />
      <div className="h-32 animate-pulse rounded-2xl bg-default-200" />
      <div className="h-48 animate-pulse rounded-2xl bg-default-200" />
    </div>
  );
}
