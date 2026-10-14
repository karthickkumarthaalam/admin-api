const formatStripeDate = (timestamp) => {
  if (!timestamp) return null;

  return new Date(timestamp * 1000).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};

module.exports = { formatStripeDate };
