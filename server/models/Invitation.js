import mongoose from "mongoose";

const invitationSchema = new mongoose.Schema({
  recipientEmail: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
  },
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  team: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Team",
    required: false, // Make optional for now, can be required based on inviteType
  },
  inviteType: {
    type: String,
    enum: ["connection", "workspace"],
    required: true,
  },
  status: {
    type: String,
    enum: ["pending", "accepted", "declined"],
    default: "pending",
  },
  token: {
    type: String,
    required: true,
    unique: true,
  },
  expiresAt: {
    type: Date,
    required: true,
    expires: 3600, // Automatically remove expired invitations after 1 hour
  },
});

export default mongoose.model("Invitation", invitationSchema);
