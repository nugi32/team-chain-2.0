/**
 * Shared axios client for all express API calls.
 *
 * Every express call in the app should go through this client so that:
 * - the base URL is defined in exactly one place
 * - the wallet JWT (when stored) is attached automatically
 * - error handling is consistent (see extractApiErrorMessage)
 */

import axios from "axios";

export const EXPRESS_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000";

type JwtProvider = () => string | null;

let jwtProvider: JwtProvider | null = null;

/**
 * Register the function that supplies the current JWT.
 * Called once by walletAuth so the interceptor can attach the token
 * without creating an import cycle between client and walletAuth.
 */
export function configureJwtProvider(provider: JwtProvider) {
  jwtProvider = provider;
}

export const expressClient = axios.create({
  baseURL: EXPRESS_BASE_URL,
  timeout: 15_000,
});

// Attach the stored wallet JWT to every request (if the user is logged in).
// Callers that explicitly pass an Authorization header keep theirs - explicit
// headers take precedence over what the interceptor adds.
expressClient.interceptors.request.use(config => {
  const token = jwtProvider?.();

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

/**
 * Pull a human-readable message out of an axios error.
 * Falls back to the axios message, then to a generic fallback.
 */
export function extractApiErrorMessage(error: unknown, fallback = "Request to the API failed"): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string; error?: string } | undefined;
    return data?.message || data?.error || error.message || fallback;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return fallback;
}
