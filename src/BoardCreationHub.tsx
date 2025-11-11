import React, { useState } from "react";
import { useNavigate } from "react-router-dom"; // Import useNavigate
import styles from "./BoardCreationHub.module.css";
import ProjectBoardCreator from "./ProjectBoardCreator";
import type { List } from "./types";

interface BoardCreationHubProps {
  onAddBoard: (boardData: {
    title: string;
    description?: string;
    icon?: string;
  }) => Promise<void>;
  boards: List[];
  // Removed isLoading as it's not used
}

const BoardCreationHub: React.FC<BoardCreationHubProps> = ({
  onAddBoard,
  boards: lists, // Keep 'lists' internally for now to minimize changes
  // Removed isLoading from destructuring
}) => {
  const [showCreator, setShowCreator] = useState(false);
  const navigate = useNavigate(); // Initialize useNavigate

  const handleBackToWorkspace = () => {
    if (lists.length > 0) {
      navigate(`/workspace/${lists[0].id}`);
    } else {
      navigate("/boards"); // Or a suitable fallback if no boards exist
    }
  };

  return (
    <div className={styles.hubContainer}>
      <div className={styles.hubHeader}>
        <h1>Board Creation Hub</h1>
        <button
          onClick={handleBackToWorkspace}
          className={styles.workspaceButton}
          disabled={lists.length === 0}
        >
          Back to Workspace
        </button>
      </div>
      {showCreator ? (
        <ProjectBoardCreator
          onAddBoard={async (boardData: {
            title: string;
            description?: string;
            icon?: string;
          }) => {
            await onAddBoard(boardData);
            setShowCreator(false);
          }}
          onClose={() => setShowCreator(false)}
          onUpdateBoard={async () => {}} // Provide a no-op for onUpdateBoard as it's not used in creation flow
        />
      ) : (
        <p>Board management area. The creation UI has been removed.</p>
      )}{" "}
    </div>
  );
};

export default BoardCreationHub;
