/**
 * Wallet JWT auth flow.
 *
 * Login-with-wallet: request a nonce from the express API, sign it with the
 * connected wallet, exchange the signature for a JWT, and cache that JWT in
 * localStorage until it expires.
 */

import { wagmiConfig } from "@/services/web3/wagmiConfig";
import { getAccount, signMessage } from "@wagmi/core";
import axios from "axios";
import { EXPRESS_BASE_URL, configureJwtProvider } from "@/utils/lib/express/client";

const TOKEN_EXPIRY = 7 * 24 * 60 * 60 * 1000;

const STORAGE_KEY = "wallet_jwt";
const STORAGE_KEY_EXPIRY = "wallet_jwt_expiry";

interface JwtResponse {
  token: string;
}

let cachedToken: string | null = null;
let tokenExpiry: number | null = null;

/** Ask the express API for a fresh nonce to sign. */
export async function fetchNonce(address: string): Promise<string> {
  const res = await axios.get<{ nonce: string }>(`${EXPRESS_BASE_URL}/api/auth/nonce`, {
    params: { address },
  });

  return res.data.nonce;
}

/** Sign the nonce with the currently connected wallet. */
export async function signNonceWithWallet(nonce: string): Promise<string> {
  const { address, connector } = getAccount(wagmiConfig);

  if (!address || !connector) {
    throw new Error("Wallet not connected");
  }

  return signMessage(wagmiConfig, {
    message: nonce,
    account: address,
  });
}

/** Exchange (nonce + signature) for a JWT. */
export async function exchangeForJwt(address: string, nonce: string, signature: string): Promise<string> {
  const res = await axios.post<JwtResponse>(
    `${EXPRESS_BASE_URL}/api/auth/verify`,
    {
      address,
      nonce,
      signature,
    },
    {
      headers: {
        "Content-Type": "application/json",
      },
    },
  );

  return res.data.token;
}

/**
 * Read the stored JWT without triggering any wallet interaction.
 * Returns null when no token is stored or it has expired.
 * Used by the express client interceptor to attach the header.
 */
export function getStoredJwt(): string | null {
  if (typeof window === "undefined") return null;

  if (cachedToken && tokenExpiry && Date.now() < tokenExpiry) {
    return cachedToken;
  }

  const token = localStorage.getItem(STORAGE_KEY);
  const expiry = localStorage.getItem(STORAGE_KEY_EXPIRY);

  if (!token || !expiry) return null;

  const expiryTime = Number(expiry);

  if (Date.now() >= expiryTime) {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY_EXPIRY);
    return null;
  }

  cachedToken = token;
  tokenExpiry = expiryTime;

  return token;
}

function saveToken(token: string) {
  const expiry = Date.now() + TOKEN_EXPIRY;

  cachedToken = token;
  tokenExpiry = expiry;

  localStorage.setItem(STORAGE_KEY, token);
  localStorage.setItem(STORAGE_KEY_EXPIRY, expiry.toString());
}

/**
 * Return a still-valid JWT, signing a fresh one through the wallet when needed.
 * Pass forceRefresh to ignore the cache and re-sign.
 */
export async function getValidJwt(address: string, forceRefresh = false): Promise<string> {
  if (!forceRefresh) {
    const stored = getStoredJwt();

    if (stored) {
      return stored;
    }
  }

  const nonce = await fetchNonce(address);
  const signature = await signNonceWithWallet(nonce);
  const token = await exchangeForJwt(address, nonce, signature);

  saveToken(token);

  return token;
}

/** Drop the cached JWT (memory + localStorage). */
export function clearJwt() {
  cachedToken = null;
  tokenExpiry = null;

  if (typeof window !== "undefined") {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY_EXPIRY);
  }
}

/** Warm up the in-memory cache from localStorage (call once on app start). */
export function initCachedToken() {
  getStoredJwt();
}

// Let the shared express client attach this wallet's JWT to its requests.
configureJwtProvider(getStoredJwt);
