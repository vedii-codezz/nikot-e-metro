import { describe, expect, it } from "vitest";
import { MinHeap } from "./min-heap";

describe("MinHeap", () => {
  it("pops values in comparator order", () => {
    const values = [5, 3, 9, 1, 1, 8, 2, 7, 6, 4, 0];
    const heap = new MinHeap<number>((a, b) => a - b);
    values.forEach((v) => heap.push(v));
    const out: number[] = [];
    while (heap.size > 0) out.push(heap.pop()!);
    expect(out).toEqual([...values].sort((a, b) => a - b));
  });

  it("returns undefined when empty", () => {
    expect(new MinHeap<number>((a, b) => a - b).pop()).toBeUndefined();
  });
});
