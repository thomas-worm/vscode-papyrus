/** Characters used to build a webview nonce. */
const NONCE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/** Length of a generated nonce. */
const NONCE_LENGTH = 32;

/**
 * Generates a random nonce for a webview's Content-Security-Policy.
 *
 * The value only needs to be unpredictable per page load, so a simple random
 * string over an alphanumeric alphabet is sufficient.
 */
export function createNonce(): string {
  let nonce = "";
  for (let index = 0; index < NONCE_LENGTH; index += 1) {
    nonce += NONCE_ALPHABET.charAt(Math.floor(Math.random() * NONCE_ALPHABET.length));
  }
  return nonce;
}
