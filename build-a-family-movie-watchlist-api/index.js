try {
  process.loadEnvFile();
} catch (err) {
  console.error("Env load note:", err.message);
}

import express from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { authenticate } from "./middleware/authenticate.js";
import { authorizeModification } from "./middleware/authorize.js";
import {
  findByUsername,
  findById,
  getWatchlist,
  addMovie,
  updateMovie,
  deleteMovie,
} from "./utils/db.js";

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key";

app.use(express.json());

function parseId(rawId) {
  const num = Number(rawId);
  return Number.isNaN(num) ? rawId : num;
}

// Login
app.post("/api/auth/login", async (req, res) => {
  try {
    const { username, password } = req.body || {};

    if (!username || !password) {
      return res.status(400).json({ error: "Username and password are required." });
    }

    const user = findByUsername(username);
    if (!user || !user.passwordHash) {
      return res.status(401).json({ error: "Invalid credentials." });
    }

    const isValidPassword =
      typeof user.passwordHash === "string" && user.passwordHash.startsWith("$2")
        ? await bcrypt.compare(password, user.passwordHash)
        : user.passwordHash === password;

    if (!isValidPassword) {
      return res.status(401).json({ error: "Invalid credentials." });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: "2h" }
    );

    return res.status(200).json({ token });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ error: "Internal server error." });
  }
});

// Get watchlist by userId (any authenticated user)
app.get("/api/watchlist/:userId", authenticate, (req, res) => {
  const userId = parseId(req.params.userId);
  const watchlist = getWatchlist(userId);

  if (!watchlist) {
    return res.status(404).json({ error: "Watchlist not found." });
  }

  return res.status(200).json(watchlist);
});

// Add movie to watchlist
app.post(
  "/api/watchlist/:userId/movies",
  authenticate,
  authorizeModification,
  (req, res) => {
    const userId = parseId(req.params.userId);
    if (!findById(userId)) {
      return res.status(404).json({ error: "User not found." });
    }

    const movie = addMovie(userId, req.body);
    return res.status(201).json(movie);
  }
);

// Update movie in watchlist
app.put(
  "/api/watchlist/:userId/movies/:movieId",
  authenticate,
  authorizeModification,
  (req, res) => {
    const userId = parseId(req.params.userId);
    const movieId = parseId(req.params.movieId);

    const updated = updateMovie(userId, movieId, req.body);
    if (!updated) {
      return res.status(404).json({ error: "Movie or user not found." });
    }

    return res.status(200).json(updated);
  }
);

// Delete movie from watchlist
app.delete(
  "/api/watchlist/:userId/movies/:movieId",
  authenticate,
  authorizeModification,
  (req, res) => {
    const userId = parseId(req.params.userId);
    const movieId = parseId(req.params.movieId);

    const deleted = deleteMovie(userId, movieId);
    if (!deleted) {
      return res.status(404).json({ error: "Movie or user not found." });
    }

    return res.status(200).json({ message: "Movie deleted." });
  }
);

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});

export default app;