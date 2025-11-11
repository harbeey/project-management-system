import React from "react";
import styles from "./App.module.css";
import type { List } from "./types";
import { FaPlus } from "react-icons/fa";

interface ListSidebarProps {
  boards: List[];
  selectedListId: string | null;
  onSelectList: (listId: string) => void;
}

const ListSidebar: React.FC<ListSidebarProps> = ({
  boards: lists, // Keep internal name for now
  selectedListId,
  onSelectList,
}) => {
  return (
    <div className={styles.listSidebar}>
      <div className={styles.sidebarHeader}>
        <h3>Your Lists</h3>
        <button
          onClick={() => {}}
          className={styles.addListSidebarButton}
          title="Create New List"
        >
          <FaPlus />
        </button>
      </div>
      <div className={styles.sidebarContent}>
        {lists.map((list) => (
          <button
            key={list.id}
            className={`${styles.sidebarListItem} ${
              list.id === selectedListId ? styles.active : ""
            }`}
            onClick={() => onSelectList(list.id)}
          >
            <span className={styles.sidebarListItemText}>{list.title}</span>
          </button>
        ))}
        {lists.length === 0 && (
          <p className={styles.noListsMessage}>
            No lists yet. Create one to get started!
          </p>
        )}
      </div>
    </div>
  );
};

export default ListSidebar;
