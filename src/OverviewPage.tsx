import React from "react";
import OverviewPanel from "./OverviewPanel";

export type Task = {
  id: string;
  text: string;
  description?: string;
  completed?: boolean;
  createdAt?: Date;
  priority?: "high" | "medium" | "low";
  assignedTo?: string[];
  dueDate?: string;
  lastUpdatedAt?: Date;
  subTasks?: any[];
  comments?: any[];
  attachments?: any[];
};

export type ProjectList = {
  id: string;
  title: string;
  description?: string;
  icon?: string;
  tasks: Task[];
  createdAt?: Date;
  updatedAt?: Date;
};

interface OverviewPageProps {
  lists: ProjectList[];
}

const OverviewPage: React.FC<OverviewPageProps> = ({ lists }) => {
  return (
    <div>
      <OverviewPanel lists={lists} />
    </div>
  );
};

export default OverviewPage;
