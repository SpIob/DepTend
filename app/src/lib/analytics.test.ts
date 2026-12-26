import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@vercel/analytics", () => ({ track: vi.fn() }));

import { track } from "@vercel/analytics";
import { trackEvent } from "./analytics";

const trackMock = vi.mocked(track);

describe("trackEvent", () => {
  beforeEach(() => {
    trackMock.mockClear();
    vi.stubEnv("NODE_ENV", "production");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("forwards the event name and attributes in production", () => {
    trackEvent("mission_action", { action: "claim" });

    expect(trackMock).toHaveBeenCalledTimes(1);
    expect(trackMock).toHaveBeenCalledWith("mission_action", { action: "claim" });
  });

  it("forwards attribute-less events in production", () => {
    trackEvent("repo_submitted");

    expect(trackMock).toHaveBeenCalledTimes(1);
    expect(trackMock).toHaveBeenCalledWith("repo_submitted", undefined);
  });

  it("is a no-op outside production (same gate as <Analytics />)", () => {
    vi.stubEnv("NODE_ENV", "development");
    trackEvent("mission_action", { action: "claim" });

    expect(trackMock).not.toHaveBeenCalled();
  });
});
