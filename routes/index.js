const express = require("express");
const router = express.Router();

// Auth & Core
router.use("/auth", require("./userRoutes"));
router.use("/dashboard", require("./dashboardRoutes"));
router.use("/coupons", require("./couponRoutes"));
router.use("/currency", require("./currencyRoutes"));
router.use("/package", require("./packageRoutes"));
router.use("/members", require("./membersRoutes"));
router.use("/payments", require("./paymentRoutes"));
router.use("/memberships", require("./membershipRoutes"));

router.use("/banners", require("./bannerRoutes"));
router.use("/audit-log", require("./auditLogsRoutes"));

// Podcasts
router.use("/podcasts", require("./podcastRoutes"));
router.use("/podcast-category", require("./podcastCategoryRoutes"));
router.use("/creator", require("./podcastCreatorRoutes"));
router.use("/podcast-analytics", require("./podcastAnalyticsRoutes"));

// Popup / Share
router.use("/popup-banner", require("./popupBannerRoutes"));
router.use("/share", require("./shareRoutes"));

// Agreements & Passwords
router.use("/agreements", require("./agreementRoutes"));
router.use("/passwords", require("./passwordManagerRoutes"));

// Radio
router.use("/radio-station", require("./radioStationRoutes"));
router.use("/program-category", require("./programCategoryRoutes"));
router.use("/departments", require("./departmentRoutes"));
router.use("/system-user", require("./systemUserRoutes"));
router.use("/radio-program", require("./radioProgramRoutes"));
router.use("/special-shows", require("./specialShowsRoutes"));
router.use("/program-question", require("./programQuestionRoutes"));
router.use("/flash-news", require("./flashNewsRoutes"));

// Modules & Permissions
router.use("/modules", require("./moduleRoutes"));
router.use("/user-permissions", require("./userPermissionsRoutes"));

// Expenses
router.use("/expense", require("./expenseRoutes"));
router.use("/paid-through", require("./paidThroughRoutes"));
router.use("/payment-mode", require("./paymentModeRoutes"));
router.use("/merchant", require("./merchantRoutes"));
router.use("/category", require("./categoryRoutes"));

// Budgets
router.use("/budget-category", require("./budgetCategoryRoutes"));
router.use("/budget", require("./budgetRoutes"));
router.use("/budget-tax", require("./budgetTaxesRoutes"));
router.use("/budget-merchant", require("./budgetMerchantRoutes"));
router.use("/budget-units", require("./budgetUnitsRoutes"));

// Enquiry / Career / Ads
router.use("/enquiry", require("./enquiryRoutes"));
router.use("/careers", require("./careerRoutes"));
router.use("/advertisement", require("./advertisementRoutes"));

// Audit Bills
router.use("/financial-year", require("./financialYearRoutes"));
router.use("/expense-bills", require("./expenseBillRoutes"));
router.use("/agreement-category", require("./agreementCategoryRoutes"));

// Payslip
router.use("/payslip-category", require("./payslipComponentRoutes"));
router.use("/payslip", require("./payslipRoutes"));

// Festival
router.use("/festival-gif", require("./festivalGifRoutes"));

// Visitors
router.use("/visit", require("./visitorsRoutes"));
router.use("/previous-employment", require("./previousEmploymentRoutes"));

// Employees
router.use("/employee-documents", require("./employeeDocumentsRoutes"));
router.use("/experience-letter", require("./experienceLetterRoutes"));

// News
router.use("/news-category", require("./newsCategoryRoutes"));
router.use("/news", require("./newsRoutes"));
router.use("/news-media", require("./newsMediaRoutes"));
router.use("/news-reactions", require("./newsReactionRoutes"));
router.use("/news-comments", require("./newsCommentsRoutes"));
router.use("/breaking-news", require("./breakingNewsRoutes"));
router.use("/news-advertisement", require("./newsAdvertisementRoutes"));
router.use("/news-poll", require("./pollRoutes"));

// Events
router.use("/event", require("./eventRoutes"));
router.use("/event-banner", require("./eventBannerRoutes"));
router.use("/event-amenity", require("./eventAmenityRoutes"));
router.use("/event-crew", require("./eventCrewMemberRoutes"));
router.use("/event-enquiries", require("./eventEnquiryRoutes"));
router.use("/event-contact-details", require("./eventContactDetailsRoutes"));
router.use("/event-faqs", require("./eventFaqRoutes"));

// Notifications
router.use("/notifications", require("./notificationRoutes"));

// RJ
router.use("/rj-details", require("./rjDetailsRoutes"));

// Blogs
router.use("/blogs-category", require("./blogsCategoryRoutes"));
router.use("/blogs", require("./blogsRoutes"));

//SummerFestivalRefund
router.use("/summer-festival", require("./summerFestivalRefundRoutes"));

//crewManagement
router.use("/crew-management", require("./crewManagementRoutes"));
router.use("/crew-member", require("./crewMemberRoutes"));
router.use("/crew-flights", require("./crewFlightRoutes"));
router.use("/crew-visa", require("./crewVisaRoutes"));
router.use("/crew-rooms", require("./crewRoomsRoutes"));
router.use("/crew-document", require("./crewDocumentRoutes"));
router.use("/crew-merchant", require("./crewMerchantRoutes"));
router.use("/crew-permissions", require("./crewModuleRoutes"));
router.use("/crew-management-document", require("./crewMDocumentRoutes"));

router.use("/home-page", require("./homePageRoutes"));

//donations
router.use("/donations", require("./donationRoutes"));
router.use("/donation-values", require("./donationValueRoutes"));

//sponsors
router.use("/sponsor-packages", require("./sponsorPackageRoutes"));
router.use("/sponsors", require("./sponsorRoutes"));
router.use("/sponsorships", require("./sponsorshipRoutes"));

//radioPackages
router.use("/radio-packages", require("./radioPackageRoutes"));
router.use("/radio-subscribers", require("./radioSubscriberRoutes"));
router.use(
  "/radio-custom-quote-requests",
  require("./radioCustomQuoteRequestRoutes"),
);
router.use(
  "/radio-package-subscriptions",
  require("./radioPackageSubscriptionRoutes"),
);
router.use("/radio-rate-card", require("./radioRateCardRoutes"));

// Shared taxes
router.use("/taxes", require("./taxRoutes"));

module.exports = router;
