import React, { useRef, useEffect } from "react";
import styles from "./TaskCard.module.css";
import type { Task, User } from "./types"; // Import User type
import {
  FaGripVertical,
  FaComment,
  FaCheck,
  FaRegSquare,
  FaPaperclip,
  FaCalendarAlt,
  FaPencilAlt,
} from "react-icons/fa";

interface TaskCardProps {
  task: Task;
  listId: string;
  teamMembers: User[]; // Add teamMembers prop
  // Drag and Drop
  onDragStart: () => void;
  onDragEnd: () => void;
  // Actions
  onToggleCompletion: (listId: string, taskId: string) => void;
  onOpenEditModal: (listId: string, task: Task) => void;
  onOpenViewModal: (listId: string, task: Task) => void;
}

const TaskCard: React.FC<TaskCardProps> = ({
  task,
  listId,
  teamMembers, // Destructure teamMembers
  onDragStart,
  onDragEnd,
  onToggleCompletion,
  onOpenEditModal,
  onOpenViewModal,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);

  // Close menus when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (cardRef.current && !cardRef.current.contains(event.target as Node)) {
        // Logic to close any open popovers can go here
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const completedSubtasks =
    task.subTasks?.filter((st) => st.completed).length || 0;
  const totalSubtasks = task.subTasks?.length || 0;

  const getPriorityClass = (priority?: "high" | "medium" | "low") => {
    if (priority === "high") return styles.highPriority;
    if (priority === "medium") return styles.mediumPriority;
    if (priority === "low") return styles.lowPriority;
    return "";
  };

  const getLabelColor = (label: string) => {
    // Simple hash function to get a consistent color for each label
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

  return (
    <div
      ref={cardRef}
      className={`${styles.taskCard} ${getPriorityClass(task.priority)}`}
      onClick={() => onOpenViewModal(listId, task)}
    >
      <div
        className={styles.taskDragHandle}
        draggable
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onClick={(e) => e.stopPropagation()}
      >
        <FaGripVertical />
      </div>
      <button
        className={styles.taskCompleteButton}
        onClick={(e) => {
          e.stopPropagation();
          onToggleCompletion(listId, task.id);
        }}
        title={task.completed ? "Mark as Incomplete" : "Mark as Complete"}
      >
        {task.completed ? <FaCheck /> : <FaRegSquare />}
      </button>

      <div className={styles.taskCardContent}>
        {task.labels && task.labels.length > 0 && (
          <div className={styles.taskCardLabels}>
            {task.labels.map((label) => (
              <span
                key={label}
                className={styles.taskLabel}
                style={{ backgroundColor: getLabelColor(label) }}
              >
                {label}
              </span>
            ))}
          </div>
        )}
        <span className={styles.taskCardTitle}>{task.title}</span>

        <div className={styles.taskCardFooter}>
          <div className={styles.taskCardMeta}>
            {task.dueDate && (
              <div className={`${styles.metaItem} ${styles.dueDate}`}>
                <FaCalendarAlt />
                <span>{new Date(task.dueDate).toLocaleDateString()}</span>
              </div>
            )}
            {totalSubtasks > 0 && (
              <div className={styles.metaItem}>
                <FaCheck />
                <span>
                  {completedSubtasks}/{totalSubtasks}
                </span>
              </div>
            )}
            {task.comments && task.comments.length > 0 && (
              <div className={styles.metaItem}>
                <FaComment />
                <span>{task.comments.length}</span>
              </div>
            )}
            {task.attachments && task.attachments.length > 0 && (
              <div className={styles.metaItem}>
                <FaPaperclip />
                <span>{task.attachments.length}</span>
              </div>
            )}
          </div>

          <div className={styles.taskCardAssignees}>
            {task.assignedTo &&
              task.assignedTo.map((memberId) => {
                const member = teamMembers.find((m) => m.id === memberId);
                return member ? (
                  <div
                    key={member.id}
                    className={styles.memberAvatar}
                    title={member.name}
                  >
                    {member.avatarUrl ? (
                      <img src={member.avatarUrl} alt={member.name} />
                    ) : (
                      member.name?.charAt(0).toUpperCase()
                    )}
                  </div>
                ) : null;
              })}
          </div>
        </div>
      </div>

      <div className={styles.taskCardActions}>
        <button
          className={`${styles.quickEditButton} ${styles.editButton}`}
          onClick={(e) => {
            e.stopPropagation();
            onOpenEditModal(listId, task);
          }}
          title="Edit Task"
        >
          <FaPencilAlt />
        </button>
      </div>
    </div>
  );
};

export default React.memo(TaskCard);
