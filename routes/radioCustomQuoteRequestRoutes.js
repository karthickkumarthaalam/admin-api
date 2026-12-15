const express = require("express");
const radioCustomQuoteRequestController = require("../controllers/radioCustomQuoteRequestController");
const {
  authenticateToken,
  verifyToken,
} = require("../middlewares/authMiddleware");

const router = express.Router();

const requireRadioPackagePermission = (accessType) => (req, res, next) => {
  const hasPermission =
    req.user?.role === "admin" ||
    (Array.isArray(req.user?.permissions) &&
      req.user.permissions.some(
        (permission) =>
          permission.module_name === "Radio Packages" &&
          permission.access_type?.includes(accessType),
      ));

  if (!hasPermission) {
    return res.status(403).json({ message: "You do not have permission." });
  }

  return next();
};

router.post(
  "/",
  verifyToken,
  radioCustomQuoteRequestController.createRadioCustomQuoteRequest,
);

router.use(authenticateToken);

router.get(
  "/",
  requireRadioPackagePermission("read"),
  radioCustomQuoteRequestController.getRadioCustomQuoteRequests,
);
router.patch(
  "/:id/status",
  requireRadioPackagePermission("update"),
  radioCustomQuoteRequestController.markRadioCustomQuoteRequestContacted,
);

module.exports = router;
