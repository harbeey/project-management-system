import React, { useState } from "react";
import styles from "./ListPanel.module.css";
import TaskCard from "./TaskCard";
import TaskComposer from "./TaskComposer";
import DropZone from "./DropZone";
import ListComposer from "./ListComposer";
import { FaPlus, FaTrash } from "react-icons/fa";
import type { List, Task, TeamMember, User } from "./types"; // Import User type

type ListPanelProps = {
  lists: List[];
  onAddList: (listData: { title: string; description?: string }) => void;
  onRenameList: (listId: string, newTitle: string) => void;
  onDeleteList: (listId: string) => void;
  sortTasks: (
    tasks: Task[],
    sortType: "priority" | "date" | "alphabetical"
  ) => Task[];
  sortBy: "priority" | "date" | "alphabetical";
  teamMembers: User[]; // Changed to User[] to match TaskCard prop
  onDragStart: (listId: string, taskId: string, taskIndex: number) => void;
  onDragEnd: () => void;
  onDrop: (targetListId: string, targetIndex: number) => void;
  onOpenTaskFormModal: (listId: string, text?: string) => void;
  toggleTaskCompletion: (listId: string, taskId: string) => void;
  renameTask: (listId: string, taskId: string, newText: string) => void;
  handleOpenEditTaskModal: (listId: string, task: Task) => void;
  handleOpenViewTaskModal: (listId: string, task: Task) => void;
  handleOpenTeamModal: (listId: string, task: Task) => void;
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
  searchTerm: string; // New prop for search
  selectedLabel: string | null; // New prop for label filter
};

const ListPanel: React.FC<ListPanelProps> = React.memo(
  ({
    lists,
    onAddList,
    onRenameList,
    onDeleteList,
    sortTasks,
    sortBy,
    teamMembers, // Destructure teamMembers
    onDragStart,
    onDragEnd,
    onDrop,
    onOpenTaskFormModal,
    toggleTaskCompletion,
    handleOpenEditTaskModal,
    handleOpenViewTaskModal,
    handleOpenTeamModal,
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
    searchTerm, // Destructure searchTerm
    selectedLabel, // Destructure selectedLabel
  }) => {
    const [addingTaskToListId, setAddingTaskToListId] = useState<string | null>(
      null
    );
    const [isComposingList, setIsComposingList] = useState(false);
    const [editingListId, setEditingListId] = useState<string | null>(null);
    const [listTitle, setListTitle] = useState("");

    const handleListCompositionEnd = (title?: string) => {
      if (title) {
        onAddList({ title });
      }
      // Always close the composer, whether a list was added or not.
      setIsComposingList(false);
    };

    const handleRenameBlur = (listId: string) => {
      const originalList = lists.find((l) => l.id === listId);
      if (
        originalList &&
        listTitle.trim() &&
        listTitle !== originalList.title
      ) {
        onRenameList(listId, listTitle);
      }
      setEditingListId(null);
    };

    const handleRenameKeyDown = (e: React.KeyboardEvent, listId: string) => {
      if (e.key === "Enter") {
        handleRenameBlur(listId);
      } else if (e.key === "Escape") {
        setEditingListId(null);
      }
    };

    return (
      <>
        <div
          className={`${styles.listPanelContainer} ${styles.kanbanListsContainer}`}
        >
          {lists.map((list) => {
            return (
              <div key={list.id} className={styles.kanbanList}>
                <div className={styles.kanbanListHeader}>
                  <div className={styles.kanbanListHeaderMain}>
                    {editingListId === list.id ? (
                      <input
                        className={styles.listTitleInput}
                        value={listTitle}
                        onChange={(e) => setListTitle(e.target.value)}
                        onBlur={() => handleRenameBlur(list.id)}
                        onKeyDown={(e) => handleRenameKeyDown(e, list.id)}
                        autoFocus
                      />
                    ) : (
                      <h4
                        className={styles.kanbanListTitle}
                        onClick={() => {
                          setEditingListId(list.id);
                          setListTitle(list.title);
                        }}
                      >
                        {list.title}
                      </h4>
                    )}
                  </div>
                  <div className={styles.kanbanListActions}>
                    <button
                      className={styles.kanbanListDeleteButton}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteList(list.id);
                      }}
                      title="Delete List"
                    >
                      <FaTrash />
                    </button>
                  </div>
                </div>
                <div className={styles.kanbanTaskContainer}>
                  <DropZone onDrop={() => onDrop(list.id, 0)} />
                  {sortTasks(list.tasks, sortBy)
                    .filter((task: Task) => {
                      const matchesSearch = task.text
                        .toLowerCase()
                        .includes(searchTerm.toLowerCase());
                      const matchesLabel = selectedLabel
                        ? task.labels?.includes(selectedLabel)
                        : true;
                      return !task.completed && matchesSearch && matchesLabel;
                    })
                    .map((task, index) => (
                      <React.Fragment key={task.id}>
                        <TaskCard
                          task={task}
                          listId={list.id}
                          teamMembers={teamMembers} // Pass teamMembers to TaskCard
                          onDragStart={() =>
                            onDragStart(list.id, task.id, index)
                          }
                          onDragEnd={onDragEnd}
                          onToggleCompletion={toggleTaskCompletion}
                          onOpenEditModal={handleOpenEditTaskModal}
                          onOpenViewModal={handleOpenViewTaskModal}
                          onOpenTeamModal={handleOpenTeamModal}
                          setTaskPriority={setTaskPriority}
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
                        <DropZone
                          key={`dropzone-${task.id}`}
                          onDrop={() => onDrop(list.id, index + 1)}
                        />
                      </React.Fragment>
                    ))}
                  {addingTaskToListId === list.id ? (
                    <TaskComposer
                      onAddTask={(text) => {
                        onOpenTaskFormModal(list.id, text);
                        setAddingTaskToListId(null);
                      }}
                      onCancel={() => setAddingTaskToListId(null)}
                    />
                  ) : (
                    <div className={styles.addTaskPanel}>
                      <button
                        className={styles.openComposerButton}
                        onClick={() => onOpenTaskFormModal(list.id)}
                      >
                        <FaPlus /> Add a task
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          <div className={styles.kanbanList}>
            <div className={styles.addListContainer}>
              {isComposingList ? (
                <ListComposer
                  onAdd={handleListCompositionEnd}
                  onCancel={() => handleListCompositionEnd()} // Call without a title for cancellation
                />
              ) : (
                <button
                  className={styles.addListButton}
                  onClick={() => setIsComposingList(true)}
                >
                  <FaPlus />{" "}
                  {lists.length > 0 ? "Add another list" : "Add a list"}
                </button>
              )}
            </div>
          </div>
        </div>
      </>
    );
  }
);

export default ListPanel;
