import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import User from "../models/User.js";
import { findUserByEmail, saveUser } from "../storage.js";
import { sendPasswordResetEmail } from "../emailService.js";
import crypto from "crypto";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me";

router.post("/register", async (req, res) => {
  try {
    const { email, password, name, role } = req.body || {};
    if (!email || !password)
      return res.status(400).json({ error: "Email and password are required" });

    const existingUser = await findUserByEmail(email);
    if (existingUser) {
      return res.status(400).json({ error: "Email already registered" });
    }

    const user = await User.create({
      email,
      passwordHash: password, // The User model will hash this automatically
      name,
      role: role || "user",
      isActive: true,
    });
    const userObject = user.toObject();

    res.status(201).json({
      ok: true,
      user: {
        email: userObject.email,
        name: userObject.name,
        id: userObject._id.toString(),
        role: userObject.role,
      },
    });
  } catch (e) {
    console.error("Register error:", e);
    return res.status(500).json({ error: "Server error" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password, userType } = req.body;
    console.log("Login attempt:", { email, userType });

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const userDoc = await findUserByEmail(email, true);

    if (!userDoc) {
      console.log("User not found:", email);
      return res.status(401).json({ error: "Invalid credentials" });
    }

    console.log("User document retrieved:", userDoc);
    console.log("Password from userDoc:", userDoc.passwordHash);

    // Handle both Mongoose documents (with methods) and plain objects (from memory)
    const valid = await bcrypt.compare(password, userDoc.passwordHash);

    if (!valid) {
      console.log("Invalid password for:", email);
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const user = userDoc.toObject({ virtuals: true });

    // Check if user type matches the login section
    // Admins should be able to log in from the user section.
    // If a user is not an admin, their role must match the login section they are using.
    if (user.role !== "admin" && userType && user.role !== userType) {
      console.log("Role mismatch:", { userType, userRole: user.role });
      return res.status(403).json({
        error: `This account is registered as ${user.role}. Please use the ${user.role} login section.`,
      });
    }

    console.log("Login successful for:", {
      email: user.email,
      role: user.role,
    });

    // Generate JWT token
    const userId = user.id; // Use the virtual 'id' property
    const token = jwt.sign(
      {
        sub: userId,
        email: user.email,
        name: user.name,
        role: user.role,
        avatarUrl: user.avatarUrl,
      },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      ok: true,
      token,
      user: {
        email: user.email,
        name: user.name,
        id: userId,
        role: user.role,
        avatarUrl: user.avatarUrl,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({ error: "Server error during login" });
  }
});

// @route   POST /api/auth/forgot-password
// @desc    Request a password reset link
// @access  Public
router.post("/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: "Email is required." });
    }

    const user = await findUserByEmail(email);

    if (!user) {
      // Send a generic success message to prevent email enumeration
      return res.json({
        ok: true,
        message:
          "If an account with that email exists, a password reset link has been sent.",
      });
    }

    // Generate a reset token
    const resetToken = crypto.randomBytes(32).toString("hex");
    user.resetPasswordToken = resetToken;
    user.resetPasswordExpires = Date.now() + 3600000; // 1 hour from now

    await saveUser(user);

    // Construct the reset link (client-side URL)
    const resetLink = `${process.env.CLIENT_URL}/reset-password?token=${resetToken}`;

    await sendPasswordResetEmail(user.email, resetLink);

    res.json({
      ok: true,
      message:
        "If an account with that email exists, a password reset link has been sent.",
    });
  } catch (error) {
    console.error("Forgot password error:", error);
    return res
      .status(500)
      .json({ error: "Server error during password reset request." });
  }
});

// @route   POST /api/auth/reset-password
// @desc    Reset user's password
// @access  Public
router.post("/reset-password", async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res
        .status(400)
        .json({ error: "Token and new password are required." });
    }

    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() },
    }).select("+passwordHash"); // Explicitly select passwordHash

    if (!user) {
      return res
        .status(400)
        .json({ error: "Password reset token is invalid or has expired." });
    }

    // Hash the new password
    const salt = await bcrypt.genSalt(10);
    user.passwordHash = await bcrypt.hash(newPassword, salt);

    // Clear reset token fields
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;

    await saveUser(user);

    res.json({ ok: true, message: "Password has been reset successfully." });
  } catch (error) {
    console.error("Reset password error:", error);
    return res
      .status(500)
      .json({ error: "Server error during password reset." });
  }
});

export default router;
