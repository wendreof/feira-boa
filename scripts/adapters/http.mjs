import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const RETRYABLE_STATUS = new Set([408, 425, 429]);

/** @param {unknown} error */
export function isTransportError(error) {
  return error instanceof TypeError && error.message === "fetch failed";
}

/** Last redirect block from curl -D output. */
export function responsePartsFromCurlHeaders(headerText) {
  const blocks = String(headerText ?? "").split(/\r?\n\r?\n/).map((block) => block.trim()).filter((block) => /^HTTP\//i.test(block));
  const block = blocks.at(-1) ?? "";
  const [statusLine, ...rest] = block.split(/\r?\n/);
  const status = Number(statusLine?.match(/\s(\d{3})(?:\s|$)/)?.[1] ?? 0);
  const headers = new Headers();
  for (const line of rest) {
    const index = line.indexOf(":");
    if (index > 0) headers.append(line.slice(0, index).trim(), line.slice(index + 1).trim());
  }
  return { status, headers };
}

/**
 * Node fetch from GitHub Actions fails to reach some flyer hosts that curl can open.
 * @param {string} url
 * @param {RequestInit} [init]
 * @param {number} [timeoutMs]
 */
export async function curlFetch(url, init = {}, timeoutMs = 30_000) {
  const dir = await mkdtemp(join(tmpdir(), "feira-curl-"));
  const bodyPath = join(dir, "body");
  const headerPath = join(dir, "headers");
  const headerBag = init.headers instanceof Headers ? Object.fromEntries(init.headers.entries()) : (init.headers ?? {});
  const userAgent = headerBag["User-Agent"] || headerBag["user-agent"] || "FeiraBoaOfferIngest/1.0";
  const args = [
    "-sS", "-L",
    "--max-time", String(Math.max(1, Math.ceil(timeoutMs / 1000))),
    "-A", String(userAgent),
    "-D", headerPath,
    "-o", bodyPath,
    url,
  ];
  try {
    await new Promise((resolve, reject) => {
      const child = spawn("curl", args, { stdio: ["ignore", "ignore", "pipe"] });
      let stderr = "";
      child.stderr.on("data", (chunk) => {
        stderr += chunk.toString();
      });
      child.on("error", reject);
      child.on("close", (code) => {
        if (code === 0) resolve(undefined);
        else reject(new Error(stderr.trim() || `curl exited ${code}`));
      });
    });
    const { status, headers } = responsePartsFromCurlHeaders(await readFile(headerPath, "utf8"));
    const body = await readFile(bodyPath);
    return new Response(body, { status, headers });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function fetchWithRetry(url, init = {}, { attempts = 3, timeoutMs = 30_000, delayMs = 400, fetchImpl = fetch, transportFallback = curlFetch } = {}) {
  let lastError = null;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(url, { ...init, signal: controller.signal });
      const retryable = RETRYABLE_STATUS.has(response.status) || response.status >= 500;
      if (!retryable || attempt === attempts) return response;
      lastError = new Error(`HTTP ${response.status} from ${url}`);
    } catch (error) {
      lastError = error;
    } finally {
      clearTimeout(timer);
    }
    await new Promise((resolve) => setTimeout(resolve, delayMs * attempt));
  }
  if (transportFallback && isTransportError(lastError)) {
    try {
      return await transportFallback(url, init, timeoutMs);
    } catch (fallbackError) {
      const detail = fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
      throw new TypeError(`${lastError.message}; curl fallback failed: ${detail}`, { cause: lastError });
    }
  }
  throw lastError ?? new Error(`Could not fetch ${url}`);
}
