import React, { useState, useEffect } from "react";
import type { Task } from "./types";
import styles from "./TaskFormModal.module.css";

interface TaskFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (taskData: {
    title: string; // Changed from text to title
    description: string;
    priority: Task["priority"];
    dueDate: string;
    labels?: string[]; // Add labels to onSubmit type
  }) => Promise<void>; // Changed return type to Promise<void>
  editingTask?: { listId: string; task: Task } | null; // Make editingTask optional
  onDelete?: () => void;
  initialText?: string;
  listId?: string | null; // Add listId to props
}

const TaskFormModal: React.FC<TaskFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  editingTask,
  onDelete,
  initialText,
}) => {
  const [title, setTitle] = useState(""); // Changed from text to title
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Task["priority"]>("medium");
  const [dueDate, setDueDate] = useState("");
  const [labels, setLabels] = useState<string[]>([]); // New state for labels
  const [newLabel, setNewLabel] = useState(""); // State for new label input

  useEffect(() => {
    if (editingTask) {
      setTitle(editingTask.task.title); // Changed from text to title
      setDescription(editingTask.task.description || "");
      setPriority(editingTask.task.priority || "medium");
      setDueDate(editingTask.task.dueDate || "");
      setLabels(editingTask.task.labels || []); // Initialize labels
    } else {
      setTitle(initialText || ""); // Changed from text to title
      setDescription("");
      setPriority("medium");
      setDueDate("");
      setLabels([]);
    }
  }, [editingTask, isOpen, initialText]);

  if (!isOpen) return null;

  const handleAddLabel = () => {
    if (newLabel.trim() && !labels.includes(newLabel.trim())) {
      setLabels((prev) => [...prev, newLabel.trim()]);
      setNewLabel("");
    }
  };

  const handleRemoveLabel = (labelToRemove: string) => {
    setLabels((prev) => prev.filter((label) => label !== labelToRemove));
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

  const handleSubmit = async () => {
    // Made handleSubmit async
    if (title.trim()) {
      await onSubmit({
        title, // Changed from text to title
        description,
        priority,
        dueDate,
        labels: labels, // Changed from labels.length > 0 ? labels : undefined to always send the array
      });
    }
  };

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modal}>
        <div className={styles.modalHeader}>
          <h3>{editingTask ? "Edit Task" : "Add New Task"}</h3>
          <button onClick={onClose} className={styles.closeButton}>
            &times;
          </button>
        </div>
        <div className={styles.modalBody}>
          <div className={styles.formGroup}>
            <label>Task Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={styles.formInput}
              placeholder="e.g., Design the new homepage"
              autoFocus
            />
          </div>
          <div className={styles.formGroup}>
            <label>Details (Optional)</label>
            <textarea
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
              {labels.map((label) => (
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
          <div className={styles.formGroup}>
            <label>Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as Task["priority"])}
              className={styles.formSelect}
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
          <div className={styles.formGroup}>
            <label>Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={styles.formInput}
            />
          </div>
        </div>
        <div className={styles.modalFooter}>
          <button onClick={onClose} className={styles.cancelButton}>
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            className={styles.createButton}
            disabled={!title.trim()} // Changed from text to title
          >
            {editingTask ? "Save Changes" : "Create Task"}
          </button>
          {editingTask && onDelete && (
            <button onClick={onDelete} className={styles.deleteButton}>
              Delete Task
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default React.memo(TaskFormModal);
