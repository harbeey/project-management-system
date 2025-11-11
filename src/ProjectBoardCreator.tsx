import React, { useState, useEffect } from "react";
import styles from "./ProjectBoardCreator.module.css";
import {
  FaPencilAlt,
  FaPlus,
  FaTimes,
  FaSpinner,
  FaExclamationCircle,
  FaCheck, // Import FaCheck
} from "react-icons/fa";
import type { ProjectList } from "./types";

interface ProjectBoardCreatorProps {
  onClose: () => void;
  onAddBoard: (boardData: {
    title: string;
    description?: string;
    color?: string;
    icon?: string;
  }) => Promise<void>;
  onUpdateBoard: (
    boardId: string,
    boardData: {
      title: string;
      description?: string;
      color?: string;
      icon?: string;
    }
  ) => Promise<void>;
  boardToEdit?: ProjectList | null; // This prop is for edit mode
}

const ProjectBoardCreator: React.FC<ProjectBoardCreatorProps> = ({
  onClose,
  onAddBoard,
  onUpdateBoard,
  boardToEdit,
}) => {
  const isEditMode = !!boardToEdit;
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedColor, setSelectedColor] = useState("#3b82f6"); // Default color
  const [selectedIcon, setSelectedIcon] = useState("📄"); // Default icon
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const colors = [
    "#3b82f6",
    "#10b981",
    "#f59e0b",
    "#ef4444",
    "#8b5cf6",
    "#ec4899",
    "#06b6d4",
    "#f97316",
  ];
  const icons = ["📄", "🚀", "💡", "✨", "🎉", "📚", "🎯", "💬"];

  useEffect(() => {
    if (isEditMode && boardToEdit) {
      setTitle(boardToEdit.title);
      setDescription(boardToEdit.description || "");
      setSelectedColor(boardToEdit.color || "#3b82f6");
      setSelectedIcon(boardToEdit.icon || "📄");
    }
  }, [boardToEdit, isEditMode]);

  const handleCreate = async () => {
    if (!title.trim()) {
      setError("Title is required.");
      return;
    }
    setError(null);
    setIsCreating(true);
    try {
      if (isEditMode && boardToEdit) {
        await onUpdateBoard(boardToEdit.id, {
          title,
          description,
          color: selectedColor,
          icon: selectedIcon,
        });
      } else {
        await onAddBoard({
          title,
          description,
          color: selectedColor,
          icon: selectedIcon,
        });
      }
      onClose();
    } catch (err) {
      setError("Failed to save board. Please try again.");
      console.error(err);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className={styles.projectBoardCreator} onClick={onClose}>
      <div className={styles.creatorCard} onClick={(e) => e.stopPropagation()}>
        <div className={styles.creatorHeader}>
          <h2 className={styles.creatorTitle}>
            {isEditMode ? (
              <FaPencilAlt className={styles.creatorIcon} />
            ) : (
              <FaPlus className={styles.creatorIcon} />
            )}
            {isEditMode ? "Edit Board" : "Create New Board"}
          </h2>
          <button
            onClick={onClose}
            className={styles.closeButton}
            disabled={isCreating}
          >
            <FaTimes />
          </button>
        </div>

        <div className={styles.creatorForm}>
          {error && (
            <div className={styles.errorBanner}>
              <FaExclamationCircle />
              {error}
            </div>
          )}

          <div className={styles.formSection}>
            <label htmlFor="board-title" className={styles.formLabel}>
              Board Title
            </label>
            <input
              id="board-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Q4 Marketing Campaign"
              className={`${styles.formInput} ${
                error && !title.trim() ? styles.inputError : ""
              }`}
              autoFocus
            />
          </div>

          <div className={styles.formSection}>
            <label htmlFor="board-description" className={styles.formLabel}>
              Description (Optional)
            </label>
            <textarea
              id="board-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add a brief description of your new board..."
              className={styles.formTextarea}
              rows={4}
              maxLength={200}
            />
            <div className={styles.characterCount}>
              {description.length} / 200
            </div>
          </div>

          <div className={styles.formSection}>
            <label className={styles.formLabel}>Board Color</label>
            <div className={styles.optionsGrid}>
              {colors.map((color) => (
                <div
                  key={color}
                  className={`${styles.colorOption} ${
                    selectedColor === color ? styles.selected : ""
                  }`}
                  style={{ backgroundColor: color }}
                  onClick={() => setSelectedColor(color)}
                >
                  {selectedColor === color && (
                    <FaCheck className={styles.checkIcon} />
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className={styles.formSection}>
            <label className={styles.formLabel}>Board Icon</label>
            <div className={styles.optionsGrid}>
              {icons.map((icon) => (
                <div
                  key={icon}
                  className={`${styles.iconOption} ${
                    selectedIcon === icon ? styles.selected : ""
                  }`}
                  onClick={() => setSelectedIcon(icon)}
                >
                  <span className={styles.iconPreview}>{icon}</span>
                  {selectedIcon === icon && (
                    <FaCheck className={styles.checkIcon} />
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className={styles.formActions}>
            <button
              onClick={onClose}
              className={styles.cancelButton}
              disabled={isCreating}
            >
              Cancel
            </button>
            <button
              onClick={handleCreate}
              className={styles.createButton}
              disabled={isCreating || !title.trim()}
            >
              {isCreating ? (
                <>
                  <FaSpinner className={styles.spinner} />
                  {isEditMode ? "Saving..." : "Creating..."}
                </>
              ) : isEditMode ? (
                "Save Changes"
              ) : (
                "Create Board"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProjectBoardCreator;
