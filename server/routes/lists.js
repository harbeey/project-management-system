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

// GET /api/lists - Get all lists for the logged-in user
// GET /api/lists - Get all lists for a specific board and logged-in user
router.get("/", protect, async (req, res) => {
  try {
    const { boardId } = req.query; // Get boardId from query parameters
    const userId = req.user.id;

    if (!boardId || !mongoose.Types.ObjectId.isValid(boardId)) {
      return res.status(400).json({ message: "Valid boardId is required." });
    }
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res
        .status(401)
        .json({ message: "Invalid authenticated user id." });
    }

    // Check if the user is a member or owner of the board
    const board = await Board.findOne({
      _id: boardId,
      $or: [{ ownerId: userId }, { "members.userId": userId }],
    });

    if (!board) {
      return res
        .status(403)
        .json({ message: "Unauthorized to access lists on this board." });
    }

    console.log(
      "Fetching lists for boardId:",
      boardId,
      "and userId:",
      userId?.toString?.() || userId
    );

    const lists = await List.find({
      boardId: new mongoose.Types.ObjectId(boardId),
      // For now, lists are associated with the ownerId of the board.
      // In a more complex system, lists might have their own access control.
      // For this task, we assume if you can access the board, you can access its lists.
    }).sort({ createdAt: -1 });

    console.log("Found", lists.length, "lists for board", boardId);
    res.json(lists);
  } catch (error) {
    console.error("Error fetching lists:", error);
    res.status(500).json({ message: "Server error while fetching lists" });
  }
});

// POST /api/lists - Create a new list for the logged-in user and a specific board
router.post("/", protect, async (req, res) => {
  try {
    const { title, description, icon, boardId } = req.body;
    const userId = req.user.id;

    // Enhanced validation
    if (!title || typeof title !== "string" || title.trim() === "") {
      return res.status(400).json({
        message: "List title is required and must be a non-empty string.",
      });
    }
    if (!boardId || !mongoose.Types.ObjectId.isValid(boardId)) {
      return res.status(400).json({ message: "Valid boardId is required." });
    }

    if (title.length > 100) {
      return res.status(400).json({
        message: "List title must be 100 characters or less.",
      });
    }

    // Check if the user has permission to create a list on this board (owner or admin/editor)
    const board = await Board.findOne({
      _id: boardId,
      $or: [{ ownerId: userId }, { "members.userId": userId }],
    });

    if (!board) {
      return res
        .status(403)
        .json({ message: "Unauthorized to create lists on this board." });
    }

    const isOwner = board.ownerId.equals(userId);
    const member = board.members.find((m) => m.userId.equals(userId));
    const canEdit = member && ["admin", "editor"].includes(member.role);

    if (!isOwner && !canEdit) {
      return res
        .status(403)
        .json({ message: "Unauthorized to create lists on this board." });
    }

    console.log(
      "Creating list with userId:",
      userId?.toString?.() || userId,
      "req.user:",
      req.user
    );

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      console.error("Invalid userId for list creation:", userId);
      return res
        .status(401)
        .json({ message: "Invalid authenticated user id." });
    }

    const newList = new List({
      title: title.trim(),
      description: description?.trim() || "",
      icon:
        typeof icon === "string" && icon.trim()
          ? icon.trim()
          : "FaClipboardList",
      ownerId: new mongoose.Types.ObjectId(userId), // Assign the user creating the list as its owner
      boardId: new mongoose.Types.ObjectId(boardId), // Save boardId
    });

    await newList.save();

    // Emit real-time update
    req.io.to(`teamBoard:${boardId}`).emit("list:created", newList.toObject());

    res.status(201).json(newList.toObject());
  } catch (error) {
    console.error("Error creating list:", error);
    res.status(500).json({ message: "Server error while creating list" });
  }
});

// POST /api/lists/bulk-update - Update multiple lists and tasks at once
router.post("/bulk-update", protect, async (req, res) => {
  try {
    const { lists } = req.body;
    const userId = req.user.id;

    console.log("[BULK-UPDATE] Received request. User ID:", userId);
    console.log(
      "[BULK-UPDATE] Is userId valid ObjectId?",
      mongoose.Types.ObjectId.isValid(userId)
    );
    console.log("[BULK-UPDATE] req.user object:", req.user);

    if (!Array.isArray(lists)) {
      return res
        .status(400)
        .json({ message: "Invalid payload: lists must be an array." });
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res
        .status(401)
        .json({ message: "Invalid authenticated user id." });
    }

    // Validate access for all boards involved in the bulk update
    const boardIdsInUpdate = [...new Set(lists.map((board) => board.id))];
    for (const boardId of boardIdsInUpdate) {
      const board = await Board.findOne({
        _id: boardId,
        $or: [{ ownerId: userId }, { "members.userId": userId }],
      });

      if (!board) {
        return res
          .status(403)
          .json({ message: `Unauthorized to update board ${boardId}.` });
      }

      const isOwner = board.ownerId.equals(userId);
      const member = board.members.find((m) => m.userId.equals(userId));
      const canEdit = member && ["admin", "editor"].includes(member.role);

      if (!isOwner && !canEdit) {
        return res
          .status(403)
          .json({ message: `Unauthorized to update board ${boardId}.` });
      }
    }

    const bulkOps = [];

    // The `lists` variable from the request body is actually an array of boards.
    // We need to iterate through each board, and then each list within that board.
    for (const board of lists) {
      if (!board.lists || !Array.isArray(board.lists)) continue;

      for (const list of board.lists) {
        // Ensure tasks have valid ObjectIDs if they are new
        const tasks = (list.tasks || []).map((task) => ({
          ...task,
          _id: task.id || new mongoose.Types.ObjectId(),
          id:
            task.id ||
            (task._id
              ? task._id.toString()
              : new mongoose.Types.ObjectId().toString()),
          createdAt: task.createdAt || new Date(),
          lastUpdatedAt: new Date(),
        }));

        bulkOps.push({
          updateOne: {
            filter: {
              _id: list.id
                ? new mongoose.Types.ObjectId(list.id)
                : new mongoose.Types.ObjectId(),
              // For bulk update, we check board access above, so we don't need ownerId here
              // We ensure the list belongs to the correct board
              boardId: new mongoose.Types.ObjectId(board.id),
            },
            update: {
              $set: {
                title: list.title,
                tasks: tasks, // Overwrite tasks with the new order and content
                boardId: new mongoose.Types.ObjectId(board.id), // A list belongs to a board
              },
            },
            upsert: true, // Create the list if it doesn't exist for this user
          },
        });
      }
    }

    if (bulkOps.length > 0) {
      await List.bulkWrite(bulkOps);
    }

    // Emit real-time update for each board that was updated
    for (const boardId of boardIdsInUpdate) {
      req.io
        .to(`teamBoard:${boardId}`)
        .emit("board:lists:reordered", { boardId });
    }

    res.status(200).json({ message: "State saved successfully." });
  } catch (error) {
    console.error("Error during bulk update:", error);
    res.status(500).json({ message: "Server error during bulk update." });
  }
});

