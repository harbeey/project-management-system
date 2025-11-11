import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import http from "http";
import { Server as SocketIOServer } from "socket.io";
import path from "path";
import { fileURLToPath } from "url";
import { authMiddleware } from "./middleware/auth.js";

dotenv.config();

const app = express();
const httpServer = http.createServer(app);
const io = new SocketIOServer(httpServer, { cors: { origin: "*" } });

// CORS middleware
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, DELETE, PATCH, OPTIONS"
  );
  res.header(
    "Access-Control-Allow-Headers",
    "Origin, X-Requested-With, Content-Type, Accept, Authorization"
  );

  if (req.method === "OPTIONS") {
    res.sendStatus(200);
  } else {
    next();
  }
});

app.use(express.json());

// Global request logger
app.use((req, res, next) => {
  console.log(`Incoming Request: ${req.method} ${req.originalUrl}`);
  next();
});

// Serve static files from the 'public' directory
const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.use(express.static(path.join(__dirname, "..", "public")));

const MONGO_URI =
  process.env.MONGO_URI ||
  "mongodb+srv://stellahime821_db_user:EJVg3jfXFzmY7J1G@pms.02mwxnz.mongodb.net/ayasynch?retryWrites=true&w=majority";
const PORT = process.env.PORT || 3002;

async function start() {
  try {
    try {
      const authRouter = (await import("./routes/auth.js")).default;
      app.use("/api/auth", authRouter);

      // The users router is now split. The non-auth-protected part is for password reset.
      const invitationsRouter = (await import("./routes/invitations.js"))
        .default;
      app.use("/api/invitations", authMiddleware, invitationsRouter);

      // Enable admin routes
      const adminRouter = (await import("./routes/admin.js")).default;
      app.use("/api/admin", authMiddleware, adminRouter);

      // Enable teams routes
      const teamsRouter = (await import("./routes/teams.js")).default;
      app.use("/api/teams", authMiddleware, teamsRouter);

      // Enable tasks routes
      const tasksRouter = (await import("./routes/tasks.js")).default;
      app.use("/api/tasks", authMiddleware, tasksRouter);

      // Enable lists routes
      const listsRouter = (await import("./routes/lists.js")).default;
      app.use("/api/lists", authMiddleware, listsRouter);

      // Enable boards routes
      const boardsRouter = (await import("./routes/boards.js")).default;
      app.use("/api/boards", authMiddleware, boardsRouter);

      // Enable users routes
      const usersRouter = (await import("./routes/users.js")).default;
      app.use("/api/users", authMiddleware, usersRouter);

      // Enable messages routes
      const messagesRouter = (await import("./routes/messages.js")).default;
      app.use("/api/messages", authMiddleware, messagesRouter);
    } catch (err) {
      console.error("Error loading routes:", err);
      throw err; // Re-throw to be caught by the main try-catch
    }

    app.set("io", io);

    app.get("/api/health", (_req, res) => {
      res.json({ ok: true, mongo: true });
    });

    io.on("connection", (socket) => {
      socket.on("register", (userId) => {
        socket.join(`user:${userId}`);
      });

      // Join team board room
      socket.on("joinTeamBoard", (teamId) => {
        socket.join(`teamBoard:${teamId}`);
      });

      // Listen for team creation and broadcast to all clients
      socket.on("team:created", (team) => {
        io.emit("team:created", team); // Broadcast to all clients
      });

      // (Optional) Listen for activity events
      socket.on("activity:new", (activity) => {
        io.emit("activity:new", activity);
      });
    });

    // Centralized Error Handling Middleware
    // This should be the LAST middleware added.
    app.use((err, req, res, next) => {
      console.error("--- UNHANDLED ERROR ---");
      console.error("Timestamp:", new Date().toISOString());
      console.error("Request Method:", req.method);
      console.error("Request URL:", req.originalUrl);
      console.error("Request Body:", req.body);
      console.error("Error Stack:", err.stack || err);
      console.error("--- END UNHANDLED ERROR ---");

      // Don't leak stack trace in production
      if (process.env.NODE_ENV === "production") {
        return res
          .status(500)
          .json({ message: "An internal server error occurred." });
      }

      res.status(500).json({ message: err.message, stack: err.stack });
    });

    // Start the server and then connect to MongoDB
    httpServer.listen(PORT, () =>
      console.log(`API server listening on http://localhost:${PORT}`)
    );

    console.log("Connecting to MongoDB...");
    // Mongoose will automatically buffer operations and retry connection.
    // This allows the server to start even if MongoDB isn't immediately available.
    mongoose
      .connect(MONGO_URI, {
        serverSelectionTimeoutMS: 30000, // Increase server selection timeout to 30 seconds
        socketTimeoutMS: 45000, // Increase socket timeout to 45 seconds
      })
      .catch((err) => {
        console.error("Initial MongoDB connection error:", err);
        // The server is already running, Mongoose will try to reconnect.
      });

    mongoose.connection.on("connected", () => {
      console.log("Connected to MongoDB Atlas");
    });
    mongoose.connection.on("error", (err) => {
      console.error("MongoDB connection error after initial connection:", err);
    });
  } catch (err) {
    console.error("Failed to start server", err);
    process.exit(1);
  }
}

start();
