import { useRef } from "react";

/**
 * usePersistFn instead of useCallback to reduce cognitive load
 */
export function usePersistFn<TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => TResult,
) {
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const persistFn = useRef<((...args: TArgs) => TResult) | null>(null);
  if (!persistFn.current) {
    persistFn.current = function (this: unknown, ...args: TArgs) {
      return fnRef.current!.apply(this, args);
    };
  }

  return persistFn.current;
}
