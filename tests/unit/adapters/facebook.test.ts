import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Page } from "playwright";
import { FacebookAdapter } from "@/adapters/facebook";
import { makeSource } from "../../helpers/sources";

// No se abre Chromium: la pagina se simula con mocks de la factoria del
// navegador. La navegacion real se cubre en los E2E/CI con fuentes mockeadas.
vi.mock("@/adapters/utils/browser", () => ({
  openPage: vi.fn(),
  closeOpenPage: vi.fn(async () => undefined),
}));

import { openPage, closeOpenPage } from "@/adapters/utils/browser";

describe("FacebookAdapter (validaciones tempranas)", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("rechaza grupos privados", async () => {
    const adapter = new FacebookAdapter(
      makeSource({ type: "FACEBOOK", config: { privateGroup: true } })
    );
    await expect(adapter.fetchItems()).rejects.toThrow(/grupo privado/i);
  });

  it("exige URL de la pagina", async () => {
    const adapter = new FacebookAdapter(
      makeSource({ type: "FACEBOOK", url: null })
    );
    await expect(adapter.fetchItems()).rejects.toThrow(/sin url/i);
  });
});

function fakePage() {
  return {
    url: vi.fn(() => "https://facebook.test/mi-pagina"),
    waitForSelector: vi.fn(async () => undefined),
    locator: vi.fn(() => ({
      first: () => ({
        isVisible: vi.fn(async () => false),
        click: vi.fn(async () => undefined),
      }),
      count: vi.fn(async () => 0),
      evaluateAll: vi.fn(async () => []),
    })),
    mouse: { wheel: vi.fn(async () => undefined) },
    waitForTimeout: vi.fn(async () => undefined),
  };
}

async function runWithConfig(config: Record<string, unknown>) {
  const page = fakePage();
  vi.mocked(openPage).mockResolvedValue({
    page: page as unknown as Page,
    context: {} as never,
  });

  const items = await new FacebookAdapter(
    makeSource({ type: "FACEBOOK", config: config as never })
  ).fetchItems();

  expect(items).toEqual([]);
  expect(closeOpenPage).toHaveBeenCalledTimes(1);
  return page;
}

describe("FacebookAdapter (config.scrolls)", () => {
  it("usa 14 scrolls por defecto", async () => {
    const page = await runWithConfig({});

    expect(page.mouse.wheel).toHaveBeenCalledTimes(14);
    expect(page.waitForTimeout).toHaveBeenCalledTimes(14);
    expect(page.waitForTimeout).toHaveBeenCalledWith(900);
  });

  it("respeta config.scrolls", async () => {
    const page = await runWithConfig({ scrolls: 3 });

    expect(page.mouse.wheel).toHaveBeenCalledTimes(3);
    expect(page.waitForTimeout).toHaveBeenCalledTimes(3);
  });

  it("topa config.scrolls en 40", async () => {
    const page = await runWithConfig({ scrolls: 100 });

    expect(page.mouse.wheel).toHaveBeenCalledTimes(40);
  });
});
