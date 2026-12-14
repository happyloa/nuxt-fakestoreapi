export function isFresh(timestamp: number) {
  const age = Date.now() - timestamp;
  return timestamp > 0 && age >= 0 && age < 5 * 60 * 1000;
}

// Scope in-flight requests to each store, outside the serialized SSR state.
export function sharedRequest<T>() {
  const pending = new WeakMap<object, Promise<T>>();
  return (owner: object, load: () => Promise<T>) => {
    const existing = pending.get(owner);
    if (existing) return existing;
    const request = load().finally(() => pending.delete(owner));
    pending.set(owner, request);
    return request;
  };
}
