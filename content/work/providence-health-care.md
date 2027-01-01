I work on two projects at Providence Health Care. One is a desktop app that automates data entry for a cardiac arrest registry. The other is a dashboard that helps researchers follow the people in a smartwatch study.

Both are still in progress, so some details may have changed since I wrote this. I confirmed the data entry app’s results myself, using realistic synthetic data.

## The data entry app

### What it is

An Electron app that cuts down the data researchers type in by hand, so there are fewer mistakes and the data is better. The automation is written in Python and React.

### What goes in

It starts with a call, which creates a dispatch ticket. Fire usually arrives first, then a basic life support (BLS) crew, then an advanced life support (ALS) crew, because there are more BLS crews than ALS ones. We don’t get the fire reports, so we work from the dispatch ticket and the BLS and ALS reports.

Each report has many sections. We need four: patient information, the cardiac arrest table, the procedures table, and the narrative, which is the paramedic’s own account of what happened.

### How we built it

We spent the first two to three weeks learning the entry process: how it was being done, where it went wrong, and what would be easiest to automate first. Doing the data entry myself is what showed me the patterns, and I figured building those in would be the fastest way to make a difference.

1. **Copy what needs no judgement.** Numbers, names, addresses and anything else that can go straight across.
2. **Check the tables against the narrative.** Most of the treatment details are in the two tables. But a table can miss a shock or have the wrong time, so for the best data we compare it with what the paramedic wrote.
3. **Read the narrative with patterns.** Crews often write a treatment the same way, like `[Treatment] @ HH:MM`, so I wrote rules for every pattern I knew. This is what researchers use today.
4. **Read the rest with a local LLM.** Not every report follows a pattern. This is the part I’m working on now.

The app never settles a mismatch by itself. It shows the reviewer both versions, and they choose.

### Patterns I found

The more reports I worked through, the more habits I noticed in how crews write. Each one became a rule. The examples here are made up.

**How things are written**

- **One treatment, many names.** Epi, epinephrine and adrenaline are the same drug. An i-gel, an LMA and a King airway are all the same kind of airway.
- **A treatment that’s never named.** `18g left AC` means an IV, because it gives a needle size and a spot on the arm.
- **Times in any format.** `10:12`, `1012` and `@ 1012` all count, before or after the treatment. In `Epi given 1012, ROSC at 1020`, the epi gets 10:12 and the return of a pulse (ROSC) gets 10:20.
- **Numbers that only look like times.** `1000 ml` and `1:10,000` are an amount and a concentration, so they’re skipped.
- **Totals in shorthand.** `epi x3`, `3 rounds of epi` and `epi 3 mg total` all mean three doses.

**What the words really mean**

- **Tried, but not done.** `Unable to get IV access` mentions an IV, but nobody got one in.
- **Same word, different meaning.** `Septic shock` is a condition and `shock advised` is only a prompt. Neither one is a shock that was given.
- **Seen or found.** `Wife saw him collapse` is a witnessed arrest. `Found by wife` isn’t.
- **Expected, not happened.** `ROSC expected` doesn’t mean the pulse came back.

**What makes sense together**

- **Order of events.** A treatment can’t come before the 911 call, or after the crew stopped resuscitation. If it does, the app leaves the time blank and warns the reviewer.
- **Past midnight.** 00:05 comes after 23:55, not almost a day before it.
- **Close enough.** When the only difference is a time, and it’s two minutes or less, the app uses the earlier one and doesn’t ask.
- **Narratives leave things out.** If one lists fewer doses or shocks than the tables, that’s normal. The app only asks when it lists more.
- **Copied narratives.** When two crews’ reports share the same text, it counts as one source, not two that agree.

### How it’s put together

Electron gives it a window, and React draws the screens. Behind them, a small Express server runs on the same computer and only answers that computer. It passes the PDFs to Python and gets the data back.

1. **Load the files.** The researcher adds the report PDFs, the dispatch spreadsheet and the defibrillator data.
2. **Read the PDFs.** Python uses PyMuPDF to pull out the text, sections and tables. If it can’t read something, it leaves it blank instead of guessing.
3. **Match them up.** Everything with the same event number is joined, because one call can have several crews and several reports.
4. **Settle what disagrees.** The reviewer sees each version with a quote, and can see where it is in the PDF. They can’t continue until every mismatch has an answer.
5. **Export.** The app turns the answers into the registry’s codes, checks the times, and saves one file. The researcher imports it themselves, so nothing is sent from the app.

Each release has to pass every test before GitHub Actions builds the Windows installer.

### Problems

- **Security.** We develop with synthetic data only, and everything has to run locally. That ruled out a web app, which is why it’s a desktop one.
- **Workflow defects.** I tracked these down with clinical staff and an outside software contractor, and shipped the interface and backend fixes in rounds.

### What improved

- Manual entry time saved: {pending}
- Drop in record formatting errors: {pending}
- Gain in data accuracy: {pending}

Validation also checks around 20 patient entries a day against the registry’s rules.

## The AI model

This is the last step of the data entry app: a model that reads the narratives my patterns can’t. Researchers aren’t using it yet.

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

Ministral is the most accurate, with a third as many wrong answers as Qwen3.5. But Qwen3.5 takes half the time.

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

More isn’t always better, though. Using the patterns and Ministral together caught one more mismatch, but doubled the false alarms from 5 to 10. Every false alarm is something a reviewer has to clear.

These scores are probably a little high, because I also adjusted the checks using the 32 scoring reports. Next I’m adding more safeguards, before the model becomes part of the comparison.

### My choice for now

I’m going with **Ministral 3 8B**. It had the fewest wrong answers and false alarms, and caught the most mismatches. It’s also the slowest, at almost two minutes a report, but I’d rather wait longer than have a reviewer clear up more mistakes.

It isn’t final. I still need to see how it runs on slower computers, and if it takes too long, Qwen3.5 is the backup. Ministral only joins the app if it catches more than the patterns do, without adding false alarms.

<!-- More to come: the final choice of model. -->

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

- Increase in data collected: {pending}
