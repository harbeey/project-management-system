import mongoose from "mongoose";
import bcrypt from "bcryptjs";

// Helper function to generate a short unique ID
function generateShortUniqueId(prefix = "user") {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

const userSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      unique: true,
      default: () => generateShortUniqueId(),
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false, // Explicitly prevent password from being returned by default
    },
    // Virtual for password (not stored in DB, used for hashing)
    password: {
      type: String,
      set: function (password) {
        this._password = password;
        this.passwordHash = password; // Temporarily set passwordHash to trigger pre-save hook
        return password;
      },
      get: function () {
        return this._password;
      },
    },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },
    avatarUrl: {
      type: String,
      default: "",
    },
    resetPasswordToken: String,
    resetPasswordExpires: Date,
    connections: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        status: {
          type: String,
          enum: ["pending", "accepted", "declined"],
          default: "pending",
        },
        createdAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  { timestamps: true }
);

// Hash password before saving
userSchema.pre("save", async function (next) {
  if (this._password) {
    // Only hash if a new password was provided via the virtual
    const salt = await bcrypt.genSalt(10);
    this.passwordHash = await bcrypt.hash(this._password, salt);
    this._password = undefined; // Clear the temporary password
  }
  next();
});

// Method to compare password for login
userSchema.methods.comparePassword = async function (enteredPassword) {
  console.log("Hash used for comparison:", this.passwordHash);
  return await bcrypt.compare(enteredPassword, this.passwordHash);
};

export default mongoose.model("User", userSchema);
