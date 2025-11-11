import React, { useState } from "react";
import styles from "./DropZone.module.css";

const DropZone: React.FC<{ onDrop: () => void }> = React.memo(({ onDrop }) => {
  const [isOver, setIsOver] = useState(false);
  return (
    <div
      onDragEnter={(e) => {
        e.preventDefault();
        setIsOver(true);
      }}
      onDragLeave={() => setIsOver(false)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={() => {
        onDrop();
        setIsOver(false);
      }}
      className={`${styles.dropZone} ${isOver ? styles.dropZoneOver : ""}`}
    />
  );
});

export default DropZone;
