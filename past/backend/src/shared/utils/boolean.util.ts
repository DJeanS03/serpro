export function parseLooseBoolean(
  input: unknown,
  defaultValue = false,
): boolean {
  if (typeof input === 'boolean') return input;
  if (typeof input === 'number') return input !== 0;
  if (typeof input !== 'string') return defaultValue;

  const s = input.trim().toLowerCase();
  if (s === 'true' || s === '1' || s === 'yes' || s === 'y' || s === 'on')
    return true;
  if (s === 'false' || s === '0' || s === 'no' || s === 'n' || s === 'off')
    return false;
  return defaultValue;
}
