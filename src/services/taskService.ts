import { type Task } from "../types"; // Assuming Task type is defined in ../types

export async function getTeamTasks(teamId: string) {
  const res = await fetch(`/api/tasks/team/${teamId}`, {
    headers: { Authorization: `Bearer ${sessionStorage.getItem("authToken")}` },
  });
  if (!res.ok) {
    throw new Error(`HTTP error! status: ${res.status}`);
  }
  return await res.json();
}

// Updated createTask function
export async function createTask(
  listId: string,
  taskData: Omit<
    Task,
    | "id"
    | "createdAt"
    | "updatedAt"
    | "completed"
    | "subTasks"
    | "comments"
    | "attachments"
    | "labels" // Exclude labels as they are handled separately in the backend
    // Do NOT exclude 'createdBy' as it's sent from frontend
  >
) {
  const res = await fetch(`/api/tasks`, {
    // Corrected endpoint
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${sessionStorage.getItem("authToken")}`,
    },
    body: JSON.stringify({ listId, taskData }), // Correct payload structure
  });
  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to parse error response" }));
    throw new Error(
      `Failed to create task: ${errorData.message || res.statusText}`
    );
  }
  return await res.json();
}

// Updated updateTask function
export async function updateTask(
  listId: string,
  taskId: string,
  updates: Partial<Omit<Task, "id" | "createdAt" | "updatedAt" | "labels">> // Exclude labels from updates as well
  // Do NOT exclude 'status' as it's updated from frontend
) {
  const res = await fetch(`/api/tasks/${taskId}`, {
    // Endpoint is correct, but payload needs listId
    method: "PATCH", // Changed from PUT to PATCH as per backend route
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${sessionStorage.getItem("authToken")}`,
    },
    body: JSON.stringify({ listId, updates }), // Correct payload structure
  });
  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to parse error response" }));
    throw new Error(
      `Failed to update task: ${errorData.message || res.statusText}`
    );
  }
  return await res.json();
}

export async function deleteTask(listId: string, taskId: string) {
  const res = await fetch(`/api/tasks/${taskId}`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${sessionStorage.getItem("authToken")}`,
    },
    body: JSON.stringify({ listId }), // Need to send listId for deletion
  });
  if (!res.ok) {
    const errorData = await res
      .json()
      .catch(() => ({ message: "Failed to parse error response" }));
    throw new Error(
      `Failed to delete task: ${errorData.message || res.statusText}`
    );
  }
  return await res.json();
}
