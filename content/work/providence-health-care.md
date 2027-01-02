At Providence Health Care, I work with a clinical research group on two tools tied to out-of-hospital cardiac arrest research. One is a desktop app that automates data entry into a national cardiac arrest registry. The other is a nightly dashboard that tracks wear time and cardiac-event alerts in a smartwatch study.

Both projects are active, so parts are still evolving. I work alongside an outside software contractor on the data entry app, focusing on the narrative extraction rules, cross-stack fixes, and local LLM evaluation. On the smartwatch study, I built the automated data pipeline and dashboard.

## The data entry app

Clinical researchers abstract emergency medical services (EMS) cases into a national registry so they can study cardiac arrest treatments and survival. Before automation, staff had to read through multiple paramedic PDFs per case and type every field into the registry by hand.

The app is an Electron desktop tool with a React interface and a Python extraction backend. Instead of replacing human review, it pre-fills the deterministic fields, checks structured tables against the paramedic’s written narrative, and flags only the disagreements for a reviewer to settle.

### Inputs and workflow

Each cardiac arrest call starts with a dispatch ticket. Fire crews usually arrive first, followed by a basic life support (BLS) crew and then an advanced life support (ALS) crew, since there are more BLS units on the road. We don’t receive fire reports, so each case is built from the dispatch spreadsheet, the BLS and ALS paramedic PDFs, and an optional defibrillator export with shock and ECG timestamps.

From each paramedic report, we pull four sections: patient information, the cardiac arrest table, the procedures table, and the free-text narrative written by the crew.

To learn where manual entry actually broke down, I spent my first two to three weeks entering cases by hand. Seeing the real reports firsthand shaped the order we automated things in:

1. **Copy what needs no judgement.** Move names, dates, addresses, and event identifiers straight across.
2. **Cross-check tables against the narrative.** Most treatments live in the two structured tables, but crews sometimes miss a shock or log the wrong time there. Checking the narrative catches those gaps.
3. **Parse common phrasing with rules.** Crews repeat the same clinical shorthand, such as `[Treatment] @ HH:MM`. Writing explicit rules for those patterns is what runs in production today.
4. **Cover the rest with a local LLM.** Free-form narratives that break those patterns are handled by the local model prototype below.

The app never resolves a conflict silently. Whenever two sources disagree, it shows both values with their quotes and lets the reviewer pick.

### Learning cardiac arrest care

I came in with no experience in healthcare, let alone cardiac arrest care. So alongside the data entry, I spent those first few weeks learning how a cardiac arrest is treated: who arrives, what each crew can do, and in what order.

```steps
Who arrives, and what they add
Fire | CPR and an AED
Primary care paramedics (BLS) | The same, plus an i-gel airway, saline and an IV or IO line
Advanced care paramedics (ALS) | Advanced cardiac life support (ACLS), including epinephrine

When epinephrine is given
During the arrest | 1 mg every 3 to 5 minutes
The pulse comes back (ROSC) | The 1 mg doses stop
After ROSC | Small push doses or an infusion, to keep blood pressure up
```

An IO line goes into bone when a vein is hard to reach. Primary care paramedics can place one, but often don’t until ALS is on scene. ROSC is the return of spontaneous circulation.

Not every call follows this order, but most do, so it tells me what a correct record should look like.

Epinephrine is the best example. It’s one drug with two jobs, and the registry records them separately. Knowing the flow gave me two rules:

- **The dose decides which job it was.** 1 mg or more counts toward the arrest total. Anything smaller, or an infusion, counts as care after ROSC.
- **Small doses come after ROSC.** If one is timed before the pulse came back, the time is probably wrong. The app drops the time but still records that the dose was given.

To someone who doesn’t know the field, both are just “epi” with a time beside it, and the mistake would go straight into the registry. This is one of many places where learning the medicine decided what the app should do.

### Rules from real narratives

Working through reports turned up dozens of writing habits and edge cases. Each one became a rule in Python. Below are a few representative examples (with invented text):

