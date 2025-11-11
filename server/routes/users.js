import mongoose from "mongoose";
import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import User from "../models/User.js";
import { authMiddleware } from "../middleware/auth.js";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

const router = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configure Multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(__dirname, "..", "..", "public", "uploads");
    fs.mkdirSync(uploadPath, { recursive: true }); // Ensure upload directory exists
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    cb(
      null,
      file.fieldname +
        "-" +
        Date.now() +
        "-" +
        file.originalname.replace(/\s/g, "")
    );
  },
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png|gif|webp|svg|bmp|tiff|ico/;
    const mimetype = filetypes.test(file.mimetype);
    const extname = filetypes.test(
      path.extname(file.originalname).toLowerCase()
    );

    if (mimetype && extname) {
      return cb(null, true);
    }
    cb(new Error("Only image files are allowed!"));
  },
});

// Helper to generate a new token with updated user info
const generateAuthToken = (user) => {
  return jwt.sign(
    {
      sub: user._id,
      email: user.email,
      name: user.name, // Add name to token payload
      role: user.role,
      avatarUrl: user.avatarUrl,
    },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
};

// @route   POST /api/users/me/avatar
// @desc    Upload user avatar
// @access  Private
router.post(
  "/me/avatar",
  authMiddleware,
  upload.single("avatar"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded." });
      }

      const user = await User.findById(req.user.id);
      if (!user) {
        return res.status(404).json({ error: "User not found." });
      }

      // Delete old avatar if it's not the default one
      if (user.avatarUrl && !user.avatarUrl.includes("default-avatar")) {
        const oldAvatarPath = path.join(
          __dirname,
          "..",
          "..",
          "public",
          user.avatarUrl
        );
        fs.unlink(oldAvatarPath, (err) => {
          if (err) console.error("Failed to delete old avatar:", err);
        });
      }

      // Update avatarUrl with the new file path
      user.avatarUrl = `/uploads/${req.file.filename}`;
      await user.save();

      const token = generateAuthToken(user);

      res.json({ user, token, message: "Avatar updated successfully." });
    } catch (error) {
      console.error("Avatar upload error:", error);
      res.status(500).json({ error: error.message });
    }
  }
);

// @route   PATCH /api/users/me
// @desc    Update user profile (name, etc.)
// @access  Private
router.patch("/me", authMiddleware, async (req, res) => {
  try {
    const { name } = req.body;
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    if (name) user.name = name;

    await user.save();

    const token = generateAuthToken(user);

    res.json({ user, token, message: "Profile updated successfully." });
  } catch (error) {
    console.error("Profile update error:", error);
    res.status(500).json({ error: error.message });
  }
});

// @route   PATCH /api/users/me/password
// @desc    Change user password
// @access  Private
router.patch("/me/password", authMiddleware, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user.id).select("+passwordHash");

    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isMatch) {
      return res.status(400).json({ error: "Invalid current password." });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({ message: "Password changed successfully." });
  } catch (error) {
    console.error("Password change error:", error);
    res.status(500).json({ error: error.message });
  }
});

// @route   GET /api/users/connections
// @desc    Get user's accepted connections
// @access  Private
router.get("/connections", authMiddleware, async (req, res) => {
  try {
    const currentUser = await User.findById(req.user.id).populate(
      "connections.user", // Populate the 'user' field in connections
      "_id name email avatarUrl role" // Explicitly select _id for the connected user
    );
    if (!currentUser) {
      return res.status(404).json({ error: "User not found." });
    }

    // Filter for accepted connections only
    const acceptedConnections = currentUser.connections.filter(
      (conn) => conn.status === "accepted"
    );

    res.json(acceptedConnections);
  } catch (error) {
    console.error("Get connections error:", error);
    res.status(500).json({ error: error.message });
  }
});

// @route   DELETE /api/users/connections/:id
// @desc    Remove a connection
// @access  Private
router.delete("/connections/:id", authMiddleware, async (req, res) => {
  try {
    const { id } = req.params; // Connection ID

    const currentUser = await User.findById(req.user.id);
    if (!currentUser) {
      return res.status(404).json({ error: "User not found." });
    }

    const connectionIndex = currentUser.connections.findIndex(
      (c) => c._id.toString() === id
    );

    if (connectionIndex === -1) {
      return res.status(404).json({ error: "Connection not found." });
    }

    const connectionToRemove = currentUser.connections[connectionIndex];
    currentUser.connections.splice(connectionIndex, 1);
    await currentUser.save();

    // Also remove the connection from the other user's side
    const otherUser = await User.findById(connectionToRemove.user);
    if (otherUser) {
      otherUser.connections = otherUser.connections.filter(
        (c) => c.user.toString() !== currentUser._id.toString()
      );
      await otherUser.save();
    }

    res.json({ message: "Connection removed." });
  } catch (error) {
    console.error("Remove connection error:", error);
    res.status(500).json({ error: error.message });
  }
});

// @route   GET /api/users
// @desc    Get all users (for connection search)
// @access  Private (or admin, depending on requirements)
// @route   GET /api/users/me
// @desc    Get current user profile
// @access  Private
router.get("/me", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-passwordHash"); // Exclude password hash
    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }
    res.json(user);
  } catch (error) {
    console.error("Get current user error:", error);
    res.status(500).json({ error: error.message });
  }
});

// @route   GET /api/users/:id
// @desc    Get a user by ID
// @access  Private (can be public if needed for profile viewing)
router.get("/:id", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select("-passwordHash");
    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }
    res.json(user);
  } catch (error) {
    console.error("Get user by ID error:", error);
    res.status(500).json({ error: error.message });
  }
});

router.get("/", authMiddleware, async (req, res) => {
  try {
    const users = await User.find({ _id: { $ne: req.user.id } }).select(
      // Exclude current user and password hashes, explicitly select _id
      "_id name email avatarUrl role" // Explicitly select _id for all users
    ); // Exclude current user and password hashes, include custom 'id'
    res.json(users);
  } catch (error) {
    console.error("Get all users error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
