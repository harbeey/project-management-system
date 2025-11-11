import express from "express";
import mongoose from "mongoose";
import Invitation from "../models/Invitation.js";
import crypto from "crypto";
import Board from "../models/Board.js";
import User from "../models/User.js";
import Team from "../models/team.js"; // Import the Team model
import { sendCollaborationEmail } from "../emailService.js"; // Will create this function
import { authMiddleware as protect } from "../middleware/auth.js"; // Assuming 'authMiddleware' for authentication
const router = express.Router();

// POST /api/invitations/accept - Accept an invitation (connection or workspace)
router.post("/accept", protect, async (req, res) => {
  try {
    const { token } = req.body;
    const userId = req.user.id; // Authenticated user

    if (!token) {
      return res.status(400).json({ message: "Invitation token is required." });
    }

    const invitation = await Invitation.findOne({ token });

    if (!invitation) {
      return res
        .status(404)
        .json({ message: "Invitation not found or has expired." });
    }

    if (invitation.expiresAt < new Date()) {
      await Invitation.deleteOne({ _id: invitation._id });
      return res.status(410).json({ message: "Invitation has expired." });
    }

    // Ensure the invitation is for the logged-in user's email
    const user = await User.findById(userId);
    if (!user || user.email !== invitation.recipientEmail) {
      return res
        .status(403)
        .json({ message: "Unauthorized to accept this invitation." });
    }

    if (invitation.inviteType === "connection") {
      // Handle connection invitation
      const senderUser = await User.findById(invitation.sender);
      if (!senderUser) {
        return res.status(404).json({ message: "Sender not found." });
      }

      // Add connection to recipient
      const isAlreadyConnected = user.connections.some(
        (conn) => conn.user.equals(senderUser._id) && conn.status === "accepted"
      );
      if (!isAlreadyConnected) {
        user.connections.push({ user: senderUser._id, status: "accepted" });
        await user.save();
      }

      // Add connection to sender
      const isSenderAlreadyConnected = senderUser.connections.some(
        (conn) => conn.user.equals(user._id) && conn.status === "accepted"
      );
      if (!isSenderAlreadyConnected) {
        senderUser.connections.push({ user: user._id, status: "accepted" });
        await senderUser.save();
      }

      // Update invitation status
      invitation.status = "accepted";
      await invitation.save();

      res.status(200).json({
        message: "Connection accepted successfully!",
        inviteType: "connection",
        userId: userId, // Return the userId for frontend redirection
      });
    } else if (invitation.inviteType === "workspace") {
      // Handle workspace invitation
      const team = await Team.findById(invitation.team);
      if (!team) {
        return res
          .status(404)
          .json({ message: "Associated workspace not found." });
      }

      // Add user to the team if not already a member
      const isAlreadyMember = team.members.some((m) => m.userId === userId);
      if (!isAlreadyMember) {
        team.members.push({
          userId: userId,
          email: user.email,
          name: user.name,
          role: "member",
          isActive: true,
        });
        await team.save();
      }

      // Update invitation status
      invitation.status = "accepted";
      await invitation.save();

      res.status(200).json({
        message: "Workspace invitation accepted successfully!",
        inviteType: "workspace",
        teamId: team._id,
      });
    } else {
      return res.status(400).json({ message: "Invalid invitation type." });
    }

    // Delete the invitation so it can't be used again (or keep it with status 'accepted')
    // For now, let's keep it with status 'accepted' for history
    // await Invitation.deleteOne({ _id: invitation._id });
  } catch (error) {
    console.error("Error accepting invitation:", error);
    res
      .status(500)
      .json({ message: "Server error while accepting invitation." });
  }
});

// POST /api/invitations/send-connection-request - Send a connection request
router.post("/send-connection-request", protect, async (req, res) => {
  try {
    const { recipientEmail } = req.body;
    const senderId = req.user.id; // Authenticated user sending the request

    if (!recipientEmail) {
      return res.status(400).json({ message: "Recipient email is required." });
    }

    const senderUser = await User.findById(senderId);
    if (!senderUser) {
      return res.status(404).json({ message: "Sender user not found." });
    }

    const recipientUser = await User.findOne({ email: recipientEmail });
    if (!recipientUser) {
      return res.status(404).json({ message: "Recipient user not found." });
    }

    if (senderUser._id.equals(recipientUser._id)) {
      return res
        .status(400)
        .json({ message: "Cannot send a connection request to yourself." });
    }

    // Check if a pending invitation already exists
    const existingInvitation = await Invitation.findOne({
      recipientEmail,
      sender: senderId,
      inviteType: "connection",
      status: "pending",
    });

    if (existingInvitation) {
      return res
        .status(400)
        .json({ message: "Connection request already sent." });
    }

    // Check if they are already connected
    const alreadyConnected = senderUser.connections.some(
      (conn) =>
        conn.user.equals(recipientUser._id) && conn.status === "accepted"
    );
    if (alreadyConnected) {
      return res
        .status(400)
        .json({ message: "Already connected with this user." });
    }

    const token = crypto.randomBytes(20).toString("hex");
    const expiresAt = Date.now() + 3600000; // 1 hour

    const invitation = new Invitation({
      recipientEmail,
      sender: senderId,
      inviteType: "connection",
      token,
      expiresAt,
    });

    await invitation.save();

    const inviteLink = `${process.env.CLIENT_URL}/accept-invite?token=${token}`;
    await sendCollaborationEmail(
      recipientEmail,
      `${senderUser.name} wants to connect with you!`,
      `You have received a connection request from ${senderUser.name}. Click the link below to accept:`,
      inviteLink
    );

    res.status(200).json({ message: "Connection request sent successfully." });
  } catch (error) {
    console.error("Error sending connection request:", error);
    res
      .status(500)
      .json({ message: "Server error while sending connection request." });
  }
});

