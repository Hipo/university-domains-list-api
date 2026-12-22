import { BadRequest, createSearch } from "./search.js";

const CORS = { "Access-Control-Allow-Origin": "*" };
const PREFLIGHT = {
  ...CORS,
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS, HEAD",
  "Access-Control-Allow-Headers": "Authorization, Origin, X-Requested-With, Content-Type, Accept",
};

// Change when the response format changes, so cached copies are refreshed.
const FORMAT = "1";

const INDEX = {
  author: { name: "hipo", website: "http://hipolabs.com" },
  example: "http://universities.hipolabs.com/search?name=middle&country=Turkiye",
  github: "https://github.com/Hipo/university-domains-list",
};

const UPDATE = {
  status: "success",
  message: "Nothing to do. The dataset is updated automatically when the list changes.",
};

export function createHandler(universities, version) {
  const search = createSearch(universities);
  const everything = JSON.stringify(universities);
  const etag = `W/"${FORMAT}-${version}"`;

  function json(request, body, { status = 200, headers = {} } = {}) {
    return new Response(request.method === "HEAD" ? null : body, {
      status,
      headers: { "Content-Type": "application/json; charset=utf-8", ...CORS, ...headers },
    });
  }
  const error = (request, status, message, headers) =>
    json(request, JSON.stringify({ status: "error", message }), { status, headers });

  return function fetch(request) {
    if (request.method === "OPTIONS") return new Response(null, { headers: PREFLIGHT });

    const { pathname, searchParams } = new URL(request.url);
    if (!["/", "/search", "/update"].includes(pathname)) return error(request, 404, "Not found");
    if (request.method !== "GET" && request.method !== "HEAD") {
      return error(request, 405, "Method not allowed", { Allow: "OPTIONS, GET, HEAD" });
    }
    if (pathname === "/") return json(request, JSON.stringify(INDEX));
    if (pathname === "/update") return json(request, JSON.stringify(UPDATE), { headers: { "Cache-Control": "no-store" } });

    try {
      const results = search(searchParams);
      const headers = { "Cache-Control": "public, max-age=3600", ETag: etag };
      const seen = request.headers.get("If-None-Match");
      if (seen && seen.split(",").some((tag) => tag.trim().replace(/^W\//, "") === etag.slice(2))) {
        return new Response(null, { status: 304, headers: { ...CORS, ...headers } });
      }
      return json(request, results === universities ? everything : JSON.stringify(results), { headers });
    } catch (e) {
      if (e instanceof BadRequest) return error(request, 400, e.message);
      throw e;
    }
  };
}
