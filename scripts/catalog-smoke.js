// Public GET requests only. Compare both API representations to the checked-in schedule.
const assert = require("node:assert/strict");
const fixtures = require("../server/dev-data/data/tours.json");
async function smoke() {
  const origin = new URL(process.argv[2] || "http://localhost:5173").origin;
  async function get(path) {
    const response = await fetch(origin + "/api/v1/tours" + path, { signal: AbortSignal.timeout(8000) });
    assert.equal(response.status, 200);
    return (await response.json()).data;
  }
  const tours = (await get("")).data;
  const cards = (await get("/catalog/cards")).tours;
  assert.equal(tours.length, 9);
  assert.equal(cards.length, 9);
  let departures = 0;
  for (const fixture of fixtures) {
    const tour = tours.find(t => t._id === fixture._id);
    assert.ok(tour);
    const dates = fixture.startDates.map(d => new Date(d).toISOString());
    assert.ok(dates.every(d => d.startsWith("2027-")));
    for (const row of [tour, cards.find(t => t._id === tour._id), (await get("/" + tour._id)).data,
      (await get("/" + encodeURIComponent(tour.slug))).data]) {
      assert.equal(row._id, tour._id);
      assert.deepEqual(row.startDates, dates);
    }
    departures += dates.length;
  }
  assert.equal(departures, 27);
  console.log("Verified 9 tours, 9 matching details by ID and slug, and 27 exact 2027 departures.");
}
smoke().catch(err => { console.error(err.message); process.exitCode = 1; });
