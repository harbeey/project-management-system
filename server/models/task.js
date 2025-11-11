import mongoose from "mongoose";

const taskSchema = new mongoose.Schema(
  {
    teamId: { type: String }, // <-- Change from ObjectId to String
    title: String,
    description: String,
    assignedTo: { type: [String], default: [] }, // Changed to array of strings
    status: String,
    priority: String,
    createdAt: String,
    updatedAt: String,
    createdBy: String,
    labels: { type: [String], default: [] }, // Added labels field
  },
  { timestamps: true }
);

export default mongoose.model("Task", taskSchema);
