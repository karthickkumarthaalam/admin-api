const { Op } = require("sequelize");
const db = require("../models");
const pagination = require("../utils/pagination");
const { sendMembershipPaymentLinkEmail } = require("../utils/sendEmail");

const { Currency, Members, Membership, MembershipPayment, Package, Tax } = db;
const MEMBERSHIP_PAYMENT_URL = "https://thaalam.ch";

const toMinorUnits = (value) => {
  if (value === null || value === undefined || String(value).trim() === "") {
    return null;
  }
  const amount = Number(value);
  if (!Number.isFinite(amount)) return null;
  const minorUnits = Math.round(amount * 100);
  return Number.isSafeInteger(minorUnits) ? minorUnits : null;
};

const getMembershipTotal = (membership) =>
  toMinorUnits(membership.negotiated_amount ?? membership.amount);

const getPaymentStatus = (amountPaid, totalAmount) => {
  if (amountPaid >= totalAmount) return "paid";
  if (amountPaid === 0) return "unpaid";
  return "partial";
};

const isValidDate = (value) =>
  value === undefined ||
  value === null ||
  (typeof value === "string" && !Number.isNaN(new Date(value).getTime()));

const isValidPaymentDetails = (body) =>
  (body.payment_method != null && typeof body.payment_method !== "string") ||
  (body.reference != null && typeof body.reference !== "string") ||
  (body.payment_reference != null &&
    typeof body.payment_reference !== "string") ||
  !isValidDate(body.paid_at);

const membershipIncludes = () => [
  {
    model: Members,
    as: "member",
    attributes: ["id", "member_id", "name", "email", "phone"],
  },
  {
    model: Package,
    as: "package",
    include: [
      { model: Currency, as: "currency" },
      {
        model: Tax,
        as: "taxes",
      },
    ],
  },
  {
    model: MembershipPayment,
    as: "payments",
    separate: true,
    order: [["paid_at", "DESC"]],
  },
];

const ensureMemberHasNoMembership = async (member, transaction) => {
  const existingMembership = await Membership.findOne({
    where: { member_id: member.member_id },
    transaction,
  });
  if (existingMembership) {
    const error = new Error("Member already has a membership");
    error.status = 409;
    throw error;
  }
};

const createMembership = async ({
  member,
  packageId,
  duration,
  startDateValue,
  endDateValue,
  amountPaid,
  paymentDetails,
  status,
  transaction,
}) => {
  const packageIdNumber = Number(packageId);
  if (
    !Number.isSafeInteger(packageIdNumber) ||
    packageIdNumber <= 0 ||
    !["month", "year"].includes(duration)
  ) {
    const error = new Error("A valid package and duration are required");
    error.status = 400;
    throw error;
  }

  const packageItem = await Package.findOne({
    where: { id: packageIdNumber, status: "active" },
    include: [
      { model: Currency, as: "currency", attributes: ["code", "symbol"] },
    ],
    transaction,
  });
  if (!packageItem) {
    const error = new Error("Active package not found");
    error.status = 404;
    throw error;
  }

  const amount = Number(
    duration === "year" ? packageItem.yearly_price : packageItem.price,
  );
  if (!Number.isFinite(amount) || amount <= 0 || !packageItem.currency?.code) {
    const error = new Error(
      "The selected package does not have a valid price and currency.",
    );
    error.status = 400;
    throw error;
  }

  const amountInMinorUnits = toMinorUnits(amount);
  if (amountInMinorUnits === null || amountInMinorUnits <= 0) {
    const error = new Error("The selected package has an invalid price.");
    error.status = 400;
    throw error;
  }

  const paidInMinorUnits = toMinorUnits(amountPaid);
  const paidAt = paymentDetails.paid_at
    ? new Date(paymentDetails.paid_at)
    : new Date();
  if (
    paidInMinorUnits === null ||
    paidInMinorUnits < 0 ||
    paidInMinorUnits > amountInMinorUnits ||
    Number.isNaN(paidAt.getTime())
  ) {
    const error = new Error("Invalid initial membership payment details");
    error.status = 400;
    throw error;
  }

  const startDate = startDateValue ? new Date(startDateValue) : new Date();
  if (Number.isNaN(startDate.getTime())) {
    const error = new Error("A valid membership start date is required");
    error.status = 400;
    throw error;
  }
  const endDate = endDateValue ? new Date(endDateValue) : new Date(startDate);
  if (!endDateValue) {
    if (duration === "year") endDate.setFullYear(endDate.getFullYear() + 1);
    else endDate.setMonth(endDate.getMonth() + 1);
  }
  if (Number.isNaN(endDate.getTime()) || endDate < startDate) {
    const error = new Error("Membership end date cannot be before start date");
    error.status = 400;
    throw error;
  }

  const membership = await Membership.create(
    {
      member_id: member.member_id,
      package_id: packageItem.id,
      duration,
      amount: (amountInMinorUnits / 100).toFixed(2),
      amount_paid: (paidInMinorUnits / 100).toFixed(2),
      payment_status: getPaymentStatus(paidInMinorUnits, amountInMinorUnits),
      currency: packageItem.currency.code.toUpperCase(),
      start_date: startDate.toISOString().slice(0, 10),
      end_date: endDate.toISOString().slice(0, 10),
      status,
    },
    { transaction },
  );

  let payment = null;
  if (paidInMinorUnits > 0) {
    payment = await MembershipPayment.create(
      {
        membership_id: membership.id,
        amount: (paidInMinorUnits / 100).toFixed(2),
        payment_method: paymentDetails.payment_method || null,
        reference:
          paymentDetails.reference || paymentDetails.payment_reference || null,
        paid_at: paidAt,
      },
      { transaction },
    );
  }

  return { membership, payment };
};

