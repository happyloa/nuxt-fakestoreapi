export function usePageLoading(status: Ref<string>, ready: () => boolean) {
  return computed(() =>
    (status.value === "idle" || status.value === "pending") && !ready(),
  );
}
