import React, { useState, useRef, useEffect, useCallback } from "react";
import { Routes, Route, useNavigate, Navigate } from "react-router-dom";
const WorkspaceLayout = React.lazy(() => import("./WorkspaceLayout"));
const Profile = React.lazy(() => import("./Profile"));
const AdminWorkspace = React.lazy(() => import("./AdminWorkspace"));
const TeamManagement = React.lazy(() => import("./TeamManagement"));
const AcceptInvite = React.lazy(() => import("./AcceptInvite"));
import Login from "./Login";
import AdminLogin from "./AdminLogin"; // Import AdminLogin
const ResetPassword = React.lazy(() => import("./ResetPassword"));
import PrivacyPolicy from "./PrivacyPolicy";
import TermsOfService from "./TermsOfService";
import CookiePolicy from "./CookiePolicy";
import ProtectedRoute from "./ProtectedRoute";
import LoadingScreen from "./LoadingScreen"; // Import LoadingScreen
// import ListPanel from "./ListPanel"; // Still unused
import DeleteBoardConfirmModal from "./DeleteBoardConfirmModal";
import BoardSelectionPage from "./BoardSelectionPage";
import ProjectBoardCreator from "./ProjectBoardCreator";
import HomeMenu from "./HomeMenu";
import type {
  User,
  ProjectList,
  Task,
  SubTask,
  Comment,
  Attachment,
  List as ColumnList,
  Activity, // Import Activity type
} from "./types";
import MainLayout from "./MainLayout";
import EditTaskModal from "./EditTaskModal";
import ConfirmationModal from "./ConfirmationModal";
import TaskFormModal from "./TaskFormModal"; // Import TaskFormModal
import ViewTaskModal from "./ViewTaskModal"; // Import ViewTaskModal
import { timeSince } from "./utils";

