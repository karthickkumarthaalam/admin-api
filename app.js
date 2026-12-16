require("dotenv").config({
  path: require("path").join(__dirname, ".env"),
});

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const path = require("path");
const apiRoutes = require("./routes");

// Start scheduled jobs
require("./jobs/deleteOldBudgets");
require("./jobs/deleteOldExpenses");

const startPackageExpiryChecker = require("./jobs/packageStatusCron");
startPackageExpiryChecker();

const startFlashNewsExpiryCron = require("./jobs/flashNewsExpiryCron");
startFlashNewsExpiryCron();

const startDonationSubscriptionReminderCron = require("./jobs/donationSubscriptionReminderCron");
startDonationSubscriptionReminderCron();

const app = express();
const server = http.createServer(app);

// Disable caching for all API responses
app.use("/api", (req, res, next) => {
  res.set({
    "Cache-Control":
      "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
    Pragma: "no-cache",
    Expires: "0",
    "Surrogate-Control": "no-store",
  });

  next();
});

// Express CORS
app.use(
  cors({
    origin: (origin, callback) => {
      callback(null, origin);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

// Donation webhook
app.use("/api/donations/webhook", require("./routes/donationWebhookRoutes"));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use("/api/uploads", express.static(path.join(__dirname, "uploads")));

// API routes
app.use("/api", apiRoutes);

// Socket.IO server without Redis
const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      callback(null, origin);
    },
    credentials: true,
    methods: ["GET", "POST", "PATCH"],
  },
});

app.set("io", io);

// Initialize socket events directly
const initAllSockets = require("./sockets");
initAllSockets(io);

console.log("Socket.IO initialized successfully.");

const PORT = process.env.PORT || 3001;

server.listen(PORT, () => {
  console.log(`Server with Socket.IO running on port ${PORT}`);
});
