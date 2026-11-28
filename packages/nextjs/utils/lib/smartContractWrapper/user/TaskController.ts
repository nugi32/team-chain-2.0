"use client";

/**
 * TaskController contract wrapper (writes + reads).
 *
 * The hook intentionally keeps the historical "state + setter" API so every
 * consumer (taskLib hooks, Step2, dashboards) keeps working: they fill in the
 * relevant state, then call the matching action.
 *
 * All transaction boilerplate is centralised in runTx so each action is a
 * few lines instead of a repeated try/catch + logging block.
 */

import { useState } from "react";
import { parseEther } from "viem";
import { useAccount } from "wagmi";
import { useScaffoldReadContract, useScaffoldWriteContract } from "~~/hooks/scaffold-eth";

export interface CreateTaskParams {
  title: string;
  githubURL: string;
  deadlineHours: bigint;
  maximumRevision: bigint;
  user: `0x${string}`;
}

export interface DeleteTaskParams {
  taskId: bigint;
  user: `0x${string}`;
}

export interface ActivateTaskParams {
  taskId: bigint;
  user: `0x${string}`;
  value: bigint;
}

export interface OpenRegistrationParams {
  taskId: bigint;
}

export interface CloseRegistrationParams {
  taskId: bigint;
}

export interface RequestJoinTaskParams {
  taskId: bigint;
  user: `0x${string}`;
  value: bigint;
}

export interface WithdrawJoinRequestParams {
  taskId: bigint;
  user: `0x${string}`;
}

export interface ApproveJoinRequestParams {
  taskId: bigint;
  applicant: `0x${string}`;
}

export interface RejectJoinRequestParams {
  taskId: bigint;
  applicant: `0x${string}`;
}

export interface RequestSubmitTaskParams {
  taskId: bigint;
  pullRequestURL: string;
  note: string;
  user: `0x${string}`;
}

export interface ReSubmitTaskParams {
  taskId: bigint;
  note: string;
  githubFixedURL: string;
  user: `0x${string}`;
}

export interface RequestRevisionParams {
  taskId: bigint;
  note: string;
  additionalDeadlineHours: bigint;
}

export interface ApproveTaskParams {
  taskId: bigint;
}

export interface CancelByMeParams {
  taskId: bigint;
  user: `0x${string}`;
}

export interface TriggerDeadlineParams {
  taskId: bigint;
}

export interface GetJoinRequestCountParams {
  taskId: bigint;
}

export interface GetMemberRequiredStakeParams {
  taskId: bigint;
}

export interface GetCreatorStakeParams {
  deadlineHours: bigint;
  maximumRevision: bigint;
  rewardWei: bigint;
  caller: `0x${string}`;
}

export interface GetProjectValueParams {
  deadlineHours: bigint;
  maximumRevision: bigint;
  rewardWei: bigint;
  caller: `0x${string}`;
}

export interface ChangeAddressRegistryParams {
  newAddress: `0x${string}`;
}

export interface PauseParams {
  caller: `0x${string}`;
}

export interface UnpauseParams {
  caller: `0x${string}`;
}

