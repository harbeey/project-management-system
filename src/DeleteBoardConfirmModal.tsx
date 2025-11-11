import React from "react";
import styles from "./App.module.css"; // Reusing some modal styles from App.module.css

interface DeleteBoardConfirmModalProps {
  boardTitle: string;
  onClose: () => void;
  onConfirm: () => void;
  isDeleting: boolean;
}

const DeleteBoardConfirmModal: React.FC<DeleteBoardConfirmModalProps> = ({
  boardTitle,
  onClose,
  onConfirm,
  isDeleting,
}) => {
  return (
    <div className={styles.modalOverlay}>
      <div className={`${styles.confirmationModal} ${styles.modal}`}>
        <div className={styles.modalHeader}>
          <h3>Delete Board</h3>
          <button
            onClick={onClose}
            className={styles.closeButton}
            disabled={isDeleting}
          >
            &times;
          </button>
        </div>
        <div className={styles.modalBody}>
          <p>
            Are you sure you want to delete the board "
            <strong>{boardTitle}</strong>"?
          </p>
          <p className={styles.warningText}>
            This action cannot be undone. All lists and tasks within this board
            will be permanently deleted.
          </p>
        </div>
        <div className={styles.modalFooter}>
          <button
            onClick={onClose}
            className={styles.cancelButton}
            disabled={isDeleting}
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className={styles.deleteConfirmButton}
            disabled={isDeleting}
          >
            {isDeleting ? "Deleting..." : "Delete Board"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeleteBoardConfirmModal;
