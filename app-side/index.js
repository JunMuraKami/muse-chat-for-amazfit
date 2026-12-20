// Side Service（スマホのZeppアプリ内で動く）
// 時計から受け取ったテキストを HTTP POST で受け口へ送る。
import { BaseSideService } from "@zeppos/zml/base-side";

import { ENDPOINT_URL, FALLBACK_URL, SHARED_SECRET, ENCRYPTION_KEY_B64 } from "./secrets";

const PRIMARY_TIMEOUT_MS = 5000;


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

async function postTo(url, text, ts, encrypt) {
  const headers = { "Content-Type": "application/json" };
  if (SHARED_SECRET) headers["X-Muse-Secret"] = SHARED_SECRET;

  const response = await fetch({
    url,
    method: "POST",
    headers,
    body: JSON.stringify(encrypt ? await encryptEnvelope(text, ts) : { text, ts }),
  });

  const status = response && (response.status || response.statusCode);
  console.log("POST", url, "status:", status);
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
  try {
    const result = await withTimeout(
      postTo(ENDPOINT_URL, text, ts, true),
      PRIMARY_TIMEOUT_MS
    );
    if (result.ok) return result;
    console.log("primary failed, falling back:", result.error);
  } catch (error) {
    console.log("primary error, falling back:", error);
  }
  // 直接届かなかった分はメール経由へ。両方届いた場合は ts で重複を除く。
  return postTo(FALLBACK_URL, text, ts);
}

AppSideService(
  BaseSideService({
    onInit() {
      console.log("clara-message side service init, endpoint:", ENDPOINT_URL);
    },

    onRequest(req, res) {
      console.log("side onRequest:", req && req.method);
      if (req.method === "SEND_MESSAGE") {
        const { text = "", ts = Date.now() } = req.params || {};
        postMessage(text, ts)
          .then((result) => res(null, result))
          .catch((error) => {
            console.log("POST failed:", error);
            res(null, { ok: false, error: String(error) });
          });
      } else {
        res(null, { ok: false, error: "unknown method: " + req.method });
      }
    },

    onRun() {},
    onDestroy() {},
  })
);
