import { test } from "node:test";
import assert from "node:assert/strict";
import { productText } from "../lib/product-brand";

test("product-facing text uses the UNPAUSE brand", () => {
  assert.equal(productText("Unpause keeps your work in sync"), "UNPAUSE keeps your work in sync");
  assert.equal(productText("Welcome to unpause"), "Welcome to UNPAUSE");
  assert.equal(productText("unpause-lang"), "unpause-lang");
  assert.equal(productText("X-Unpause-Signature"), "X-Unpause-Signature");
});