const finishTransaction = async (transaction, callback) => {
  try {
    const result = await callback();
    await transaction.commit();
    return result;
  } catch (error) {
    if (!transaction.finished) await transaction.rollback();
    throw error;
  }
};

exports.createMemberMembership = async (req, res) => {
  let transaction;
  const body = req.body || {};

  try {
    if (isValidPaymentDetails(body)) {
      return res.status(400).json({
        message: "Invalid membership payment details",
      });
    }

    transaction = await db.sequelize.transaction();
    const result = await finishTransaction(transaction, async () => {
      const member = await Members.findByPk(req.user.id, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!member) {
        const error = new Error("Member account not found");
        error.status = 404;
        throw error;
      }
      await ensureMemberHasNoMembership(member, transaction);

      return createMembership({
        member,
        packageId: body.package_id,
        duration: body.duration,
        startDateValue: body.start_date,
        endDateValue: body.end_date,
        amountPaid: 0,
        paymentDetails: {},
        status: "draft",
        transaction,
      });
    });

    const membership = await Membership.findByPk(result.membership.id, {
      include: membershipIncludes(),
    });
    return res.status(201).json({
      message: "Membership request submitted successfully",
      data: membership,
    });
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback();
    if (error.status)
      return res.status(error.status).json({ message: error.message });
    console.error("Create Member Membership Error:", error);
    return res.status(500).json({
      message: "Failed to submit membership request",
      error: error.message,
    });
  }
};

exports.createMembership = async (req, res) => {
  let transaction;
  const body = req.body || {};

  try {
    const paidAt = body.paid_at ? new Date(body.paid_at) : new Date();
    if (
      isValidPaymentDetails(body) ||
      Number.isNaN(paidAt.getTime()) ||
      !isValidDate(body.start_date) ||
      !isValidDate(body.end_date)
    ) {
      return res.status(400).json({
        message: "Invalid membership or initial payment details",
      });
    }

    transaction = await db.sequelize.transaction();
    const member = await Members.findOne({
      where: { member_id: req.params.member_id },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!member) {
      await transaction.rollback();
      return res.status(404).json({ message: "Member not found" });
    }
    await ensureMemberHasNoMembership(member, transaction);

    const result = await createMembership({
      member,
      packageId: body.package_id,
      duration: body.duration,
      startDateValue: body.start_date,
      endDateValue: body.end_date,
      amountPaid: body.amount_paid ?? 0,
      paymentDetails: { ...body, paid_at: paidAt },
      status: "active",
      transaction,
    });
    await transaction.commit();

    const membership = await Membership.findByPk(result.membership.id, {
      include: membershipIncludes(),
    });
    return res.status(201).json({
      message: "Membership created successfully",
      data: membership,
    });
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback();
    if (error.status)
      return res.status(error.status).json({ message: error.message });
    console.error("Create Membership Error:", error);
    return res.status(500).json({
      message: "Failed to create membership",
      error: error.message,
    });
  }
};

exports.getAllMemberships = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 20, 1),
      100,
    );
    const where = {};

    if (req.query.status) where.status = req.query.status;
    if (req.query.payment_status) {
      where.payment_status = req.query.payment_status;
    }

    if (req.query.search) {
      const search = `%${String(req.query.search).trim()}%`;
      where[Op.or] = [
        { "$member.name$": { [Op.like]: search } },
        { "$member.email$": { [Op.like]: search } },
        { reference_code: { [Op.like]: search } },
      ];
    }

    const result = await pagination(Membership, {
      page,
      limit,
      where,
      include: membershipIncludes(),
      order: [["created_at", "DESC"]],
      distinct: true,
    });

    return res.status(200).json({
      message: "Memberships fetched successfully",
      data: result.data,
      pagination: result.pagination,
    });
  } catch (error) {
    console.error("Get Memberships Error:", error);
    return res.status(500).json({
      message: "Failed to fetch memberships",
      error: error.message,
    });
  }
};

