// Country names people still search for after they were renamed in the list.
const COUNTRY_ALIASES = { turkey: "turkiye", "türkiye": "turkiye" };

const WORD = /[\p{L}\p{N}_]/u;
const isWord = (ch) => ch !== undefined && WORD.test(ch);

export class BadRequest extends Error {}

function push(map, key, value) {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}

function compare(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function parseInteger(params, key) {
  const value = params.get(key);
  if (!value) return undefined;
  if (!/^\s*[+-]?\d+\s*$/.test(value)) throw new BadRequest(`${key} must be a whole number`);
  return Number(value);
}

// True if `needle` occurs in `text` starting at a word boundary.
function containsAtBoundary(text, needle) {
  for (let i = text.indexOf(needle); i !== -1; i = text.indexOf(needle, i + 1)) {
    if (isWord(text[i - 1]) !== isWord(text[i])) return true;
  }
  return false;
}

export function createSearch(universities) {
  const byCountry = new Map();
  const byDomain = new Map();
  const byFullName = new Map();
  const names = [];
  const words = [];

  for (const u of universities) {
    push(byCountry, u.country.toLowerCase(), u);
    for (const domain of u.domains) push(byDomain, domain, u);
    const name = u.name.toLowerCase();
    names.push(name);
    byFullName.set(name, u); // the last entry wins when names repeat
    for (const word of name.split(" ").slice(1)) words.push([word, u]);
  }

  // Sorted so a prefix search is a binary search plus a short scan.
  const prefixes = [...byFullName, ...words].sort((a, b) => compare(a[0], b[0]));

  function byPrefix(prefix) {
    let low = 0;
    let high = prefixes.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (prefixes[mid][0] < prefix) low = mid + 1;
      else high = mid;
    }
    const found = [];
    while (low < prefixes.length && prefixes[low][0].startsWith(prefix)) found.push(prefixes[low++][1]);
    return found;
  }

  // Precedence matches the original API: name, then name_contains, country, domain.
  return function search(params) {
    const limit = parseInteger(params, "limit");
    const offset = parseInteger(params, "offset");
    const name = params.get("name")?.toLowerCase();
    const contains = params.get("name_contains")?.toLowerCase();
    const domain = params.get("domain");
    let country = params.get("country")?.toLowerCase();
    if (country && !byCountry.has(country)) country = COUNTRY_ALIASES[country] ?? country;

    const inCountry = (u) => u.country.toLowerCase() === country;
    const matching = () => universities.filter((_, i) => containsAtBoundary(names[i], contains));

    let results = universities;
    if (name && country) results = byPrefix(name).filter(inCountry);
    else if (contains && country) results = matching().filter(inCountry);
    else if (contains) results = matching();
    else if (name) results = byPrefix(name);
    else if (country) results = byCountry.get(country) ?? [];
    else if (domain) results = byDomain.get(domain) ?? [];

    if (offset !== undefined) results = results.slice(offset);
    if (limit !== undefined) results = results.slice(0, limit);
    return results;
  };
}