// PATCH /api/lists/:id - Update a list
router.patch("/:id", protect, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, icon, boardId } = req.body; // Get boardId from body
    const userId = req.user.id;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid list ID" });
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res
        .status(401)
        .json({ message: "Invalid authenticated user id." });
    }

    if (!boardId || !mongoose.Types.ObjectId.isValid(boardId)) {
      return res.status(400).json({ message: "Valid boardId is required." });
    }

    // Check if the user has permission to update a list on this board (owner or admin/editor)
    const board = await Board.findOne({
      _id: boardId,
      $or: [{ ownerId: userId }, { "members.userId": userId }],
    });

    if (!board) {
      return res
        .status(403)
        .json({ message: "Unauthorized to update lists on this board." });
    }

    const isOwner = board.ownerId.equals(userId);
    const member = board.members.find((m) => m.userId.equals(userId));
    const canEdit = member && ["admin", "editor"].includes(member.role);

    if (!isOwner && !canEdit) {
      return res
        .status(403)
        .json({ message: "Unauthorized to update lists on this board." });
    }

    const list = await List.findOne({
      _id: new mongoose.Types.ObjectId(id),
      boardId: new mongoose.Types.ObjectId(boardId), // Ensure list belongs to the board
    });

    if (!list) {
      return res.status(404).json({ message: "List not found" });
    }

    // Update fields if provided
    if (title !== undefined) {
      if (!title || typeof title !== "string" || title.trim() === "") {
        return res.status(400).json({
          message: "List title is required and must be a non-empty string.",
        });
      }
      if (title.length > 100) {
        return res.status(400).json({
          message: "List title must be 100 characters or less.",
        });
      }
      list.title = title.trim();
    }

    if (description !== undefined) {
      list.description = description?.trim() || "";
    }

    if (icon !== undefined) {
      list.icon =
        typeof icon === "string" && icon.trim()
          ? icon.trim()
          : "FaClipboardList";
    }

    await list.save();

    // Emit real-time update
    req.io.to(`teamBoard:${boardId}`).emit("list:updated", list.toObject());

    res.json(list.toObject());
  } catch (error) {
    console.error("Error updating list:", error);
    res.status(500).json({ message: "Server error while updating list" });
  }
});

// DELETE /api/lists/:id - Delete a list
router.delete("/:id", protect, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    const { boardId } = req.body; // Get boardId from the request body

    console.log(
      "Deleting list with id:",
      id,
      "userId:",
      userId?.toString?.() || userId
    );

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid list ID" });
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res
        .status(401)
        .json({ message: "Invalid authenticated user id." });
    }

    if (!boardId || !mongoose.Types.ObjectId.isValid(boardId)) {
      return res.status(400).json({ message: "Valid boardId is required." });
    }

    // Check if the user has permission to delete a list on this board (owner or admin/editor)
    const board = await Board.findOne({
      _id: boardId,
      $or: [{ ownerId: userId }, { "members.userId": userId }],
    });

    if (!board) {
      return res
        .status(403)
        .json({ message: "Unauthorized to delete lists on this board." });
    }

    const isOwner = board.ownerId.equals(userId);
    const member = board.members.find((m) => m.userId.equals(userId));
    const canEdit = member && ["admin", "editor"].includes(member.role);

    if (!isOwner && !canEdit) {
      return res
        .status(403)
        .json({ message: "Unauthorized to delete lists on this board." });
    }

    const deleteResult = await List.deleteOne({
      _id: id,
      boardId: new mongoose.Types.ObjectId(boardId),
    });

    if (deleteResult.deletedCount && deleteResult.deletedCount > 0) {
      console.log("List deleted successfully");
      // Emit real-time update
      req.io
        .to(`teamBoard:${boardId}`)
        .emit("list:deleted", { listId: id, boardId });
      return res.json({ message: "List deleted successfully" });
    }

    console.warn("Delete attempted but no document matched.");
    return res.status(404).json({ message: "List not found" });
  } catch (error) {
    console.error("Error deleting list:", error);
    res.status(500).json({ message: "Server error while deleting list" });
  }
});

export default router;
