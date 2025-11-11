import React, { useState } from "react";
import styles from "./App.module.css";
import { FaChevronLeft, FaChevronRight, FaFileAlt } from "react-icons/fa";
import type { List, Task } from "./types";

interface FinishedTasksPanelProps {
  lists: List[];
  onDrop: () => void;
  onToggleTaskCompletion: (listId: string, taskId: string) => void;
  onOpenViewTaskModal: (listId: string, task: Task) => void;
}

const FinishedTasksPanel: React.FC<FinishedTasksPanelProps> = ({
  lists,
  onDrop,
  onToggleTaskCompletion,
  onOpenViewTaskModal,
}) => {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const allCompletedTasks = lists.flatMap((l) =>
    l.tasks.filter((t) => t.completed)
  );

  return (
    <div
      className={`${styles.finishedTasksContainer} ${
        isCollapsed ? styles.collapsed : ""
      }`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      data-testid="finished-tasks"
    >
      <div className={styles.panelHeader}>
        {!isCollapsed && <h3 className={styles.panelTitle}>Finished Tasks</h3>}
        <button
          className={styles.collapseButton}
          onClick={() => setIsCollapsed((prev) => !prev)}
          title={isCollapsed ? "Expand" : "Collapse"}
        >
          {isCollapsed ? <FaChevronLeft /> : <FaChevronRight />}
        </button>
      </div>
      {!isCollapsed && (
        <div className={styles.panelContent}>
          {allCompletedTasks.length === 0 ? (
            <p className={styles.noTasksMessage}>
              Drag tasks here to complete them.
            </p>
          ) : (
            lists.map((list) => {
              const completedTasks = list.tasks.filter(
                (task) => task.completed
              );
              if (completedTasks.length === 0) return null;
              return (
                // This div needs a key
                <div
                  key={`finished-group-${list.id}`}
                  className={styles.finishedTaskGroup}
                >
                  <h4 className={styles.finishedTaskListTitle}>{list.title}</h4>
                  {completedTasks.map((task) => (
                    <button
                      key={task.id}
                      className={styles.finishedTask}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleTaskCompletion(list.id, task.id);
                      }}
                      title="Mark as incomplete"
                    >
                      <span className={styles.finishedTaskText}>
                        {task.text}
                      </span>
                      <div className={styles.finishedTaskActions}>
                        <span
                          className={styles.viewTaskButton}
                          onClick={(e) => {
                            e.stopPropagation(); // Prevent the parent button's onClick from firing
                            onOpenViewTaskModal(list.id, task);
                          }}
                          title="View Details"
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e: React.KeyboardEvent) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              e.stopPropagation();
                              onOpenViewTaskModal(list.id, task);
                            }
                          }}
                        >
                          <FaFileAlt />
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

export default FinishedTasksPanel;
