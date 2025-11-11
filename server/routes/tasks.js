import express from "express";
import List from "../models/List.js";
import Board from "../models/Board.js"; // Import Board model
import mongoose from "mongoose";
import { authMiddleware as protect } from "../middleware/auth.js";

const router = express.Router();

// Middleware to attach io to req
router.use((req, res, next) => {
  req.io = req.app.get("io");
  next();
});

// POST /api/tasks - Create a new task in a list
router.post("/", protect, async (req, res) => {
  try {
    const { listId, taskData } = req.body;
    const userId = req.user.id;

    console.log("Backend: Received taskData for creation:", taskData); // Add console log

    if (!listId || !taskData) {
      return res
        .status(400)
        .json({ message: "List ID and task data are required." });
    }

    const list = await List.findById(listId);
    if (!list) {
      return res.status(404).json({ message: "List not found." });
    }

    // Check if the user has permission to add tasks to this list's board
    const board = await Board.findOne({
      _id: list.boardId,
      $or: [{ ownerId: userId }, { "members.userId": userId }],
    });

    if (!board) {
      return res
        .status(403)
        .json({ message: "Unauthorized to add tasks to this board." });
    }

    const isOwner = board.ownerId.equals(userId);
    const member = board.members.find((m) => m.userId.equals(userId));
    const canEdit = member && ["admin", "editor"].includes(member.role);

    if (!isOwner && !canEdit) {
      return res
        .status(403)
        .json({ message: "Unauthorized to add tasks to this board." });
    }

    // Push the new task data. Mongoose will create the subdocument with a new _id.
    list.tasks.push(taskData);
    await list.save();

    // The newly created task is the last one in the array.
    const createdTask = list.tasks[list.tasks.length - 1];
    console.log(
      "Backend: Created task before sending:",
      createdTask.toObject()
    ); // Add console log

    // Emit real-time update
    req.io.to(`teamBoard:${list.boardId}`).emit("task:created", {
      listId: list.id,
      task: {
        ...createdTask.toObject(),
        labels: createdTask.labels || [], // Explicitly include labels
      },
    });

    // Return the created task, converted to an object to apply virtuals.
    res.status(201).json(createdTask.toObject());
  } catch (err) {
    console.error("Error creating task:", err);
    res.status(500).json({ message: "Server Error" });
  }
});

// PATCH /api/tasks/:taskId - Update a task
router.patch("/:taskId", protect, async (req, res) => {
  try {
    const { taskId } = req.params;
    const { listId, updates } = req.body;
    const userId = req.user.id;

    console.log("Backend: Received updates for task:", updates); // Add console log

    const list = await List.findById(listId);
    if (!list) {
      return res.status(404).json({ message: "List not found." });
    }

    // Check if the user has permission to update tasks on this list's board
    const board = await Board.findOne({
      _id: list.boardId,
      $or: [{ ownerId: userId }, { "members.userId": userId }],
    });

    if (!board) {
      return res
        .status(403)
        .json({ message: "Unauthorized to update tasks on this board." });
    }

    const isOwner = board.ownerId.equals(userId);
    const member = board.members.find((m) => m.userId.equals(userId));
    const canEdit = member && ["admin", "editor"].includes(member.role);

    if (!isOwner && !canEdit) {
      return res
        .status(403)
        .json({ message: "Unauthorized to update tasks on this board." });
    }

    const taskIndex = list.tasks.findIndex((t) => t.id === taskId);
    if (taskIndex === -1) {
      return res.status(404).json({ message: "Task not found in list." });
    }

    // Apply updates to the specific task
    Object.assign(list.tasks[taskIndex], updates);
    await list.save();

    const updatedTask = list.tasks[taskIndex].toObject();
    console.log("Backend: Updated task before sending:", updatedTask); // Add console log

    // Emit real-time update
    req.io.to(`teamBoard:${list.boardId}`).emit("task:updated", {
      listId: list.id,
      task: {
        ...updatedTask,
        labels: updatedTask.labels || [], // Explicitly include labels
      },
    });

    res.json(updatedTask);
  } catch (err) {
    console.error("Error updating task:", err);
    res.status(500).json({ message: "Server Error" });
  }
});

// DELETE /api/tasks/:taskId - Delete a task
router.delete("/:taskId", protect, async (req, res) => {
  try {
    const { taskId } = req.params;
    const { listId } = req.body; // listId is needed to find the correct list
    const userId = req.user.id;

    const list = await List.findById(listId);
    if (!list) {
      return res.status(404).json({ message: "List not found." });
    }

    // Check if the user has permission to delete tasks on this list's board
    const board = await Board.findOne({
      _id: list.boardId,
      $or: [{ ownerId: userId }, { "members.userId": userId }],
    });

    if (!board) {
      return res
        .status(403)
        .json({ message: "Unauthorized to delete tasks from this board." });
    }

    const isOwner = board.ownerId.equals(userId);
    const member = board.members.find((m) => m.userId.equals(userId));
    const canEdit = member && ["admin", "editor"].includes(member.role);

    if (!isOwner && !canEdit) {
      return res
        .status(403)
        .json({ message: "Unauthorized to delete tasks from this board." });
    }

    const taskIndex = list.tasks.findIndex((t) => t.id === taskId);
    if (taskIndex === -1) {
      return res.status(404).json({ message: "Task not found." });
    }

    list.tasks.splice(taskIndex, 1);
    await list.save();

    // Emit real-time update
    req.io.to(`teamBoard:${list.boardId}`).emit("task:deleted", {
      listId: list.id,
      taskId: taskId,
    });

    res.status(200).json({ message: "Task deleted successfully." });
  } catch (err) {
    console.error("Error deleting task:", err);
    res.status(500).json({ message: "Server Error" });
  }
});

export default router;
