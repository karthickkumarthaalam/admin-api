const { Sequelize } = require("sequelize");
const config = require("../config/db");

const env = process.env.NODE_ENV || "development";
const dbConfig = config[env];

const sequelize = new Sequelize(
  dbConfig.database,
  dbConfig.username,
  dbConfig.password,
  {
    host: dbConfig.host,
    dialect: dbConfig.dialect,
    logging: false,
  },
);

sequelize
  .authenticate()
  .then(() => console.log("Database connected"))
  .catch((err) => console.log("Error: " + err));

const db = {};
db.Sequelize = Sequelize;
db.sequelize = sequelize;

db.User = require("./user")(sequelize, Sequelize);
db.Coupon = require("./coupon")(sequelize, Sequelize);
db.Currency = require("./currency")(sequelize, Sequelize);
db.Package = require("./package")(sequelize, Sequelize);
db.CouponPackage = require("./couponPackage")(sequelize, Sequelize);
db.Members = require("./members")(sequelize, Sequelize);
db.Banner = require("./banner")(sequelize, Sequelize);
db.Podcast = require("./podcast")(sequelize, Sequelize);
db.PodcastComment = require("./podcastComment")(sequelize, Sequelize);
db.PodcastReaction = require("./podcastReaction")(sequelize, Sequelize);
db.PopupBanner = require("./popupBanner")(sequelize, Sequelize);
db.SystemUsers = require("./systemUser")(sequelize, Sequelize);
db.Agreement = require("./agreement")(sequelize, Sequelize);
db.PasswordManager = require("./passwordManager")(sequelize, Sequelize);
db.PasswordManagerAccess = require("./passwordManagerAccess")(
  sequelize,
  Sequelize,
);
db.RadioStation = require("./radioStation")(sequelize, Sequelize);
db.ProgramCategory = require("./programCategory")(sequelize, Sequelize);
db.Department = require("./department")(sequelize, Sequelize);
db.RadioProgram = require("./radioProgram")(sequelize, Sequelize);
db.SpecialShows = require("./specialShows")(sequelize, Sequelize);
db.FlashNews = require("./flashNews")(sequelize, Sequelize);
db.FlashNewsItem = require("./flashNewsItem")(sequelize, Sequelize);
db.ProgramCategoryFlashNews = require("./radioProgramFlashNews")(
  sequelize,
  Sequelize,
);
db.Module = require("./module")(sequelize, Sequelize);
db.UserPermission = require("./userPermission")(sequelize, Sequelize);
db.Expenses = require("./expense")(sequelize, Sequelize);
db.ExpenseCategory = require("./expenseCategory")(sequelize, Sequelize);
db.PaidThrough = require("./paidThrough")(sequelize, Sequelize);
db.PaymentMode = require("./paymentMode")(sequelize, Sequelize);
db.Merchant = require("./merchant")(sequelize, Sequelize);
db.Category = require("./category")(sequelize, Sequelize);
db.BudgetCategory = require("./budgetCategory")(sequelize, Sequelize);
db.Budget = require("./budget")(sequelize, Sequelize);
db.BudgetItem = require("./budgetItem")(sequelize, Sequelize);
db.BudgetTaxes = require("./budgetTaxes")(sequelize, Sequelize);
db.BudgetTaxApplication = require("./budgetTaxApplication")(
  sequelize,
  Sequelize,
);
db.BudgetMerchant = require("./budgetMerchant")(sequelize, Sequelize);
db.BudgetUnits = require("./budgetUnits")(sequelize, Sequelize);
db.Enquiry = require("./enquiry")(sequelize, Sequelize);
db.Careers = require("./careers")(sequelize, Sequelize);
db.Advertisement = require("./advertisement")(sequelize, Sequelize);
db.FinancialYear = require("./financialYear")(sequelize, Sequelize);
db.ExpenseBill = require("./expenseBills")(sequelize, Sequelize);
db.ExpenseBillItem = require("./expenseBillItem")(sequelize, Sequelize);
db.AgreementCategory = require("./agreementCategory")(sequelize, Sequelize);
db.PayslipComponent = require("./payslipComponent")(sequelize, Sequelize);
db.Payslip = require("./payslip")(sequelize, Sequelize);
db.PayslipItem = require("./payslipItem")(sequelize, Sequelize);
db.FestivalGif = require("./festivalGif")(sequelize, Sequelize);
db.Visitors = require("./visitors")(sequelize, Sequelize);
db.EmployeeDocuments = require("./employeeDocument")(sequelize, Sequelize);
db.PreviousEmployment = require("./previousEmployment")(sequelize, Sequelize);
db.Experience = require("./experience")(sequelize, Sequelize);

// News tables
db.News = require("./news")(sequelize, Sequelize);
db.NewsCategory = require("./newsCategory")(sequelize, Sequelize);
db.NewsMedia = require("./newsMedia")(sequelize, Sequelize);
db.NewsReaction = require("./newsReaction")(sequelize, Sequelize);
db.NewsComments = require("./newsComment")(sequelize, Sequelize);
db.BreakingNews = require("./breakingNews")(sequelize, Sequelize);
db.NewsAdvertisement = require("./newsAdvertisement")(sequelize, Sequelize);
db.Poll = require("./poll")(sequelize, Sequelize);
db.PollOption = require("./pollOption")(sequelize, Sequelize);
db.PollVote = require("./pollVote")(sequelize, Sequelize);

