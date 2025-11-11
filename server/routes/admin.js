import { Router } from "express";
import User from "../models/User.js";
import bcrypt from "bcryptjs";
import { authMiddleware as protect } from "../middleware/auth.js";

const router = Router();

const formatUserForResponse = (user) => {
  if (!user) return null;
  const userObject =
    typeof user.toObject === "function" ? user.toObject() : user;

  const { passwordHash, __v, ...formattedUser } = userObject;
  return {
    ...formattedUser,
    id: userObject._id.toString(),
  };
};

// Create new user (admin only)
router.post("/users/new", protect, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Forbidden" });
    }

    const { email, password, name, role } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ error: "Email already registered" });
    }

    const user = await User.create({
      email,
      password, // Use the 'password' virtual field to trigger the pre-save hook
      name,
      role: role || "user",
      isActive: true,
    });

    return res.status(201).json(formatUserForResponse(user));
  } catch (error) {
    console.error("Error creating user:", error);
    return res.status(500).json({ error: "Server error" });
  }
});

// Get all users (admin only)
router.get("/users", protect, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Forbidden" });
    }

    const allUsers = await User.find({}).select("-passwordHash");
    const formattedUsers = allUsers.map(formatUserForResponse);
    return res.json(formattedUsers);
  } catch (error) {
    console.error("Error fetching users:", error);
    return res.status(500).json({ error: "Server error" });
  }
});

// Get user by ID (admin only)
router.get("/users/:id", protect, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Forbidden" });
    }

    const { id } = req.params;
    const user = await User.findById(id).select("-passwordHash");

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    return res.json(formatUserForResponse(user));
  } catch (error) {
    console.error("Error fetching user:", error);
    return res.status(500).json({ error: "Server error" });
  }
});

// Update user (admin only)
router.patch("/users/:id", protect, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Forbidden" });
    }

    const { id } = req.params;
    const updateData = {};
    if (req.body.name !== undefined) updateData.name = req.body.name;
    if (req.body.role !== undefined) updateData.role = req.body.role;
    if (req.body.isActive !== undefined)
      updateData.isActive = req.body.isActive;

    const updatedUser = await User.findByIdAndUpdate(id, updateData, {
      new: true, // Return the updated document
    }).select("-passwordHash");

    if (!updatedUser) {
      return res.status(404).json({ error: "User not found" });
    }

    return res.json(formatUserForResponse(updatedUser));
  } catch (error) {
    console.error("Error updating user:", error);
    return res.status(500).json({ error: "Server error" });
  }
});

// Delete user (admin only)
router.delete("/users/:id", protect, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Forbidden" });
    }

    const { id } = req.params;
    const user = await User.findById(id);

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Don't allow admin to delete themselves
    if (user._id.toString() === req.user.sub) {
      return res.status(400).json({ error: "Cannot delete your own account" });
    }

    await User.findByIdAndDelete(id);

    return res.json({ message: "User deleted successfully" });
  } catch (error) {
    console.error("Error deleting user:", error);
    return res.status(500).json({ error: "Server error" });
  }
});

// Get system statistics (admin only)
router.get("/stats", protect, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Forbidden" });
    }

    const totalUsers = await User.countDocuments({});
    const activeUsers = await User.countDocuments({ isActive: { $ne: false } });
    const adminUsers = await User.countDocuments({ role: "admin" });
    const regularUsers = await User.countDocuments({ role: "user" });

    const stats = {
      totalUsers,
      activeUsers,
      inactiveUsers: totalUsers - activeUsers,
      adminUsers,
      regularUsers,
      lastUpdated: new Date(),
    };

    return res.json(stats);
  } catch (error) {
    console.error("Error fetching stats:", error);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;
