import mongoose from "mongoose";

const MessageSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false, // Make recipient optional for team messages
    },
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      required: false, // Optional, for team-based messages
    },
    content: {
      type: String,
      required: true,
      trim: true,
    },
    messageType: {
      type: String,
      enum: ["direct", "team"],
      required: true,
      default: "direct",
    },
    readBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Add indexes for efficient querying
MessageSchema.index({ sender: 1, recipient: 1, messageType: 1 }); // For direct messages
MessageSchema.index({ team: 1, messageType: 1 }); // For team messages
MessageSchema.index({ recipient: 1, sender: 1, messageType: 1 }); // For reverse lookup of direct messages

const Message = mongoose.model("Message", MessageSchema);

export default Message;
