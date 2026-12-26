import test from "node:test";
import assert from "node:assert/strict";
import { assessRwandaEligibility } from "../src/ingestion/rwanda-eligibility.js";

test("identifies jobs located in Rwanda", () => {
  const result = assessRwandaEligibility({
    location: "Kigali, Rwanda",
  });

  assert.equal(result.status, "rwanda_based");
});

test("identifies Rwanda through country code", () => {
  const result = assessRwandaEligibility({
    countryCode: "RWA",
    location: "Africa",
  });

  assert.equal(result.status, "rwanda_based");
});

test("identifies explicitly eligible Rwanda applicants", () => {
  const result = assessRwandaEligibility({
    location: "Remote",
    eligibleCountries: ["Rwanda", "Kenya"],
  });

  assert.equal(result.status, "rwanda_eligible");
});

test("identifies worldwide opportunities", () => {
  const result = assessRwandaEligibility({
    location: "Remote",
    description: "Applications are open worldwide.",
  });

  assert.equal(result.status, "rwanda_eligible");
});

test("does not assume eligibility from a general Rwanda mention", () => {
  const result = assessRwandaEligibility({
    location: "Remote",
    description: "Our organization has an office in Rwanda.",
  });

  assert.equal(result.status, "unconfirmed");
});

test("marks insufficient information as unconfirmed", () => {
  const result = assessRwandaEligibility({
    title: "Software Developer",
    location: "Remote",
  });

  assert.equal(result.status, "unconfirmed");
});