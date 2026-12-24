import { describe, expect, it } from "vitest";

import darkLogo from "../assets/images/zsvirt-logo-vertical-dark.svg?raw";
import standardLogo from "../assets/images/zsvirt-logo-vertical-standard.svg?raw";
import {
  applyZSvirtDefaultBranding,
  getCacheBustedAssetUrl,
  getFaviconLinkAttributes,
  getZSvirtLoginLogo,
  ZSVIRT_DEFAULT_BRANDING,
} from "./zsvirt-brand";

describe("ZSvirt default branding", () => {
  it("uses a readable wordmark in dark mode while preserving the brand symbol", () => {
    expect(
      getZSvirtLoginLogo(ZSVIRT_DEFAULT_BRANDING.loginLogo, "dark"),
    ).not.toBe(ZSVIRT_DEFAULT_BRANDING.loginLogo);
    expect(darkLogo).toBe(
      standardLogo
        .replace("zsvirt-logo-vertical-standard", "zsvirt-logo-vertical-dark")
        .replace('fill="#181A1D"', 'fill="#F5F6F8"'),
    );
  });

  it("keeps the standard logo in light mode and preserves custom logos", () => {
    expect(getZSvirtLoginLogo(ZSVIRT_DEFAULT_BRANDING.loginLogo, "light")).toBe(
      ZSVIRT_DEFAULT_BRANDING.loginLogo,
    );
    expect(getZSvirtLoginLogo("/oem/login.svg", "dark")).toBe("/oem/login.svg");
  });
  it("replaces the built-in theme branding", () => {
    expect(
      applyZSvirtDefaultBranding({
        oem: false,
        browserTitle: "ZStack ZSphere",
        loginTitle: "ZStack ZSphere Virtualization Platform",
        bannerTitle: "ZStack ZSphere Virtualization Platform",
      }),
    ).toMatchObject(ZSVIRT_DEFAULT_BRANDING);
  });

  it("preserves OEM branding", () => {
    const oemTheme = {
      oem: true,
      browserTitle: "OEM Cloud",
      loginLogo: "/oem/login.svg",
      bannerLogo: "/oem/banner.svg",
    };

    expect(applyZSvirtDefaultBranding(oemTheme)).toBe(oemTheme);
  });

  it("keeps an inlined SVG favicon intact", () => {
    const favicon = "data:image/svg+xml;base64,PHN2Zy8+";

    expect(getFaviconLinkAttributes(favicon, 123)).toEqual({
      href: favicon,
      type: "image/svg+xml",
    });
  });

  it("does not append a cache buster to inline brand assets", () => {
    const logo = "data:image/svg+xml;base64,PHN2Zy8+";

    expect(getCacheBustedAssetUrl(logo, 123)).toBe(logo);
    expect(getCacheBustedAssetUrl("/logo.svg", 123)).toBe(
      "/logo.svg?current=123",
    );
  });
});