//Event tables
db.Event = require("./event")(sequelize, Sequelize);
db.EventBanner = require("./eventBanner")(sequelize, Sequelize);
db.EventCrewMember = require("./eventCrewMembers")(sequelize, Sequelize);
db.EventAmenity = require("./eventAmenity")(sequelize, Sequelize);
db.EventEnquiry = require("./eventEnquiry")(sequelize, Sequelize);
db.EventContactDetails = require("./eventContactdetails")(sequelize, Sequelize);
db.EventFaq = require("./eventFaq")(sequelize, Sequelize);

//Blogs tables
db.Blogs = require("./blogs")(sequelize, Sequelize);
db.BlogsCategory = require("./blogsCategory")(sequelize, Sequelize);

//Podcast creator
db.PodcastCategory = require("./podcastCategory")(sequelize, Sequelize);
db.PodcastCreator = require("./podcastCreator")(sequelize, Sequelize);
db.PodcastAnalytics = require("./podcastAnalytics")(sequelize, Sequelize);
db.PodcastView = require("./podcastViews")(sequelize, Sequelize);
db.PodcastShare = require("./podcastShare")(sequelize, Sequelize);

//Notification
db.Notification = require("./notification")(sequelize, Sequelize);

db.AuditLogs = require("./auditLogs")(sequelize, Sequelize);

//Program Quiz
db.RadioProgramQuestion = require("./radioProgramQuestion")(
  sequelize,
  Sequelize,
);
db.ProgramQuestion = require("./programQuestion")(sequelize, Sequelize);
db.ProgramQuestionOption = require("./programQuestionOption")(
  sequelize,
  Sequelize,
);
db.ProgramQuestionVote = require("./programQuestionVote")(sequelize, Sequelize);
db.ProgramQuestionFeedback = require("./programQuestionFeedback")(
  sequelize,
  Sequelize,
);

db.SummerFestivalRefund = require("./summerFestivalRefund")(
  sequelize,
  Sequelize,
);
db.Attendee = require("./attendees")(sequelize, Sequelize);

//Crew Management
db.CrewManagement = require("./crewmanagment")(sequelize, Sequelize);
db.CrewManagementList = require("./crewManagementList")(sequelize, Sequelize);
db.CrewManagementDocument = require("./crewManagementDocument")(
  sequelize,
  Sequelize,
);
db.CrewRooms = require("./crewRooms")(sequelize, Sequelize);
db.CrewFlights = require("./crewFilghts")(sequelize, Sequelize);
db.CrewMerchant = require("./crewMerchant")(sequelize, Sequelize);
db.CrewDocument = require("./crewDocument")(sequelize, Sequelize);
db.CrewModulePermission = require("./crewModulePermission")(
  sequelize,
  Sequelize,
);
db.CrewVisa = require("./crewVisa")(sequelize, Sequelize);

//Donation
db.DonationValue = require("./donationValue")(sequelize, Sequelize);
db.Donation = require("./donation")(sequelize, Sequelize);
db.DonationCheckoutAttempt = require("./donationCheckoutAttempt")(
  sequelize,
  Sequelize,
);
db.DonationPayment = require("./donationPayment")(sequelize, Sequelize);
db.DonationSubscriptionReminder = require("./donationSubscriptionReminder")(
  sequelize,
  Sequelize,
);

//Sponsors
db.Sponsor = require("./sponsor")(sequelize, Sequelize);
db.SponsorPackage = require("./sponsorPackage")(sequelize, Sequelize);
db.Tax = require("./tax")(sequelize, Sequelize);
db.SponsorPackageTax = require("./sponsorPackageTax")(sequelize, Sequelize);
db.Sponsorship = require("./sponsorship")(sequelize, Sequelize);
db.SponsorshipPayment = require("./sponsorshipPayment")(sequelize, Sequelize);
db.Membership = require("./membership")(sequelize, Sequelize);
db.MembershipPayment = require("./membershipPayment")(sequelize, Sequelize);

db.RadioPackage = require("./radioPackage")(sequelize, Sequelize);
db.RadioPackageDuration = require("./radioPackageDuration")(
  sequelize,
  Sequelize,
);
db.RadioSubscriber = require("./radioSubscriber")(sequelize, Sequelize);
db.RadioPackageSubscription = require("./radioPackageSubscription")(
  sequelize,
  Sequelize,
);
db.RadioPackageSubscriptionPayment =
  require("./radioPackageSubscriptionPayment")(sequelize, Sequelize);
db.RadioPackageTax = require("./radioPackageTax")(sequelize, Sequelize);
db.PackageTax = require("./packageTax")(sequelize, Sequelize);
db.RadioRateCard = require("./radioRateCard")(sequelize, Sequelize);
db.RadioRateCardSlot = require("./radioRateCardSlots")(sequelize, Sequelize);
db.RadioCustomQuoteRequest = require("./radioCustomQuoteRequest")(
  sequelize,
  Sequelize,
);

Object.keys(db).forEach((modelName) => {
  if (db[modelName].associate) {
    db[modelName].associate(db);
  }
});

module.exports = db;
