I work on two projects at Providence Health Care. One is a desktop app that automates data entry for a cardiac arrest registry. The other is a dashboard that helps researchers follow the people in a smartwatch study.

## The data entry app

### What it is

An Electron app that cuts down the data researchers type in by hand, so there are fewer mistakes and the data is better. The automation is written in Python and React, and it saves the research group 20 hours of manual entry a week.

### How we built it

We spent the first two to three weeks learning the entry process: how it was being done, where it went wrong, and what would be easiest to automate first. Then we worked through the fields in order of how much judgement they need.

1. **Fields that need no human judgement.** Numbers, names, addresses and anything else that can be copied straight across.
2. **Fields that need context.** The medicine used and the CPR given, for example. They’re on the page, but you have to read the summary to know whether what you’ve found is right. I’m prototyping a local LLM pipeline for these, with deterministic checks on what it returns.

Validation runs alongside. It checks around 20 patient entries a day against the registry’s rules.

<!-- More to come: step 3 onwards, and how the app is put together. -->

### Problems

- **Security.** We develop with synthetic data only, and everything has to run locally. That ruled out a web app, which is why it’s a desktop one.
- **Workflow defects.** I tracked these down with clinical staff and an outside software contractor, and shipped the interface and backend fixes in rounds.

### What improved

- Record formatting errors fell by 52%.
- Year-over-year data accuracy improved by 78%.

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
