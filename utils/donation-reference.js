const { randomUUID } = require("crypto");

const generateReference = (prefix) => {
  const date = new Date();
  const datePart = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("");

  const uniquePart = randomUUID()
    .replace(/-/g, "")
    .substring(0, 12)
    .toUpperCase();

  return `${prefix}-${datePart}-${uniquePart}`;
};

module.exports = { generateReference };