exports.getMembershipsByMemberId = async (req, res) => {
  try {
    const memberId = req.params.member_id?.trim();
    if (!memberId || memberId.length > 6) {
      return res.status(400).json({ message: "A valid member ID is required" });
    }

    const member = await Members.findOne({
      where: { id: req.user.id, member_id: memberId },
      attributes: ["member_id"],
    });
    if (!member) {
      return res.status(403).json({
        message: "You can only view memberships for your own member account",
      });
    }

    const membership = await Membership.findOne({
      where: { member_id: member.member_id, status: "active" },
      include: membershipIncludes().filter(
        (include) => include.as !== "member",
      ),
      order: [["created_at", "DESC"]],
    });
    return res.status(200).json({
      message: "Member memberships fetched successfully",
      data: membership,
    });
  } catch (error) {
    console.error("Get Member Memberships Error:", error);
    return res.status(500).json({
      message: "Failed to fetch member memberships",
      error: error.message,
    });
  }
};

exports.addMembershipPayment = async (req, res) => {
  const body = req.body || {};
  const amountPaid = toMinorUnits(body.amount);
  const paidAt = body.paid_at ? new Date(body.paid_at) : new Date();
  if (
    amountPaid === null ||
    amountPaid <= 0 ||
    !isValidDate(body.paid_at) ||
    Number.isNaN(paidAt.getTime()) ||
    (body.payment_method != null && typeof body.payment_method !== "string") ||
    (body.reference != null && typeof body.reference !== "string")
  ) {
    return res.status(400).json({ message: "Invalid membership payment" });
  }

  let transaction;
  try {
    transaction = await db.sequelize.transaction();
    const membership = await Membership.findByPk(req.params.id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!membership) {
      await transaction.rollback();
      return res.status(404).json({ message: "Membership not found" });
    }

    const totalAmount = getMembershipTotal(membership);
    const currentAmountPaid = toMinorUnits(membership.amount_paid);
    if (
      totalAmount === null ||
      currentAmountPaid === null ||
      membership.status === "cancelled" ||
      currentAmountPaid + amountPaid > totalAmount
    ) {
      await transaction.rollback();
      return res.status(400).json({
        message:
          membership.status === "cancelled"
            ? "Cannot record a payment for a cancelled membership"
            : "Payment amount cannot exceed the outstanding balance",
      });
    }

    const payment = await MembershipPayment.create(
      {
        membership_id: membership.id,
        amount: (amountPaid / 100).toFixed(2),
        payment_method: body.payment_method || null,
        reference: body.reference || null,
        paid_at: paidAt,
      },
      { transaction },
    );
    const newAmountPaid = currentAmountPaid + amountPaid;
    membership.amount_paid = (newAmountPaid / 100).toFixed(2);
    membership.payment_status = getPaymentStatus(newAmountPaid, totalAmount);
    await membership.save({ transaction });
    await transaction.commit();

    return res.status(201).json({
      message: "Membership payment recorded successfully",
      data: { membership, payment },
    });
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback();
    console.error("Add Membership Payment Error:", error);
    return res.status(500).json({
      message: "Failed to record membership payment",
      error: error.message,
    });
  }
};

