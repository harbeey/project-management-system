import React, { useState } from "react";
import styles from "./App.module.css";

interface ListComposerProps {
  onAdd: (title: string) => void;
  onCancel: () => void; // Added onCancel prop
}

const ListComposer: React.FC<ListComposerProps> = ({ onAdd, onCancel }) => {
  const [title, setTitle] = useState("");

  const handleAdd = () => {
    if (title.trim()) {
      onAdd(title.trim());
      setTitle("");
    }
  };

  return (
    <div className={styles.listComposer}>
      <input
        className={styles.listInput}
        placeholder="Enter list title..."
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && handleAdd()}
        autoFocus
      />
      <div className={styles.composerActions}>
        <button className={styles.addListButton} onClick={handleAdd}>
          Add List
        </button>
        <button className={styles.cancelComposerButton} onClick={onCancel}>
          &times;
        </button>
      </div>
    </div>
  );
};

export default ListComposer;
