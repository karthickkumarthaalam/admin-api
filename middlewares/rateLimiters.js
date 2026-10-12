const { rateLimit } = require("express-rate-limit");

const createLimiter = (windowMs, limit, message = "Too many requests. Please try again later.") =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => res.status(429).json({ message }),
  });

module.exports = {
  adminLogin: createLimiter(15 * 60 * 1000, 8, "Too many login attempts. Try again in 15 minutes."),
  adminRecovery: createLimiter(15 * 60 * 1000, 4, "Too many password recovery attempts. Try again in 15 minutes."),
  adminSignup: createLimiter(60 * 60 * 1000, 3, "Too many signup attempts. Try again in one hour."),
  memberAuth: createLimiter(15 * 60 * 1000, 8, "Too many account attempts. Try again in 15 minutes."),
  paymentInitiation: createLimiter(60 * 1000, 5),
  transactionRefund: createLimiter(60 * 1000, 5),
  refundRequest: createLimiter(10 * 60 * 1000, 3),
  donationCreate: createLimiter(60 * 1000, 5),
  donationMutation: createLimiter(60 * 1000, 5),
  enquirySubmission: createLimiter(10 * 60 * 1000, 5),
  careerApplication: createLimiter(60 * 60 * 1000, 3),
  vaultAccess: createLimiter(15 * 60 * 1000, 5),
  sponsorshipAction: createLimiter(60 * 1000, 5),
  podcastComment: createLimiter(10 * 60 * 1000, 5),
  podcastReaction: createLimiter(60 * 1000, 20),
  pollVote: createLimiter(60 * 1000, 10),
  pollFeedback: createLimiter(10 * 60 * 1000, 5),
  visitorTracking: createLimiter(60 * 1000, 30),
};
