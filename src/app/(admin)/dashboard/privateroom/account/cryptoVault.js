"use client";

import { argon2id } from "hash-wasm";

function toBase64(bytes) {
  let binary = "";
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary);
}

function fromBase64(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function generateSaltBase64() {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return toBase64(salt);
}

async function deriveAesKey(masterPassword, saltBase64) {
  const saltBytes = fromBase64(saltBase64);
  const rawKey = await argon2id({
    password: masterPassword,
    salt: saltBytes,
    parallelism: 1,
    iterations: 3,
    memorySize: 16384, // 16 MB
    hashLength: 32, // 256-bit key
    outputType: "binary",
  });

  return crypto.subtle.importKey(
    "raw",
    rawKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptSecret(plaintext, masterPassword) {
  const salt = generateSaltBase64();
  const key = await deriveAesKey(masterPassword, salt);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);

  const encoded = new TextEncoder().encode(plaintext);
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoded
  );

  return {
    ciphertext: toBase64(new Uint8Array(encrypted)),
    iv: toBase64(iv),
    salt,
  };
}

export async function decryptSecret(ciphertextB64, ivB64, saltB64, masterPassword) {
  const key = await deriveAesKey(masterPassword, saltB64);
  const iv = fromBase64(ivB64);
  const ciphertext = fromBase64(ciphertextB64);

  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    ciphertext
  );

  return new TextDecoder().decode(decrypted);
}
