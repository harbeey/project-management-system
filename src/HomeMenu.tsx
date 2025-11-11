import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import styles from "./HomeMenu.module.css";
import type { ProjectList, Task } from "./types";
import {
  FaCalendarAlt,
  FaExclamationTriangle,
  FaFolder,
  FaComment,
  FaPlus,
} from "react-icons/fa";
import Calendar from "react-calendar";
import "react-calendar/dist/Calendar.css";

// Define the Value type locally based on react-calendar's expected types
type Value = Date | Date[] | null;

interface HomeMenuProps {
  onAddBoard: (boardData: {
    title: string;
    description?: string;
    color?: string;
    icon?: string;
  }) => Promise<void>;
  boards: ProjectList[];
  isLoading: boolean;
  onOpenViewTaskModal: (listId: string, task: Task) => void;
}

const HomeMenu: React.FC<HomeMenuProps> = ({
  onAddBoard,
  boards,
  isLoading,
  onOpenViewTaskModal,
}) => {
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  type View = "month" | "year" | "decade" | "century";
  const [calendarView, setCalendarView] = useState<View>("month");
  // State for the new inline board creator
  const [newBoardTitle, setNewBoardTitle] = useState("");
  const [newBoardDescription, setNewBoardDescription] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const urgentTasks = isLoading
    ? []
    : boards
        .flatMap((board) =>
          (board.lists || []).flatMap((list) =>
            list.tasks.map((task) => ({ ...task, listId: list.id }))
          )
        )
        .filter((task) => task.priority === "high")
        .slice(0, 5);

  const newComments = isLoading
    ? []
    : boards.flatMap((board) =>
        (board.lists || []).flatMap((list) =>
          list.tasks.flatMap((task) =>
            (task.comments || []).map((comment) => ({
              ...comment,
              task: { ...task, listId: list.id }, // Embed task and listId
            }))
          )
        )
      );

  const handleCreateBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBoardTitle.trim() || isCreating) return;

    setIsCreating(true);
    try {
      await onAddBoard({
        title: newBoardTitle,
        description: newBoardDescription,
        color: "#3b82f6", // Default color
        icon: "📄", // Default icon
      });
      setNewBoardTitle("");
      setNewBoardDescription("");
      navigate("/dashboard"); // Navigate to dashboard to see the new board
    } finally {
      setIsCreating(false);
    }
  };

  const taskDueDates = useMemo(() => {
    if (isLoading) return new Set();

    const dates = new Set<string>();
    boards.forEach((board) => {
      // Outer forEach
      (board.lists || []).forEach((list) => {
        // This callback needs to be a block
        list.tasks.forEach((task) => {
          // Inner forEach
          if (task.dueDate) {
            dates.add(task.dueDate);
          }
        }); // End of inner forEach
      }); // End of middle forEach
    });
    return dates;
  }, [boards, isLoading]);

  const tasksForSelectedDate = useMemo(() => {
    if (isLoading || !selectedDate) return [];

    const selectedDateString = `${selectedDate.getFullYear()}-${String(
      selectedDate.getMonth() + 1
    ).padStart(2, "0")}-${String(selectedDate.getDate()).padStart(2, "0")}`;

    return boards
      .flatMap((board) =>
        (board.lists || []).flatMap((list) =>
          list.tasks.map((task) => ({ ...task, listId: list.id }))
        )
      )
      .filter((task) => task.dueDate === selectedDateString);
  }, [boards, isLoading, selectedDate]);

  const handleDateChange = (
    value: Value,
    _event: React.MouseEvent<HTMLButtonElement> // Changed type and prefixed with underscore for unused parameter
  ) => {
    if (value instanceof Date) {
      setSelectedDate(value);
    } else if (
      Array.isArray(value) &&
      value.length > 0 &&
      value[0] instanceof Date
    ) {
      setSelectedDate(value[0]); // Take the first date if a range is selected
    } else if (value === null) {
      setSelectedDate(new Date()); // Reset to current date if null
    }
  };

  return (
    <div className={styles.homeMenuContainer}>
      <div className={styles.header}>
        <h1>Home</h1>
      </div>
      <div className={styles.gridContainer}>
        <div className={`${styles.gridItem} ${styles.calendar}`}>
          <div className={styles.cardHeader}>
            <FaCalendarAlt />
            <h2>Calendar</h2>
          </div>
          <div className={styles.calendarControls}>
            <button className={styles.controlButton}>Day</button>
            <button className={styles.controlButton}>Week</button>
            <button
              className={`${styles.controlButton} ${
                calendarView === "month" ? styles.active : ""
              }`}
              onClick={() => setCalendarView("month")}
            >
              Month
            </button>
            <button
              className={`${styles.controlButton} ${
                calendarView === "year" ? styles.active : ""
              }`}
              onClick={() => setCalendarView("year")}
            >
              Year
            </button>
          </div>
          <div className={styles.cardContent}>
            <div className={styles.calendarWrapper}>
              <Calendar
                onChange={handleDateChange}
                value={selectedDate}
                view={calendarView}
                onViewChange={({ view }) => setCalendarView(view)}
                tileClassName={({ date, view }) => {
                  if (view === "month") {
                    // Format the date from the calendar to YYYY-MM-DD for comparison
                    const dateString = `${date.getFullYear()}-${String(
                      date.getMonth() + 1
                    ).padStart(2, "0")}-${String(date.getDate()).padStart(
                      2,
                      "0"
                    )}`;
                    if (taskDueDates.has(dateString)) {
                      return styles.dateWithTask;
                    }
                  }
                  return null;
                }}
              />
            </div>
            <div className={styles.tasksForDay}>
              <h4 className={styles.tasksForDayTitle}>
                Tasks for {selectedDate.toLocaleDateString()}
              </h4>
              <div className={styles.tasksForDayList}>
                {isLoading ? (
                  <p>Loading...</p>
                ) : tasksForSelectedDate.length > 0 ? (
                  tasksForSelectedDate.map((task) => (
                    <button
                      key={task.id}
                      className={`${styles.taskItem} ${styles.clickableTask}`}
                      onClick={() => onOpenViewTaskModal(task.listId, task)}
                    >
                      <p>{task.text}</p>
                      <span className={styles.taskPriority}>
                        {task.priority}
                      </span>
                    </button>
                  ))
                ) : (
                  <p>No tasks due on this day.</p>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className={`${styles.gridItem} ${styles.urgentTasks}`}>
          <div className={styles.cardHeader}>
            <FaExclamationTriangle />
            <h2>Urgent Tasks</h2>
          </div>
          <div className={styles.cardContent}>
            {isLoading ? (
              <p>Loading tasks...</p>
            ) : (
              <>
                {urgentTasks.length > 0 ? (
                  urgentTasks.map((task) => (
                    <button
                      key={task.id}
                      className={`${styles.taskItem} ${styles.clickableTask}`}
                      onClick={() => onOpenViewTaskModal(task.listId, task)}
                    >
                      <div className={styles.urgentTaskInfo}>
                        <span
                          className={`${styles.priorityIndicator} ${styles.highPriority}`}
                        />
                        <p>{task.text}</p>
                      </div>
                      <span className={styles.taskDueDate}>{task.dueDate}</span>
                    </button>
                  ))
                ) : (
                  <p>No urgent tasks.</p>
                )}
              </>
            )}
          </div>
        </div>
        {/* Redesigned Board Creation Hub */}
        <div className={`${styles.gridItem} ${styles.boardCreationHub}`}>
          <div className={styles.cardHeader}>
            <FaFolder />
            <h2>Your Boards</h2>
          </div>
          <div className={styles.cardContent}>
            <button
              className={styles.hubCreateButton}
              onClick={() => navigate("/boards")} // This now navigates to the board selection/management page
            >
              Manage Boards
            </button>
            <div className={styles.hubBoardList}>
              {isLoading ? (
                <p>Loading boards...</p>
              ) : boards.length > 0 ? (
                boards.slice(0, 4).map((board) => (
                  <div
                    key={board.id}
                    className={styles.hubBoardItem}
                    onClick={() => navigate(`/dashboard/${board.id}`)}
                  >
                    <span
                      className={styles.hubBoardColor}
                      style={{ backgroundColor: board.color || "#3b82f6" }}
                    ></span>
                    <p>{board.title}</p>
                  </div>
                ))
              ) : (
                <p className={styles.noBoardsMessage}>No boards created yet.</p>
              )}
            </div>
          </div>
        </div>
        <div className={`${styles.gridItem} ${styles.newComments}`}>
          <div className={styles.cardHeader}>
            <FaComment />
            <h2>New Comments</h2>
          </div>
          <div className={styles.cardContent}>
            {isLoading ? (
              <p>Loading comments...</p>
            ) : (
              <>
                {newComments.length > 0 ? (
                  newComments
                    .sort(
                      (a, b) =>
                        new Date(b.createdAt).getTime() -
                        new Date(a.createdAt).getTime()
                    )
                    .slice(0, 5)
                    .map((comment) => (
                      <button
                        key={comment.id}
                        className={`${styles.commentItem} ${styles.clickableComment}`}
                        onClick={() =>
                          onOpenViewTaskModal(comment.task.listId, comment.task)
                        }
                      >
                        <p>{comment.text}</p>
                        <span>
                          - {new Date(comment.createdAt).toLocaleDateString()}
                        </span>
                      </button>
                    ))
                ) : (
                  <p>No new comments.</p>
                )}
              </>
            )}
          </div>
        </div>
        {/* Redesigned Create Board Panel */}
        <div className={`${styles.gridItem} ${styles.createBoardPanel}`}>
          <div className={styles.cardHeader}>
            <FaPlus />
            <h2>Create a New Board</h2>
          </div>
          <form className={styles.createBoardForm} onSubmit={handleCreateBoard}>
            <p className={styles.createBoardDesc}>
              Start a new project by giving your board a title and an optional
              description.
            </p>
            <input
              type="text"
              placeholder="Board Title (e.g., Q4 Marketing)"
              value={newBoardTitle}
              onChange={(e) => setNewBoardTitle(e.target.value)}
              className={styles.createBoardInput}
              required
            />
            <textarea
              placeholder="Description (Optional)"
              value={newBoardDescription}
              onChange={(e) => setNewBoardDescription(e.target.value)}
              className={styles.createBoardTextarea}
              rows={3}
            />
            <button
              type="submit"
              className={styles.createBoardButton}
              disabled={isCreating || !newBoardTitle.trim()}
            >
              {isCreating ? "Creating..." : "Create Board"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default HomeMenu;
