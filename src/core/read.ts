/** Reading what may be anything: each gives back the value if it makes sense, else the default. */
export type Raw = Record<string, unknown>;
export const obj = (x: unknown): x is Raw => typeof x === 'object' && x !== null && !Array.isArray(x);
export const num = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
export const flag = (x: unknown, d: boolean) => (typeof x === 'boolean' ? x : d);
export const one = <T extends string>(x: unknown, of: readonly T[], d: T) => (of.includes(x as T) ? (x as T) : d);
export const nums = <T extends number[]>(x: unknown, d: T) =>
  Array.isArray(x) && x.length === d.length && x.every((q) => Number.isFinite(q)) ? (x as T) : d;
export const words = (x: unknown) => (Array.isArray(x) ? x.filter((q): q is string => typeof q === 'string') : []);
/** A region's own part of the save: how it begins, and how it is read, whatever the text holds. */
export interface Part<T> {
  fresh(): T;
  read(raw: Raw): T;
}
