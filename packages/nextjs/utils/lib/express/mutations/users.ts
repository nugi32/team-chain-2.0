/**
 * Write mutations for users on the express API.
 */

import { expressClient, extractApiErrorMessage } from "../client";
import type { AxiosRequestConfig } from "axios";

export type Role = "developer" | "designer" | "project_manager";

export interface CreateAccountPayload {
  name: string;
  role: Role;
  linkedin: string;
  github: string;
  email?: string;
  avatar?: string;
  description: {
    header: string;
    summary: string;
    points: string[];
    footer: string;
  };
  skills: string[];
}

export type UpdateAccountPayload = Partial<CreateAccountPayload>;

// Frontend lowercase roles -> capitalized roles expected by the backend
const ROLE_MAP: Record<string, string> = {
  developer: "Developer",
  designer: "Designer",
  project_manager: "Project Manager",
};

/**
 * Map frontend form data to the backend user schema.
 * `jwtToken` is optional - the shared client already attaches the stored JWT,
 * but an explicit token takes precedence.
 */
function authHeaders(jwtToken?: string): AxiosRequestConfig["headers"] {
  return jwtToken ? { Authorization: `Bearer ${jwtToken}` } : {};
}

/** Create a user profile. Returns the mongo _id of the created profile. */
export async function handleCreateAccount(
  formData: CreateAccountPayload,
  jwtToken?: string,
  walletAddress?: string,
): Promise<string> {
  if (!walletAddress) {
    throw new Error("Wallet address is required to create an account");
  }

  const backendData = {
    walletAddress,
    name: formData.name,
    email: formData.email || "",
    github: formData.github,
    linkedin: formData.linkedin,
    role: ROLE_MAP[formData.role] || formData.role,
    profilePicture: formData.avatar || "",
    description: formData.description,
    skills: formData.skills,
  };

  try {
    const response = await expressClient.post<{ id: string; _id: string }>("/api/users", backendData, {
      headers: authHeaders(jwtToken),
    });

    const accountId = response.data.id ?? response.data._id;

    if (!accountId) {
      throw new Error("No account ID returned from server");
    }

    return accountId;
  } catch (err) {
    console.error("[handleCreateAccount] API call failed:", err);
    throw new Error(extractApiErrorMessage(err, "Failed to create account on server"));
  }
}

/** Update a user profile by mongo _id. Ownership is enforced server-side. */
export async function handleUpdateAccount(
  _id: string,
  formData: UpdateAccountPayload,
  jwtToken?: string,
): Promise<unknown> {
  const backendData = {
    ...(formData.name !== undefined && { name: formData.name }),
    ...(formData.email !== undefined && { email: formData.email }),
    ...(formData.github !== undefined && { github: formData.github }),
    ...(formData.linkedin !== undefined && { linkedin: formData.linkedin }),
    ...(formData.avatar !== undefined && { profilePicture: formData.avatar }),
    ...(formData.role !== undefined && { role: ROLE_MAP[formData.role] || formData.role }),
    ...(formData.description !== undefined && { description: formData.description }),
    ...(formData.skills !== undefined && { skills: formData.skills }),
  };

  try {
    const { data } = await expressClient.put(`/api/users/${_id}`, backendData, {
      headers: authHeaders(jwtToken),
    });

    return data;
  } catch (err) {
    console.error("Error while updating user:", err);
    throw new Error(extractApiErrorMessage(err, "Failed to update account"));
  }
}

/** Delete a user profile by mongo _id. Ownership is enforced server-side. */
export async function handleDeleteAccount(_id: string, jwtToken?: string): Promise<unknown> {
  try {
    const { data } = await expressClient.delete(`/api/users/${_id}`, {
      headers: authHeaders(jwtToken),
    });

    return data;
  } catch (err) {
    console.error("Error while deleting user:", err);
    throw new Error(extractApiErrorMessage(err, "Failed to delete account"));
  }
}

/**
 * Deprecated alias - old typo kept so existing imports keep working.
 * Use handleDeleteAccount instead.
 */
export const handleDelleteAccount = handleDeleteAccount;
