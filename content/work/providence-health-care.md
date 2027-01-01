I work on two projects at Providence Health Care. One is a desktop app that automates data entry for a cardiac arrest registry. The other is a dashboard that helps researchers follow the people in a smartwatch study.

## The data entry app

### What it is

An Electron app that cuts down the data researchers type in by hand, so there are fewer mistakes and the data is better. The automation is written in Python and React, and it saves the research group 20 hours of manual entry a week.

### What goes in

It starts with a call, which creates a dispatch ticket. Fire usually arrives first, then a basic life support (BLS) crew, then an advanced life support (ALS) crew, because there are more BLS crews than ALS ones. We don’t get the fire reports, so we work from the dispatch ticket and the BLS and ALS reports.

Each report has many sections. We need four: patient information, the cardiac arrest table, the procedures table, and the narrative, which is the paramedic’s own account of what happened.

### How we built it

We spent the first two to three weeks learning the entry process: how it was being done, where it went wrong, and what would be easiest to automate first. Doing the data entry myself is what showed me the patterns, and I figured building those in would be the fastest way to make a difference.

1. **Copy what needs no judgement.** Numbers, names, addresses and anything else that can go straight across.
2. **Check the tables against the narrative.** Most of the treatment details are in the two tables. But a table can miss a shock or have the wrong time, so for the best data we compare it with what the paramedic wrote.
3. **Read the narrative with patterns.** Crews often write a treatment the same way, like `[Treatment] @ HH:MM`, so I wrote rules for every pattern I knew.
4. **Read the rest with a local LLM.** Not every report follows a pattern. This is the part I’m working on now.

The app never settles a mismatch by itself. It shows the reviewer both versions, and they choose.

### Choosing a model

The reports are confidential, so they can’t go to a cloud or AI provider. The model has to run on the researcher’s own computer, and that computer may be a low or mid-range one.

That pointed me to open-weight models with 7 to 9 billion parameters. The job is to pull facts out of text, not to write or reason at length, so a small model should be enough. I compared four, and ran them with Ollama: Ministral 3 8B, Qwen3.5 9B, Mistral 7B and Qwen2.5 7B. None of them were trained further.

### How I tested them

- **Invented reports.** AI wrote 64 synthetic reports, each with an answer key. I used 32 to work out the questions and 32 to score the models.
- **The same questions.** Every model was asked about the arrest and the treatments, such as doses, shocks, airway and times. That came to 326 answers. Each model used whichever prompt order suited it best.
- **Proof for every answer.** The model has to quote the words its answer came from. Code then checks that the quote is really in the narrative and contains the time or number. If it doesn’t, the answer is thrown out.
- **Hidden mismatches.** In 33 places the narrative disagreed with the tables on purpose, to see which ones got caught.

### Results so far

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

Ministral is the most accurate, with a third as many wrong answers as Qwen3.5. But Qwen3.5 takes half the time, so I’m still testing both.

```bars
Seconds per report, on an M2 MacBook
* Ministral 3 8B | 111
Qwen3.5 9B | 55
Mistral 7B | 104
Qwen2.5 7B | 72
```

The checks on each quote matter as much as the model. They cut Ministral’s wrong answers from 27 to 6 and cost it 12 right ones. I’ll take that trade, because a wrong value does more harm than a blank one.

```bars
Ministral’s wrong answers
Without checks | 27
* With checks | 6

Ministral’s right answers, of 326
Without checks | 308
* With checks | 296
```

These scores are probably a little high, because I also adjusted the checks using the 32 scoring reports. Next I’m adding more safeguards, before the model becomes part of the comparison.

<!-- More to come: the final choice of model, and how the app is put together. -->

### Problems

- **Security.** We develop with synthetic data only, and everything has to run locally. That ruled out a web app, which is why it’s a desktop one.
- **More isn’t always better.** Using the patterns and Ministral together caught one more mismatch, but doubled the false alarms from 5 to 10. Every false alarm is something a reviewer has to clear.
- **Workflow defects.** I tracked these down with clinical staff and an outside software contractor, and shipped the interface and backend fixes in rounds.

### What improved

- Record formatting errors fell by 52%.
- Year-over-year data accuracy improved by 78%.

Validation also checks around 20 patient entries a day against the registry’s rules.

## The research dashboard

### What it is

A dashboard that shows researchers how much each person is wearing their watch and what alerts it has raised. The goal is to make that information easy to get to.

### How we built it

A scheduled job runs every night on in-house servers, in three steps.

1. **Collect.** Playwright signs in to the study’s data website in a browser with no window, and downloads only what’s new since the last run.
2. **Clean.** pandas turns the raw sensor recordings into stretches of time when the watch was on, off or not recording, then into totals for each hour.
3. **Report.** Plotly builds the charts into a single page, with filters for person and week.

Tailscale handles the hosting and VPN access to the servers.

### Problems

- **No API.** The data website doesn’t give us one, so the job has to use the site the way a person would. It’s tested against a stand-in copy of the site, so changes can be checked without touching the real one.
- **Messy recordings.** Exports overlap, arrive twice and have gaps, and some are over 3 GB. Large files are read in pieces, and overlapping time is only counted once.
- **Late alerts.** Watches don’t always sync straight away, so each run reads the last three days of alerts again to catch any that arrived late.

### What improved

The data now shows us where the biggest pain points are. For example, people with darker skin tend to have much higher false alert rates. It also shows how much the watches are worn and how much data we’re collecting.

<!-- To do: add how much data collection has gone up, once the numbers are checked. -->