**Clinical shorthand**

- **One treatment, many names.** `Epi`, `epinephrine`, and `adrenaline` map to the same drug; `i-gel`, `LMA`, and `King airway` map to the same airway category.
- **Unstated procedures.** `18g left AC` records an IV without ever using the word "IV", because it names a needle gauge and a vein location on the arm.
- **Numbers that look like times.** Timestamps appear as `10:12`, `1012`, or `@ 1012`, before or after a treatment, while doses and concentrations like `1000 ml` or `1:10,000` are filtered out.

**False positives in plain English**

- **Attempted, not completed.** `Unable to get IV access` mentions an IV, but none was placed.
- **Shared words, different meanings.** `Septic shock` is a diagnosis and `shock advised` is a device prompt. Neither counts as a delivered defibrillation shock.
- **Witnessed vs. unwitnessed.** `Wife saw him collapse` marks a witnessed arrest; `Found by wife` does not.

**Timeline sanity checks**

- **Impossible times and midnight rollovers.** A treatment cannot happen before the 911 call or after resuscitation stopped, and `00:05` comes after `23:55`, not a day earlier. If a timestamp fails sanity checks, the app leaves it blank and warns the reviewer.
- **Multi-crew overlap.** When two crews paste the same narrative text, it counts as one source instead of two agreeing. If two sources differ by two minutes or less on a timestamp, the app takes the earlier time without interrupting the reviewer.

### Architecture

Electron provides the desktop shell and React renders the review screens. Behind them, a local Express server binds only to loopback on the same machine, passes PDFs to Python, and returns structured extraction results.

1. **Load files.** The researcher selects the paramedic PDFs, dispatch spreadsheet, and any defibrillator data.
2. **Extract text and tables.** Python reads each PDF with PyMuPDF. Anything unreadable stays blank instead of being guessed.
3. **Group by call.** Records sharing an event number are merged, since one cardiac arrest often spans several crews and files.
4. **Resolve mismatches.** For every disagreement, the reviewer sees both options alongside the exact quote and its location in the PDF. Export stays locked until every conflict has an answer.
5. **Validate and export.** The app converts answers into registry codes, checks timestamp rules, and writes a single import file. Nothing leaves the machine over a network; the researcher uploads the export themselves.

Every release runs the test suite in GitHub Actions before building the Windows installer.

### Constraints and impact

The hardest constraint is privacy: patient records cannot leave local machines, and development happens entirely on synthetic data. I saw real reports while entering data, but I can’t use them to build or test the app. That made edge cases harder to reproduce, so I worked with clinical staff and the outside contractor to track down workflow bugs across the React UI, Express bridge, and Python parser in iterative rounds.

With the rule-based pipeline in place, researchers no longer transcribe every field from scratch. Deterministic values pre-fill automatically, mismatch review jumps straight to the supporting quote in the PDF, and the validator checks roughly 20 patient entries a day against the national registry’s schema and timing rules before export.

## The local AI model

Pattern rules handle structured shorthand well, but free-text paramedic narratives still slip past them. To catch those remaining cases, I’m prototyping a local LLM extraction step. Researchers aren’t using it in production yet.

Because the reports are confidential, nothing can be sent to a cloud API. The model has to run locally on a researcher’s own workstation, which may be low- or mid-range hardware. Since the job is extracting structured facts rather than open-ended writing, I focused on 7B to 9B open-weight models running locally through Ollama: **Ministral 3 8B**, **Qwen3.5 9B**, **Mistral 7B**, and **Qwen2.5 7B**, all out of the box with no fine-tuning.

### Benchmark setup

- **Synthetic test set.** I generated 64 synthetic paramedic reports with ground-truth answer keys: 32 to tune the prompts and 32 held out to score the models.
- **326 target facts.** Every model answered the same extraction questions (arrest details, drug doses, shocks, airway, and timestamps) using its best-performing prompt layout.
- **Mandatory source quotes.** Every extracted answer must include an exact quote from the narrative. Deterministic Python code verifies that the quote actually exists in the text and contains the extracted number or timestamp; otherwise the answer is dropped.
- **33 deliberate conflicts.** I planted 33 disagreements between the tables and narratives to measure how reliably each model caught real discrepancies without crying wolf.

