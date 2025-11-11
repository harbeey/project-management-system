import mongoose from "mongoose";
import User from "./models/User.js";

// Removed in-memory storage (users Map) and isMongoConnected function.
// The application will now solely rely on MongoDB.

export async function findUserByEmail(email, includePassword = false) {
  const query = User.findOne({ email });
  if (includePassword) {
    return query.select("+passwordHash").exec();
  }
  return query.exec();
}

export async function saveUser(user) {
  // Assuming 'user' is a Mongoose document
  return user.save();
}