exports.sendMembershipPaymentLink = async (req, res) => {
  const amount = toMinorUnits((req.body || {}).amount);
  if (amount === null || amount <= 0) {
    return res
      .status(400)
      .json({ message: "A valid payment amount is required" });
  }

  try {
    const membership = await Membership.findByPk(req.params.id, {
      include: [
        { model: Members, as: "member", attributes: ["name", "email"] },
      ],
    });
    if (!membership) {
      return res.status(404).json({ message: "Membership not found" });
    }
    if (!membership.member) {
      return res
        .status(400)
        .json({ message: "A member must be associated with this membership" });
    }

    const totalAmount = getMembershipTotal(membership);
    const currentAmountPaid = toMinorUnits(membership.amount_paid);
    if (
      membership.status === "cancelled" ||
      totalAmount === null ||
      currentAmountPaid === null ||
      amount > totalAmount - currentAmountPaid
    ) {
      return res.status(400).json({
        message:
          membership.status === "cancelled"
            ? "Cannot send a payment request for a cancelled membership"
            : "Payment amount cannot exceed the outstanding balance",
      });
    }

    await sendMembershipPaymentLinkEmail({
      toEmail: membership.member.email,
      memberName: membership.member.name,
      membershipReference: membership.reference_code,
      amount: (amount / 100).toFixed(2),
      currency: membership.currency,
      paymentUrl: MEMBERSHIP_PAYMENT_URL,
    });

    return res.status(200).json({
      message: "Membership payment link sent successfully",
      data: {
        membership_reference: membership.reference_code,
        amount: (amount / 100).toFixed(2),
        currency: membership.currency,
        payment_url: MEMBERSHIP_PAYMENT_URL,
      },
    });
  } catch (error) {
    console.error("Send Membership Payment Link Error:", error);
    return res.status(500).json({
      message: "Failed to send membership payment link",
      error: error.message,
    });
  }
};

exports.updateNegotiatedAmount = async (req, res) => {
  const negotiatedAmount = toMinorUnits((req.body || {}).negotiated_amount);
  if (negotiatedAmount === null || negotiatedAmount < 0) {
    return res
      .status(400)
      .json({ message: "A valid negotiated amount is required" });
  }

  let transaction;
  try {
    transaction = await db.sequelize.transaction();
    const membership = await Membership.findByPk(req.params.id, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!membership) {
      await transaction.rollback();
      return res.status(404).json({ message: "Membership not found" });
    }

    const amountPaid = toMinorUnits(membership.amount_paid);
    if (amountPaid === null || negotiatedAmount < amountPaid) {
      await transaction.rollback();
      return res.status(400).json({
        message:
          "Negotiated amount cannot be less than the amount already paid",
      });
    }

    membership.negotiated_amount = (negotiatedAmount / 100).toFixed(2);
    membership.payment_status = getPaymentStatus(amountPaid, negotiatedAmount);
    await membership.save({ transaction });
    await transaction.commit();

    return res.status(200).json({
      message: "Negotiated amount updated successfully",
      data: membership,
    });
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback();
    console.error("Update Negotiated Membership Amount Error:", error);
    return res.status(500).json({
      message: "Failed to update negotiated amount",
      error: error.message,
    });
  }
};

exports.updateMembershipStatus = async (req, res) => {
  const { status } = req.body || {};
  if (!["draft", "active", "paused", "expired"].includes(status)) {
    return res.status(400).json({ message: "Invalid membership status" });
  }

  try {
    const membership = await Membership.findByPk(req.params.id);
    if (!membership) {
      return res.status(404).json({ message: "Membership not found" });
    }
    if (membership.status === "cancelled") {
      return res
        .status(400)
        .json({ message: "Cancelled membership cannot be changed" });
    }

    membership.status = status;
    await membership.save();
    return res.status(200).json({
      message: "Membership status updated successfully",
      data: membership,
    });
  } catch (error) {
    console.error("Update Membership Status Error:", error);
    return res.status(500).json({
      message: "Failed to update membership status",
      error: error.message,
    });
  }
};

exports.cancelMembership = async (req, res) => {
  try {
    const membership = await Membership.findByPk(req.params.id);
    if (!membership) {
      return res.status(404).json({ message: "Membership not found" });
    }
    if (membership.status === "cancelled") {
      return res
        .status(400)
        .json({ message: "Membership is already cancelled" });
    }

    membership.status = "cancelled";
    membership.cancelled_at = new Date();
    await membership.save();
    return res.status(200).json({
      message: "Membership cancelled successfully",
      data: membership,
    });
  } catch (error) {
    console.error("Cancel Membership Error:", error);
    return res.status(500).json({
      message: "Failed to cancel membership",
      error: error.message,
    });
  }
};
