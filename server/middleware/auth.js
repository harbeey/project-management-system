import jwt from "jsonwebtoken";
import User from "../models/User.js";

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me";

// This is a placeholder for authentication middleware.
// In a real application, you would verify the JWT from the Authorization header.
export const authMiddleware = async (req, res, next) => {
  console.log("authMiddleware called");
  const token = req.headers.authorization?.split(" ")[1];

  if (!token || token === "null") {
    return res.status(401).json({ error: "Authentication token required." });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    console.log("Decoded token:", decoded);
    const userId = decoded.sub || decoded.id;
    const user = await User.findOne({ id: userId }); // Changed to find by custom 'id' field
    console.log("User from DB:", user);

    if (!user) {
      return res.status(401).json({ error: "User not found." });
    }

    // Attach a plain user object to the request, not the full Mongoose document. This prevents issues with the complex Mongoose object being passed through middleware.
    req.user = {
      id: user._id, // Use the MongoDB _id for consistency with Mongoose queries
      email: user.email,
      name: user.name,
      role: user.role,
      // Also include the custom string 'id' if needed for other parts of the application, but ensure 'id' for Mongoose queries is the ObjectId
      customId: user.id,
    };

    console.log("Auth middleware - user ID set:", req.user.id);

    next();
  } catch (error) {
    console.error("Auth middleware error:", error);
    return res.status(401).json({ error: "Invalid or expired token." });
  }
};
