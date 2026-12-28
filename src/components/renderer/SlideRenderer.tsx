"use client";

import React from "react";
import { jakarta, playfair } from "@/lib/fonts";
import { Project, Slide } from "@/types/domain";
import { getPresetById } from "@/core/design-engine/presets";
import { computeSafeTypographyScale } from "@/core/design-engine/layoutEngine";

export const LOGICAL_WIDTH = 1080;
export const LOGICAL_HEIGHT = 1350;

interface SlideRendererProps {
  project: Project;
  slide: Slide;
  mediaUrl?: string;
}

export function SlideRenderer({ project, slide, mediaUrl }: SlideRendererProps) {
  const preset = getPresetById(project.presetId);
  const { headingScale, bodyScale } = computeSafeTypographyScale(slide.content);

  const bg =
    slide.styleOverride?.backgroundColor ??
    project.themeOverrides.backgroundColor ??
    preset.background;
  const text =
    slide.styleOverride?.textColor ??
    project.themeOverrides.textColor ??
    preset.text;
  const accent =
    slide.styleOverride?.accentColor ??
    project.themeOverrides.accentColor ??
    preset.accent;
  const surface = preset.surface;
  const muted = preset.muted;
  const border = preset.border;
  const accentText = preset.accentText;

  const fontPairId =
    project.themeOverrides.fontPairId ?? preset.defaultFontPairId;
  const sansFont = jakarta.style.fontFamily;
  const serifFont = playfair.style.fontFamily;

  const headingFont =
    fontPairId === "modern-sans"
      ? sansFont
      : fontPairId === "classic-serif"
      ? serifFont
      : slide.role === "cover" ||
        slide.role === "quote" ||
        slide.role === "cta" ||
        slide.role === "summary"
      ? serifFont
      : sansFont;

  const textAlign = slide.styleOverride?.textAlign ?? "left";
  const isCentered =
    textAlign === "center" ||
    slide.layoutVariant === "cover-centered-serif" ||
    slide.layoutVariant === "cta-centered-editorial";

  const slideNum = String(slide.order + 1).padStart(2, "0");
  const totalNum = String(project.slides.length).padStart(2, "0");
  const handle = project.brandMeta.handle?.trim() || "@feedstudio.id";

  const headingSize = (base: number) => `${Math.round(base * headingScale)}px`;
  const bodySize = (base: number) =>
    `${Math.max(26, Math.round(base * bodyScale))}px`;

  return (
    <div
      style={{
        width: `${LOGICAL_WIDTH}px`,
        height: `${LOGICAL_HEIGHT}px`,
        backgroundColor: bg,
        color: text,
        fontFamily: sansFont,
        position: "relative",
        overflow: "hidden",
        boxSizing: "border-box",
        padding: "100px 96px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      {/* Gambar latar opsional dari IndexedDB */}
      {mediaUrl && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={mediaUrl}
            alt=""
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: slide.mediaRef?.fit ?? "cover",
              zIndex: 0,
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundColor: bg,
              opacity: slide.mediaRef?.overlayOpacity ?? 0.62,
              zIndex: 1,
            }}
          />
        </>
      )}

      {/* Header Bar */}
      <div
        style={{
          position: "relative",
          zIndex: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: `2px solid ${border}`,
          paddingBottom: "26px",
        }}
      >
        <span
          style={{
            fontSize: "24px",
            fontWeight: 700,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            color: accent,
          }}
        >
          {slide.content.eyebrow ||
            project.brandMeta.seriesLabel ||
            slide.role.replace("_", " ")}
        </span>
        {project.brandMeta.showSlideNumber && (
          <span
            style={{
              fontSize: "24px",
              fontWeight: 700,
              color: muted,
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {slideNum} / {totalNum}
          </span>
        )}
      </div>

      {/* Konten Utama */}
      <div
        style={{
          position: "relative",
          zIndex: 2,
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: isCentered ? "center" : "stretch",
          textAlign: isCentered ? "center" : "left",
          gap: "34px",
          paddingTop: "28px",
          paddingBottom: "28px",
        }}
      >
        {/* COVER VARIANTS */}
        {slide.role === "cover" && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: isCentered ? "center" : "flex-start",
              gap: "36px",
            }}
          >
            {(slide.content.highlightPhrase ||
              slide.layoutVariant === "cover-bold-badge") && (
              <div
                style={{
                  backgroundColor: accent,
                  color: accentText,
                  padding: "12px 26px",
                  borderRadius: "999px",
                  fontSize: "24px",
                  fontWeight: 700,
                }}
              >
                {slide.content.highlightPhrase || "PANDUAN RINGKAS"}
              </div>
            )}
            <h1
              style={{
                fontFamily: headingFont,
                fontSize: headingSize(
                  slide.layoutVariant === "cover-bold-badge" ? 84 : 78
                ),
                lineHeight: 1.08,
                fontWeight: 700,
                margin: 0,
                letterSpacing: "-0.02em",
              }}
            >
              {slide.content.heading}
            </h1>
            {slide.content.subheading && (
              <p
                style={{
                  fontSize: bodySize(34),
                  lineHeight: 1.45,
                  color: muted,
                  margin: 0,
                  fontWeight: 500,
                  maxWidth: "820px",
                }}
              >
                {slide.content.subheading}
              </p>
            )}
          </div>
        )}

        {/* KEY POINT VARIANTS */}
        {slide.role === "key_point" && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "32px",
              backgroundColor:
                slide.layoutVariant === "key-point-card"
                  ? surface
                  : "transparent",
              padding:
                slide.layoutVariant === "key-point-card" ? "48px" : "0px",
              borderRadius:
                slide.layoutVariant === "key-point-card" ? "28px" : "0px",
              border:
                slide.layoutVariant === "key-point-card"
                  ? `2px solid ${border}`
                  : "none",
            }}
          >
            <h2
              style={{
                fontFamily: headingFont,
                fontSize: headingSize(64),
                lineHeight: 1.14,
                fontWeight: 800,
                margin: 0,
                letterSpacing: "-0.02em",
              }}
            >
              {slide.content.heading}
            </h2>
            {slide.content.subheading && (
              <p
                style={{
                  fontSize: bodySize(34),
                  lineHeight: 1.4,
                  color: accent,
                  fontWeight: 600,
                  margin: 0,
                }}
              >
                {slide.content.subheading}
              </p>
            )}
            {slide.content.body && (
              <p
                style={{
                  fontSize: bodySize(31),
                  lineHeight: 1.55,
                  color: muted,
                  margin: 0,
                }}
              >
                {slide.content.body}
              </p>
            )}
            {slide.content.highlightPhrase &&
              slide.layoutVariant !== "key-point-minimal" && (
                <div
                  style={{
                    backgroundColor:
                      slide.layoutVariant === "key-point-card" ? bg : surface,
                    borderLeft: `8px solid ${accent}`,
                    padding: "28px 34px",
                    borderRadius: "16px",
                    fontSize: bodySize(29),
                    lineHeight: 1.45,
                    fontWeight: 600,
                    fontFamily: serifFont,
                    fontStyle: "italic",
                  }}
                >
                  {slide.content.highlightPhrase}
                </div>
              )}
          </div>
        )}

        {/* LIST VARIANTS */}
        {slide.role === "list" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "32px" }}>
            <h2
              style={{
                fontFamily: headingFont,
                fontSize: headingSize(58),
                lineHeight: 1.15,
                fontWeight: 800,
                margin: 0,
              }}
            >
              {slide.content.heading}
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              {(slide.content.bullets ?? []).map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "22px",
                    backgroundColor:
                      slide.layoutVariant === "list-clean-rows"
                        ? "transparent"
                        : surface,
                    border:
                      slide.layoutVariant === "list-clean-rows"
                        ? "none"
                        : `2px solid ${border}`,
                    borderBottom:
                      slide.layoutVariant === "list-clean-rows"
                        ? `2px solid ${border}`
                        : undefined,
                    borderRadius:
                      slide.layoutVariant === "list-clean-rows" ? "0px" : "20px",
                    padding:
                      slide.layoutVariant === "list-clean-rows"
                        ? "18px 4px"
                        : "24px 28px",
                  }}
                >
                  <div
                    style={{
                      width: "48px",
                      height: "48px",
                      borderRadius:
                        slide.layoutVariant === "list-accent-pills"
                          ? "999px"
                          : "12px",
                      backgroundColor: accent,
                      color: accentText,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "24px",
                      fontWeight: 800,
                      flexShrink: 0,
                    }}
                  >
                    {idx + 1}
                  </div>
                  <p
                    style={{
                      fontSize: bodySize(29),
                      lineHeight: 1.45,
                      margin: 0,
                      fontWeight: 500,
                    }}
                  >
                    {item}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* COMPARISON VARIANTS */}
        {slide.role === "comparison" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "34px" }}>
            <h2
              style={{
                fontFamily: headingFont,
                fontSize: headingSize(56),
                lineHeight: 1.15,
                fontWeight: 800,
                margin: 0,
              }}
            >
              {slide.content.heading}
            </h2>
            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  slide.layoutVariant === "comparison-stacked"
                    ? "1fr"
                    : "1fr 1fr",
                gap: "24px",
              }}
            >
              {(slide.content.bullets && slide.content.bullets.length >= 2
                ? slide.content.bullets.slice(0, 2)
                : [
                    slide.content.subheading || "Pendekatan lama / kurang efektif",
                    slide.content.body || "Pendekatan baru yang terstruktur",
                  ]
              ).map((col, idx) => (
                <div
                  key={idx}
                  style={{
                    backgroundColor: surface,
                    border: `2px solid ${idx === 1 ? accent : border}`,
                    borderRadius: "24px",
                    padding: "32px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "16px",
                  }}
                >
                  <span
                    style={{
                      fontSize: "22px",
                      fontWeight: 800,
                      color: idx === 1 ? accent : muted,
                      textTransform: "uppercase",
                      letterSpacing: "0.08em",
                    }}
                  >
                    {idx === 0 ? "Opsi A" : "Opsi B (Rekomendasi)"}
                  </span>
                  <p
                    style={{
                      fontSize: bodySize(29),
                      lineHeight: 1.48,
                      margin: 0,
                      fontWeight: 500,
                    }}
                  >
                    {col}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* QUOTE VARIANTS */}
        {slide.role === "quote" && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "36px",
              padding:
                slide.layoutVariant === "quote-editorial-bar"
                  ? "16px 0 16px 44px"
                  : "48px",
              backgroundColor:
                slide.layoutVariant === "quote-editorial-bar"
                  ? "transparent"
                  : surface,
              borderRadius:
                slide.layoutVariant === "quote-editorial-bar" ? "0px" : "28px",
              border:
                slide.layoutVariant === "quote-editorial-bar"
                  ? "none"
                  : `2px solid ${border}`,
              borderLeft:
                slide.layoutVariant === "quote-editorial-bar"
                  ? `10px solid ${accent}`
                  : undefined,
            }}
          >
            <blockquote
              style={{
                fontFamily: serifFont,
                fontStyle: "italic",
                fontSize: headingSize(60),
                lineHeight: 1.24,
                fontWeight: 600,
                margin: 0,
              }}
            >
              “{slide.content.heading.replace(/^[“"]|[”"]$/g, "")}”
            </blockquote>
            {(slide.content.subheading || slide.content.body) && (
              <p
                style={{
                  fontSize: bodySize(30),
                  lineHeight: 1.45,
                  color: muted,
                  margin: 0,
                  fontWeight: 500,
                }}
              >
                {slide.content.subheading || slide.content.body}
              </p>
            )}
          </div>
        )}

        {/* SUMMARY VARIANTS */}
        {slide.role === "summary" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "32px" }}>
            <h2
              style={{
                fontFamily: headingFont,
                fontSize: headingSize(62),
                lineHeight: 1.14,
                fontWeight: 700,
                margin: 0,
              }}
            >
              {slide.content.heading}
            </h2>
            <div
              style={{
                backgroundColor: surface,
                border: `2px solid ${border}`,
                borderRadius: "24px",
                padding: "36px",
                display: "flex",
                flexDirection: "column",
                gap: "22px",
              }}
            >
              {(slide.content.bullets && slide.content.bullets.length > 0
                ? slide.content.bullets
                : [slide.content.body || "Poin ringkasan utama"]
              ).map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    gap: "18px",
                  }}
                >
                  <span
                    style={{
                      color: accent,
                      fontSize: "32px",
                      fontWeight: 800,
                      lineHeight: 1.3,
                    }}
                  >
                    ✓
                  </span>
                  <p
                    style={{
                      fontSize: bodySize(29),
                      lineHeight: 1.45,
                      margin: 0,
                      fontWeight: 500,
                    }}
                  >
                    {item}
                  </p>
                </div>
              ))}
            </div>
            {slide.content.highlightPhrase && (
              <p
                style={{
                  fontSize: bodySize(28),
                  color: accent,
                  fontWeight: 700,
                  margin: 0,
                }}
              >
                {slide.content.highlightPhrase}
              </p>
            )}
          </div>
        )}

        {/* CTA VARIANTS */}
        {slide.role === "cta" && (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: isCentered ? "center" : "flex-start",
              gap: "36px",
            }}
          >
            <h2
              style={{
                fontFamily: headingFont,
                fontSize: headingSize(72),
                lineHeight: 1.1,
                fontWeight: 700,
                margin: 0,
              }}
            >
              {slide.content.heading}
            </h2>
            {(slide.content.subheading || slide.content.body) && (
              <p
                style={{
                  fontSize: bodySize(32),
                  lineHeight: 1.5,
                  color: muted,
                  margin: 0,
                  maxWidth: "820px",
                }}
              >
                {slide.content.subheading || slide.content.body}
              </p>
            )}
            <div
              style={{
                backgroundColor: accent,
                color: accentText,
                padding: "20px 42px",
                borderRadius: "999px",
                fontSize: "30px",
                fontWeight: 800,
              }}
            >
              {slide.content.highlightPhrase || "Simpan & Bagikan"} →
            </div>
          </div>
        )}
      </div>

      {/* Footer Bar */}
      <div
        style={{
          position: "relative",
          zIndex: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderTop: `2px solid ${border}`,
          paddingTop: "24px",
        }}
      >
        <span
          style={{
            fontSize: "24px",
            fontWeight: 700,
            color: text,
          }}
        >
          {handle}
        </span>
        {project.brandMeta.showSwipeIndicator && (
          <span
            style={{
              fontSize: "22px",
              color: muted,
              fontWeight: 500,
            }}
          >
            {slide.content.footerNote ||
              (slide.order < project.slides.length - 1 ? "Geser →" : "Selesai")}
          </span>
        )}
      </div>
    </div>
  );
}