// POST /api/invitations/send-workspace-invite - Send a workspace invitation
router.post("/send-workspace-invite", protect, async (req, res) => {
  try {
    const { recipientEmail, teamId } = req.body;
    const senderId = req.user.id; // Authenticated user sending the invite

    if (!recipientEmail || !teamId) {
      return res
        .status(400)
        .json({ message: "Recipient email and team ID are required." });
    }

    const senderUser = await User.findById(senderId);
    if (!senderUser) {
      return res.status(404).json({ message: "Sender user not found." });
    }

    const team = await Team.findById(teamId);
    if (!team) {
      return res.status(404).json({ message: "Workspace not found." });
    }

    // Check if sender is a member of the team (and has permission to invite)
    const isSenderMember = team.members.some(
      (member) => member.userId === senderId
    );
    if (!isSenderMember) {
      return res
        .status(403)
        .json({ message: "You are not a member of this workspace." });
    }

    const recipientUser = await User.findOne({ email: recipientEmail });
    if (!recipientUser) {
      // If user doesn't exist, they can still be invited, and will register via the link
      // Or we can choose to only allow inviting existing users. For now, allow non-existing.
      console.log(
        `User with email ${recipientEmail} not found. Invitation will be sent.`
      );
    } else {
      // Check if recipient is already a member of the team
      const isAlreadyMember = team.members.some(
        (member) => member.userId === recipientUser._id.toString()
      );
      if (isAlreadyMember) {
        return res
          .status(400)
          .json({ message: "User is already a member of this workspace." });
      }
    }

    // Check for existing pending invitation for this team and recipient
    const existingInvitation = await Invitation.findOne({
      recipientEmail,
      team: teamId,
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
      team: teamId,
      inviteType: "workspace",
      token,
      expiresAt,
    });

    await invitation.save();

    const inviteLink = `${process.env.CLIENT_URL}/accept-invite?token=${token}`;
    await sendCollaborationEmail(
      recipientEmail,
      `${senderUser.name} invited you to join ${team.name}!`,
      `You have been invited to join the workspace "<b>${team.name}</b>" by ${senderUser.name}. Click the link below to accept:`,
      inviteLink
    );

    res
      .status(200)
      .json({ message: "Workspace invitation sent successfully." });
  } catch (error) {
    console.error("Error sending workspace invitation:", error);
    res
      .status(500)
      .json({ message: "Server error while sending workspace invitation." });
  }
});

// GET /api/invitations/pending - Get pending invitations for the logged-in user
router.get("/pending", protect, async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    const pendingInvitations = await Invitation.find({
      recipientEmail: user.email,
      status: "pending",
      expiresAt: { $gt: new Date() },
    })
      .populate("sender", "name email avatarUrl")
      .populate("team", "name description"); // Populate team details for workspace invites

    res.status(200).json(pendingInvitations);
  } catch (error) {
    console.error("Error fetching pending invitations:", error);
    res
      .status(500)
      .json({ message: "Server error while fetching pending invitations." });
  }
});

// POST /api/invitations/decline - Decline an invitation
router.post("/decline", protect, async (req, res) => {
  try {
    const { invitationId } = req.body;
    const userId = req.user.id;

    if (!invitationId) {
      return res.status(400).json({ message: "Invitation ID is required." });
    }

    const invitation = await Invitation.findById(invitationId);

    if (!invitation) {
      return res.status(404).json({ message: "Invitation not found." });
    }

    const user = await User.findById(userId);
    if (!user || user.email !== invitation.recipientEmail) {
      return res
        .status(403)
        .json({ message: "Unauthorized to decline this invitation." });
    }

    invitation.status = "declined";
    await invitation.save();

    res.status(200).json({ message: "Invitation declined successfully." });
  } catch (error) {
    console.error("Error declining invitation:", error);
    res
      .status(500)
      .json({ message: "Server error while declining invitation." });
  }
});

export default router;
