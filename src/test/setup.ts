import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => cleanup()); // no-op in node tests; unmounts rendered components in jsdom tests
