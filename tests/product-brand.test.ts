import { test } from "node:test";
import assert from "node:assert/strict";
import { productText } from "../lib/product-brand";

test("product-facing text uses the UNPAUSE brand", () => {
  assert.equal(productText("Flowplan keeps your work in sync"), "UNPAUSE keeps your work in sync");
  assert.equal(productText("Welcome to flowplan"), "Welcome to UNPAUSE");
  assert.equal(productText("flowplan-lang"), "flowplan-lang");
  assert.equal(productText("X-Flowplan-Signature"), "X-Flowplan-Signature");
});
