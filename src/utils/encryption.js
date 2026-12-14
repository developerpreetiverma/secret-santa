/**
 * Individual reveal links.
 *
 * Each participant's link carries ONLY their own assignment, encrypted with
 * AES-GCM (Web Crypto) under a fresh random 256-bit key. The token is:
 *
 *   base64url( version(1) | key(32) | iv(12) | ciphertext )
 *
 * The key travels inside the link, after the `#`, so it is never sent to the
 * web server. This keeps names out of plain sight (link previews, glancing at
 * the URL, server logs) and makes tampering detectable, but anyone who holds a
 * link can open it. The link itself is the secret. See README "Privacy".
 */

const VERSION = 1;
const KEY_BYTES = 32;
const IV_BYTES = 12;

export function toBase64Url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromBase64Url(text) {
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function encryptPayload(payload) {
  const rawKey = crypto.getRandomValues(new Uint8Array(KEY_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["encrypt"]);
  const plaintext = new TextEncoder().encode(JSON.stringify(payload));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext));

  const token = new Uint8Array(1 + KEY_BYTES + IV_BYTES + ciphertext.length);
  token[0] = VERSION;
  token.set(rawKey, 1);
  token.set(iv, 1 + KEY_BYTES);
  token.set(ciphertext, 1 + KEY_BYTES + IV_BYTES);
  return toBase64Url(token);
}

export async function decryptPayload(token) {
  let bytes;
  try {
    bytes = fromBase64Url(token);
  } catch {
    throw new Error("This link is not a valid Secret Santa link.");
  }
  if (bytes.length <= 1 + KEY_BYTES + IV_BYTES || bytes[0] !== VERSION) {
    throw new Error("This link is not a valid Secret Santa link.");
  }
  const rawKey = bytes.slice(1, 1 + KEY_BYTES);
  const iv = bytes.slice(1 + KEY_BYTES, 1 + KEY_BYTES + IV_BYTES);
  const ciphertext = bytes.slice(1 + KEY_BYTES + IV_BYTES);
  try {
    const key = await crypto.subtle.importKey("raw", rawKey, "AES-GCM", false, ["decrypt"]);
    const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
    return JSON.parse(new TextDecoder().decode(plaintext));
  } catch {
    throw new Error("This link looks incomplete or was changed. Ask your organizer to send it again.");
  }
}

/** Payload for one participant's reveal link: just the team and the two names. */
export function buildRevealPayload(team, giver, recipient) {
  return { v: VERSION, t: team, g: giver.name, r: recipient.name };
}

export function readRevealPayload(data) {
  return { team: data.t ?? "Secret Santa", giver: data.g ?? "", recipient: data.r ?? "" };
}
