export interface SearchableProductFields {
  name: string;
  slug?: string | null;
  sku?: string | null;
  category?: string | null;
  categorySlug?: string | null;
  subcategory?: string | null;
  fabric?: string | null;
  shortHeadline?: string | null;
  description?: string | null;
  tags?: string[];
  bengaliHighlights?: string[];
  sizes?: string[];
  colorsText?: string;
  packageText?: string;
}

export function normalizeSearchText(text?: string | null): string {
  return (text || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenizeSearchText(text?: string | null): string[] {
  const norm = normalizeSearchText(text);
  if (!norm) return [];
  return norm.split(/[\s-]+/).filter((t) => t.length >= 2);
}

function boundedEditDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 99;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);

  for (let i = 1; i <= m; i++) {
    let prevDiag = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prevDiag + cost);
      prevDiag = temp;
    }
  }
  return dp[n];
}

function isAuthenticFuzzyWordMatch(queryTok: string, word: string): number {
  if (word === queryTok) return 32;
  if (word.startsWith(queryTok)) return 26;
  if (queryTok.length >= 3 && word.includes(queryTok)) return 22;

  if (queryTok.length >= 4 && word.length >= 4) {
    // Allow realistic typo tolerance while avoiding unrelated noise
    const maxDist = queryTok.length >= 7 ? 2 : 1;
    if (queryTok[0] === word[0] || queryTok.slice(-2) === word.slice(-2)) {
      const dist = boundedEditDistance(queryTok, word);
      if (dist <= maxDist) return 18;
    }
    // Common stem/prefix overlap (e.g., "umbrel" / "embroid" / "cherr")
    if (queryTok.length >= 4 && word.startsWith(queryTok.slice(0, 4))) {
      return 14;
    }
  }
  return 0;
}

export function scoreProductSearch(
  fields: SearchableProductFields,
  rawQuery?: string | null,
): number {
  const q = normalizeSearchText(rawQuery);
  if (!q) return 0;

  const nameNorm = normalizeSearchText(fields.name);
  const metaNorm = normalizeSearchText(
    `${fields.category || ""} ${fields.categorySlug || ""} ${fields.subcategory || ""} ${fields.fabric || ""} ${fields.sku || ""} ${fields.slug || ""} ${(fields.tags || []).join(" ")} ${fields.colorsText || ""} ${fields.packageText || ""} ${(fields.sizes || []).join(" ")}`,
  );
  const bodyNorm = normalizeSearchText(
    `${fields.shortHeadline || ""} ${fields.description || ""} ${(fields.bengaliHighlights || []).join(" ")}`,
  );

  let score = 0;

  // Full query phrases
  if (nameNorm === q) score += 200;
  else if (nameNorm.startsWith(q)) score += 160;
  else if (nameNorm.includes(q)) score += 120;

  if (metaNorm.includes(q)) score += 80;
  if (bodyNorm.includes(q)) score += 45;

  const tokens = tokenizeSearchText(q);
  if (tokens.length === 0) return score;

  const nameWords = tokenizeSearchText(nameNorm);
  const metaWords = tokenizeSearchText(metaNorm);
  const bodyWords = tokenizeSearchText(bodyNorm);

  let matchedTokenCount = 0;

  for (const tok of tokens) {
    let tokScore = 0;

    if (nameNorm.includes(tok)) {
      tokScore = Math.max(tokScore, 48);
    } else {
      for (const w of nameWords) {
        tokScore = Math.max(tokScore, isAuthenticFuzzyWordMatch(tok, w));
      }
    }

    if (metaNorm.includes(tok)) {
      tokScore = Math.max(tokScore, 34);
    } else {
      for (const w of metaWords) {
        tokScore = Math.max(tokScore, Math.round(isAuthenticFuzzyWordMatch(tok, w) * 0.85));
      }
    }

    if (bodyNorm.includes(tok)) {
      tokScore = Math.max(tokScore, 20);
    } else {
      for (const w of bodyWords) {
        tokScore = Math.max(tokScore, Math.round(isAuthenticFuzzyWordMatch(tok, w) * 0.65));
      }
    }

    if (tokScore > 0) {
      matchedTokenCount += 1;
      score += tokScore;
    }
  }

  // Reward complete multi-word intent matches cleanly
  if (matchedTokenCount === tokens.length && tokens.length > 1) {
    score += 45;
  }

  return matchedTokenCount > 0 ? score : 0;
}
