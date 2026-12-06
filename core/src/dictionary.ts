// Route/argument names are user data, including names such as constructor or __proto__.
export function ownValue<T>(source: Record<string, T> | undefined, key: string): T | undefined {
  return source != null && Object.prototype.hasOwnProperty.call(source, key) ? source[key] : undefined;
}

export function setOwnValue<T>(target: Record<string, T>, key: string, value: T): void {
  Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true });
}
