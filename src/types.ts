export type TeamMember = {
  id: string;
  name: string;
  avatar: string;
  email: string;
};

export type Comment = {
  id: string;
  authorId: string;
  text: string;
  createdAt: Date;
};

export type Attachment = {
  id: string;
  name: string;
  url: string;
  type: string;
  size: number;
};

export type SubTask = {
  id: string;
  text: string;
  completed: boolean;
};

export type Task = {
  _id?: string; // Added _id
  id: string;
  title: string; // Changed from 'text' to 'title'
  description?: string;
  completed?: boolean;
  createdAt?: Date;
  priority?: "high" | "medium" | "low";
  assignedTo?: string[]; // Ensure this is an array of strings
  dueDate?: string;
  lastUpdatedAt?: Date;
  subTasks?: SubTask[];
  comments?: Comment[];
  attachments?: Attachment[];
  labels?: string[]; // Added labels
  status?: "todo" | "in-progress" | "completed"; // Added status
  createdBy?: string; // Added createdBy
};

// Renamed from ProjectList in some contexts to List to match backend model
export type List = {
  _id?: string; // Added _id
  id: string;
  title: string;
  description?: string;
  icon?: string;
  tasks: Task[]; // Lists contain tasks
  ownerId?: string; // Added ownerId
  boardId?: string; // Added boardId
  createdAt?: Date;
  updatedAt?: Date;
};

// Updated ProjectList to represent a Board
export type ProjectList = {
  _id?: string; // Added _id
  id: string;
  title: string;
  description?: string;
  color?: string; // Boards can have colors
  icon?: string; // Boards can have icons
  lists?: List[]; // A board contains an array of Lists (columns)
  members?: BoardMember[]; // Array of board members with roles
  ownerId?: User; // The owner is a user object
  createdAt?: Date;
  updatedAt?: Date;
};

export type BoardMember = {
  userId: User; // Populated user object
  role: "owner" | "admin" | "editor" | "viewer";
};

export type User = {
  id: string;
  name?: string; // Made name optional
  email: string;
  role: "admin" | "user";
  avatarUrl?: string;
  isActive?: boolean; // Added isActive
};

export type Activity = {
  id: string;
  type:
    | "CREATE_TASK"
    | "DELETE_TASK"
    | "COMPLETE_TASK"
    | "MOVE_TASK"
    | "RENAME_TASK"
    | "ADD_COMMENT";
  user: { id: string; name: string | undefined } | null;
  details: string;
  timestamp: Date;
  taskId?: string;
  listId?: string;
};

// Types for Team Management, moved from types/team.ts
export interface Team {
  id: string;
  _id: string;
  name: string;
  description: string;
  ownerId: string;
  members: {
    userId: string;
    role: "owner" | "admin" | "member";
    isActive: boolean;
    name: string;
    email: string;
  }[];
  tasks: Task[]; // Consider defining a proper TeamTask type
  createdAt: string;
  settings: {
    visibility: "public" | "private";
    allowMemberInvites: boolean;
    maxMembers: number;
  };
}

export interface CreateTeamData {
  name: string;
  description: string;
  settings: {
    visibility: "public" | "private";
    allowMemberInvites: boolean;
    allowTaskCreation: boolean;
    allowTaskAssignment: boolean;
    maxMembers: number;
  };
}
