import assert from "node:assert/strict";
import test from "node:test";
import { createHandler } from "../src/handler.js";

const uni = (name, country, ...domains) => ({ name, country, domains, web_pages: [], alpha_two_code: "XX", "state-province": null });
const LIST = [
  uni("Middle East University", "Jordan", "meu.edu.jo"),
  uni("Middle East Technical University", "Turkiye", "odtu.edu.tr", "metu.edu.tr"),
  uni("Middlebury College", "United States", "middlebury.edu"),
  uni("Université de Montréal", "Canada", "umontreal.ca"),
  uni("Institut d'École", "Canada", "ecole.ca"),
  uni("St. John's (North)", "Canada", "stj.ca"),
];
const handler = createHandler(LIST, "abc");
const call = (path, init) => handler(new Request(`http://example.com${path}`, init));
const names = async (path) => (await (await call(path)).json()).map((u) => u.name).sort();

test("no filter returns everything", async () => assert.equal((await names("/search")).length, 6));
test("empty values are ignored", async () => assert.equal((await names("/search?name=&country=")).length, 6));
test("name matches the start of the full name or of any word", async () => {
  assert.equal((await names("/search?name=MIDDLE")).length, 3);
  assert.deepEqual(await names("/search?name=tech"), ["Middle East Technical University"]);
  assert.deepEqual(await names("/search?name=iddle"), []);
  assert.deepEqual(await names("/search?name=middle+east+t"), ["Middle East Technical University"]);
});
test("country is exact and ignores case", async () => {
  assert.equal((await names("/search?country=CANADA")).length, 3);
  assert.deepEqual(await names("/search?country=Can"), []);
});
test("old country names still work", async () => {
  for (const c of ["Turkey", "Turkiye", "T%C3%BCrkiye"]) {
    assert.deepEqual(await names(`/search?name=middle&country=${c}`), ["Middle East Technical University"]);
  }
});
test("domain is exact", async () => {
  assert.deepEqual(await names("/search?domain=metu.edu.tr"), ["Middle East Technical University"]);
  assert.deepEqual(await names("/search?domain=edu.tr"), []);
});
test("name_contains matches at word starts, including accents and symbols", async () => {
  assert.deepEqual(await names("/search?name_contains=%C3%A9cole"), ["Institut d'École"]);
  assert.deepEqual(await names("/search?name_contains=ontr"), []);
  assert.deepEqual(await names("/search?name_contains=john%27s+(n"), ["St. John's (North)"]);
  assert.deepEqual(await names("/search?name_contains=%5B"), []);
  assert.deepEqual(await names("/search?name_contains=east&country=jordan"), ["Middle East University"]);
});
test("limit and offset", async () => {
  assert.equal((await names("/search?limit=2")).length, 2);
  assert.equal((await names("/search?limit=0")).length, 0);
  assert.equal((await names("/search?offset=5&limit=9")).length, 1);
  assert.equal((await names("/search?offset=99")).length, 0);
  assert.equal((await call("/search?limit=abc")).status, 400);
});
test("methods, CORS and unknown paths", async () => {
  assert.equal((await call("/search", { method: "POST" })).status, 405);
  assert.equal((await call("/nope")).status, 404);
  const preflight = await call("/search", { method: "OPTIONS" });
  assert.equal(preflight.status, 200);
  assert.match(preflight.headers.get("Access-Control-Allow-Methods"), /GET/);
  assert.equal((await call("/search")).headers.get("Access-Control-Allow-Origin"), "*");
  assert.equal(await (await call("/search", { method: "HEAD" })).text(), "");
});
test("unchanged data returns 304", async () => {
  const etag = (await call("/search?limit=1")).headers.get("ETag");
  assert.equal((await call("/search?limit=1", { headers: { "If-None-Match": etag } })).status, 304);
  assert.equal((await call("/search?limit=1", { headers: { "If-None-Match": '"old"' } })).status, 200);
});
test("update does nothing but still answers", async () => {
  assert.equal((await (await call("/update")).json()).status, "success");
});
