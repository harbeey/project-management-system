import React, { useState, useEffect, useCallback, useMemo } from "react";
import styles from "./TeamTasks.module.css";
import type { Team, Task as TeamTask } from "./types"; // Use main Task as TeamTask
import type { Task, User } from "./types"; // Import Task and User from main types
import {
  getTeamTasks,
  createTask as apiCreateTask,
  updateTask as apiUpdateTask,
  deleteTask as apiDeleteTask,
} from "./services/taskService";
import ChatWindow from "./ChatWindow"; // Import ChatWindow
import { FaComments } from "react-icons/fa"; // Import chat icon

interface TeamTasksProps {
  team: Team;
  currentUser: User; // Use the User type from src/types.ts
  onBack: () => void;
}

const TeamTasks: React.FC<TeamTasksProps> = ({ team, currentUser, onBack }) => {
  const [tasks, setTasks] = useState<TeamTask[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDescription, setNewTaskDescription] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [draggedTask, setDraggedTask] = useState<TeamTask | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<
    "all" | "high" | "medium" | "low"
  >("all");
  const [sortBy, setSortBy] = useState<"created" | "priority" | "title">(
    "created"
  );
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [showChat, setShowChat] = useState(false); // State for chat window visibility

  const loadTasks = useCallback(async () => {
    const apiTasks = await getTeamTasks(team.id);
    setTasks(
      apiTasks.map((task: TeamTask) => ({ ...task, id: task.id || task._id }))
    );
  }, [team.id]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("joinTeamBoard", { detail: { teamId: team.id } })
    );

    const boardHandler = () => loadTasks();
    window.addEventListener("teamBoardUpdated", boardHandler);

    const localHandler = (e: CustomEvent) => {
      if (e.detail.teamId === team.id) loadTasks();
    };
    window.addEventListener("teamTasksUpdated", localHandler as EventListener);

    return () => {
      window.removeEventListener("teamBoardUpdated", boardHandler);
      window.removeEventListener(
        "teamTasksUpdated",
        localHandler as EventListener
      );
    };
  }, [team.id, loadTasks]);

  const createTask = async () => {
    if (!newTaskTitle.trim()) return;

    const newTask: Omit<
      Task,
      | "id"
      | "createdAt"
      | "updatedAt"
      | "completed"
      | "subTasks"
      | "comments"
      | "attachments"
    > = {
      title: newTaskTitle.trim(), // Changed from text to title
      description: newTaskDescription.trim(),
      assignedTo: [currentUser.id], // assignedTo expects an array of strings
      status: "todo",
      priority: "medium", // Ensure this is one of 'high' | 'medium' | 'low'
      createdBy: currentUser.id,
    };

    // apiCreateTask expects listId and taskData. For team tasks, we use team.id as listId.
    await apiCreateTask(team.id, newTask);
    loadTasks();
    setNewTaskTitle("");
    setNewTaskDescription("");
    setShowCreateForm(false);
  };

  const updateTaskStatus = useCallback(
    (taskId: string, status: TeamTask["status"]) => {
      // Optimistic update for better UX
      setTasks((prevTasks) =>
        prevTasks.map((task) =>
          task.id === taskId
            ? { ...task, status, lastUpdatedAt: new Date() }
            : task
        )
      );

      // API call with error handling
      // apiUpdateTask expects listId, taskId, and updates
      apiUpdateTask(team.id, taskId, { status: status }).catch(() => {
        // Revert on error
        loadTasks();
      });
    },
    [loadTasks, team.id]
  );

  const deleteTask = useCallback(
    (taskId: string) => {
      if (!confirm("Are you sure you want to delete this task?")) return;

      // Optimistic update
      setTasks((prevTasks) => prevTasks.filter((task) => task.id !== taskId));

      // API call with error handling
      // apiDeleteTask expects listId and taskId
      apiDeleteTask(team.id, taskId).catch(() => {
        // Revert on error
        loadTasks();
      });
    },
    [loadTasks, team.id]
  );

  // Optimized task filtering and sorting with memoization
  const filteredAndSortedTasks = useMemo(() => {
    const filtered = tasks.filter((task: TeamTask) => {
      const matchesSearch =
        !searchTerm ||
        task.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (task.description &&
          task.description.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchesPriority =
        priorityFilter === "all" || task.priority === priorityFilter;
      return matchesSearch && matchesPriority;
    });

    // Sort tasks based on selected criteria
    filtered.sort((a: TeamTask, b: TeamTask) => {
      let comparison = 0;
      switch (sortBy) {
        case "priority":
          const priorityOrder = { high: 3, medium: 2, low: 1 };
          comparison =
            priorityOrder[a.priority ?? "medium"] -
            priorityOrder[b.priority ?? "medium"];
          break;
        case "title":
          comparison = a.title.localeCompare(b.title);
          break;
        case "created":
        default:
          comparison =
            new Date(a.createdAt ?? 0).getTime() -
            new Date(b.createdAt ?? 0).getTime();
          break;
      }
      return sortOrder === "desc" ? -comparison : comparison;
    });

    return filtered;
  }, [tasks, searchTerm, priorityFilter, sortBy, sortOrder]);

  const getTasksByStatus = useCallback(
    (status: TeamTask["status"]) => {
      return filteredAndSortedTasks.filter((task) => task.status === status);
    },
    [filteredAndSortedTasks]
  );

  // Drag and Drop handlers
  const handleDragStart = useCallback(
    (e: React.DragEvent<HTMLDivElement>, task: TeamTask) => {
      setDraggedTask(task);
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/html", e.currentTarget.outerHTML);
      (e.currentTarget as HTMLElement).style.opacity = "0.5";
    },
    []
  );

  const handleDragEnd = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    (e.currentTarget as HTMLElement).style.opacity = "1";
    setDraggedTask(null);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent, targetStatus: TeamTask["status"]) => {
      e.preventDefault();
      if (draggedTask && draggedTask.status !== targetStatus) {
        updateTaskStatus(draggedTask.id, targetStatus);
      }
      setDraggedTask(null);
    },
    [draggedTask, updateTaskStatus]
  );

  const getPriorityColor = (priority: TeamTask["priority"]) => {
    switch (priority) {
      case "high":
        return "#ff6b6b";
      case "medium":
        return "#ffa726";
      case "low":
        return "#66bb6a";
      default:
        return "#9ca3af";
    }
  };

  return (
    <div className={styles.teamTasksContainer}>
      <div className={styles.header}>
        <button onClick={onBack} className={styles.backButton}>
          ← Back to Teams
        </button>
        <div className={styles.teamInfo}>
          <h1>{team.name} - Team Tasks</h1>
          <p>{team.description}</p>
        </div>
        <button onClick={() => setShowChat(true)} className={styles.chatButton}>
          <FaComments /> Team Chat
        </button>
      </div>

      <div className={styles.actions}>
        <button
          onClick={() => setShowCreateForm(!showCreateForm)}
          className={styles.createTaskButton}
        >
          ➕ Create Task
        </button>

        <div className={styles.boardControls}>
          <input
            type="text"
            placeholder="Search tasks..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={styles.searchInput}
          />

          <select
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(
                e.target.value as "all" | "high" | "medium" | "low"
              )
            }
            className={styles.filterSelect}
          >
            <option value="all">All Priorities</option>
            <option value="high">High Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="low">Low Priority</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "created" | "priority" | "title")
            }
            className={styles.sortSelect}
          >
            <option value="created">Sort by Created</option>
            <option value="priority">Sort by Priority</option>
            <option value="title">Sort by Title</option>
          </select>

          <button
            onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}
            className={styles.sortOrderButton}
          >
            {sortOrder === "asc" ? "↑" : "↓"}
          </button>
        </div>
      </div>

      {showCreateForm && (
        <div className={styles.createTaskForm}>
          <h3>Create New Task</h3>
          <div className={styles.formGroup}>
            <label>Task Title *</label>
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              className={styles.formInput}
              placeholder="Enter task title"
            />
          </div>
          <div className={styles.formGroup}>
            <label>Description</label>
            <textarea
              value={newTaskDescription}
              onChange={(e) => setNewTaskDescription(e.target.value)}
              className={styles.formTextarea}
              placeholder="Enter task description"
              rows={3}
            />
          </div>
          <div className={styles.formActions}>
            <button
              onClick={() => setShowCreateForm(false)}
              className={styles.cancelButton}
            >
              Cancel
            </button>
            <button onClick={createTask} className={styles.createButton}>
              Create Task
            </button>
          </div>
        </div>
      )}

      <div className={styles.kanbanBoard}>
        {(["todo", "in-progress", "completed"] as const).map((status) => (
          <div
            key={status}
            className={styles.column}
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, status)}
          >
            <h3 className={styles.columnTitle}>
              {
                {
                  todo: "To Do",
                  "in-progress": "In Progress",
                  completed: "Completed",
                }[status]
              }{" "}
              ({getTasksByStatus(status).length})
            </h3>
            <div className={styles.taskList}>
              {getTasksByStatus(status).map((task) => (
                <div
                  key={task.id}
                  className={`${styles.taskCard} ${
                    draggedTask?.id === task.id ? styles.dragging : ""
                  } ${styles[status]}`}
                  draggable
                  onDragStart={(e) => handleDragStart(e, task)}
                  onDragEnd={handleDragEnd}
                >
                  <div className={styles.taskHeader}>
                    <div className={styles.dragHandle}>⋮⋮</div>
                    <h4>{task.title}</h4>
                    <div
                      className={styles.priorityBadge}
                      style={{
                        backgroundColor: getPriorityColor(task.priority),
                      }}
                    >
                      {task.priority}
                    </div>
                  </div>
                  {task.description && (
                    <p className={styles.taskDescription}>{task.description}</p>
                  )}
                  <div className={styles.taskMeta}>
                    <small>
                      {status === "completed"
                        ? `Completed: ${new Date(
                            task.lastUpdatedAt ?? 0
                          ).toLocaleDateString()}`
                        : `Created: ${new Date(
                            task.createdAt ?? 0
                          ).toLocaleDateString()}`}
                    </small>
                  </div>
                  <div className={styles.taskActions}>
                    {status === "todo" && (
                      <button
                        onClick={() => updateTaskStatus(task.id, "in-progress")}
                        className={styles.actionButton}
                      >
                        Start
                      </button>
                    )}
                    {status === "in-progress" && (
                      <>
                        <button
                          onClick={() => updateTaskStatus(task.id, "completed")}
                          className={styles.actionButton}
                        >
                          Complete
                        </button>
                        <button
                          onClick={() => updateTaskStatus(task.id, "todo")}
                          className={styles.actionButton}
                        >
                          Back to Todo
                        </button>
                      </>
                    )}
                    {status === "completed" && (
                      <button
                        onClick={() => updateTaskStatus(task.id, "in-progress")}
                        className={styles.actionButton}
                      >
                        Reopen
                      </button>
                    )}
                    <button
                      onClick={() => deleteTask(task.id)}
                      className={styles.deleteButton}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
              {getTasksByStatus(status).length === 0 && (
                <div className={styles.emptyColumn}>
                  <p>
                    No tasks in{" "}
                    {
                      {
                        todo: "To Do",
                        "in-progress": "In Progress",
                        completed: "Completed",
                      }[status]
                    }
                  </p>
                  <small>
                    {
                      {
                        todo: "Drag tasks here or create new ones",
                        "in-progress": "Drag tasks here to start working",
                        completed: "Complete tasks to see them here",
                      }[status]
                    }
                  </small>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {showChat && (
        <ChatWindow
          team={team}
          currentUser={currentUser}
          onClose={() => setShowChat(false)}
        />
      )}
    </div>
  );
};

export default TeamTasks;
