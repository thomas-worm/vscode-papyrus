import * as assert from "assert";
import { SourceRange } from "../../domain/model/SourceRange";

describe("SourceRange", () => {
  it("computes its length and emptiness", () => {
    assert.strictEqual(new SourceRange(3, 7).length, 4);
    assert.strictEqual(SourceRange.at(5).isEmpty, true);
    assert.strictEqual(new SourceRange(2, 3).isEmpty, false);
  });

  it("slices the covered substring", () => {
    assert.strictEqual(new SourceRange(6, 11).slice("hello world"), "world");
  });

  it("rejects an end that precedes the start", () => {
    assert.throws(() => new SourceRange(5, 4), RangeError);
  });
});
