/**
 * Write mutations for tasks on the express API.
 */

import { expressClient, extractApiErrorMessage } from "../client";
import type { AxiosRequestConfig } from "axios";

export type Role = "developer" | "designer" | "project_manager";

export type TaskCategory =
  | "Smart Contracts"
  | "Frontend"
  | "Backend"
  | "Security Audit"
  | "Design / UX"
  | "Documentation";

export type TaskEffort = "< 4 hrs" | "4–8 hrs" | "1–3 days" | "1 week" | "2+ weeks" | "";

export interface CreateTaskPayload {
  contractId: string; // Smart contract task ID (uint256 as string)
  projectName: string;
  objective: string;
  category: TaskCategory;
  effort?: TaskEffort;
  minReputation?: string;
  roles?: string[];
  skills: string[];
  description: string;
  badges?: string[];
  reward: string; // ETH amount as string, used for stake calculation
}

export type UpdateTaskPayload = Partial<CreateTaskPayload>;

/**
 * Keep only the defined entries of an object (shallow).
 * Replaces the long chain of spread-conditions the old code had.
 */
function pickDefined<T extends object>(source: T): Partial<T> {
  return Object.fromEntries(Object.entries(source).filter(([, value]) => value !== undefined)) as Partial<T>;
}

/**
 * `jwtToken` is optional - the shared client already attaches the stored JWT,
 * but an explicit token takes precedence.
 */
function authHeaders(jwtToken?: string): AxiosRequestConfig["headers"] {
  return jwtToken ? { Authorization: `Bearer ${jwtToken}` } : {};
}

/** Create a task. Returns the mongo _id of the created task. */
export async function handleCreateTask(formData: CreateTaskPayload, jwtToken?: string): Promise<string> {
  try {
    const response = await expressClient.post<{ id: string; _id: string }>("/api/tasks", formData, {
      headers: authHeaders(jwtToken),
    });

    const taskId = response.data.id ?? response.data._id;

    if (!taskId) {
      throw new Error("No task ID returned from server");
    }

    return taskId;
  } catch (err) {
    console.error("[handleCreateTask] API call failed:", err);
    throw new Error(extractApiErrorMessage(err, "Failed to create task on server"));
  }
}

/** Update a task by mongo _id. Ownership is enforced server-side. */
export async function handleUpdateTask(taskId: string, formData: UpdateTaskPayload, jwtToken?: string): Promise<unknown> {
  const backendData = pickDefined({
    contractId: formData.contractId,
    projectName: formData.projectName,
    objective: formData.objective,
    category: formData.category,
    effort: formData.effort,
    minReputation: formData.minReputation,
    roles: formData.roles,
    skills: formData.skills,
    description: formData.description,
    badges: formData.badges,
    reward: formData.reward,
  });

  try {
    const { data } = await expressClient.put(`/api/tasks/${taskId}`, backendData, {
      headers: authHeaders(jwtToken),
    });

    return data;
  } catch (err) {
    console.error("[handleUpdateTask] API call failed:", err);
    throw new Error(extractApiErrorMessage(err, "Failed to update task"));
  }
}

/** Delete a task by mongo _id. Ownership is enforced server-side. */
export async function handleDeleteTask(taskId: string, jwtToken?: string): Promise<unknown> {
  try {
    const { data } = await expressClient.delete(`/api/tasks/${taskId}`, {
      headers: authHeaders(jwtToken),
    });

    return data;
  } catch (err) {
    console.error("[handleDeleteTask] API call failed:", err);
    throw new Error(extractApiErrorMessage(err, "Failed to delete task"));
  }
}
