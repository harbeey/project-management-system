import { Router } from "express";
import Board from "../models/Board.js";
import User from "../models/User.js"; // Import User model
import mongoose from "mongoose"; // Import mongoose
import { authMiddleware as protect } from "../middleware/auth.js"; // Assuming 'authMiddleware' for authentication
import { sendCollaborationEmail } from "../emailService.js"; // Import email service
import crypto from "crypto"; // For generating tokens
import Invitation from "../models/Invitation.js"; // Import Invitation model

const router = Router();

// GET /api/boards/:boardId/invitations - Get pending invitations for a specific board
router.get("/:boardId/invitations", protect, async (req, res) => {
  try {
    const { boardId } = req.params;
    const userId = req.user.id;

    // Verify boardId is a valid MongoDB ObjectId
    if (!mongoose.Types.ObjectId.isValid(boardId)) {
      return res.status(400).json({ message: "Invalid board ID." });
    }

    const board = await Board.findById(boardId);
    if (!board) {
      return res.status(404).json({ message: "Board not found." });
    }

    // Check if the user is a member or owner of the board
    const isOwner = board.ownerId.equals(userId);
    const isMember = board.members.some((member) =>
      member.userId.equals(userId)
    );

    if (!isOwner && !isMember) {
      return res.status(403).json({
        message: "Not authorized to view invitations for this board.",
      });
    }

    const pendingInvitations = await Invitation.find({
      board: boardId,
      status: "pending",
      expiresAt: { $gt: new Date() },
    }).select("recipientEmail role _id"); // Select relevant fields

    res.status(200).json(pendingInvitations);
  } catch (error) {
    console.error("Error fetching board invitations:", error);
    res
      .status(500)
      .json({ message: "Server error while fetching board invitations." });
  }
});

// Middleware to attach io to req
router.use((req, res, next) => {
  req.io = req.app.get("io");
  next();
});

