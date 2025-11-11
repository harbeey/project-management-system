import React from "react";
import { useNavigate } from "react-router-dom";
import styles from "./BoardSelectionPage.module.css";
import type { ProjectList } from "./types"; // Assuming ProjectList is your board type
import {
  FaClipboardList,
  FaChartLine,
  FaBullseye,
  FaUsers,
  FaEdit,
  FaTrash,
  FaFileAlt, // For '📄'
  FaRocket, // For '🚀'
  FaLightbulb, // For '💡'
  FaMagic, // For '✨' (closest match for sparkle)
  FaGrinStars, // For '🎉' (closest match for party popper)
  FaBook, // For '📚'
  FaCrosshairs, // For '🎯' (closest match for target)
  FaCommentDots, // For '💬'
} from "react-icons/fa";

const ICONS: { [key: string]: React.ComponentType } = {
  "📄": FaFileAlt,
  "🚀": FaRocket,
  "💡": FaLightbulb,
  "✨": FaMagic,
  "🎉": FaGrinStars,
  "📚": FaBook,
  "🎯": FaCrosshairs,
  "💬": FaCommentDots,
  // Fallback for old or unrecognized icons
  clipboard: FaClipboardList,
  lightbulb: FaLightbulb,
  rocket: FaRocket,
  chart: FaChartLine,
  bullseye: FaBullseye,
  users: FaUsers,
};

interface BoardSelectionPageProps {
  boards: ProjectList[];
  onEditBoard: (board: ProjectList) => void;
  onDeleteBoard: (boardId: string, boardTitle: string) => void;
}

const BoardSelectionPage: React.FC<BoardSelectionPageProps> = ({
  boards,
  onEditBoard,
  onDeleteBoard,
}) => {
  const navigate = useNavigate();

  const handleSelectBoard = (boardId: string) => {
    navigate(`/workspace/${boardId}`);
  };

  return (
    <div className={styles.pageContainer}>
      <div className={styles.header}>
        <h1>Your Project Boards</h1>
        <p>Select a board to view its tasks.</p>
      </div>

      <div className={styles.boardsGrid}>
        {boards.length === 0 ? (
          <div className={styles.emptyState}>
            <h2>No Boards Yet</h2>
            <p>It looks like you haven't created any project boards.</p>
            <p>
              Go to the <strong>Home</strong> page to create your first board.
            </p>
          </div>
        ) : (
          boards.map((board) => {
            const IconComponent =
              board.icon && ICONS[board.icon]
                ? ICONS[board.icon]
                : FaClipboardList; // Fallback to a default icon
            return (
              <div
                key={board.id}
                className={styles.boardCard}
                style={{ borderTopColor: board.color || "#3b82f6" }}
                onClick={() => handleSelectBoard(board.id)}
              >
                <div className={styles.cardHeader}>
                  <div
                    className={styles.cardIcon}
                    style={{ backgroundColor: board.color || "#3b82f6" }}
                  >
                    <IconComponent />
                  </div>
                  <h3 className={styles.cardTitle}>{board.title}</h3>
                </div>
                <p className={styles.cardDescription}>
                  {board.description || "No description provided."}
                </p>
                <div className={styles.cardStats}>
                  <div className={styles.stat}>
                    <span className={styles.statValue}>
                      {board.lists?.length || 0}
                    </span>
                    <span className={styles.statLabel}>Lists</span>
                  </div>
                  <div className={styles.stat}>
                    <span className={styles.statValue}>
                      {board.lists?.reduce(
                        (acc, list) => acc + list.tasks.length,
                        0
                      ) || 0}
                    </span>
                    <span className={styles.statLabel}>Tasks</span>
                  </div>
                </div>
                <div className={styles.cardActions}>
                  <button
                    className={styles.actionButton}
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditBoard(board);
                    }}
                  >
                    <FaEdit /> Edit
                  </button>
                  <button
                    className={`${styles.actionButton} ${styles.deleteButton}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (board.id) {
                        onDeleteBoard(board.id, board.title);
                      }
                    }}
                  >
                    <FaTrash /> Delete
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default BoardSelectionPage;
