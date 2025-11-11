import express from "express";
import mongoose from "mongoose";
import Message from "../models/Message.js";
import User from "../models/User.js";
import { authMiddleware } from "../middleware/auth.js";

const router = express.Router();

// Middleware to attach io to req
router.use((req, res, next) => {
  req.io = req.app.get("io");
  next();
});

// GET /api/messages/:recipientId - Get messages between the authenticated user and a recipient
import Team from "../models/team.js"; // Import Team model

// GET /api/messages/direct/:recipientId - Get direct messages between the authenticated user and a recipient
router.get("/direct/:recipientId", authMiddleware, async (req, res) => {
  try {
    const { recipientId } = req.params; // This is the custom ID
    const senderId = req.user.id; // This is the ObjectId

    // Find the recipient user by their custom ID
    const recipientUser = await User.findOne({ id: recipientId });
    if (!recipientUser) {
      return res.status(404).json({ message: "Recipient not found." });
    }
    const recipientObjectId = recipientUser._id;

    const senderUser = await User.findById(senderId);
    if (!senderUser) {
      return res.status(404).json({ message: "Sender not found." });
    }

    const isConnected = senderUser.connections.some(
      (conn) => conn.user.equals(recipientObjectId) && conn.status === "accepted"
    );

    if (!isConnected) {
      return res.status(403).json({ message: "Not connected to this user." });
    }

    const messages = await Message.find({
      messageType: "direct",
      $or: [
        { sender: senderId, recipient: recipientObjectId },
        { sender: recipientObjectId, recipient: senderId },
      ],
    })
      .sort({ createdAt: 1 })
      .populate("sender", "id name avatarUrl")
      .populate("recipient", "id name avatarUrl");

    await Message.updateMany(
      {
        sender: recipientObjectId,
        recipient: senderId,
        readBy: { $ne: senderId },
        messageType: "direct",
      },
      { $addToSet: { readBy: senderId } }
    );

    res.status(200).json(messages);
  } catch (error) {
    console.error("Error fetching direct messages:", error);
    res
      .status(500)
      .json({ message: "Server error while fetching direct messages." });
  }
});

// GET /api/messages/team/:teamId - Get messages for a specific team
router.get("/team/:teamId", authMiddleware, async (req, res) => {
  try {
    const { teamId } = req.params;
    const userId = req.user.id;

    if (!mongoose.Types.ObjectId.isValid(teamId)) {
      return res.status(400).json({ message: "Invalid team ID." });
    }

    const team = await Team.findById(teamId);
    if (!team) {
      return res.status(404).json({ message: "Team not found." });
    }

    const isMember = team.members.some((member) =>
      member.userId.equals(userId)
    );
    if (!isMember) {
      return res
        .status(403)
        .json({ message: "You are not a member of this team." });
    }

    const messages = await Message.find({ team: teamId, messageType: "team" })
      .sort({ createdAt: 1 })
      .populate("sender", "name avatarUrl");

    // Mark team messages as read by the current user
    await Message.updateMany(
      { team: teamId, readBy: { $ne: userId }, messageType: "team" },
      { $addToSet: { readBy: userId } }
    );

    res.status(200).json(messages);
  } catch (error) {
    console.error("Error fetching team messages:", error);
    res
      .status(500)
      .json({ message: "Server error while fetching team messages." });
  }
});

// POST /api/messages - Send a new message (direct or team)
router.post("/", authMiddleware, async (req, res) => {
  try {
    const { recipientId, teamId, content, messageType } = req.body;
    const senderId = req.user.id;

    if (!content) {
      return res.status(400).json({ message: "Content is required." });
    }

    if (messageType === "direct") {
      if (!recipientId) {
        return res
          .status(400)
          .json({ message: "Recipient ID is required for direct messages." });
      }

      const senderUser = await User.findById(senderId);
      const recipientUser = await User.findOne({ id: recipientId });

      if (!senderUser || !recipientUser) {
        return res
          .status(404)
          .json({ message: "Sender or recipient not found." });
      }

      const isConnected = senderUser.connections.some(
        (conn) => conn.user.equals(recipientUser._id) && conn.status === "accepted"
      );

      if (!isConnected) {
        return res.status(403).json({ message: "Not connected to this user." });
      }

      const newMessage = new Message({
        sender: senderId,
        recipient: recipientUser._id,
        content,
        messageType: "direct",
        readBy: [senderId],
      });

      await newMessage.save();

      const populatedMessage = await Message.findById(newMessage._id)
        .populate("sender", "id name avatarUrl")
        .populate("recipient", "id name avatarUrl");

      req.io.to(`user:${senderUser.id}`).emit("message:new", populatedMessage);
      req.io.to(`user:${recipientUser.id}`).emit("message:new", populatedMessage);

      res.status(201).json(populatedMessage);
    } else if (messageType === "team") {
      if (!teamId) {
        return res
          .status(400)
          .json({ message: "Team ID is required for team messages." });
      }
      if (!mongoose.Types.ObjectId.isValid(teamId)) {
        return res.status(400).json({ message: "Invalid team ID." });
      }

      const team = await Team.findById(teamId);
      if (!team) {
        return res.status(404).json({ message: "Team not found." });
      }

      const isMember = team.members.some((member) =>
        member.userId.equals(senderId)
      );
      if (!isMember) {
        return res
          .status(403)
          .json({ message: "You are not a member of this team." });
      }

      const newMessage = new Message({
        sender: senderId,
        team: teamId,
        content,
        messageType: "team",
        readBy: [senderId],
      });

      await newMessage.save();

      const populatedMessage = await Message.findById(newMessage._id).populate(
        "sender",
        "name avatarUrl"
      );

      // Emit message to all team members
      team.members.forEach((member) => {
        req.io
          .to(`user:${member.userId}`)
          .emit("message:new", populatedMessage);
      });

      res.status(201).json(populatedMessage);
    } else {
      return res.status(400).json({ message: "Invalid message type." });
    }
  } catch (error) {
    console.error("Error sending message:", error);
    res.status(500).json({ message: "Server error while sending message." });
  }
});

export default router;
