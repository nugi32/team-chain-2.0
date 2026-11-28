/**
 * Read queries for users on the express API.
 */

import { expressClient, extractApiErrorMessage } from "../client";

export interface User {
  _id: string;
  walletAddress: string;
  name: string;
  email: string;
  github: string;
  linkedin: string;
  role: string;
  profilePicture: string;
  description: {
    header: string;
    summary: string;
    points: string[];
    footer: string;
  };
  owner: string;
  skills: string[];
}

/** Fetch all users. Optionally filter server-side by wallet address or GitHub URL. */
export async function getAllUsers(filters?: { walletAddress?: string; github?: string }): Promise<User[]> {
  try {
    const { data } = await expressClient.get<User[]>("/api/users", { params: filters });
    return data;
  } catch (err) {
    console.error(`error while fetch all user data, error message : ${err}`);
    throw err;
  }
}

/** Normalize an Ethereum address for comparison (trim, strip spaces, lowercase). */
function normalizeAddress(address: string): string {
  return address.trim().replace(/\s/g, "").toLowerCase();
}

/** Fetch a single user by wallet address (server-side filter). */
export async function getUserByAddress(walletAddress: string): Promise<User> {
  if (!walletAddress) {
    throw new Error("wallet address not found");
  }

  const users = await getAllUsers({ walletAddress: normalizeAddress(walletAddress) });

  const user = users.find(candidate => normalizeAddress(candidate.walletAddress) === normalizeAddress(walletAddress));

  if (!user) {
    throw new Error("user not found");
  }

  return user;
}

/**
 * Same as getUserByAddress but returns undefined instead of throwing
 * when the user does not exist yet (used by the get-started flow).
 */
export async function getStartedFindUserByAddress(walletAddress: string): Promise<User | undefined> {
  if (!walletAddress) {
    throw new Error("wallet address not found");
  }

  try {
    const users = await getAllUsers({ walletAddress: normalizeAddress(walletAddress) });

    return users.find(candidate => normalizeAddress(candidate.walletAddress) === normalizeAddress(walletAddress));
  } catch (err) {
    console.error(`error while fetching user by wallet address, error message: ${err}`);
    throw err;
  }
}

/** Fetch a single user by its mongo _id. */
export async function getUserById(_id: string): Promise<User> {
  if (!_id) {
    throw new Error("error id not found");
  }

  try {
    const { data } = await expressClient.get<User>(`/api/users/${_id}`);
    return data;
  } catch (err) {
    console.error(`error while fetch user by id, error message : ${err}`);
    throw new Error(extractApiErrorMessage(err, "Failed to fetch user"));
  }
}
