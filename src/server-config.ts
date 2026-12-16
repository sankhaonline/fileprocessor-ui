export function resolveApiUrl(
  configuredApiUrl: string | undefined,
  nodeEnvironment: string | undefined,
): string {
  const apiUrl = configuredApiUrl?.trim();
  if (apiUrl) {
    return apiUrl;
  }
  if (nodeEnvironment === 'production') {
    throw new Error('API_URL is required in production');
  }
  return 'http://localhost:8080';
}
