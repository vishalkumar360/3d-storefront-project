export function publicAssetUrl(path: string, base = import.meta.env.BASE_URL) {
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/|data:)/i.test(path)) return path;
  return `${base}${path.replace(/^\/+/, "")}`;
}
