/**
 * Read queries for tasks on the express API.
 */

import axios from "axios";
import { expressClient, extractApiErrorMessage } from "../client";

export interface Task {
  _id: string;
  id: string;
  contractId: string;
  projectName: string;
  objective: string;
  category: string;
  effort: string;
  minReputation: string;
  roles: string[];
  skills: string[];
  description: string;
  badges: string[];
  milestones: unknown | null;
  stakeRequired: string;
  owner: string;
}

/** Fetch all tasks. */
export async function getAllTasks(): Promise<Task[]> {
  try {
    const { data } = await expressClient.get<Task[]>("/api/tasks");
    return data;
  } catch (err) {
    console.error(`error while fetch all task data, error message : ${err}`);
    throw err;
  }
}

/**
 * Fetch a single task by its smart contract id (contractId).
 * The express API filters server-side, so we no longer download the whole list.
 * Returns undefined when the task is not in the database yet - expected while
 * the chain data is being indexed.
 */
export async function getTaskBySmartContractId(contractId: string): Promise<Task | undefined> {
  if (!contractId) {
    throw new Error("task ID not found");
  }

  try {
    const { data } = await expressClient.get<Task>(`/api/tasks/${contractId}`);
    return data;
  } catch (err) {
    // A 404 simply means the task is not stored yet - not an error worth throwing
    if (axios.isAxiosError(err) && err.response?.status === 404) {
      return undefined;
    }
    console.error(`error while fetching task by contract id, error message : ${err}`);
    return undefined;
  }
}

/** Fetch a single task by its mongo _id. */
export async function getTaskById(_id: string): Promise<Task> {
  if (!_id) {
    throw new Error("error id not found");
  }

  try {
    const { data } = await expressClient.get<Task>(`/api/tasks/${_id}`);
    return data;
  } catch (err) {
    console.error(`error while fetch task by id, error message : ${err}`);
    throw new Error(extractApiErrorMessage(err, "Failed to fetch task"));
  }
}
