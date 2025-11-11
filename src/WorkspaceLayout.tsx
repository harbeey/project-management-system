import React, { useState, useMemo, useEffect, useCallback } from "react";
import { useParams, Navigate } from "react-router-dom";
import styles from "./WorkspaceLayout.module.css";
import { FaSearch, FaUsers } from "react-icons/fa"; // Added FaUsers
import ListPanel from "./ListPanel";
import OverviewPanel from "./OverviewPanel";
import ActivityFeed from "./ActivityFeed";
import FinishedTasksPanel from "./FinishedTasksPanel";
import BoardMembersModal from "./BoardMembersModal"; // Import the new modal
import type { ProjectList, Task, User, BoardMember, List } from "./types"; // Import List type
import { socket } from "./services/socketService"; // Import the socket client

type Activity = {
  id: string;
  type:
    | "CREATE_TASK"
    | "DELETE_TASK"
    | "COMPLETE_TASK"
    | "MOVE_TASK"
    | "RENAME_TASK"
    | "ADD_COMMENT";
  user: { id: string; name: string } | null;
  details: string;
  timestamp: Date;
  taskId?: string;
  listId?: string;
};

interface WorkspaceLayoutProps {
  boards: ProjectList[];
  onAddList: (boardId: string, listData: { title: string }) => void;
  onRenameList: (boardId: string, listId: string, newTitle: string) => void;
  onDeleteList: (boardId: string, listId: string) => void;
  teamMembers: User[]; // Updated to User[]
  currentUser: User | null;
  onDragStart: (listId: string, taskId: string, taskIndex: number) => void;
  onDragEnd: () => void;
  onDrop: (targetListId: string, targetIndex: number) => void;
  onOpenTaskFormModal: (listId: string, text?: string) => void;
  toggleTaskCompletion: (listId: string, taskId: string) => void;
  renameTask: (listId: string, taskId: string, newText: string) => void;
  handleOpenEditTaskModal: (listId: string, task: Task) => void;
  handleOpenViewTaskModal: (listId: string, task: Task) => void;
  handleOpenTeamModal: (listId: string, task: Task) => void;
  sortTasks: (
    tasks: Task[],
    sortType: "priority" | "date" | "alphabetical"
  ) => Task[];
  activities: Activity[];
  setTaskPriority: (
    listId: string,
    taskId: string,
    priority: Task["priority"]
  ) => void;
  addSubTask: (listId: string, taskId: string, text: string) => void;
  toggleSubTask: (listId: string, taskId: string, subTaskId: string) => void;
  editSubTask: (
    listId: string,
    taskId: string,
    subTaskId: string,
    newText: string
  ) => void;
  deleteSubTask: (listId: string, taskId: string, subTaskId: string) => void;
  addComment: (listId: string, taskId: string, text: string) => void;
  editComment: (
    listId: string,
    taskId: string,
    commentId: string,
    newText: string
  ) => void;
  deleteComment: (listId: string, taskId: string, commentId: string) => void;
  addAttachment: (listId: string, taskId: string, file: File) => void;
  deleteAttachment: (
    listId: string,
    taskId: string,
    attachmentId: string
  ) => void;
  onBoardUpdate: (
    updater: (prevBoards: ProjectList[]) => ProjectList[]
  ) => void; // Callback to update board in App.tsx
}

