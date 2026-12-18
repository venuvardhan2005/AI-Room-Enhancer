export function resolveApiBase(isDevelopment, configuredBase) {
  return isDevelopment ? (configuredBase || '').replace(/\/+$/, '') : '';
}
