import React from "react";
import ReactMarkdown, { type Components } from "react-markdown"; // Import ReactMarkdown
import type { Task, User } from "./types";
import styles from "./ViewTaskModal.module.css";
import {
  FaTimes,
  FaCheckCircle,
  FaPaperclip,
  FaRegCircle,
} from "react-icons/fa";

interface ViewTaskModalProps {
  isOpen: boolean;
  task: Task;
  listTitle: string;
  teamMembers: User[]; // Changed to User[]
  onClose: () => void;
  onToggleComplete: () => void;
  timeSince: (date: Date) => string;
}

const ViewTaskModal: React.FC<ViewTaskModalProps> = ({
  task,
  listTitle,
  teamMembers,
  onClose,
  onToggleComplete,
  timeSince,
}) => {
  const getPriorityClass = (priority: Task["priority"]) => {
    if (priority === "high") return styles.high;
    if (priority === "medium") return styles.medium;
    if (priority === "low") return styles.low;
    return styles.medium;
  };

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <h3>
            In list: <span className={styles.listTitle}>{listTitle}</span>
          </h3>
          <button onClick={onClose} className={styles.closeButton}>
            <FaTimes />
          </button>
        </div>
        <div className={styles.modalBody}>
          <h2 className={styles.taskTitle}>{task.text}</h2>

          {task.labels && task.labels.length > 0 && (
            <div className={styles.section}>
              <h4 className={styles.sectionTitle}>Labels</h4>
              <div className={styles.taskLabels}>
                {(task.labels ?? []).map((label) => (
                  <span key={label} className={styles.taskLabel}>
                    {label}
                  </span>
                ))}
              </div>
            </div>
          )}

          {task.description && (
            <div className={styles.section}>
              <h4 className={styles.sectionTitle}>Description</h4>
              <div className={styles.taskDescription}>
                <ReactMarkdown
                  components={{
                    p: ({ ...props }) => <p {...props} />,
                  }}
                >
                  {task.description}
                </ReactMarkdown>
              </div>
            </div>
          )}

          <div className={styles.metaGrid}>
            {task.priority && (
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>Priority</span>
                <span
                  className={`${styles.priorityBadge} ${getPriorityClass(
                    task.priority
                  )}`}
                >
                  {task.priority}
                </span>
              </div>
            )}
            {task.dueDate && (
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>Due Date</span>
                <span>{new Date(task.dueDate).toLocaleDateString()}</span>
              </div>
            )}
            {task.createdAt && (
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>Created</span>
                <span>{timeSince(new Date(task.createdAt))}</span>
              </div>
            )}
            {task.lastUpdatedAt && (
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>Updated</span>
                <span>{timeSince(new Date(task.lastUpdatedAt))}</span>
              </div>
            )}
          </div>

          {task.assignedTo && task.assignedTo.length > 0 && (
            <div className={styles.section}>
              <h4 className={styles.sectionTitle}>Assigned To</h4>
              <div className={styles.assignedMembers}>
                {task.assignedTo.map((memberId) => {
                  const member = teamMembers.find((m) => m.id === memberId);
                  return member ? (
                    <div key={memberId} className={styles.member}>
                      <span className={styles.memberAvatar} title={member.name}>
                        {member.avatarUrl ? (
                          <img src={member.avatarUrl} alt={member.name} />
                        ) : (
                          member.name?.charAt(0).toUpperCase()
                        )}
                      </span>
                      <span className={styles.memberName}>{member.name}</span>
                    </div>
                  ) : null;
                })}
              </div>
            </div>
          )}

          {task.attachments && task.attachments.length > 0 && (
            <div className={styles.section}>
              <h4 className={styles.sectionTitle}>Attachments</h4>
              <div className={styles.attachmentsList}>
                {task.attachments.map((attachment) => (
                  <a
                    key={attachment.id}
                    href={attachment.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.attachmentItem}
                    title={`${attachment.name} (${(
                      attachment.size / 1024
                    ).toFixed(2)} KB)`}
                  >
                    <FaPaperclip />
                    <span>{attachment.name}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className={styles.modalFooter}>
          <button
            onClick={onToggleComplete}
            className={styles.completeButton}
            disabled={task.completed}
          >
            {task.completed ? (
              <>
                <FaCheckCircle /> Completed
              </>
            ) : (
              <>
                <FaRegCircle /> Mark as Finished
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ViewTaskModal;
