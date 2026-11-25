const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0"]);
const PREVIEW_HOST_PATTERN = /\.vercel\.app$/i;

function shouldCanonicalizeHost(hostname: string, productionHost: string): boolean {
  if (LOCAL_HOSTS.has(hostname)) return true;
  if (PREVIEW_HOST_PATTERN.test(hostname)) return true;
  return hostname !== productionHost;
}

/**
 * Lead page URLs recorded against the production domain, so localhost and
 * vercel.app preview submissions read like the real page. Rewrites to NEXT_PUBLIC_SITE_URL.
 */
export function resolvePublicPageUri(pageUri?: string): string | undefined {
  if (!pageUri) return undefined;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (!siteUrl) return pageUri;

  try {
    const url = new URL(pageUri);
    const productionHost = new URL(siteUrl).hostname;

    if (shouldCanonicalizeHost(url.hostname, productionHost)) {
      return `${siteUrl}${url.pathname}${url.search}${url.hash}`;
    }

    return pageUri;
  } catch {
    return siteUrl;
  }
}
