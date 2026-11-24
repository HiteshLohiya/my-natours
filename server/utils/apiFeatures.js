const mongoose = require("mongoose");
const AppError = require("./appError");

const fields = {
  Tour: "name slug duration maxGroupSize difficulty ratingsAverage ratingsQuantity price priceDiscount summary description imageCover images startDates startLocation locations guides",
  Review: "review rating tour user createdAt",
  Booking: "tour user price paid createdAt",
  User: "name photo role",
};
const filters = {
  Tour: "name slug duration maxGroupSize difficulty ratingsAverage ratingsQuantity price priceDiscount",
  Review: "tour user rating",
  Booking: "tour user price paid",
  User: "name role",
};
const numeric = new Set("duration maxGroupSize ratingsAverage ratingsQuantity price priceDiscount rating".split(" "));
const invalid = () => new AppError("Invalid or unsupported list query.", 400);

function filterValue(field, text) {
  if (numeric.has(field)) {
    if (!/^-?\d+(?:\.\d+)?$/.test(text) || !Number.isFinite(Number(text))) throw invalid();
    return Number(text);
  }
  if (["tour", "user"].includes(field) && !mongoose.isObjectIdOrHexString(text)) throw invalid();
  if (field === "paid") {
    if (!["true", "false"].includes(text)) throw invalid();
    return text === "true";
  }
  if (field === "difficulty" && !["easy", "medium", "difficult"].includes(text)) throw invalid();
  if (field === "role" && !["user", "guide", "lead-guide", "admin"].includes(text)) throw invalid();
  return text;
}

function tokens(text, allowed, project) {
  const parts = text.split(",");
  const names = parts.map(p => p.replace(/^-/, ""));
  if (new Set(names).size !== names.length || names.some(p => !allowed.includes(p))) throw invalid();
  if (project && parts.some(p => p.startsWith("-")) && parts.some(p => !p.startsWith("-"))) throw invalid();
  return parts.join(" ");
}

function integer(text, max) {
  if (!/^[1-9]\d*$/.test(text) || Number(text) > max) throw invalid();
  return Number(text);
}

// Parse original keys before Express middleware can collapse duplicates or strip operators.
module.exports = function listQuery(Model, url, scope = {}, defaults = {}) {
  const params = new URLSearchParams(url.includes("?") ? url.slice(url.indexOf("?") + 1) : "");
  if (params.size > 30) throw invalid();
  const allowed = fields[Model.modelName].split(" ");
  const filterable = filters[Model.modelName].split(" ");
  const criteria = {};
  const controls = { page: 1, limit: 100, sort: "-createdAt", fields: "-__v" };
  const parseControl = {
    page: text => integer(text, 10000),
    limit: text => integer(text, 100),
    sort: text => tokens(text, [...allowed, "_id", "createdAt"], false),
    fields: text => tokens(text, [...allowed, "_id"], true),
  };
  const seen = new Set();
  for (const [key, value] of params) {
    if (seen.has(key) || !value.trim() || value.length > 500) throw invalid();
    seen.add(key);
    if (Object.hasOwn(parseControl, key)) {
      controls[key] = parseControl[key](value);
      continue;
    }
    const m = /^(\w+)(?:\[(gte|gt|lte|lt)\])?$/.exec(key);
    if (!m || !filterable.includes(m[1])) throw invalid();
    const [, field, op] = m;
    if (op) {
      if (!numeric.has(field) || (field in criteria && typeof criteria[field] !== "object")) throw invalid();
      criteria[field] ??= {};
      criteria[field]["$" + op] = filterValue(field, value);
    } else {
      if (field in criteria) throw invalid();
      criteria[field] = filterValue(field, value);
    }
  }
  for (const [key, value] of Object.entries(defaults)) controls[key] = parseControl[key](value);
  const { page, limit, sort, fields: projection } = controls;
  const query = Model.find(scope);
  if (Object.keys(criteria).length) query.and([criteria]);
  return query.select(projection).sort(sort).skip((page - 1) * limit).limit(limit);
};
