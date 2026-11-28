# Treatment: Dark Tech Keynote — `/portfolio/` Enterprise AI Consulting Promo (`dark-keynote`)

## 1. Three Candidate Structures (and Choice)
1. **Release Checklist Countdown**: Ticking down 5 stages of an enterprise release until "Shipped". Strong rhythm, slightly weak on contrasting *why* teams get stuck today.
2. **Side-by-Side Split Screen**: Old manual chaos on the left vs AI-assisted team on the right for 30s. High contrast, but squeezes typography and UI cards at 1080p when subtitles sit below.
3. **Accumulation Storm -> Freeze & Snap-Grid Collapse -> Giant Numeral -> Tier Reveal (CHOSEN)**: Mirrors the style's strongest native moves — starts with generated PR/bug overload in crimson noise, freezes to digital zero silence, snaps chaos along curved trails into a clean 4-gate engineering architecture on dark stage, then pays off with enterprise service tiers and proof link.

## 2. Logline & Arc
- **Logline**: Every engineering team wants AI coding speed without unmaintainable chaos — Frank's battle-tested 2M-line refactoring specs and 4-gate Multi-Agent workflows turn noise into shippable enterprise architecture.
- **Arc**: Setup (`0–7.5s` PR storm & brittle diffs) -> Turn (`7.5–9.0s` Freeze & snap-grid collapse, red vanishes forever) -> Proof & Offerings (`9.0–25.0s` 2,000,000+ lines metric -> 4-gate sweep -> 3 pricing tiers) -> Ending (`25.0–30.0s` calm cursor + portfolio proof & consultation CTA).

## 3. Benchmark (Grammar Only)
- **Learn from**: Modern developer tool launch films (near-black atmospheric stage, 48px hairline grid, 1 luminous electric accent `#60A5FA`, one giant stat screen without competing caption overlay, crisp bottom toast captions).
- **Do not take**: Brand logos, hardware mocks, traffic-light window controls, or real third-party product UIs.

## 4. Shot List & Beat Sheet (`30.0s` @ `24 fps` = `720 frames`, `120 BPM` / `0.5s` beat)
| Shot | Time | Framing & Camera Move | Visual Action & Texts | Voiceover Cue |
| :--- | :--- | :--- | :--- | :--- |
| S1 | `0.0–3.0s` | Locked extreme close-up (`zoom 1.45 -> 1.15`) | Single dark UI diff card, blinking caret, red `UNREVIEWED PR` pill trembles | Line 1 (`0.5–4.1s`) |
| S2 | `3.0–7.5s` | Continuous log pull-back (`zoom 1.15 -> 0.58`) | 18 generated notification/PR conflict windows multiply on beat with crimson noise badges | Line 1 ends, Line 2 (`4.4–7.4s`) |
| S3 | `7.5–9.0s` | **Freeze + Whip Snap-Collapse** | `7.5–8.1s` Freeze (digital zero silence); `8.1–9.0s` red disappears forever, panels curve-fly into central `#60A5FA` gate | Silence -> click/whoosh |
| S4 | `9.0–13.5s` | Locked stage center reveal | Giant scrambled numeral resolves to `2,000,000+` (`行系統 AI 重構方法論 · 先看教材再合作`); NO toast overlay | Line 3 (`9.3–13.1s`) |
| S5 | `13.5–19.0s` | Slow lateral track (`x: -180 -> +180`) + light sweep | 4 raised dark cards illuminate in sequence: `OpenSpec` / `Strangler Fig` / `Skills Hooks` / `4 道專家簽核` | Line 4 (`13.6–18.4s`) |
| S6 | `19.0–25.0s` | Pull-out snap grid (`zoom 0.92 -> 1.0`) | 3 enterprise pricing cards lock onto grid: `L1 工作坊 NT$36,000 起`, `L2 試點 NT$120,000 起`, `L3 顧問 NT$30,000 起` | Line 5 (`19.0–24.2s`) |
| S7 | `25.0–30.0s` | Wide quiet end card (`5.0s` hold) | Glowing cursor dot rests on `預約 30 分鐘免費需求對齊` · `43-133-44-216.sslip.io/portfolio/` · `frank210@gmail.com` | Line 6 (`24.6–28.6s`) |

## 5. Sound Design Table (`core/audio/sfx.py` + `edge-tts` `zh-TW-YunJheNeural`)
| Section | Ambience Bed | Main Foley (via `window.EV`) | Music State |
| :--- | :--- | :--- | :--- |
| S1–S2 (`0–7.5s`) | Subtle dark room noise floor (-42 dB) | Scattered micro clicks & alert ticks on spawned cards | Tense low 120 BPM sine pulse |
| S3 (`7.5–8.1s`) | **Digital zero silence** (`0.6s`) | Single sharp snap + whoosh at `8.1s` | Cut cleanly to zero, resume with warm fifth chord |
| S4–S6 (`9.0–25.0s`) | Soft cool air pad (-36 dB) | Unison clean glass taps & felt mallet thumps (`thump` + `ding` scaled soft) | Ordered harmonic process chord ducked -10 dB under voice |
| S7 (`25.0–30.0s`) | Soft resolving tail fade | Final soft lock chime at `25.0s` | Gentle sustained root fading to `30.0s` |

## 6. Subtitle & Type Design
- Traditional Chinese sans (`"Microsoft JhengHei", "Noto Sans TC", sans-serif`) + Inter/Mono via `/core/fonts/fonts.css` & `"Consolas", ui-monospace`.
- Captions rendered as dark translucent bottom-center toast pill (`max-width: 1120px`, `#60A5FA` live speaking dot), suppressed during S4 (`9.0–13.5s`) giant numeral, exported to `subtitles_zh-TW.srt`.
