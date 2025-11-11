import React, { useState, useEffect } from "react";
import type { Task } from "./types";
import styles from "./EditTaskModal.module.css";
import { FaSave, FaTimes, FaTrash } from "react-icons/fa";

interface EditTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (listId: string, taskId: string, updates: Partial<Task>) => void;
  editingTask: { listId: string; task: Task };
  onOpenDeleteModal: (listId: string, taskId: string, taskText: string) => void;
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
}

const EditTaskModal: React.FC<EditTaskModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  editingTask,
  onOpenDeleteModal,
}) => {
  const [text, setText] = useState(editingTask.task.text || "");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Task["priority"]>("medium");
  const [dueDate, setDueDate] = useState("");
  const [newLabel, setNewLabel] = useState(""); // State for new label input

  useEffect(() => {
    if (editingTask && editingTask.task) {
      setText(editingTask.task.text || "");
      setDescription(editingTask.task.description || "");
      setPriority(editingTask.task.priority || "medium");
      setDueDate(editingTask.task.dueDate || "");
    } else {
      setText("");
      setDescription("");
      setPriority("medium");
      setDueDate("");
    }
  }, [editingTask?.task.id, isOpen]);

  if (!isOpen) return null;

  const handleAddLabel = () => {
    const currentLabels = editingTask.task.labels || [];
    if (newLabel.trim() && !currentLabels.includes(newLabel.trim())) {
      const updatedLabels = [...currentLabels, newLabel.trim()];
      onSubmit(editingTask.listId, editingTask.task.id, {
        labels: updatedLabels,
      });
      setNewLabel("");
    }
  };

  const handleRemoveLabel = (labelToRemove: string) => {
    const currentLabels = editingTask.task.labels || [];
    const updatedLabels = currentLabels.filter(
      (label) => label !== labelToRemove
    );
    onSubmit(editingTask.listId, editingTask.task.id, {
      labels: updatedLabels,
    });
  };

  const getLabelColor = (label: string) => {
    let hash = 0;
    for (let i = 0; i < label.length; i++) {
      hash = label.charCodeAt(i) + ((hash << 5) - hash);
    }
    let color = "#";
    for (let i = 0; i < 3; i++) {
      const value = (hash >> (i * 8)) & 0xff;
      color += ("00" + value.toString(16)).substr(-2);
    }
    return color;
  };

  if (!isOpen) return null;

  const handleSubmit = () => {
    if (text.trim()) {
      // Pass all required arguments to the onSubmit handler
      onSubmit(editingTask.listId, editingTask.task.id, {
        text,
        description: description || undefined, // Pass undefined if empty
        priority: priority || "medium", // Default to medium if undefined
        dueDate: dueDate || undefined, // Pass undefined if empty
        labels: editingTask.task.labels, // Pass labels from the prop
      });
      onClose(); // Close the modal after successful submission
    }
  };

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h2>{editingTask ? "Edit Task" : "Add New Task"}</h2>
          <button onClick={onClose} className={styles.closeButton}>
            &times;
          </button>
        </div>
        <div className={styles.modalBody}>
          <div className={styles.formGroup}>
            <label htmlFor="task-text">Task Title</label>
            <textarea
              id="task-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className={styles.formInput}
              placeholder="e.g., Design the new homepage"
              autoFocus
            />
          </div>
          <div className={styles.formGroup}>
            <label htmlFor="task-description">Details (Optional)</label>
            <textarea
              id="task-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={styles.formTextarea}
              placeholder="Add more details about the task..."
              rows={4}
            />
          </div>
          <div className={styles.formGroup}>
            <label htmlFor="task-labels">Labels</label>
            <div className={styles.labelsContainer}>
              {(editingTask.task.labels || []).map((label) => (
                <span
                  key={label}
                  className={styles.taskLabel}
                  style={{ backgroundColor: getLabelColor(label) }}
                >
                  {label}
                  <button
                    type="button"
                    onClick={() => handleRemoveLabel(label)}
                    className={styles.removeLabelButton}
                  >
                    &times;
                  </button>
                </span>
              ))}
              <input
                type="text"
                id="task-labels"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddLabel();
                  }
                }}
                className={styles.labelInput}
                placeholder="Add new label"
              />
              <button
                type="button"
                onClick={handleAddLabel}
                className={styles.addLabelButton}
                disabled={!newLabel.trim()}
              >
                Add
              </button>
            </div>
          </div>
          <div className={styles.formGrid}>
            <div className={styles.formGroup}>
              <label htmlFor="task-priority">Priority</label>
              <select
                value={priority}
                onChange={(e) =>
                  setPriority(e.target.value as Task["priority"])
                }
                className={`${styles.formSelect} ${
                  styles[priority || "medium"]
                }`}
                id="task-priority"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <div className={styles.formGroup}>
              <label htmlFor="task-due-date">Due Date</label>
              <input
                type="date"
                value={dueDate}
                id="task-due-date"
                onChange={(e) => setDueDate(e.target.value)}
                className={styles.formInput}
              />
            </div>
          </div>
        </div>
        <div className={styles.modalFooter}>
          {editingTask && (
            <button
              onClick={() => {
                onClose();
                onOpenDeleteModal(
                  editingTask.listId,
                  editingTask.task.id,
                  editingTask.task.text
                );
              }}
              className={styles.deleteButton}
            >
              <FaTrash />
            </button>
          )}
          <div className={styles.mainActions}>
            <button onClick={onClose} className={styles.cancelButton}>
              <FaTimes /> Cancel
            </button>
            <button
              onClick={handleSubmit}
              className={styles.saveButton}
              disabled={!text.trim()}
            >
              <FaSave /> {editingTask ? "Save Changes" : "Create Task"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EditTaskModal;
