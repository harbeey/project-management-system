import mongoose from "mongoose";

// Define schema options once to be reused
const schemaOptions = {
  transform: (doc, ret, options) => {
    // Only delete the _id from the top-level document, not from subdocuments.
    if (options.isTopLevel) {
      delete ret._id;
    }
    delete ret.__v;
  },
};

const taskSchema = new mongoose.Schema({
  text: { type: String, required: true },
  description: { type: String, default: "" },
  completed: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  priority: {
    type: String,
    enum: ["high", "medium", "low"],
    default: "medium",
  },
  assignedTo: [String],
  dueDate: String,
  lastUpdatedAt: { type: Date, default: Date.now },
  // Define sub-schemas if they become more complex
  subTasks: [{ text: String, completed: Boolean }],
  comments: [{ authorId: String, text: String, createdAt: Date }],
  attachments: [{ name: String, url: String, type: String, size: Number }],
});

// Apply the virtual 'id' field to the task sub-schema
taskSchema.set("toObject", {
  ...schemaOptions,
});
taskSchema.virtual("id").get(function () {
  return this._id.toHexString();
});

const listSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    color: {
      type: String,
      default: "#3b82f6",
      validate: {
        validator: function (v) {
          return /^#[0-9A-F]{6}$/i.test(v);
        },
        message: "Color must be a valid hex color code",
      },
    },
    icon: {
      type: String,
      default: "FaClipboardList",
      maxlength: 100,
    },
    tasks: [taskSchema],
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    boardId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Board", // Assuming a 'Board' model exists
      required: true, // A list must belong to a board
    },
  },
  { timestamps: true }
);

listSchema.set("toObject", {
  ...schemaOptions,
  isTopLevel: true, // Add a custom option to identify the top-level transform
});
listSchema.virtual("id").get(function () {
  return this._id.toHexString();
});
listSchema.set("toJSON", { virtuals: true });
listSchema.set("toObject", { virtuals: true });

export default mongoose.model("List", listSchema);