function generateId(prefix: string = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();
  // Replace useState for lists with useReducer
  const [boards, setBoards] = useState<ProjectList[]>([]);
  const dragRef = useRef<{
    listId: string;
    taskId: string;
    taskIndex: number;
  } | null>(null);
  const [teamMembers, setTeamMembers] = useState<User[]>([]); // Changed to User[]
  // State for team assignment modal
  const teamDropdownRef = useRef<HTMLDivElement>(null);
  // State for editing a comment
  // State for activity feed
  const [boardToEdit, setBoardToEdit] = useState<ProjectList | null>(null);
  const [boardToDelete, setBoardToDelete] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [isDeletingBoard, setIsDeletingBoard] = useState(false);
  const [showBoardCreator, setShowBoardCreator] = useState(false);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [editingTask, setEditingTask] = useState<{
    listId: string;
    task: Task;
  } | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<{
    listId: string;
    taskId: string;
    taskTitle: string;
  } | null>(null);
  const [isTaskFormOpen, setIsTaskFormOpen] = useState(false);
  const [listIdForNewTask, setListIdForNewTask] = useState<string | null>(null);
  const [initialTaskText, setInitialTaskText] = useState<string | undefined>(
    undefined
  );
  const [viewingTask, setViewingTask] = useState<{
    listId: string;
    task: Task;
    listTitle: string;
  } | null>(null);
  // State for enhanced list creator

  // --- Data Persistence Logic ---
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Function to save the entire state to the backend
  const saveStateToBackend = async (currentState: ProjectList[]) => {
    const token = localStorage.getItem("authToken");
    if (!token || !currentState || currentState.length === 0) return;

    try {
      await fetch("http://localhost:3002/api/lists/bulk-update", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ lists: currentState }), // API expects "lists"
      });
    } catch (error) {
      console.error("Failed to save state to backend:", error);
    }
  };

  // Debounced save function
  const debouncedSave = useCallback((newState: ProjectList[]) => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    saveTimeoutRef.current = setTimeout(
      () => saveStateToBackend(newState),
      1000
    );
  }, []);

  const fetchData = useCallback(async () => {
    const token = localStorage.getItem("authToken");
    if (!token) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      // Fetch user data from token
      const payload = JSON.parse(atob(token.split(".")[1]));
      const userData = {
        id: payload.sub,
        email: payload.email,
        name: payload.name || payload.email || "Unknown User", // Ensure name is always a string
        role: payload.role,
        avatarUrl: payload.avatarUrl,
      };
      setCurrentUser(userData);
      setIsAuthenticated(true);

      // Fetch boards
      const boardsResponse = await fetch("http://localhost:3002/api/boards", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!boardsResponse.ok) {
        throw new Error("Failed to fetch boards");
      }
      const fetchedBoards: ProjectList[] = await boardsResponse.json();

      // For each board, fetch its lists
      const boardsWithLists = await Promise.all(
        fetchedBoards.map(async (board) => {
          const boardWithId = { ...board, id: board._id || board.id };
          if (!boardWithId.id) return boardWithId; // Skip fetching if board has no ID

          const listsResponse = await fetch(
            `http://localhost:3002/api/lists?boardId=${boardWithId.id}`,
            {
              headers: { Authorization: `Bearer ${token}` },
            }
          );
          if (!listsResponse.ok) {
            console.warn(`Failed to fetch lists for board ${boardWithId.id}`);
            return { ...boardWithId, lists: [] }; // Return board with empty lists on error
          }
          const fetchedLists: ColumnList[] = await listsResponse.json();
          const normalizedLists = (fetchedLists || []).map((list) => ({
            ...list,
            id: list._id || list.id, // Ensure 'id' is consistently set from '_id' or existing 'id'
            tasks: (list.tasks || []).map((task) => ({
              ...task,
              id: task._id || task.id, // Ensure 'id' is consistently set for tasks too
              labels: task.labels || [], // Ensure labels are always an array
            })),
          }));
          return { ...boardWithId, lists: normalizedLists };
        })
      );

      setBoards(boardsWithLists);
    } catch (error) {
      console.error("Data fetching error:", error);
      localStorage.removeItem("authToken"); // Corrected from sessionStorage
      setIsAuthenticated(false);
      setCurrentUser(null); // Also clear the user
      setBoards([]);
      navigate("/login");
    } finally {
      setIsLoading(false);
    }
  }, [navigate]);

  // Effect to handle initial authentication check on mount
  useEffect(() => {
    const token = localStorage.getItem("authToken");
    if (token) {
      // If a token exists, optimistically set isAuthenticated to true.
      // The fetchData useEffect will then be triggered and validate the token.
      setIsAuthenticated(true);
    } else {
      // No token found, so not authenticated. Dismiss loading screen immediately.
      setIsLoading(false);
      setIsAuthenticated(false);
      setCurrentUser(null);
      setBoards([]);
    }
  }, []); // Empty dependency array means this runs once on mount

  // Effect to fetch data when authenticated state changes
  useEffect(() => {
    if (isAuthenticated) {
      fetchData();
    }
  }, [fetchData, isAuthenticated]);

  const handleLogin = () => {
    setIsAuthenticated(true);
    // fetchData will be called by the useEffect due to isAuthenticated change
    navigate("/boards");
  };

  // Effect to fetch team members
  useEffect(() => {
    // Enable users API fetch for collaboration features
    const USERS_API_ENABLED = true;
    if (!USERS_API_ENABLED) return;

    const fetchUsers = async () => {
      const token = localStorage.getItem("authToken");
      if (!token) return;

      try {
        const response = await fetch("http://localhost:3002/api/users", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) return; // avoid parsing HTML error pages
        const users: User[] = await response.json().catch(() => []);
        // Filter for users with the 'user' role
        const members = (users || []).filter((u) => u.role === "user");
        setTeamMembers(members);
      } catch (fetchError) {
        console.error("Failed to fetch users:", fetchError);
      }
    };

    if (isAuthenticated) {
      fetchUsers();
    }
  }, [isAuthenticated]);

  // Effect to save state when lists change
  useEffect(() => {
    if (!isLoading && boards.length > 0) {
      debouncedSave(boards);
    }
  }, [boards, isLoading, debouncedSave]);

  // Effect to save state on page unload
  useEffect(() => {
    const handleBeforeUnload = () => {
      saveStateToBackend(boards);
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [boards]);

  // Effect to sync editingTask with the main boards state
  useEffect(() => {
    if (editingTask) {
      const board = boards.find((b) =>
        b.lists?.some((l) => l.id === editingTask.listId)
      );
      const list = board?.lists?.find((l) => l.id === editingTask.listId);
      const task = list?.tasks.find((t) => t.id === editingTask.task.id);

      if (task) {
        // Deep comparison to avoid infinite loops
        if (JSON.stringify(task) !== JSON.stringify(editingTask.task)) {
          setEditingTask({ listId: editingTask.listId, task });
        }
      } else {
        // Task was deleted or moved, so close the modal
        setEditingTask(null);
      }
    }
  }, [boards, editingTask]);

  // Effect to handle clicks outside of popovers/dropdowns
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        teamDropdownRef.current &&
        !teamDropdownRef.current.contains(event.target as Node)
      ) {
        // Logic to close dropdown can be added here if needed
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("authToken");
    window.location.reload();
  };

  const handleUserUpdate = (user: User) => {
    console.log("App: Updating user data:", user);
    setCurrentUser(user);
  };

  const handleBoardUpdate = useCallback(
    (updater: (prevBoards: ProjectList[]) => ProjectList[]) => {
      setBoards(updater);
    },
    []
  );

  const isAdmin = currentUser?.role === "admin";

  const logActivity = (
    type: Activity["type"],
    details: string,
    taskId?: string,
    listId?: string
  ) => {
    const newActivity: Activity = {
      id: generateId("activity"),
      type,
      details,
      user: currentUser
        ? { id: currentUser.id, name: currentUser.name || "Unknown User" }
        : null,
      timestamp: new Date(),
      taskId,
      listId,
    };
    setActivities((prev) => [newActivity, ...prev].slice(0, 50));
  };

  const sortTasks = (
    tasks: Task[],
    sortType: "priority" | "date" | "alphabetical"
  ) => {
    return [...tasks].sort((a, b) => {
      switch (sortType) {
        case "alphabetical":
          return a.title.localeCompare(b.title);
        case "priority": {
          const priorityOrder: Record<string, number> = {
            high: 3,
            medium: 2,
            low: 1,
          };
          return (
            (priorityOrder[b.priority || "medium"] || 2) -
            (priorityOrder[a.priority || "medium"] || 2)
          );
        }
        case "date":
          return (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0);
        default:
          return 0;
      }
    });
  };

  const handleOpenTaskFormModal = (listId: string, text?: string) => {
    setListIdForNewTask(listId);
    setInitialTaskText(text);
    setIsTaskFormOpen(true);
  };

  const handleCloseTaskFormModal = () => {
    setIsTaskFormOpen(false);
    setListIdForNewTask(null);
    setInitialTaskText(undefined);
  };

  const handleTaskFormSubmit = async (taskData: {
    title: string; // Changed from text to title
    description: string;
    priority: Task["priority"];
    dueDate: string;
    labels?: string[]; // Add labels to taskData type
  }) => {
    if (!listIdForNewTask) return;

    const newTaskData = {
      ...taskData,
      completed: false, // new tasks are not completed
      labels: taskData.labels || [], // Include labels
    };

    const token = localStorage.getItem("authToken");
    if (!token) return;

    try {
      const response = await fetch(`http://localhost:3002/api/tasks`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          listId: listIdForNewTask,
          taskData: newTaskData,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => "");
        throw new Error(
          `Server error ${response.status}: ${errorText || response.statusText}`
        );
      }

      const newTask = await response.json();
      const normalizedTask: Task = {
        ...newTask,
        id: newTask.id || newTask._id,
        createdAt: newTask.createdAt ? new Date(newTask.createdAt) : new Date(),
        lastUpdatedAt: newTask.lastUpdatedAt
          ? new Date(newTask.lastUpdatedAt)
          : new Date(),
      };

      setBoards((prevBoards) =>
        prevBoards.map((board) =>
          board.lists?.some((list) => list.id === listIdForNewTask)
            ? {
                ...board,
                lists: (board.lists || []).map((list) =>
                  list.id === listIdForNewTask
                    ? { ...list, tasks: [...list.tasks, normalizedTask] }
                    : list
                ),
              }
            : board
        )
      );

      logActivity(
        "CREATE_TASK",
        `created task "${normalizedTask.title}"`,
        normalizedTask.id,
        listIdForNewTask
      );

      handleCloseTaskFormModal();
    } catch (err) {
      console.error("Failed to add task:", err);
    }
  };

  const updateTask = async (
    listId: string,
    taskId: string,
    updates: Partial<Task>
  ) => {
    setBoards((prevBoards) =>
      prevBoards.map((board) =>
        board.lists?.some((list) => list.id === listId)
          ? {
              ...board,
              lists: (board.lists || []).map((list) =>
                list.id === listId
                  ? {
                      ...list,
                      tasks: list.tasks.map((task: Task) =>
                        task.id === taskId
                          ? { ...task, ...updates, lastUpdatedAt: new Date() }
                          : task
                      ),
                    }
                  : list
              ),
            }
          : board
      )
    );

    const token = localStorage.getItem("authToken");
    try {
      await fetch(`http://localhost:3002/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ listId, updates }),
      });
    } catch (err) {
      console.error("Failed to update task:", err);
    }
  };

  const deleteTask = async (listId: string, taskId: string) => {
    const token = localStorage.getItem("authToken");
    if (!token) return;

    setBoards((prevBoards) =>
      prevBoards.map((board) =>
        board.lists?.some((list) => list.id === listId)
          ? {
              ...board,
              lists: (board.lists || []).map((list) =>
                list.id === listId
                  ? {
                      ...list,
                      tasks: list.tasks.filter((task) => task.id !== taskId),
                    }
                  : list
              ),
            }
          : board
      )
    );

    try {
      await fetch(`http://localhost:3002/api/tasks/${taskId}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ listId }),
      });
    } catch (err) {
      console.error("Failed to delete task:", err);
      // Here you might want to revert the state if the API call fails
    }
  };

  const toggleTaskCompletion = (listId: string, taskId: string) => {
    const board = boards.find((b) => b.lists?.some((l) => l.id === listId));
    const list = board?.lists?.find((l) => l.id === listId);
    const task = list?.tasks.find((t) => t.id === taskId);
    if (!task) return;

    const isCompleting = !task.completed;
    if (isCompleting) {
      logActivity(
        "COMPLETE_TASK",
        `completed task "${task.title}"`,
        taskId,
        listId
      );
    }
    updateTask(listId, taskId, {
      completed: !task.completed,
    });
  };

  const renameTask = (listId: string, taskId: string, newTitle: string) => {
    const board = boards.find((b) => b.lists?.some((l) => l.id === listId));
    const list = board?.lists?.find((l) => l.id === listId);
    const task = list?.tasks.find((t) => t.id === taskId);
    if (task && task.title !== newTitle) {
      logActivity(
        "RENAME_TASK",
        `renamed task from "${task.title}" to "${newTitle}"`,
        taskId,
        listId
      );
    }
    updateTask(listId, taskId, { title: newTitle });
  };

  const setTaskPriority = (
    listId: string,
    taskId: string,
    priority: Task["priority"]
  ) => {
    updateTask(listId, taskId, { priority });
  };

  const addSubTask = (listId: string, taskId: string, text: string) => {
    if (!text.trim()) return;
    const newSubTask: SubTask = {
      id: generateId("sub"),
      text,
      completed: false,
    };
    const board = boards.find((b) => b.lists?.some((l) => l.id === listId));
    const list = board?.lists?.find((l) => l.id === listId);
    const task = list?.tasks.find((t) => t.id === taskId);
    if (!task) return;

    updateTask(listId, taskId, {
      subTasks: [...(task.subTasks || []), newSubTask],
    });
  };

  const toggleSubTask = (listId: string, taskId: string, subTaskId: string) => {
    const board = boards.find((b) => b.lists?.some((l) => l.id === listId));
    const list = board?.lists?.find((l) => l.id === listId);
    const task = list?.tasks.find((t) => t.id === taskId);
    if (!task?.subTasks) return;

    const newSubTasks = task.subTasks.map((st) =>
      st.id === subTaskId ? { ...st, completed: !st.completed } : st
    );
    updateTask(listId, taskId, { subTasks: newSubTasks });
  };

  const deleteSubTask = (listId: string, taskId: string, subTaskId: string) => {
    const board = boards.find((b) => b.lists?.some((l) => l.id === listId));
    const list = board?.lists?.find((l) => l.id === listId);
    const task = list?.tasks.find((t) => t.id === taskId);
    if (!task?.subTasks) return;

    const newSubTasks = task.subTasks.filter((st) => st.id !== subTaskId);
    updateTask(listId, taskId, { subTasks: newSubTasks });
  };

  const editSubTask = (
    listId: string,
    taskId: string,
    subTaskId: string,
    newText: string
  ) => {
    const board = boards.find((b) => b.lists?.some((l) => l.id === listId));
    const list = board?.lists?.find((l) => l.id === listId);
    const task = list?.tasks.find((t) => t.id === taskId);
    if (!task?.subTasks) return;

    const newSubTasks = task.subTasks.map((st) =>
      st.id === subTaskId ? { ...st, text: newText } : st
    );
    updateTask(listId, taskId, { subTasks: newSubTasks });
  };

  const [newlyCreatedBoardId, setNewlyCreatedBoardId] = useState<string | null>(
    null
  );

  useEffect(() => {
    if (newlyCreatedBoardId) {
      navigate(`/dashboard/${newlyCreatedBoardId}`);
      setNewlyCreatedBoardId(null);
    }
  }, [newlyCreatedBoardId, navigate]);

  const addBoard = async (boardData: {
    title: string;
    description?: string;
    color?: string;
    icon?: string;
  }) => {
    if (!boardData.title.trim()) return;
    const token = localStorage.getItem("authToken");
    if (!token) return;

    try {
      const response = await fetch("http://localhost:3002/api/boards", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(boardData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to create board.");
      }

      const newBoard = await response.json();
      console.log("Created new board:", newBoard);
      const boardWithId = { ...newBoard, id: newBoard._id, lists: [] };
      setBoards((prev) => [...prev, boardWithId]); // Add new board with empty lists

      logActivity(
        "CREATE_TASK", // Consider changing this to "CREATE_BOARD"
        `created board "${newBoard.title}"`,
        undefined,
        newBoard.id
      );
      setNewlyCreatedBoardId(boardWithId.id);
    } catch (error) {
      console.error("Failed to add board:", error);
      throw error;
    }
  };

  const updateBoard = async (
    boardId: string,
    boardData: {
      title: string;
      description?: string;
      color?: string;
      icon?: string;
    }
  ) => {
    const token = localStorage.getItem("authToken");
    if (!token) return;

    const originalBoards = [...boards]; // Capture current state for potential revert

    // Optimistically update the UI
    setBoards((prev) =>
      prev.map((board) =>
        board.id === boardId ? { ...board, ...boardData } : board
      )
    );

    await fetch(`http://localhost:3002/api/boards/${boardId}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(boardData),
    }).catch((error) => {
      console.error("Failed to update board:", error);
      // Revert on error
      setBoards(originalBoards);
      throw error; // Re-throw to be caught by the creator modal
    });
  };

  const handleOpenEditBoardModal = (board: ProjectList) => {
    setBoardToEdit(board);
    setShowBoardCreator(true);
  };

  const deleteBoard = async (boardId: string) => {
    const originalBoards = [...boards];
    setBoards((prev) => prev.filter((b) => b.id !== boardId));

    const token = localStorage.getItem("authToken");
    if (!token) return;

    try {
      const response = await fetch(
        `http://localhost:3002/api/boards/${boardId}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!response.ok) {
        throw new Error("Server responded with an error on delete.");
      }
    } catch (error) {
      console.error("Failed to delete board on server:", error);
      setBoards(originalBoards); // Revert on error
      throw error;
    }
  };

  const handleOpenDeleteBoardModal = (boardId: string, boardTitle: string) => {
    setBoardToDelete({ id: boardId, title: boardTitle });
  };

  const handleConfirmDeleteBoard = async () => {
    if (!boardToDelete) return;

    setIsDeletingBoard(true);
    try {
      await deleteBoard(boardToDelete.id);
      setBoardToDelete(null);
    } catch (error) {
      console.error("Failed to delete board from modal:", error);
      // Optionally show an error to the user
    } finally {
      setIsDeletingBoard(false);
    }
  };

  const addListToBoard = async (
    boardId: string,
    listData: { title: string }
  ) => {
    const token = localStorage.getItem("authToken");
    if (!token) return;

    try {
      const response = await fetch("http://localhost:3002/api/lists", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ...listData, boardId }), // Send boardId and title
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to create list.");
      }

      // State update will be handled by the socket event listener in WorkspaceLayout
      // that calls onBoardUpdate.
      // Activity logging will be handled by the socket event listener in WorkspaceLayout.
    } catch (error) {
      console.error("Failed to add list to board:", error);
      throw error; // Re-throw to be caught by the UI if needed
    }
  };

  const renameListInBoard = async (
    boardId: string,
    listId: string,
    newTitle: string
  ) => {
    const token = localStorage.getItem("authToken");
    if (!token) return;

    setBoards((prevBoards) =>
      prevBoards.map((board) =>
        board.id === boardId
          ? {
              ...board,
              lists: (board.lists || []).map((list) =>
                list.id === listId ? { ...list, title: newTitle } : list
              ),
            }
          : board
      )
    );

    try {
      await fetch(`http://localhost:3002/api/lists/${listId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ title: newTitle, boardId }),
      });
    } catch (error) {
      console.error("Failed to rename list in board:", error);
      // Optionally revert state on error
    }
  };

  const deleteListFromBoard = async (boardId: string, listId: string) => {
    const token = localStorage.getItem("authToken");
    if (!token) return;

    setBoards((prevBoards) =>
      prevBoards.map((board) =>
        board.id === boardId
          ? {
              ...board,
              lists: (board.lists || []).filter((list) => list.id !== listId),
            }
          : board
      )
    );

    try {
      await fetch(
        `http://localhost:3002/api/lists/${listId}`, // Correct RESTful endpoint
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ boardId }), // Pass boardId in the body for validation
        }
      );
    } catch (error) {
      console.error("Failed to delete list from board:", error);
    }
  };

  const addComment = (listId: string, taskId: string, text: string) => {
    if (!text.trim() || !currentUser) return;
    const newComment: Comment = {
      id: generateId("comment"),
      authorId: currentUser.id,
      text,
      createdAt: new Date(),
    };
    const board = boards.find((b) => b.lists?.some((l) => l.id === listId));
    const list = board?.lists?.find((l) => l.id === listId);
    const task = list?.tasks.find((t) => t.id === taskId);
    if (!task) return;

    updateTask(listId, taskId, {
      comments: [...(task.comments || []), newComment],
    });
    logActivity(
      "ADD_COMMENT",
      `commented on task "${task.title}"`,
      taskId,
      listId
    );
  };

  const deleteComment = (listId: string, taskId: string, commentId: string) => {
    const board = boards.find((b) => b.lists?.some((l) => l.id === listId));
    const list = board?.lists?.find((l) => l.id === listId);
    const task = list?.tasks.find((t) => t.id === taskId);
    if (!task?.comments) return;

    const newComments = task.comments.filter((c) => c.id !== commentId);
    updateTask(listId, taskId, { comments: newComments });
  };

  const editComment = (
    listId: string,
    taskId: string,
    commentId: string,
    newText: string
  ) => {
    const board = boards.find((b) => b.lists?.some((l) => l.id === listId));
    const list = board?.lists?.find((l) => l.id === listId);
    const task = list?.tasks.find((t) => t.id === taskId);
    if (!task?.comments) return;

    const newComments = task.comments.map((c) =>
      c.id === commentId ? { ...c, text: newText } : c
    );
    updateTask(listId, taskId, { comments: newComments });
  };

  const addAttachment = (listId: string, taskId: string, file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      alert("File is too large. Maximum size is 10MB.");
      return;
    }

    const newAttachment: Attachment = {
      id: generateId("att"),
      name: file.name,
      url: URL.createObjectURL(file),
      type: file.type,
      size: file.size,
    };

    const board = boards.find((b) => b.lists?.some((l) => l.id === listId));
    const list = board?.lists?.find((l) => l.id === listId);
    const task = list?.tasks.find((t) => t.id === taskId);
    if (!task) return;

    updateTask(listId, taskId, {
      attachments: [...(task.attachments || []), newAttachment],
    });
  };

  const deleteAttachment = (
    listId: string,
    taskId: string,
    attachmentId: string
  ) => {
    const board = boards.find((b) => b.lists?.some((l) => l.id === listId));
    const list = board?.lists?.find((l) => l.id === listId);
    const task = list?.tasks.find((t) => t.id === taskId);
    if (!task?.attachments) return;

    const attachmentToDelete = task.attachments.find(
      (a) => a.id === attachmentId
    );
    if (attachmentToDelete) {
      URL.revokeObjectURL(attachmentToDelete.url);
    }

    const newAttachments = task.attachments.filter(
      (a: Attachment) => a.id !== attachmentId
    );
    updateTask(listId, taskId, { attachments: newAttachments });
  };

  const onDragStart = (listId: string, taskId: string, taskIndex: number) => {
    dragRef.current = { listId, taskId, taskIndex };
  };

  const onDragEnd = () => {
    dragRef.current = null;
  };

  const handleDrop = (targetListId: string, targetIndex: number) => {
    if (!dragRef.current) return;
    const { listId: sourceListId, taskId } = dragRef.current;

    const sourceBoard = boards.find((b) =>
      b.lists?.some((l) => l.id === sourceListId)
    );
    const targetBoard = boards.find((b) =>
      b.lists?.some((l) => l.id === targetListId)
    );

    const sourceList = sourceBoard?.lists?.find((l) => l.id === sourceListId);
    const targetList = targetBoard?.lists?.find((l) => l.id === targetListId);

    const task = sourceList?.tasks.find((t) => t.id === taskId);

    if (task && sourceList && targetList && sourceListId !== targetListId) {
      logActivity(
        "MOVE_TASK",
        `moved task "${task.title}" from "${sourceList.title}" to "${targetList.title}"`,
        taskId,
        targetListId
      );
    }

    setBoards((prevBoards) => {
      const newBoards = prevBoards.map((board) => {
        if (board.id === sourceBoard?.id) {
          // Remove task from source list
          return {
            ...board,
            lists: (board.lists || []).map((list) =>
              list.id === sourceListId
                ? { ...list, tasks: list.tasks.filter((t) => t.id !== taskId) }
                : list
            ),
          };
        } else if (board.id === targetBoard?.id) {
          // Add task to target list
          const newTasks = [...(targetList?.tasks || [])];
          if (task) {
            newTasks.splice(targetIndex, 0, task);
          }
          return {
            ...board,
            lists: (board.lists || []).map((list) =>
              list.id === targetListId ? { ...list, tasks: newTasks } : list
            ),
          };
        }
        return board;
      });
      return newBoards;
    });
  };

  const handleOpenEditTaskModal = (listId: string, task: Task) => {
    setEditingTask({ listId, task });
  };

  const handleOpenDeleteConfirmModal = (
    listId: string,
    taskId: string,
    taskTitle: string
  ) => {
    setTaskToDelete({ listId, taskId, taskTitle });
  };

  const handleOpenViewTaskModal = (listId: string, task: Task) => {
    const board = boards.find((b) => b.lists?.some((l) => l.id === listId));
    const list = board?.lists?.find((l) => l.id === listId);
    if (list) {
      setViewingTask({ listId, task, listTitle: list.title });
    }
  };

  const handleOpenTeamModal = (listId: string, task: Task) => {
    // Placeholder for team modal logic
    console.log("Opening team modal for:", { listId, task });
  };

  const loginElement = isAuthenticated ? (
    <Navigate to="/boards" />
  ) : (
    <Login onSuccess={handleLogin} />
  );

  const adminLoginElement = isAuthenticated ? (
    <Navigate to="/admin" />
  ) : (
    <AdminLogin onSuccess={handleLogin} />
  );

  return (
    <div>
      {isLoading ? (
        <LoadingScreen />
      ) : (
        <Routes>
          <Route path="/login" element={loginElement} />
          <Route path="/admin-login" element={adminLoginElement} />{" "}
          {/* New route for admin login */}
          <Route path="/reset-password/:token" element={<ResetPassword />} />
          <Route element={<ProtectedRoute isAuthenticated={isAuthenticated} />}>
            <Route
              element={
                <React.Suspense
                  fallback={
                    <div
                      style={{
                        color: "blue",
                        fontSize: "24px",
                        textAlign: "center",
                        padding: "50px",
                      }}
                    >
                      Loading Page...
                    </div>
                  }
                >
                  <MainLayout
                    onLogout={handleLogout}
                    currentUser={currentUser}
                    isAdmin={isAdmin}
                    onWorkspaceClick={() => navigate("/workspace")}
                    onPrivacyClick={() => navigate("/privacy")}
                    onTermsClick={() => navigate("/terms")}
                    onCookiesClick={() => navigate("/cookies")}
                  />
                </React.Suspense>
              }
            >
              <Route
                path="/create-board"
                element={<Navigate to="/boards" />} // Redirect old path
              />
              <Route
                path="/boards"
                element={
                  <BoardSelectionPage
                    boards={boards}
                    onEditBoard={handleOpenEditBoardModal}
                    onDeleteBoard={(boardId, boardTitle) =>
                      handleOpenDeleteBoardModal(boardId, boardTitle)
                    }
                  />
                }
              />
              <Route
                path="/home"
                element={
                  <HomeMenu
                    onAddBoard={addBoard}
                    boards={boards}
                    isLoading={isLoading}
                    onOpenViewTaskModal={handleOpenViewTaskModal}
                  />
                }
              />
              <Route
                path="/workspace/:boardId"
                element={
                  <WorkspaceLayout
                    boards={boards}
                    onAddList={addListToBoard}
                    onRenameList={renameListInBoard}
                    onDeleteList={deleteListFromBoard}
                    teamMembers={teamMembers}
                    currentUser={currentUser}
                    onDragStart={onDragStart}
                    onDragEnd={onDragEnd}
                    onDrop={handleDrop}
                    onOpenTaskFormModal={handleOpenTaskFormModal}
                    toggleTaskCompletion={toggleTaskCompletion}
                    renameTask={renameTask}
                    handleOpenEditTaskModal={handleOpenEditTaskModal}
                    handleOpenViewTaskModal={handleOpenViewTaskModal}
                    setTaskPriority={setTaskPriority}
                    handleOpenTeamModal={handleOpenTeamModal}
                    addSubTask={addSubTask}
                    toggleSubTask={toggleSubTask}
                    editSubTask={editSubTask}
                    deleteSubTask={deleteSubTask}
                    addComment={addComment}
                    editComment={editComment}
                    deleteComment={deleteComment}
                    addAttachment={addAttachment}
                    deleteAttachment={deleteAttachment}
                    sortTasks={sortTasks}
                    activities={activities}
                    onBoardUpdate={handleBoardUpdate} // Pass the new handler
                  />
                }
              />
              <Route
                path="/workspace"
                element={
                  boards.length > 0 ? (
                    <Navigate to={`/workspace/${boards[0].id}`} />
                  ) : (
                    <Navigate to="/boards" />
                  )
                }
              />
              <Route
                path="/profile/:userId?"
                element={
                  <Profile
                    currentUser={currentUser}
                    onUpdateUser={handleUserUpdate}
                  />
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute isAuthenticated={isAdmin}>
                    <AdminWorkspace />
                  </ProtectedRoute>
                }
              />
              <Route path="/accept-invite/:token" element={<AcceptInvite />} />
              <Route
                path="/teams"
                element={
                  <TeamManagement currentUser={currentUser || undefined} />
                }
              />
              <Route
                path="/privacy"
                element={<PrivacyPolicy onBack={() => navigate(-1)} />}
              />
              <Route
                path="/terms"
                element={<TermsOfService onBack={() => navigate(-1)} />}
              />
              <Route
                path="/cookies"
                element={<CookiePolicy onBack={() => navigate(-1)} />}
              />
              <Route path="*" element={<Navigate to="/boards" />} />
            </Route>
          </Route>
        </Routes>
      )}
      {boardToDelete && (
        <DeleteBoardConfirmModal
          boardTitle={boardToDelete.title}
          onClose={() => setBoardToDelete(null)} // Changed onCancel to onClose
          onConfirm={handleConfirmDeleteBoard}
          isDeleting={isDeletingBoard}
        />
      )}
      {showBoardCreator && (
        <ProjectBoardCreator
          onClose={() => setShowBoardCreator(false)}
          onAddBoard={addBoard}
          onUpdateBoard={updateBoard}
          boardToEdit={boardToEdit}
        />
      )}
      {editingTask && (
        <EditTaskModal
          isOpen={!!editingTask}
          onClose={() => setEditingTask(null)}
          onSubmit={updateTask}
          editingTask={editingTask}
          onOpenDeleteModal={handleOpenDeleteConfirmModal}
          addSubTask={addSubTask}
          toggleSubTask={toggleSubTask}
          editSubTask={editSubTask}
          deleteSubTask={deleteSubTask}
          addComment={addComment}
          editComment={editComment}
          deleteComment={deleteComment}
          addAttachment={addAttachment}
          deleteAttachment={deleteAttachment}
        />
      )}
      {viewingTask && (
        <ViewTaskModal
          isOpen={!!viewingTask}
          onClose={() => setViewingTask(null)}
          task={viewingTask.task}
          listTitle={viewingTask.listTitle}
          teamMembers={teamMembers}
          onToggleComplete={() =>
            toggleTaskCompletion(viewingTask.listId, viewingTask.task.id)
          }
          timeSince={timeSince}
        />
      )}
      {taskToDelete && (
        <ConfirmationModal
          isOpen={!!taskToDelete}
          onClose={() => setTaskToDelete(null)}
          onConfirm={() => {
            if (taskToDelete) {
              deleteTask(taskToDelete.listId, taskToDelete.taskId);
              setTaskToDelete(null);
            }
          }}
          title="Delete Task"
          message={
            <p>
              Are you sure you want to delete the task:{" "}
              <strong>{taskToDelete.taskTitle}</strong>? This action cannot be
              undone.
            </p>
          }
        />
      )}
      {isTaskFormOpen && (
        <TaskFormModal
          isOpen={isTaskFormOpen}
          onClose={handleCloseTaskFormModal}
          onSubmit={handleTaskFormSubmit}
          initialText={initialTaskText}
          listId={listIdForNewTask}
        />
      )}
    </div>
  );
};

export default App;
