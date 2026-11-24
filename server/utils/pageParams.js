const AppError = require("./appError");

// These read models have fixed projections and page sizes.
module.exports = function pageParams(req, extra = []) {
  const url = new URL(req.originalUrl, "http://localhost");
  const params = {};
  for (const [key, value] of url.searchParams) {
    if (!["page", ...extra].includes(key) || Object.hasOwn(params, key) || value.length > 100) {
      throw new AppError("Invalid page parameters.", 400);
    }
    params[key] = value;
  }
  const page = params.page ?? "1";
  if (!/^[1-9]\d*$/.test(page) || Number(page) > 10000) throw new AppError("Invalid page number.", 400);
  return { ...params, page: Number(page) };
};
