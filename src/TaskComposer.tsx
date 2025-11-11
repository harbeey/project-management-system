import React, { useState, useRef, useEffect } from "react";
import styles from "./TaskComposer.module.css";

interface TaskComposerProps {
  onAddTask: (text: string) => void;
  onCancel: () => void;
}

const TaskComposer: React.FC<TaskComposerProps> = ({ onAddTask, onCancel }) => {
  const [taskText, setTaskText] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleAdd = () => {
    if (taskText.trim()) {
      onAddTask(taskText.trim());
      setTaskText("");
    }
  };

  return (
    <div className={styles.taskComposer}>
      <div className={styles.taskComposerCard}>
        <input
          ref={inputRef}
          className={styles.taskComposerInput}
          placeholder="Enter a title for this task..."
          value={taskText}
          onChange={(e) => setTaskText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleAdd();
            if (e.key === "Escape") onCancel();
          }}
        />
      </div>
      <div className={styles.taskComposerActions}>
        <button onClick={handleAdd} className={styles.taskComposerAddButton}>
          Add Task
        </button>
        <button onClick={onCancel} className={styles.taskComposerCancelButton}>
          &times;
        </button>
      </div>
    </div>
  );
};

export default TaskComposer;