### Results and trade-offs

```bars
Right answers, of 326
* Ministral 3 8B | 296
Qwen3.5 9B | 280
Mistral 7B | 257
Qwen2.5 7B | 247

Wrong or made-up answers
* Ministral 3 8B | 6
Qwen3.5 9B | 18
Mistral 7B | 15
Qwen2.5 7B | 16

Mismatches caught, of 33
* Ministral 3 8B | 30
Qwen3.5 9B | 28
Mistral 7B | 22
Qwen2.5 7B | 24

False alarms
* Ministral 3 8B | 5
Qwen3.5 9B | 12
Mistral 7B | 11
Qwen2.5 7B | 12
```

Ministral 3 8B led on every accuracy metric, producing a third as many wrong answers as Qwen3.5 9B. The catch is latency: Qwen3.5 runs in half the time.

```bars
Seconds per report, on an M2 MacBook
* Ministral 3 8B | 111
Qwen3.5 9B | 55
Mistral 7B | 104
Qwen2.5 7B | 72
```

The quote-verification layer mattered almost as much as model choice. Dropping unverified claims cut Ministral’s wrong answers from 27 down to 6, at the cost of 12 correct answers. In a clinical registry, a blank field that a human checks is much safer than a quiet hallucination.

```bars
Ministral’s wrong answers
Without checks | 27
* With checks | 6

Ministral’s right answers, of 326
Without checks | 308
* With checks | 296
```

Stacking systems blindly didn’t help either. Running the regex patterns and Ministral together caught only 1 additional mismatch, while doubling false alarms from 5 to 10. Every false alarm creates manual review work.

One caveat on these numbers: I also refined the verification checks while looking at the 32 scoring reports, so the true out-of-sample scores are likely a bit lower.

### Current choice

**Ministral 3 8B** is the current lead because it had the fewest wrong answers and false alarms while catching 30 of 33 planted mismatches. Waiting nearly two minutes per report is acceptable if it saves reviewers from untangling bad flags.

Before integrating it into the desktop app, I still need to benchmark inference speed on slower office machines (with **Qwen3.5 9B** as the faster fallback) and tighten the verification safeguards so false alarms stay low.

## The smartwatch dashboard

The second project supports a cardiac arrest and heart-rate monitoring study where participants wear smartwatches that raise alerts when they detect a possible cardiac event. Researchers needed a clear daily view of how consistently participants were wearing their watches and which alerts were firing.

### Nightly pipeline

A scheduled job runs every night on in-house servers in three stages:

1. **Collect.** Headless Playwright logs into the study’s web portal and downloads only the exports added since the last run.
2. **Clean.** pandas converts raw sensor streams into intervals of worn, unworn, and unrecorded time, then rolls them up into hourly totals.
3. **Report.** Plotly builds an interactive single-page report with filters by participant and week.

The report stays on the internal servers and is accessed privately over a Tailscale VPN.

### Edge cases and findings

- **No vendor API.** The study portal exposes no API, so Playwright automates the browser flow directly. Changes are tested against a local stand-in copy of the site so scraper updates never hit production data.
- **Large, overlapping exports.** Sensor dumps arrive with duplicate intervals, gaps, and file sizes over 3 GB. The cleaner reads large files in chunks and deduplicates overlapping timestamps so wear time is never double-counted.
- **Delayed watch syncs.** Watches don’t always upload immediately, so every nightly run re-reads the past three days of alerts to pick up late arrivals.

Putting wear time and alerts in one place gave researchers visibility into drop-offs and sync problems early enough to follow up with participants. It also surfaced concrete hardware pain points in the data, such as optical heart-rate sensors producing much higher false alert rates for participants with darker skin tones.
