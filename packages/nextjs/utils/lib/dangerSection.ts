import { useState } from "react";
import { useRouter } from "next/navigation";
import { getValidJwt } from "@/utils/globalLib/walletAuth";
import { handleDeleteAccount } from "@/utils/lib/express/mutations/users";

/** Deactivate/delete the account behind `userId` and redirect home. */
export function useDangerSection() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [userId, setUserId] = useState("");

  const handleDeleteAccountForUser = async (address: string) => {
    setLoading(true);
    setError(null);

    try {
      const jwt = await getValidJwt(address);
      await handleDeleteAccount(userId, jwt);

      router.push("/");
    } catch (err: unknown) {
      console.error("Error deleting account:", err);
      const message = err instanceof Error ? err.message : "Failed to delete account";
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return {
    handleDeleteAccount: handleDeleteAccountForUser,
    loading,
    error,
    userId,
    setUserId,
  };
}
