const mongoose = require("mongoose");
const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/appError");
const listQuery = require("../utils/apiFeatures");

exports.updateOne = function (Model, allowed, scope = {}) {
  return catchAsync(async (req, res) => {
    const keys = Object.keys(req.body || {});
    if (!keys.length || keys.some(k => !allowed.includes(k))) throw new AppError("Invalid update fields.", 400);
    const document = await Model.findOneAndUpdate({ _id: req.params.id, ...scope },
      { $set: req.body }, { new: true, runValidators: true });
    if (!document) throw new AppError("No editable document found with that ID.", 404);
    res.status(200).json({ status: "success", data: { data: document } });
  });
};

exports.getOne = function (Model, populate) {
  return catchAsync(async (req, res) => {
    const id = req.params.id;
    const bySlug = Model.modelName === "Tour" && !mongoose.isObjectIdOrHexString(id);
    const query = bySlug ? Model.findOne({ slug: id }) : Model.findById(id);
    if (populate) query.populate(populate);
    const document = await query;
    if (!document) throw new AppError("No document found with that ID.", 404);
    res.json({ status: "success", data: { data: document } });
  });
};

exports.getAll = function (Model, getScope, populate) {
  return catchAsync(async (req, res) => {
    const scope = getScope ? await getScope(req) : {};
    const query = listQuery(Model, req.originalUrl, scope, req.listDefaults);
    for (const spec of [].concat(populate || [])) {
      const selection = query.projection() || {};
      if (selection[spec.path] === 0 || (query.selectedInclusively() && !selection[spec.path])) continue;
      query.populate(spec);
    }
    const rows = await query;
    res.json({ status: "success", results: rows.length, data: { data: rows } });
  });
};
