const db = require("../models");
const { Currency, Membership, MembershipPayment, Package, Transaction } = db;
const membershipController = require("./membershipController");

exports.initiatePayment = membershipController.createMemberMembership;

exports.getPaymentStatus = async (req, res) => {
  try {
    const membership = await Membership.findOne({
      where: {
        reference_code: req.params.transaction_id,
        member_id: req.user.id,
      },
      include: [
        {
          model: Package,
          as: "package",
          include: [{ model: Currency, as: "currency" }],
        },
        { model: MembershipPayment, as: "payments" },
      ],
    });

    if (membership) {
      return res.status(200).json({ membership });
    }

    const transaction = await Transaction.findOne({
      where: {
        transaction_id: req.params.transaction_id,
        member_id: req.user.id,
      },
    });

    if (!transaction) {
      return res.status(404).json({ message: "Transaction not found" });
    }

    return res.status(200).json({ transaction });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to get purchase status",
      error: error.message,
    });
  }
};
