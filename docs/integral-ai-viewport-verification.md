# Integral AI — Sprint 03.1 Viewport & UX Verification Report

- **Verified Date:** 2026-12-18T18:21:06.543Z
- **Console Errors:** 0
- **Layout Assertions Failed:** 0
- **100-Message Reachability:** PASS
- **Homepage Scroll Preservation:** PASS (before 420px, after 420px)

## 1. 13-Viewport Layout Matrix (Floating + Expanded)

| Viewport | Floating Fits & Composer Visible | Expanded Fits (Zero Page Scroll) | Floating Welcome Heading | Expanded Doc Overflow Y | Overflow X |
|---|---:|---:|---:|---:|---:|
| `1920x1080` | PASS | PASS | 22 px | 0 px | 0 px |
| `1820x1065` | PASS | PASS | 22 px | 0 px | 0 px |
| `1600x900` | PASS | PASS | 22 px | 0 px | 0 px |
| `1536x864` | PASS | PASS | 22 px | 0 px | 0 px |
| `1440x900` | PASS | PASS | 22 px | 0 px | 0 px |
| `1366x768` | PASS | PASS | 22 px | 0 px | 0 px |
| `1280x720` | PASS | PASS | 22 px | 0 px | 0 px |
| `1024x768` | PASS | PASS | 22 px | 0 px | 0 px |
| `768x1024` | PASS | PASS | 22 px | 0 px | 0 px |
| `430x932` | PASS | PASS | 22 px | 0 px | 0 px |
| `390x844` | PASS | PASS | 22 px | 0 px | 0 px |
| `360x800` | PASS | PASS | 22 px | 0 px | 0 px |
| `320x568` | PASS | PASS | 22 px | 0 px | 0 px |

## 2. Desktop Zoom Matrix (1366×768 Base)

| Zoom | Effective Viewport | Floating Composer Visible | Expanded Composer Visible | Expanded Doc Scroll Y | Result |
|---|---:|---:|---:|---:|---:|
| 100% | `1366x768` | PASS | PASS | 0 px | PASS |
| 125% | `1093x614` | PASS | PASS | 0 px | PASS |
| 150% | `911x512` | PASS | PASS | 0 px | PASS |
| 200% | `683x384` | PASS | PASS | 0 px | PASS |

## 3. Physical Device Keyboard Note

- Mobile web layouts (`430×932`, `390×844`, `360×800`, `320×568`), `100dvh`, `window.visualViewport` resize listeners, and React Native `SafeAreaView` + `KeyboardAvoidingView` were verified in headless Chromium and Expo bundle exports. Live hardware iOS Safari / Android Chrome IME keyboard testing should still be spot-checked on a physical phone over LAN.