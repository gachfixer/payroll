// Small helpers to read and validate FormData in Server Actions.
export class ValidationError extends Error {}

const raw = (fd: FormData, name: string) => {
  const v = fd.get(name);
  return typeof v === "string" ? v.trim() : "";
};

export function str(fd: FormData, name: string, label = name, max = 500): string {
  const v = raw(fd, name);
  if (!v) throw new ValidationError(`${label} is required.`);
  if (v.length > max) throw new ValidationError(`${label} is too long.`);
  return v;
}

export function optStr(fd: FormData, name: string, max = 2000): string | null {
  const v = raw(fd, name);
  if (v.length > max) throw new ValidationError(`${name} is too long.`);
  return v || null;
}

export function num(fd: FormData, name: string, label = name, opts: { min?: number; max?: number } = {}): number {
  const v = raw(fd, name).replace(/,/g, "");
  const n = Number(v);
  if (v === "" || !Number.isFinite(n)) throw new ValidationError(`${label} must be a number.`);
  if (opts.min !== undefined && n < opts.min) throw new ValidationError(`${label} must be at least ${opts.min}.`);
  if (opts.max !== undefined && n > opts.max) throw new ValidationError(`${label} must be at most ${opts.max}.`);
  return n;
}

export function optNum(fd: FormData, name: string, label = name): number | null {
  return raw(fd, name) === "" ? null : num(fd, name, label);
}

export function int(fd: FormData, name: string, label = name): number {
  const n = num(fd, name, label);
  if (!Number.isInteger(n)) throw new ValidationError(`${label} must be a whole number.`);
  return n;
}

export function optInt(fd: FormData, name: string, label = name): number | null {
  return raw(fd, name) === "" ? null : int(fd, name, label);
}

export function date(fd: FormData, name: string, label = name): string {
  const v = raw(fd, name);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw new ValidationError(`${label} must be a valid date.`);
  return v;
}

export function optDate(fd: FormData, name: string, label = name): string | null {
  return raw(fd, name) === "" ? null : date(fd, name, label);
}

export function oneOf<T extends string>(fd: FormData, name: string, values: readonly T[], label = name): T {
  const v = raw(fd, name);
  if (!(values as readonly string[]).includes(v)) throw new ValidationError(`Choose a valid ${label.toLowerCase()}.`);
  return v as T;
}

export function bool(fd: FormData, name: string): boolean {
  const v = fd.get(name);
  return v === "on" || v === "true" || v === "1";
}

export function email(fd: FormData, name: string, label = "Email"): string {
  const v = str(fd, name, label, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new ValidationError(`${label} is not a valid email address.`);
  return v;
}
