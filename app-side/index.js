// Side Service（スマホのZeppアプリ内で動く）
// ウォッチから受け取ったテキストを HTTP POST で受け口へ送る。
import { BaseSideService } from "@zeppos/zml/base-side";

import { ENDPOINT_URL, FALLBACK_URL, SHARED_SECRET, ENCRYPTION_KEY_B64 } from "./secrets";

const PRIMARY_TIMEOUT_MS = 5000;

// The URLs carry the receiver's secret path, and the Zepp app keeps its
// logs, so only the scheme and host are ever logged.
function describeUrl(url) {
  const m = /^([a-z]+:\/\/[^/]+)/i.exec(url || "");
  return m ? m[1] + "/…" : "(unset)";
}

// Error texts (from fetch and the like) can quote the URL: mask it.
function redact(message) {
  let out = String(message);
  for (const url of [ENDPOINT_URL, FALLBACK_URL]) {
    if (url) out = out.split(url).join(describeUrl(url));
  }
  return out;
}

function errorText(error) {
  return redact((error && error.message) || error);
}

// AES-256-GCM envelope so the receiver stores ciphertext only.

function b64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function bytesToB64(bytes) {
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin);
}

async function encryptEnvelope(text, ts) {
  const subtle = (globalThis.crypto && globalThis.crypto.subtle) || null;
  if (!subtle) throw new Error("crypto.subtle unavailable");
  const key = await subtle.importKey(
    "raw", b64ToBytes(ENCRYPTION_KEY_B64), "AES-GCM", false, ["encrypt"]);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify({ text, ts }));
  const data = await subtle.encrypt({ name: "AES-GCM", iv }, key, plain);
  return {
    enc: "aes-256-gcm",
    iv: bytesToB64(iv),
    data: bytesToB64(new Uint8Array(data)),
  };
}

// encrypt: true = AES-GCM envelope (fails rather than send plaintext),
// used for the server; false = plaintext {text, ts}, used for mail.
async function postTo(url, text, ts, encrypt) {
  const headers = { "Content-Type": "application/json" };
  // Optional, only for receivers that check it (receiver-sample.php in
  // muse-link-for-amazfit checks the secret in the URL path instead).
  if (SHARED_SECRET) headers["X-Muse-Secret"] = SHARED_SECRET;

  const response = await fetch({
    url,
    method: "POST",
    headers,
    body: JSON.stringify(encrypt ? await encryptEnvelope(text, ts) : { text, ts }),
  });

  const status = response && (response.status || response.statusCode);
  console.log("POST", describeUrl(url), "status:", status);
  if (status && status >= 200 && status < 300) {
    return { ok: true, status };
  }
  return { ok: false, error: "HTTP " + status };
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("timeout")), ms)
    ),
  ]);
}

async function postMessage(text, ts) {
  if (!ENDPOINT_URL && !FALLBACK_URL) {
    return { ok: false, error: "送信先が未設定" };
  }
  // The server (primary) only ever gets ciphertext: without a key, or when
  // encryption is unavailable, nothing goes to it and the message takes the
  // mail fallback instead. Mail is sent in plaintext by design.
  let primary = { ok: false, error: "送信先が未設定" };
  if (ENDPOINT_URL && !ENCRYPTION_KEY_B64) {
    primary = { ok: false, error: "暗号化キーが未設定" };
    console.log("primary skipped: no encryption key");
  } else if (ENDPOINT_URL) {
    try {
      primary = await withTimeout(
        postTo(ENDPOINT_URL, text, ts, true),
        PRIMARY_TIMEOUT_MS
      );
      if (primary.ok) return primary;
      console.log("primary failed:", primary.error);
    } catch (error) {
      primary = { ok: false, error: errorText(error) };
      console.log("primary error:", primary.error);
    }
  }
  if (!FALLBACK_URL) return primary;
  // 直接届かなかった分はメール経由へ（平文）。主の送信先が5秒を過ぎてから
  // 受け取っていた場合は両方に届くので、読む側で ts を見て重複を除く。
  console.log("falling back to", describeUrl(FALLBACK_URL));
  return postTo(FALLBACK_URL, text, ts, false);
}

AppSideService(
  BaseSideService({
    onInit() {
      console.log("muse-chat side service init, endpoint:", describeUrl(ENDPOINT_URL));
    },

    onRequest(req, res) {
      console.log("side onRequest:", req && req.method);
      if (req.method === "SEND_MESSAGE") {
        const { text = "", ts = Date.now() } = req.params || {};
        postMessage(text, ts)
          .then((result) => res(null, result))
          .catch((error) => {
            const message = errorText(error);
            console.log("POST failed:", message);
            res(null, { ok: false, error: message });
          });
      } else {
        res(null, { ok: false, error: "unknown method: " + req.method });
      }
    },

    onRun() {},
    onDestroy() {},
  })
);
