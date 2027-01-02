I lead software development for the UBC Men’s Mental Health Club, supporting 65+ members across a team of about five developers. I planned the architecture, assign work, review pull requests, run the hosting, and wrote most of the back end: sign-in, memberships, payments, and the admin panel.

The platform is the club’s main site for finding events, reading the blog, and joining online, paired with an admin panel where executives manage memberships. We built it with two goals: strengthen the club’s online presence and remove the drop-off in paying for membership.

## Why joining needed fixing

When I joined the club, becoming a member took six steps, and the second one sent you out to your bank.

```steps
Before: 6 steps
Open the form
* E-transfer the fee | In your banking app. People often stopped here.
Take a screenshot
Go back to the form
Upload the screenshot
Submit
✓ You’re a member | Once someone confirms it

Now: 2 steps
Fill in the form
Pay with Stripe | In the same tab
✓ You’re a member | Confirmed automatically
```

At events, I kept hearing “yeah, I’ll do it after.” After usually never came. People switched to their bank to send the e-transfer, got distracted, and never came back.

## How we built it

The frontend is Next.js and TypeScript, talking to a Java and Spring Boot API backed by PostgreSQL. Each runs as its own deployment, so either side can change without touching the other.

### How joining works

1. **Fill in one form.** New members don’t need an account first.
2. **Pay with Stripe.** The API saves the membership as unpaid and redirects to Stripe Checkout. The club never handles card details.
3. **Stripe confirms payment.** Stripe sends a webhook to the API, which activates the membership for a year.

Members can still choose cash or e-transfer. Those stay pending in the admin panel until an executive approves them.

### Who can do what

Users sign in with Google or a password, and every account carries a role such as member, blog editor, or admin. Spring Security enforces default-deny routing: any endpoint not explicitly marked public requires authentication and the right role, and unknown routes are rejected rather than accidentally exposed.

## Splitting it up, then putting it back

The API started as one app. In March 2026, a teammate led a move to split it into separate services for sign-in, users, memberships, and the newsletter, with an API gateway in front. RabbitMQ passed messages between services, Redis handled IP rate limiting, and each service ran on its own Railway server. The whole team was excited to build it.

It worked, but we were paying for five Java servers that sat idle most of the time for a 65+ member club. Redis made too little difference at our traffic level to justify running, and RabbitMQ was one more piece of infrastructure to maintain. In the end we agreed it was overkill for a club website.

In October 2026, I merged everything back into one app and dropped Redis and RabbitMQ. That removed about 3,100 lines and added fewer than 1,000, while keeping two things from the split:

- **The same routes.** Every API path stayed identical, so the Next.js frontend didn’t need to change.
- **Enforced module borders.** Each domain still lives in its own package, and automated architecture tests fail the build if packages import across module boundaries. If the club ever outgrows one app, we can split it again.

## Problems

- **Broken Stripe webhook signatures.** Stripe signs every webhook payload so the receiver can verify it, but our hosting proxy altered the raw request body on the way in, breaking signature checks. Now the API reads only the event ID from the incoming webhook and fetches the verified event directly from Stripe’s API, so a forged request gets nowhere.
- **Halfway sign-ups getting stuck.** If someone filled out the form and closed the tab before paying, trying again told them they already had a membership. Now the flow detects the unpaid record and takes them straight back to Stripe Checkout.

## What improved

- Paid sign-ups from the membership form rose by over 30%, from around 15 to 20 per major event.
- Card payments activate memberships automatically, eliminating manual e-transfer screenshot matching.
- Back-end hosting dropped from five Java services plus Redis and RabbitMQ down to one Spring Boot app and PostgreSQL.

### How we measured the 30%

We run the same two kickoff events every year, one in September and one in January. For each, we compared how many people submitted the membership form against how many completed payment, year over year. Paid memberships per event climbed from roughly 15 to 20 (a 33% relative increase).
