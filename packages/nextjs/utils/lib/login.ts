/**
 * Look up a user by wallet address or GitHub URL and return their mongo _id.
 */

import { getAllUsers } from "@/utils/lib/express/queries/users";
import { extractApiErrorMessage } from "@/utils/lib/express/client";

type UserResponse = {
  _id: string;
  walletAddress?: string;
  github?: string;
};

export async function handleLogin(method: "wallet" | "github", identifier: string): Promise<string> {
  try {
    // The express API filters server-side, so this fetches exactly one user
    const users = await getAllUsers(
      method === "wallet" ? { walletAddress: identifier } : { github: identifier },
    );

    const user: UserResponse | undefined = users[0];

    if (!user?._id) {
      throw new Error("User not found");
    }

    return user._id;
  } catch (error: unknown) {
    console.error("Login failed:", error);

    if (error instanceof Error && error.message !== "User not found") {
      throw new Error(extractApiErrorMessage(error, "Authentication failed"));
    }

    throw error;
  }
}