const WorkspaceLayout: React.FC<WorkspaceLayoutProps> = ({
  boards,
  onAddList,
  onRenameList,
  onDeleteList,
  teamMembers,
  currentUser,
  onDragStart,
  onDragEnd,
  onDrop,
  onOpenTaskFormModal,
  toggleTaskCompletion,
  handleOpenEditTaskModal,
  handleOpenViewTaskModal,
  handleOpenTeamModal,
  onBoardUpdate, // Destructure onBoardUpdate
  renameTask,
  sortTasks,
  setTaskPriority,
  addSubTask,
  toggleSubTask,
  editSubTask,
  deleteSubTask,
  addComment,
  editComment,
  deleteComment,
  addAttachment,
  deleteAttachment,
  activities, // Destructure activities
}) => {
  const { boardId } = useParams<{ boardId: string }>();
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState<"priority" | "date" | "alphabetical">(
    "priority"
  );
  const [showBoardMembersModal, setShowBoardMembersModal] = useState(false); // State for the new modal
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("editor"); // Default invite role
  const [isInviting, setIsInviting] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [pendingInvitations, setPendingInvitations] = useState<
    { id: string; email: string; role: string }[]
  >([]);
  const [availableUsers, setAvailableUsers] = useState<User[]>([]); // New state for available users
  const [selectedLabel, setSelectedLabel] = useState<string | null>(null); // New state for label filter

  const currentBoard = useMemo(
    () => boards.find((b) => b.id === boardId),
    [boards, boardId]
  );

  useEffect(() => {
    if (!boardId) return;

    const fetchPendingInvitations = async () => {
      const token = localStorage.getItem("authToken");
      if (!token) return;
      try {
        const response = await fetch(
          `http://localhost:3001/api/boards/${boardId}/invitations`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
        if (response.ok) {
          const data = await response.json();
          setPendingInvitations(data);
        } else {
          console.error("Failed to fetch pending invitations");
        }
      } catch (error) {
        console.error("Error fetching pending invitations:", error);
      }
    };

    const fetchAvailableUsers = async () => {
      const token = localStorage.getItem("authToken");
      if (!token) return;
      try {
        const response = await fetch(`http://localhost:3001/api/users`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (response.ok) {
          const allUsers: User[] = await response.json();
          console.log("All users fetched:", allUsers);
          // Filter out current board members and users with pending invitations
          const currentMemberIds = new Set(
            currentBoard?.members
              ?.map((m) => m.userId?.id)
              .filter((id): id is string => id !== undefined) || []
          );
          if (currentBoard?.ownerId) {
            currentMemberIds.add(currentBoard.ownerId.id);
          }
          console.log(
            "Current board member IDs:",
            Array.from(currentMemberIds)
          );
          const pendingInviteEmails = new Set(
            pendingInvitations.map((invite) => invite.email)
          );
          console.log(
            "Pending invite emails:",
            Array.from(pendingInviteEmails)
          );

          const filteredUsers = allUsers.filter(
            (user) =>
              !currentMemberIds.has(user.id) &&
              !pendingInviteEmails.has(user.email) &&
              user.id !== currentUser?.id // Exclude the current user
          );
          console.log("Filtered available users:", filteredUsers);
          setAvailableUsers(filteredUsers);
        } else {
          console.error("Failed to fetch available users");
        }
      } catch (error) {
        console.error("Error fetching available users:", error);
      }
    };

    fetchPendingInvitations();
    fetchAvailableUsers();

    const handleListCreated = (newList: List) => {
      if (newList.boardId !== boardId) return;
      const canonicalId = newList._id || newList.id;
      onBoardUpdate((prevBoards) =>
        prevBoards.map((board) => {
          if (board.id !== boardId) return board;
          const existingLists = board.lists || [];
          const listExists = existingLists.some(
            (list) => (list._id || list.id) === canonicalId
          );
          if (listExists) return board;
          const listToAdd = { ...newList, id: canonicalId };
          return { ...board, lists: [...existingLists, listToAdd] };
        })
      );
    };

    const handleListUpdated = (updatedList: List) => {
      if (updatedList.boardId !== boardId) return;
      onBoardUpdate((prevBoards) =>
        prevBoards.map((board) =>
          board.id === boardId
            ? {
                ...board,
                lists: (board.lists || []).map((list) =>
                  list.id === updatedList.id ? updatedList : list
                ),
              }
            : board
        )
      );
    };

    const handleListDeleted = (data: { listId: string; boardId: string }) => {
      if (data.boardId !== boardId) return;
      onBoardUpdate((prevBoards) =>
        prevBoards.map((board) =>
          board.id === boardId
            ? {
                ...board,
                lists: (board.lists || []).filter(
                  (list) => list.id !== data.listId
                ),
              }
            : board
        )
      );
    };

    const handleInvitationCreated = (invitation: {
      id: string;
      email: string;
      role: string;
      boardId: string;
    }) => {
      if (invitation.boardId === boardId) {
        setPendingInvitations((prev) => [...prev, invitation]);
      }
    };

    const handleInvitationRevoked = (data: {
      invitationId: string;
      boardId: string;
    }) => {
      if (data.boardId === boardId) {
        setPendingInvitations((prev) =>
          prev.filter((invite) => invite.id !== data.invitationId)
        );
      }
    };

    // Register events
    socket.on("list:created", handleListCreated);
    socket.on("list:updated", handleListUpdated);
    socket.on("list:deleted", handleListDeleted);
    socket.on("invitation:created", handleInvitationCreated);
    socket.on("invitation:revoked", handleInvitationRevoked);
    socket.emit("joinTeamBoard", boardId);

    // Cleanup function
    return () => {
      socket.off("list:created", handleListCreated);
      socket.off("list:updated", handleListUpdated);
      socket.off("list:deleted", handleListDeleted);
      socket.off("invitation:created", handleInvitationCreated);
      socket.off("invitation:revoked", handleInvitationRevoked);
      socket.emit("leaveTeamBoard", boardId);
    };
  }, [boardId, onBoardUpdate, currentBoard, pendingInvitations, currentUser]);

  const memoizedOnAddList = useCallback(
    (listData: { title: string }) =>
      onAddList(currentBoard?.id || "", listData),
    [onAddList, currentBoard?.id]
  );

  const memoizedOnRenameList = useCallback(
    (listId: string, newTitle: string) =>
      onRenameList(currentBoard?.id || "", listId, newTitle),
    [onRenameList, currentBoard?.id]
  );

  const memoizedOnDeleteList = useCallback(
    (listId: string) => onDeleteList(currentBoard?.id || "", listId),
    [onDeleteList, currentBoard?.id]
  );

  const memoizedOnDragStart = useCallback(onDragStart, [onDragStart]);
  const memoizedOnDragEnd = useCallback(onDragEnd, [onDragEnd]);
  const memoizedOnDrop = useCallback(onDrop, [onDrop]);
  const memoizedOnOpenTaskFormModal = useCallback(onOpenTaskFormModal, [
    onOpenTaskFormModal,
  ]);
  const memoizedToggleTaskCompletion = useCallback(toggleTaskCompletion, [
    toggleTaskCompletion,
  ]);
  const memoizedRenameTask = useCallback(renameTask, [renameTask]);
  const memoizedHandleOpenEditTaskModal = useCallback(handleOpenEditTaskModal, [
    handleOpenEditTaskModal,
  ]);
  const memoizedHandleOpenViewTaskModal = useCallback(handleOpenViewTaskModal, [
    handleOpenViewTaskModal,
  ]);
  const memoizedHandleOpenTeamModal = useCallback(handleOpenTeamModal, [
    handleOpenTeamModal,
  ]);
  const memoizedSortTasks = useCallback(sortTasks, [sortTasks]);
  const memoizedSetTaskPriority = useCallback(setTaskPriority, [
    setTaskPriority,
  ]);
  const memoizedAddSubTask = useCallback(addSubTask, [addSubTask]);
  const memoizedToggleSubTask = useCallback(toggleSubTask, [toggleSubTask]);
  const memoizedEditSubTask = useCallback(editSubTask, [editSubTask]);
  const memoizedDeleteSubTask = useCallback(deleteSubTask, [deleteSubTask]);
  const memoizedAddComment = useCallback(addComment, [addComment]);
  const memoizedEditComment = useCallback(editComment, [editComment]);
  const memoizedDeleteComment = useCallback(deleteComment, [deleteComment]);
  const memoizedAddAttachment = useCallback(addAttachment, [addAttachment]);
  const memoizedDeleteAttachment = useCallback(deleteAttachment, [
    deleteAttachment,
  ]);

  const memoizedOnCloseBoardMembersModal = useCallback(
    () => setShowBoardMembersModal(false),
    [setShowBoardMembersModal]
  );

  // These functions use currentBoard.id, so they need to be defined after currentBoard
  // is available, or handle currentBoard being null/undefined.
  // Since they are passed as props to BoardMembersModal, they must be stable.
  const memoizedHandleChangeRole = useCallback(
    async (memberUserId: string, newRole: string) => {
      if (!currentBoard?.id) return;
      const token = localStorage.getItem("authToken");
      try {
        const response = await fetch(
          `http://localhost:3001/api/boards/${currentBoard.id}/members/${memberUserId}`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ role: newRole }),
          }
        );
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || "Failed to update role.");
        }
        // The board:member:roleUpdated event will be handled by the socket listener
      } catch (error) {
        console.error("Error changing role:", error);
        // Optionally show an error message to the user
      }
    },
    [currentBoard?.id]
  );

  const memoizedHandleRemoveMember = useCallback(
    async (memberUserId: string) => {
      if (!currentBoard?.id) return;
      const token = localStorage.getItem("authToken");
      try {
        const response = await fetch(
          `http://localhost:3001/api/boards/${currentBoard.id}/members/${memberUserId}`,
          {
            method: "DELETE",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || "Failed to remove member.");
        }
        // The board:member:removed event will be handled by the socket listener
      } catch (error) {
        console.error("Error removing member:", error);
      }
    },
    [currentBoard?.id]
  );

  const memoizedOnDropFinishedTasks = useCallback(() => {}, []); // Define outside conditional render

  const memoizedHandleInviteMember = useCallback(
    async (email: string, role: string) => {
      if (!email.trim() || !currentBoard?.id) return;
      setIsInviting(true);
      setInviteError("");
      const token = localStorage.getItem("authToken");

      try {
        const response = await fetch(
          `http://localhost:3001/api/boards/${currentBoard.id}/invitations`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ email, role }),
          }
        );

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || "Failed to send invitation.");
        }

        setInviteEmail("");
        setInviteRole("editor"); // Reset to default
        // The invitation:created event will be handled by the socket listener
      } catch (error) {
        let errorMessage = "Failed to send invitation.";
        if (error instanceof Error) {
          errorMessage = error.message;
        }
        setInviteError(errorMessage);
      } finally {
        setIsInviting(false);
      }
    },
    [currentBoard?.id]
  );

  const memoizedHandleRevokeInvitation = useCallback(
    async (invitationId: string) => {
      if (!currentBoard?.id) return;
      const token = localStorage.getItem("authToken");
      try {
        const response = await fetch(
          `http://localhost:3001/api/boards/${currentBoard.id}/invitations/${invitationId}`,
          {
            method: "DELETE",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.message || "Failed to revoke invitation.");
        }
        // The invitation:revoked event will be handled by the socket listener
      } catch (error) {
        console.error("Error revoking invitation:", error);
      }
    },
    [currentBoard?.id]
  );

  if (!currentBoard) {
    return <Navigate to="/boards" />;
  }

  const boardLists = currentBoard.lists || [];
  // Ensure boardMembers is correctly typed as BoardMember[]
  const uniqueMemberIds = new Set<string>();
  const boardMembers: BoardMember[] = [];

  if (currentBoard.ownerId && currentBoard.ownerId.id) {
    boardMembers.push({ userId: currentBoard.ownerId, role: "owner" as const });
    uniqueMemberIds.add(currentBoard.ownerId.id);
  }

  (currentBoard.members || []).forEach((member) => {
    // Ensure member, member.userId, and member.userId.id are not null/undefined before accessing properties
    if (
      member &&
      member.userId &&
      member.userId.id &&
      !uniqueMemberIds.has(member.userId.id)
    ) {
      boardMembers.push({
        ...member,
        role: member.role as "owner" | "admin" | "editor" | "viewer",
      });
      uniqueMemberIds.add(member.userId.id);
    }
  });

  const isOwner = currentUser?.id === currentBoard.ownerId?.id;
  const currentUserRole =
    boardMembers.find((m) => m.userId.id === currentUser?.id)?.role || "viewer"; // Default to viewer if not found
  const canManageMembers = isOwner || currentUserRole === "admin";

  return (
    <div className={styles.dashboardLayout}>
      <header className={styles.dashboardHeader}>
        <div className={styles.boardTitle}>
          <h2>{currentBoard.title}</h2>
          {currentBoard.description && (
            <p className={styles.boardDescription}>
              {currentBoard.description}
            </p>
          )}
        </div>
        <div className={styles.headerControls}>
          <button
            className={styles.inviteButton}
            onClick={() => setShowBoardMembersModal(true)} // Open the new modal
            title="Invite to Workspace"
          >
            <FaUsers /> Invite
          </button>
          <div className={styles.searchBar}>
            <FaSearch className={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search tasks..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={styles.searchInput}
            />
          </div>
          <div className={styles.memberStack}>
            {boardMembers.map((member) => (
              <div
                key={member.userId.id}
                className={styles.memberAvatar}
                title={`${member.userId.name} (${member.role})`}
              >
                {member.userId.avatarUrl && member.userId.avatarUrl !== "" ? (
                  <img src={member.userId.avatarUrl} alt={member.userId.name} />
                ) : (
                  member.userId.name?.charAt(0).toUpperCase()
                )}
                {canManageMembers && member.role !== "owner" && (
                  <div className={styles.memberActions}>
                    <select
                      value={member.role}
                      onChange={(e) =>
                        memoizedHandleChangeRole(
                          member.userId.id,
                          e.target.value
                        )
                      }
                      onClick={(e) => e.stopPropagation()}
                      className={styles.roleSelect}
                    >
                      <option value="admin">Admin</option>
                      <option value="editor">Editor</option>
                      <option value="viewer">Viewer</option>
                    </select>
                    <button
                      onClick={() =>
                        memoizedHandleRemoveMember(member.userId.id)
                      }
                      className={styles.removeMemberButton}
                      title="Remove Member"
                    >
                      &times;
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className={styles.filterControls}>
            <label htmlFor="labelFilter" className={styles.filterLabel}>
              Labels:
            </label>
            <select
              id="labelFilter"
              className={styles.filterSelect}
              value={selectedLabel || "all"}
              onChange={(e) =>
                setSelectedLabel(
                  e.target.value === "all" ? null : e.target.value
                )
              }
            >
              <option value="all">All</option>
              {currentBoard.lists
                ?.flatMap((list) => list.tasks)
                .flatMap((task) => task.labels || [])
                .filter((value, index, self) => self.indexOf(value) === index) // Unique labels
                .map((label) => (
                  <option key={label} value={label}>
                    {label}
                  </option>
                ))}
            </select>
          </div>
          <div className={styles.sortControls}>
            <label htmlFor="sortSelect" className={styles.sortLabel}>
              Sort by:
            </label>
            <select
              id="sortSelect"
              className={styles.sortSelect}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            >
              <option value="priority">Priority</option>
              <option value="alphabetical">A-Z</option>
              <option value="date">Date Created</option>
            </select>
          </div>
        </div>
      </header>

      <main className={styles.mainGrid}>
        <section className={styles.boardArea}>
          <ListPanel
            lists={boardLists}
            onAddList={memoizedOnAddList}
            onRenameList={memoizedOnRenameList}
            onDeleteList={memoizedOnDeleteList}
            teamMembers={teamMembers}
            sortBy={sortBy}
            onDragStart={memoizedOnDragStart}
            onDragEnd={memoizedOnDragEnd}
            onDrop={memoizedOnDrop}
            onOpenTaskFormModal={memoizedOnOpenTaskFormModal}
            toggleTaskCompletion={memoizedToggleTaskCompletion}
            renameTask={memoizedRenameTask}
            handleOpenEditTaskModal={memoizedHandleOpenEditTaskModal}
            handleOpenViewTaskModal={memoizedHandleOpenViewTaskModal}
            handleOpenTeamModal={memoizedHandleOpenTeamModal}
            sortTasks={memoizedSortTasks}
            setTaskPriority={memoizedSetTaskPriority}
            addSubTask={memoizedAddSubTask}
            toggleSubTask={memoizedToggleSubTask}
            editSubTask={memoizedEditSubTask}
            deleteSubTask={memoizedDeleteSubTask}
            addComment={memoizedAddComment}
            editComment={memoizedEditComment}
            deleteComment={memoizedDeleteComment}
            addAttachment={memoizedAddAttachment}
            deleteAttachment={memoizedDeleteAttachment}
            searchTerm={searchTerm} // Pass searchTerm to ListPanel
            selectedLabel={selectedLabel} // Pass selectedLabel to ListPanel
          />
        </section>

        <aside className={styles.sidebar}>
          <div className={styles.sidebarSection}>
            <OverviewPanel lists={boardLists} />
          </div>
          <div className={styles.sidebarSection}>
            <ActivityFeed activities={activities} />
          </div>
          <div
            className={`${styles.sidebarSection} ${styles.finishedTasksSection}`}
          >
            <FinishedTasksPanel
              lists={boardLists}
              onDrop={memoizedOnDropFinishedTasks} // Use the memoized callback
              onToggleTaskCompletion={memoizedToggleTaskCompletion}
              onOpenViewTaskModal={memoizedHandleOpenViewTaskModal}
            />
          </div>
        </aside>
      </main>

      <BoardMembersModal
        isOpen={showBoardMembersModal}
        onClose={memoizedOnCloseBoardMembersModal}
        boardMembers={boardMembers}
        currentUser={currentUser}
        canManageMembers={canManageMembers}
        onChangeRole={memoizedHandleChangeRole}
        onRemoveMember={memoizedHandleRemoveMember}
        onInviteMember={memoizedHandleInviteMember}
        inviteError={inviteError}
        isInviting={isInviting}
        inviteEmail={inviteEmail}
        setInviteEmail={setInviteEmail}
        inviteRole={inviteRole}
        setInviteRole={setInviteRole}
        pendingInvitations={pendingInvitations}
        onRevokeInvitation={memoizedHandleRevokeInvitation}
        availableUsers={availableUsers} // Pass available users
      />
    </div>
  );
};

export default WorkspaceLayout;