export const useTaskController = () => {
  const { address: connectedAddress } = useAccount();

  // ---------------------------------------------------------------------------
  // Form-level state (shared across actions)
  // ---------------------------------------------------------------------------
  const [title, setTitle] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [deadlineHours, setDeadlineHours] = useState<bigint>(0n);
  const [maxRevision, setMaxRevision] = useState<bigint>(0n);
  const [createUser, setCreateUser] = useState(connectedAddress || "");
  const [value, setValue] = useState("0");

  // Per-action task ids
  const [deleteTaskId, setDeleteTaskId] = useState<bigint | undefined>(undefined);
  const [activateTaskId, setActivateTaskId] = useState<bigint | undefined>(undefined);
  const [openRegTaskId, setOpenRegTaskId] = useState<bigint | undefined>(undefined);
  const [closeRegTaskId, setCloseRegTaskId] = useState<bigint | undefined>(undefined);
  const [joinTaskId, setJoinTaskId] = useState<bigint | undefined>(undefined);
  const [withdrawTaskId, setWithdrawTaskId] = useState<bigint | undefined>(undefined);
  const [approveTaskId, setApproveTaskId] = useState<bigint | undefined>(undefined);
  const [rejectTaskId, setRejectTaskId] = useState<bigint | undefined>(undefined);
  const [submitTaskId, setSubmitTaskId] = useState<bigint | undefined>(undefined);
  const [resubmitTaskId, setResubmitTaskId] = useState<bigint | undefined>(undefined);
  const [revisionTaskId, setRevisionTaskId] = useState<bigint | undefined>(undefined);
  const [approveTaskIdForCompletion, setApproveTaskIdForCompletion] = useState<bigint | undefined>(undefined);
  const [cancelTaskId, setCancelTaskId] = useState<bigint | undefined>(undefined);
  const [triggerDeadlineTaskId, setTriggerDeadlineTaskId] = useState<bigint | undefined>(undefined);
  const [handleApproveJoinRequestAndRejectOthersId, setHandleApproveJoinRequestAndRejectOthersId] = useState<
    bigint | undefined
  >(undefined);

  // Per-action user / applicant addresses
  const [deleteUser, setDeleteUser] = useState(connectedAddress || "");
  const [activateUser, setActivateUser] = useState(connectedAddress || "");
  const [joinUser, setJoinUser] = useState(connectedAddress || "");
  const [withdrawUser, setWithdrawUser] = useState(connectedAddress || "");
  const [approveApplicant, setApproveApplicant] = useState("");
  const [rejectApplicant, setRejectApplicant] = useState("");
  const [submitUser, setSubmitUser] = useState(connectedAddress || "");
  const [resubmitUser, setResubmitUser] = useState(connectedAddress || "");
  const [cancelUser, setCancelUser] = useState(connectedAddress || "");
  const [handleApproveJoinRequestAndRejectOthersApplicant, setHandleApproveJoinRequestAndRejectOthersApplicant] =
    useState("");
  const [pauseCaller, setPauseCaller] = useState(connectedAddress || "");
  const [unpauseCaller, setUnpauseCaller] = useState(connectedAddress || "");
  const [creatorStakeCaller, setCreatorStakeCaller] = useState(connectedAddress || "");
  const [projectValueCaller, setProjectValueCaller] = useState(connectedAddress || "");

  // Notes / misc inputs
  const [pullRequestUrl, setPullRequestUrl] = useState("");
  const [githubFixedUrl, setGithubFixedUrl] = useState("");
  const [submitNote, setSubmitNote] = useState("");
  const [resubmitNote, setResubmitNote] = useState("");
  const [revisionNote, setRevisionNote] = useState("");
  const [additionalDeadlineHours, setAdditionalDeadlineHours] = useState<bigint>(0n);
  const [rewardWei, setRewardWei] = useState<string>("0");
  const [withdrawFee, setWithdrawFee] = useState(false);
  const [newRegistryAddress, setNewRegistryAddress] = useState("");

  const { writeContractAsync, isPending } = useScaffoldWriteContract({ contractName: "TaskController" });

  /**
   * Single place for every transaction: consistent logging and error wrapping.
   * Returns whatever writeContractAsync returns (tx hash on success).
   */
  const runTx = async (
    functionName: string,
    args: readonly unknown[] = [],
    options?: { value?: bigint },
  ) => {
    try {
      return await writeContractAsync(
        { functionName, args, value: options?.value } as never,
        {
          onBlockConfirmation: txnReceipt => {
            console.log(`[TaskController] ${functionName} confirmed in block`, txnReceipt.blockNumber);
          },
        },
      );
    } catch (e) {
      console.error(`[TaskController] ${functionName} failed:`, e);
      throw e;
    }
  };

  // The contract reverts when msg.sender != _user, so creations must come from
  // the connected wallet - never from a caller-supplied address.
  const handleCreateTask = async (params?: {
    title?: string;
    githubUrl?: string;
    deadlineHours?: bigint;
    maxRevision?: bigint;
    value?: string;
  }) => {
    if (!connectedAddress) {
      throw new Error("User not connected");
    }

    const finalTitle = params?.title ?? title;
    const finalGithubUrl = params?.githubUrl ?? githubUrl;
    const finalDeadlineHours = params?.deadlineHours ?? deadlineHours;
    const finalMaxRevision = params?.maxRevision ?? maxRevision;
    const finalValue = params?.value ?? value;

    return runTx(
      "createTask",
      [finalTitle, finalGithubUrl, finalDeadlineHours, finalMaxRevision, parseEther(finalValue), connectedAddress],
      { value: parseEther(finalValue) },
    );
  };

  const handleDeleteTask = () => runTx("deleteTask", [deleteTaskId, deleteUser || connectedAddress]);

  const handleActivateTask = () =>
    runTx("activateTask", [activateTaskId, activateUser || connectedAddress], { value: parseEther(value) });

  const handleOpenRegistration = () => runTx("openRegistration", [openRegTaskId]);

  const handleCloseRegistration = () => runTx("closeRegistration", [closeRegTaskId]);

  const handleRequestJoinTask = () =>
    runTx("requestJoinTask", [joinTaskId, joinUser || connectedAddress], { value: parseEther(value) });

  const handleWithdrawJoinRequest = () => runTx("withdrawJoinRequest", [withdrawTaskId, withdrawUser || connectedAddress]);

  const handleApproveJoinRequest = () => runTx("approveJoinRequest", [approveTaskId, approveApplicant]);

  const handleApproveJoinRequestAndRejectOthers = () =>
    runTx("approveJoinRequestAndRejectOthers", [handleApproveJoinRequestAndRejectOthersId, handleApproveJoinRequestAndRejectOthersApplicant]);

  const handleRejectJoinRequest = () => runTx("rejectJoinRequest", [rejectTaskId, rejectApplicant]);

  const handleRequestSubmitTask = () =>
    runTx("requestSubmitTask", [submitTaskId, pullRequestUrl, submitNote, submitUser || connectedAddress]);

  const handleReSubmitTask = () =>
    runTx("reSubmitTask", [resubmitTaskId, resubmitNote, githubFixedUrl, resubmitUser || connectedAddress]);

  const handleRequestRevision = () => runTx("requestRevision", [revisionTaskId, revisionNote, additionalDeadlineHours]);

  const handleApproveTask = () => runTx("approveTask", [approveTaskIdForCompletion]);

  const handleCancelByMe = () => runTx("cancelByMe", [cancelTaskId, cancelUser || connectedAddress]);

  const handleTriggerDeadline = () => runTx("triggerDeadline", [triggerDeadlineTaskId]);

  const handleWithdrawToSystemWallet = () => runTx("withdrawToSystemWallet");

  const handleChangeRegistryAddress = () =>
    runTx("__changeControllerAndModuleAddressRegistry", [newRegistryAddress]);

  const handlePause = () => runTx("pause", [pauseCaller || connectedAddress]);

  const handleUnpause = () => runTx("unpause", [unpauseCaller || connectedAddress]);

  // ---------------------------------------------------------------------------
  // Reads
  // ---------------------------------------------------------------------------
  const { data: joinRequestCount, isLoading: isJoinRequestCountLoading } = useScaffoldReadContract({
    contractName: "TaskController",
    functionName: "getJoinRequestCount",
    args: [deleteTaskId],
  });

  const { data: memberRequiredStake, isLoading: isMemberRequiredStakeLoading } = useScaffoldReadContract({
    contractName: "TaskController",
    functionName: "getMemberRequiredStake",
    args: [deleteTaskId],
  });

  const { data: creatorStake, isLoading: isCreatorStakeLoading } = useScaffoldReadContract({
    contractName: "TaskController",
    functionName: "___getCreatorStake",
    args: [deadlineHours, maxRevision, BigInt(rewardWei || "0"), creatorStakeCaller || connectedAddress],
  });

  const { data: projectValue, isLoading: isProjectValueLoading } = useScaffoldReadContract({
    contractName: "TaskController",
    functionName: "___getProjectValue",
    args: [deadlineHours, maxRevision, BigInt(rewardWei || "0"), projectValueCaller || connectedAddress],
  });

  return {
    form: {
      title,
      setTitle,
      githubUrl,
      setGithubUrl,
      deadlineHours,
      setDeadlineHours,
      maxRevision,
      setMaxRevision,
      rewardWei,
      setRewardWei,
      value,
      setValue,
      pullRequestUrl,
      setPullRequestUrl,
      githubFixedUrl,
      setGithubFixedUrl,
    },

    task: {
      deleteTaskId,
      setDeleteTaskId,
      activateTaskId,
      setActivateTaskId,
      openRegTaskId,
      setOpenRegTaskId,
      closeRegTaskId,
      setCloseRegTaskId,
      joinTaskId,
      setJoinTaskId,
      withdrawTaskId,
      setWithdrawTaskId,
      approveTaskId,
      setApproveTaskId,
      handleApproveJoinRequestAndRejectOthersId,
      setHandleApproveJoinRequestAndRejectOthersId,
      rejectTaskId,
      setRejectTaskId,
      submitTaskId,
      setSubmitTaskId,
      resubmitTaskId,
      setResubmitTaskId,
      revisionTaskId,
      setRevisionTaskId,
      approveTaskIdForCompletion,
      setApproveTaskIdForCompletion,
      cancelTaskId,
      setCancelTaskId,
      triggerDeadlineTaskId,
      setTriggerDeadlineTaskId,
    },

    user: {
      createUser,
      setCreateUser,
      deleteUser,
      setDeleteUser,
      activateUser,
      setActivateUser,
      joinUser,
      setJoinUser,
      withdrawUser,
      setWithdrawUser,
      approveApplicant,
      setApproveApplicant,
      handleApproveJoinRequestAndRejectOthersApplicant,
      setHandleApproveJoinRequestAndRejectOthersApplicant,
      rejectApplicant,
      setRejectApplicant,
      submitUser,
      setSubmitUser,
      resubmitUser,
      setResubmitUser,
      cancelUser,
      setCancelUser,
      creatorStakeCaller,
      setCreatorStakeCaller,
      projectValueCaller,
      setProjectValueCaller,
      pauseCaller,
      setPauseCaller,
      unpauseCaller,
      setUnpauseCaller,
    },

    notes: {
      submitNote,
      setSubmitNote,
      resubmitNote,
      setResubmitNote,
      revisionNote,
      setRevisionNote,
    },

    config: {
      additionalDeadlineHours,
      setAdditionalDeadlineHours,
      withdrawFee,
      setWithdrawFee,
      newRegistryAddress,
      setNewRegistryAddress,
    },

    actions: {
      handleCreateTask,
      handleDeleteTask,
      handleActivateTask,
      handleOpenRegistration,
      handleCloseRegistration,
      handleRequestJoinTask,
      handleWithdrawJoinRequest,
      handleApproveJoinRequest,
      handleApproveJoinRequestAndRejectOthers,
      handleRejectJoinRequest,
      handleRequestSubmitTask,
      handleReSubmitTask,
      handleRequestRevision,
      handleApproveTask,
      handleCancelByMe,
      handleTriggerDeadline,
      handleWithdrawToSystemWallet,
      handleChangeRegistryAddress,
      handlePause,
      handleUnpause,
    },

    data: {
      joinRequestCount,
      memberRequiredStake,
      creatorStake,
      projectValue,
    },

    loading: {
      isPending,
      isJoinRequestCountLoading,
      isMemberRequiredStakeLoading,
      isCreatorStakeLoading,
      isProjectValueLoading,
    },
  };
};
