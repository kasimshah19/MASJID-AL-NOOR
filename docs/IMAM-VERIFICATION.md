# Imam Verification Checklist — MASJID AL-NOOR (مسجد النور)

Before switching the public prayer schedule from **MANUAL** to **AUTO** mode (or publishing annual Ramadan / Hijri calendars), the Masjid Imam and Committee should review and sign off on every configuration parameter below.

---

## 1. Masjid Location & Timezone

- [ ] **Exact Coordinates Verified** *(defaults: `21.32° N, 74.57° E` — Dondaicha, Tal. Shindkheda, Dist. Dhule, Maharashtra 425408)*
  - Open Google Maps → right-click the exact masjid building → copy latitude and longitude (`Dashboard → Prayer Times → Settings & Mode`).
  - Recorded Latitude: `________________`   Recorded Longitude: `________________`
- [ ] **Timezone:** `Asia/Kolkata` (IST, no DST) confirmed.

---

## 2. Calculation Method & Juristic School

- [ ] **Fajr & Isha Horizon Angles (`calcMethod`):**
  - Default: **1 — University of Islamic Sciences, Karachi** (Fajr 18°, Isha 18°).
  - Alternatives available if preferred: MWL (18°/17°), ISNA (15°/15°), Umm Al-Qura, Egyptian, Shia Ithna-Ashari.
  - Selected Method & Reason: `______________________________________________`
- [ ] **Asr Juristic School (`school`):**
  - Default: **1 — Hanafi** (shadow = 2× object length + noon shadow).
  - Alternative: **0 — Standard / Shafi'i / Maliki / Hanbali** (1× object length).
  - Confirmed School: `______________________________________________________`

---

## 3. Azaan Precaution Offsets (`0..+30 min`) & Jamaat Rules

> **Non-negotiable safeguard:** The system enforces that no Azaan can ever be set earlier than the calculated prayer start time (`offset >= 0` minutes only).

| Prayer | Azaan Precaution (+min, 0..30) | Jamaat Mode (`FIXED` / `OFFSET`) | Value (Time or +min & Rounding) | Verified (Initials) |
| :--- | :---: | :---: | :--- | :---: |
| **Fajr** | | | *(must be < sunrise)* | |
| **Zuhr** | | | *(must be < Asr azaan)* | |
| **Asr** | | | *(must be < Maghrib / sunset)* | |
| **Maghrib** | | | *(typically +3 to +5m after sunset)* | |
| **Isha** | | | *(masjid cap ≤ 23:59)* | |

---

## 4. Jumu'ah Sessions (`<= 3` total)

- [ ] Primary **Jumu'ah** (configured on `Dashboard → Prayer Times`):
  - Azaan: `______`   Khutbah Start: `______`   Jamaat: `______`
- [ ] **Extra Jumu'ah Sessions** *(optional, max 2 additional, configured on `Settings & Mode`)*:
  - Session 2 Label & Times: `_____________________________________________`
  - Session 3 Label & Times: `_____________________________________________`
- [ ] Confirmed all Jumu'ah Jamaat times precede Asr azaan (`jamaat < Asr azaan`).

---

## 5. Forbidden / Disliked Prayer Windows

Used as informational guidance cards on Prayer Times & TV displays (`>= 5`–`45` min):

- [ ] **Post-Sunrise (Tulu / Ishraq Buffer):** Default `15` min after sunrise (`_____ min`)
- [ ] **Solar Noon (Zawal Buffer):** Default `10` min before solar Dhuhr (`_____ min`)
- [ ] **Pre-Sunset (Ghurub Buffer):** Default `20` min before Maghrib / sunset (`_____ min`)

---

## 6. Ramadan Schedule Settings

- [ ] **Sehri Precaution (`0..+30 min` subtracted from Fajr start):** Default `0` min (`_____ min`)
  - *Label clearly displayed as "Sehri Ends / Fajr Starts"; does not modify Fajr Azaan.*
- [ ] **Iftar Offset (`0..+10 min` added after Maghrib / sunset):** Default `0` min (`_____ min`)
- [ ] **Taraweeh Start Time & Rakats:** e.g. `20:45`, `20` rakats (`_______`, `_____ rakats`)

---

## 7. Hijri Calendar & Local Moon-Sighting Policy

- [ ] Global adjustment (`-2..+2` days) for unconfirmed tabular dates: `_____ days`
- [ ] **Confirmation Protocol (`Dashboard → Hijri Calendar`):**
  - By default, all Hijri months show **Expected** (`Um al-Qura` reference).
  - Once local moon sighting is announced, the Imam/Admin enters the **FIRST DAY of the month** (e.g., first roza date for Ramadan — *not* the evening of sighting) to mark the month **Confirmed** (`Confirmed`).
- [ ] **Eid Congregations (`Dashboard → Special Timings`):**
  - Confirm that Eid Jamaat times fall cleanly between `Sunrise + sunriseBuffer` and `Dhuhr`.

---

## 8. Printed Masjid Calendar vs. 7-Day Preview Comparison

Use **Compare With Printed Timetable** in `Dashboard → Prayer Times → Settings & Mode` (rows differing by more than `2` minutes are highlighted). Record the 7-day verification below before clicking **Mark as Verified by Imam**:

| Date (YYYY-MM-DD) | Fajr Start / Azaan | Sunrise | Zuhr Start | Asr Start | Maghrib / Sunset | Isha Start | Printed Match (Y/N) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Day 1: | | | | | | | |
| Day 2: | | | | | | | |
| Day 3: | | | | | | | |
| Day 4: | | | | | | | |
| Day 5: | | | | | | | |
| Day 6: | | | | | | | |
| Day 7: | | | | | | | |

---

## 9. Public Disclaimers Confirmation

- [ ] Verified Zakat Estimator displays only math outputs and the required disclaimer: *"Estimate only. Please consult your Imam or a qualified scholar."*
- [ ] Confirmed TV Kiosk screen (`/tv`) displays at 1080p with zero clipping and clear Expected/Confirmed date indicators.

---

## Sign-Off

| Role | Name | Signature | Date |
| :--- | :--- | :--- | :--- |
| **Imam** | | | |
| **Mutawalli / Admin** | | | |
