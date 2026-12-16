import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { readFlyerPageUrl, writeFlyerRecord } from "../scripts/adapters/flyer-page-cache.mjs";
import {
  htmlLinks,
  isFlyerFileUrl,
  pickHomepageOfferLink,
  pickKnownPageFile,
} from "../scripts/domain/offer-page-links.mjs";
import { resolveOfferSource } from "../scripts/domain/resolve-offer-source.mjs";

const ORIGIN = "https://market.example/";

test("known offers page yields the flyer file and skips logos", () => {
  const html = `
    <a href="/storage/jornal.pdf">Jornal de ofertas</a>
    <img src="/logo.png" alt="logo">
  `;
  const file = pickKnownPageFile(htmlLinks(html, `${ORIGIN}ofertas`));
  assert.equal(file, "https://market.example/storage/jornal.pdf");
});

test("homepage fetch follows the same-origin ofertas link", () => {
  const html = `
    <a href="https://evil.example/ofertas">Ofertas</a>
    <a href="/logo.png">logo</a>
    <a href="/ofertas-sao-joao/">Ofertas da semana</a>
  `;
  const next = pickHomepageOfferLink(htmlLinks(html, ORIGIN), ORIGIN);
  assert.equal(next, "https://market.example/ofertas-sao-joao/");
});

test("a pdf link on the homepage is a flyer file", () => {
  const html = `<a href="/wp-content/uploads/2026/12/Big-Ofertas.pdf">Ofertas</a>`;
  const next = pickHomepageOfferLink(htmlLinks(html, ORIGIN), ORIGIN);
  assert.equal(isFlyerFileUrl(next), true);
  assert.equal(next, "https://market.example/wp-content/uploads/2026/12/Big-Ofertas.pdf");
});

test("resolve stops at the known page when that page has a flyer", async () => {
  const calls = [];
  const resolved = await resolveOfferSource({
    origin: ORIGIN,
    pageUrl: `${ORIGIN}ofertas`,
    fetchPage: async (url) => {
      calls.push(url);
      return {
        ok: true,
        status: 200,
        url,
        html: `<a href="/storage/jornal.pdf">Folheto</a>`,
      };
    },
    discoverHtml: () => null,
    discoverFile: (url) => url,
    navigate: async () => {
      throw new Error("browser should not start");
    },
  });
  assert.equal(resolved.step, "known");
  assert.equal(resolved.discovered, "https://market.example/storage/jornal.pdf");
  assert.deepEqual(calls, [`${ORIGIN}ofertas`]);
});

test("resolve follows the homepage link when the known page misses", async () => {
  const resolved = await resolveOfferSource({
    origin: ORIGIN,
    pageUrl: `${ORIGIN}ofertas-velhas`,
    fetchPage: async (url) => {
      if (url.endsWith("ofertas-velhas")) return { ok: false, status: 404, url, html: "" };
      if (url === ORIGIN) {
        return { ok: true, status: 200, url, html: `<a href="/ofertas">Ofertas</a>` };
      }
      return {
        ok: true,
        status: 200,
        url,
        html: `<a href="/files/encarte.pdf">Encarte</a>`,
      };
    },
    discoverHtml: () => null,
    discoverFile: (url) => url,
    navigate: async () => {
      throw new Error("browser should not start");
    },
  });
  assert.equal(resolved.step, "homepage");
  assert.equal(resolved.pageUrl, "https://market.example/ofertas");
  assert.equal(resolved.discovered, "https://market.example/files/encarte.pdf");
});

test("resolve uses one browser hop only after both fetches miss", async () => {
  let navigated = 0;
  const resolved = await resolveOfferSource({
    origin: ORIGIN,
    pageUrl: `${ORIGIN}ofertas`,
    fetchPage: async (url) => ({ ok: true, status: 200, url, html: "<html></html>" }),
    discoverHtml: () => null,
    discoverFile: (url) => url,
    navigate: async () => {
      navigated += 1;
      return {
        pageUrl: `${ORIGIN}jornal`,
        html: `<a href="/files/encarte.pdf">Jornal</a>`,
      };
    },
  });
  assert.equal(navigated, 1);
  assert.equal(resolved.step, "browser");
  assert.equal(resolved.discovered, "https://market.example/files/encarte.pdf");
});

test("flyer page cache stores the page and skips an unchanged write", () => {
  const dir = mkdtempSync(join(tmpdir(), "feira-page-"));
  const file = join(dir, "cache.json");
  writeFileSync(file, `${JSON.stringify({ flyerHash: "abc", campaigns: [] }, null, 2)}\n`);
  writeFlyerRecord(file, { flyerPageUrl: "https://market.example/ofertas" });
  const written = readFileSync(file, "utf8");
  writeFlyerRecord(file, { flyerPageUrl: "https://market.example/ofertas" });
  assert.equal(readFileSync(file, "utf8"), written);
  assert.equal(JSON.parse(written).flyerHash, "abc");
  assert.equal(readFlyerPageUrl(file, "https://fallback.example/"), "https://market.example/ofertas");
});

test("resolve returns null when all three lookups miss", async () => {
  const resolved = await resolveOfferSource({
    origin: ORIGIN,
    pageUrl: `${ORIGIN}ofertas`,
    fetchPage: async (url) => ({ ok: false, status: 404, url, html: "" }),
    discoverHtml: () => null,
    discoverFile: () => null,
    navigate: async () => null,
  });
  assert.equal(resolved, null);
});
