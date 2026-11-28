import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import tasksData from "../routes/tasksData.js";
import usersData from "../routes/usersData.js";
import authRoutes from "../routes/authRoutes.js";
import { connectDB, ensureDB, pingDBStatus } from "../config/db.js";

dotenv.config();

const app = express();

app.use(express.json());

app.use(cors({
  origin: [
    "http://localhost:3000",
    "https://TeamChain.netlify.app",
    "https://TeamChain.vercel.app",
    "https://team-chain-v2.vercel.app"
  ],
  methods: ["GET", "POST", "PUT", "DELETE"],
  credentials: true
}));

// Health check endpoint - verifies the real MongoDB connection
app.get("/", async (_req, res) => {
  await connectDB();
  const status = await pingDBStatus();

  res.status(status.ok ? 200 : 503).json({
    message: "TeamChain API is running!",
    databaseStatus: status.ok ? "active" : "inactive",
    database: status,
    timestamp: new Date().toISOString()
  });
});

// Ensure MongoDB is connected before touching any data route
app.use("/api/auth", authRoutes);
app.use("/api/tasks", ensureDB, tasksData);
app.use("/api/users", ensureDB, usersData);

// Central error handler so failed DB connections return JSON instead of an HTML stack trace
app.use((err, _req, res, _next) => {
  console.error("[api] Unhandled error:", err.message);
  res.status(500).json({ error: "Internal server error" });
});

// Export app for Vercel serverless functions
export default app;

// Local development server (only runs outside Vercel environment)
if (process.env.NODE_ENV !== "production") {
  connectDB()
    .then(() => {
      app.listen(5000, "0.0.0.0", () => {
        console.log(`Server is running on http://localhost:5000`);
      });
    })
    .catch(err => {
      console.error("Failed to start server:", err.message);
      process.exit(1);
    });
}
