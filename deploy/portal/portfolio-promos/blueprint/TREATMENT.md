# Treatment: Cyanotype Engineering Blueprint — `/portfolio/` Legacy AI Refactoring (`blueprint`)

## 1. Three Candidate Structures (and Choice)
1. **A Sheet Through Five Revisions**: Same block stamped `REV.1` to `REV.5`. Works visually, but repeats one diagram layout across 30s.
2. **Teardown in Reverse**: Complete modern architecture erased back to a centre line. Interesting gimmick, less clear for explaining how an enterprise migrates off legacy safely.
3. **FIG. 1 Monolith Strike-Through -> FIG. 2 Strangler Fig Drafting -> FIG. 3 Four Numbered Balloons -> Approved Title Block (CHOSEN)**: Reads like a real architect's migration blueprint coming alive on cyanotype paper — shows legacy risk, concrete progressive migration, quality gates, and formal commercial scope inside one continuous drafting sheet.

## 2. Logline & Arc
- **Logline**: Refactoring mission-critical systems shouldn't rely on guesswork — blueprint-grade specifications, Strangler Fig boundaries, and 4 review gates make AI migration predictable.
- **Arc**: Setup (`0–4.5s` `FIG. 1` tangled Legacy monolith) -> Turn (`4.5–11.5s` strike-through to `FIG. 2` Strangler Fig routing with oblique extrusion depth) -> Engineering Specs (`11.5–22.5s` `FIG. 3` 4 inspection balloons + `NT$36,000 起`～`NT$120,000 起` elevation blocks) -> Verdict Stamp (`22.5–30.0s` whole-sheet pull-out & crimson `可先驗貨` stamp).

## 3. Benchmark (Grammar Only)
- **Learn from**: Patent drawings & architectural cyanotype sheets (Prussian blue sheet with coating streaks & fold creases, four white drafting weights scaled by `zoom^0.65`, numbered leader balloons, oblique paper-occluded extrusions, drafting-order reveal).
- **Do not take**: Sci-fi holographic glow, glowing grid scanlines, superhero emblems, or real patents.

## 4. Shot List & Beat Sheet (`30.0s` @ `24 fps` = `720 frames`)
| Shot | Time | Framing & Camera Move | Visual Action & Texts | Voiceover Cue |
| :--- | :--- | :--- | :--- | :--- |
| S1 | `0.0–4.5s` | Establishing pull-in from drafting cloth onto top-left of cyanotype sheet | Center lines & dashed boundary draft on; `FIG. 1 · LEGACY 單體系統` dense 45° hatched block draws (`200萬行程式`) | Line 1 (`0.5–4.3s`) |
| S2 | `4.5–11.0s` | Lateral pan across centre line (`x: -360 -> +120`) + **Oblique Extrusion (`0 -> 0.45`)** | `FIG. 1` struck through; rewritten `FIG. 2 · STRANGLER FIG 漸進遷移` splitting cleanly into `Vue 3 + TS` & `Spring Boot` oblique boxes | Line 2 (`4.8–10.2s`) |
| S3 | `11.0–17.5s` | 2× close-up push (`zoom 1.0 -> 1.45`) on lower-right assembly | Numbered drafting balloons draw on downbeats: `(1) 盤點邊界`, `(2) OpenSpec`, `(3) 回歸防護網`, `(4) 專家簽核關卡` | Line 3 (`11.0–16.5s`) |
| S4 | `17.5–23.5s` | Pan to specification elevation table (`zoom 1.45 -> 1.15`) | 3 dimensioned enterprise elevation modules draft cleanly: `L1 工作坊 NT$36,000 起` · `L2 試點 NT$120,000 起` · `L3 顧問 NT$30,000 起` | Line 4 (`17.2–22.6s`) |
| S5 | `23.5–30.0s` | **Pull-out to Whole Sheet (`zoom 0.88`) + Rubber Stamp Thump** | `23.5s` brief pause (`0.5s` breath); `24.0s` crimson stamp lands on Title Block (`公開教材・可先驗貨`); hold `6.0s` (`43-133-44-216.sslip.io/portfolio/` · `frank210@gmail.com`) | Line 5 (`23.8–28.6s`) |

## 5. Sound Design Table (`core/audio/sfx.py` + `edge-tts` `zh-TW-YunJheNeural`)
| Section | Ambience Bed | Main Foley (via `window.EV`) | Music State |
| :--- | :--- | :--- | :--- |
| S1–S2 (`0–11.0s`) | Quiet drafting room tone (-44 dB) | Crisp drafting pen scratches (`hp` filtered transient bursts) + T-square slide whoosh | Minimalist plucked chamber fifths (clean triangle/sine harpsichord-like pluck) |
| S3–S4 (`11.0–23.5s`) | Drafting room tone | Metallic tick per numbered balloon; crisp dimension lock clicks | Two-voice contrapuntal pulse ducked under voice |
| S5 (`23.5–30.0s`) | Brief breath (`23.5–24.0s` paper-only stillness) | Firm rubber stamp thump at `24.0s` | Resolving major cadence fading smoothly to `30.0s` |

## 6. Subtitle & Type Design
- Subtitles placed in open cyanotype sky areas (`#E7F0F9` double-rule translucent blueprint note box + `NOTE 01..05`), never fixed over bottom title block, plus exported to `subtitles_zh-TW.srt`.
- Traditional Chinese crisp architectural serif/sans (`"Microsoft JhengHei", "Noto Sans TC"`) + monospace specs (`Consolas`).