// Get all boards for the authenticated user
router.get("/", protect, async (req, res) => {
  try {
    // Find boards where the user is either the owner or a member
    const boards = await Board.find({
      $or: [{ ownerId: req.user.id }, { "members.userId": req.user.id }],
    })
      .populate("ownerId", "name email avatarUrl") // Populate owner details
      .populate("members.userId", "name email avatarUrl") // Populate member details
      .sort({
        createdAt: -1,
      });

    // Map boards to include a simplified members array for frontend
    const formattedBoards = boards.map((board) => ({
      ...board.toObject(),
      members: board.members.map((member) => ({
        ...member.userId.toObject(), // Flatten the populated user object
        role: member.role, // Add the role from the subdocument
      })),
      ownerId: board.ownerId.toObject(), // Flatten the populated owner object
    }));

    res.json(formattedBoards);
  } catch (error) {
    console.error("Error fetching boards:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// Get a single board by ID
router.get("/:id", protect, async (req, res) => {
  try {
    const board = await Board.findOne({
      _id: req.params.id,
      $or: [{ ownerId: req.user.id }, { "members.userId": req.user.id }], // User must be owner or member
    })
      .populate("ownerId", "name email avatarUrl")
      .populate("members.userId", "name email avatarUrl");

    if (!board) {
      return res
        .status(404)
        .json({ message: "Board not found or unauthorized" });
    }

    // Format the board to include a simplified members array for frontend
    const formattedBoard = {
      ...board.toObject(),
      members: board.members.map((member) => ({
        ...member.userId.toObject(),
        role: member.role,
      })),
      ownerId: board.ownerId.toObject(),
    };

    res.json(formattedBoard);
  } catch (error) {
    console.error("Error fetching board:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// Create a new board
router.post("/", protect, async (req, res) => {
  try {
    const { title, description, color, icon } = req.body;
    const newBoard = new Board({
      title,
      description,
      color,
      icon,
      ownerId: req.user.id, // Assign the authenticated user as the owner
      members: [{ userId: req.user.id, role: "owner" }], // Add owner as a member with 'owner' role
    });
    const board = await newBoard.save();

    // Populate ownerId and members.userId for the response
    const populatedBoard = await Board.findById(board._id)
      .populate("ownerId", "name email avatarUrl")
      .populate("members.userId", "name email avatarUrl");

    const formattedBoard = {
      ...populatedBoard.toObject(),
      members: populatedBoard.members.map((member) => ({
        ...member.userId.toObject(),
        role: member.role,
      })),
      ownerId: populatedBoard.ownerId.toObject(),
    };

    // Emit real-time update
    req.io.emit("board:created", formattedBoard);

    res.status(201).json(formattedBoard);
  } catch (error) {
    console.error("Error creating board:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// Update a board
router.patch("/:id", protect, async (req, res) => {
  try {
    const { title, description, color, icon } = req.body;

    const board = await Board.findOne({
      _id: req.params.id,
      $or: [{ ownerId: req.user.id }, { "members.userId": req.user.id }],
    });

    if (!board) {
      return res
        .status(404)
        .json({ message: "Board not found or unauthorized" });
    }

    // Check if the user has permission to update (owner or admin member)
    const isOwner = board.ownerId.equals(req.user.id);
    const member = board.members.find((m) => m.userId.equals(req.user.id));
    const isAdmin = member && member.role === "admin";

    if (!isOwner && !isAdmin) {
      return res
        .status(403)
        .json({ message: "Unauthorized to update this board" });
    }

    if (title) board.title = title;
    if (description) board.description = description;
    if (color) board.color = color;
    if (icon) board.icon = icon;

    board.updatedAt = new Date();
    await board.save();

    // Re-populate for the response
    const updatedBoard = await Board.findById(board._id)
      .populate("ownerId", "name email avatarUrl")
      .populate("members.userId", "name email avatarUrl");

    const formattedBoard = {
      ...updatedBoard.toObject(),
      members: updatedBoard.members.map((m) => ({
        ...m.userId.toObject(),
        role: m.role,
      })),
      ownerId: updatedBoard.ownerId.toObject(),
    };

    // Emit real-time update to the specific board room
    req.io.to(`teamBoard:${board._id}`).emit("board:updated", formattedBoard);

    res.json(formattedBoard);
  } catch (error) {
    console.error("Error updating board:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// Delete a board
router.delete("/:id", protect, async (req, res) => {
  console.log(`DELETE /api/boards/${req.params.id} received.`);
  try {
    const board = await Board.findOne({
      _id: req.params.id,
      ownerId: req.user.id, // Only the owner can delete the board
    });

    if (!board) {
      console.log(
        `Board with ID ${req.params.id} not found or unauthorized for user ${req.user.id}`
      );
      return res
        .status(404)
        .json({ message: "Board not found or unauthorized" });
    }

    console.log(`Attempting to delete board with ID: ${req.params.id}`);
    const deleteResult = await Board.deleteOne({ _id: req.params.id }); // Use deleteOne for clarity
    console.log("Delete operation result:", deleteResult);

    // Emit real-time update
    req.io.emit("board:deleted", req.params.id);

    res.json({ message: "Board removed" });
  } catch (error) {
    console.error("Error deleting board:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// POST /api/boards/:boardId/members - Invite a user to a board (workspace)
router.post("/:boardId/members", protect, async (req, res) => {
  try {
    const { boardId } = req.params;
    const { email: recipientEmail } = req.body;
    const senderId = req.user.id;

    if (!recipientEmail) {
      return res.status(400).json({ message: "Recipient email is required." });
    }

    const board = await Board.findById(boardId);
    if (!board) {
      return res.status(404).json({ message: "Board not found." });
    }

    // Check if sender is owner or admin of the board
    const isOwner = board.ownerId.equals(senderId);
    const senderMember = board.members.find((m) => m.userId.equals(senderId));
    const isSenderAdmin = senderMember && senderMember.role === "admin";

    if (!isOwner && !isSenderAdmin) {
      return res
        .status(403)
        .json({ message: "Unauthorized to invite members to this board." });
    }

    const recipientUser = await User.findOne({ email: recipientEmail });
    if (!recipientUser) {
      // If user doesn't exist, they can still be invited, and will register via the link
      console.log(
        `User with email ${recipientEmail} not found. Invitation will be sent.`
      );
    } else {
      // Check if recipient is already a member of the board
      const isAlreadyMember = board.members.some((m) =>
        m.userId.equals(recipientUser._id)
      );
      if (isAlreadyMember) {
        return res
          .status(400)
          .json({ message: "User is already a member of this board." });
      }
    }

    // Check for existing pending invitation for this board and recipient
    const existingInvitation = await Invitation.findOne({
      recipientEmail,
      team: boardId, // Using 'team' field for boardId in Invitation model
      inviteType: "workspace",
      status: "pending",
    });

    if (existingInvitation) {
      return res
        .status(400)
        .json({ message: "Workspace invitation already sent to this user." });
    }

    const token = crypto.randomBytes(20).toString("hex");
    const expiresAt = Date.now() + 3600000; // 1 hour

    const invitation = new Invitation({
      recipientEmail,
      sender: senderId,
      team: boardId,
      inviteType: "workspace",
      token,
      expiresAt,
    });

    await invitation.save();

    const senderUser = await User.findById(senderId);
    const inviteLink = `${process.env.CLIENT_URL}/accept-invite?token=${token}`;
    await sendCollaborationEmail(
      recipientEmail,
      `${senderUser.name} invited you to join ${board.title}!`,
      `You have been invited to join the board "<b>${board.title}</b>" by ${senderUser.name}. Click the link below to accept:`,
      inviteLink
    );

    // Emit real-time update to the specific board room
    req.io.to(`teamBoard:${boardId}`).emit("board:member:invited", {
      boardId,
      recipientEmail,
      sender: senderUser.name,
    });

    res
      .status(200)
      .json({ message: "Workspace invitation sent successfully." });
  } catch (error) {
    console.error("Error inviting member to board:", error);
    res.status(500).json({ message: "Server error while inviting member." });
  }
});

// PATCH /api/boards/:boardId/members/:memberId - Change a member's role on a board
router.patch("/:boardId/members/:memberId", protect, async (req, res) => {
  try {
    const { boardId, memberId } = req.params;
    const { role } = req.body;
    const currentUserId = req.user.id;

    if (!role || !["admin", "editor", "viewer"].includes(role)) {
      return res.status(400).json({ message: "Invalid role provided." });
    }

    const board = await Board.findById(boardId);
    if (!board) {
      return res.status(404).json({ message: "Board not found." });
    }

    // Only the owner or an admin can change roles
    const isOwner = board.ownerId.equals(currentUserId);
    const currentUserMember = board.members.find((m) =>
      m.userId.equals(currentUserId)
    );
    const isCurrentUserAdmin =
      currentUserMember && currentUserMember.role === "admin";

    if (!isOwner && !isCurrentUserAdmin) {
      return res
        .status(403)
        .json({ message: "Unauthorized to change member roles." });
    }

    // Find the member to update
    const memberToUpdate = board.members.find((m) => m.userId.equals(memberId));
    if (!memberToUpdate) {
      return res
        .status(404)
        .json({ message: "Member not found in this board." });
    }

    // Prevent changing the owner's role or an admin changing another admin's role to something lower
    if (memberToUpdate.userId.equals(board.ownerId)) {
      return res
        .status(400)
        .json({ message: "Cannot change the owner's role." });
    }
    if (
      isCurrentUserAdmin &&
      memberToUpdate.role === "admin" &&
      role !== "admin"
    ) {
      return res
        .status(403)
        .json({ message: "Admins cannot demote other admins." });
    }

    memberToUpdate.role = role;
    await board.save();

    // Re-populate for the response
    const updatedBoard = await Board.findById(board._id)
      .populate("ownerId", "name email avatarUrl")
      .populate("members.userId", "name email avatarUrl");

    const formattedBoard = {
      ...updatedBoard.toObject(),
      members: updatedBoard.members.map((m) => ({
        ...m.userId.toObject(),
        role: m.role,
      })),
      ownerId: updatedBoard.ownerId.toObject(),
    };

    // Emit real-time update to the specific board room
    req.io.to(`teamBoard:${boardId}`).emit("board:member:roleUpdated", {
      boardId,
      memberId,
      newRole: role,
      updatedBoard: formattedBoard,
    });

    res.json(formattedBoard);
  } catch (error) {
    console.error("Error changing member role:", error);
    res
      .status(500)
      .json({ message: "Server error while changing member role." });
  }
});

// DELETE /api/boards/:boardId/members/:memberId - Remove a member from a board
router.delete("/:boardId/members/:memberId", protect, async (req, res) => {
  try {
    const { boardId, memberId } = req.params;
    const currentUserId = req.user.id;

    const board = await Board.findById(boardId);
    if (!board) {
      return res.status(404).json({ message: "Board not found." });
    }

    // Only the owner or an admin can remove members
    const isOwner = board.ownerId.equals(currentUserId);
    const currentUserMember = board.members.find((m) =>
      m.userId.equals(currentUserId)
    );
    const isCurrentUserAdmin =
      currentUserMember && currentUserMember.role === "admin";

    if (!isOwner && !isCurrentUserAdmin) {
      return res
        .status(403)
        .json({ message: "Unauthorized to remove members from this board." });
    }

    // Prevent removing the owner
    if (board.ownerId.equals(memberId)) {
      return res
        .status(400)
        .json({ message: "Cannot remove the board owner." });
    }

    // Prevent an admin from removing another admin
    const memberToRemove = board.members.find((m) => m.userId.equals(memberId));
    if (
      isCurrentUserAdmin &&
      memberToRemove &&
      memberToRemove.role === "admin"
    ) {
      return res
        .status(403)
        .json({ message: "Admins cannot remove other admins." });
    }

    board.members = board.members.filter((m) => !m.userId.equals(memberId));
    await board.save();

    // Emit real-time update to the specific board room
    req.io.to(`teamBoard:${boardId}`).emit("board:member:removed", {
      boardId,
      memberId,
    });

    res.json({ message: "Member removed successfully." });
  } catch (error) {
    console.error("Error removing member from board:", error);
    res.status(500).json({ message: "Server error while removing member." });
  }
});

export default router;
