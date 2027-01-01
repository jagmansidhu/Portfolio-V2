## What I did

<!-- What was it, who was it for, and what was your part? -->

I automated how cardiac arrest data gets into a national registry, using Python and React. It saves the clinical research group 20 hours of manual entry a week.

One of my projects there is a desktop app for data entry, which I’m building in Electron.

## How I did it

<!-- The approach, the tools, and why you picked them. -->

### The data entry app

<!-- You said you'll write more here: how the app is put together, what a data entry session looks like, why Electron over the alternatives. -->

It had to be a local app. The constraints below ruled out anything that sends data elsewhere.

### Validation

I built validation and error-checking pipelines that enforce the registry’s schemas on around 20 patient entries a day.

### Clinical summaries

I’m prototyping a localized LLM pipeline that extracts clinical summaries, with deterministic validation on what it returns.

## Problems

<!-- What went wrong or was hard, and how you worked it out. -->

### Security

<!-- The other constraints, and what each one made harder. -->

- **Synthetic data only.** Everything is developed with synthetic data.
- **Everything stays local.** All of the work has to happen on the machine itself.

### Workflow defects

I investigated workflow defects with clinical staff and an external software contractor, and shipped the interface and backend fixes in rounds.

## What improved

<!-- What changed because of it, and what you would do next. -->

- Record formatting errors fell by 52%.
- Year-over-year data accuracy improved by 78%.
