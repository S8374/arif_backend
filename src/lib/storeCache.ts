export interface CachedPublicStore {
  siteConfig: any;
  navbarItems: any[];
  marquees: any[];
  heroSlides: any[];
  categories: any[];
  sections: any[];
  products: any[];
}

const CACHE_TTL_MS = 60_000;
let cacheEntry: { data: CachedPublicStore; expiresAt: number } | null = null;
let inflightPromise: Promise<CachedPublicStore> | null = null;

export async function getOrLoadPublicStoreCache(
  loader: () => Promise<CachedPublicStore>,
): Promise<CachedPublicStore> {
  const now = Date.now();
  if (cacheEntry && cacheEntry.expiresAt > now) {
    return cacheEntry.data;
  }

  if (inflightPromise) {
    return inflightPromise;
  }

  inflightPromise = loader()
    .then((data) => {
      cacheEntry = {
        data,
        expiresAt: Date.now() + CACHE_TTL_MS,
      };
      return data;
    })
    .finally(() => {
      inflightPromise = null;
    });

  return inflightPromise;
}

export function invalidatePublicStoreCache(): void {
  cacheEntry = null;
}
