// Multipart requests supply strings. Reject other types before Mongoose coerces them.
function castDecimal(value) {
  if (value == null || typeof value === "number") return value;
  if (typeof value === "string" && /^-?\d+(?:\.\d+)?$/.test(value.trim())) return Number(value);
  throw new TypeError("Expected a decimal number.");
}

exports.positiveInteger = { type: Number, cast: castDecimal, min: 1, validate: Number.isSafeInteger };

exports.money = {
  type: Number,
  cast: castDecimal,
  min: 0,
  validate(value) {
    if (value == null) return true;
    const cents = Math.round(value * 100);
    return Number.isSafeInteger(cents) && cents / 100 === value;
  },
};
