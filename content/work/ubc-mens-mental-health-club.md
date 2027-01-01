I lead software development for the UBC Men’s Mental Health Club. I planned the architecture, and I assign the work, review code and run the hosting. I also wrote most of the back end: sign-in, memberships, payments and the admin panel. About five of us have worked on it.

## What it is

The club’s website, where people find events, read the blog and become members. An admin panel lets the club’s team look after memberships.

We had two goals: give the club a better presence online, and make it easier to pay for a membership.

## Why joining needed fixing

When I joined the club, becoming a member took six steps, and the second one sent you to your bank.

```steps
Before: 6 steps
Open the form
* E-transfer the fee | In your banking app. People often stopped here.
Take a screenshot
Go back to the form
Upload the screenshot
Submit
You’re a member | Once someone confirms it

Now: 2 steps
Fill in the form
Pay with Stripe | In the same tab
You’re a member | Confirmed automatically
```

At events, I kept hearing “yeah, I’ll do it after.” After usually never came. People switched to their bank to send the e-transfer, got distracted and didn’t come back.

## How we built it

The site is Next.js and TypeScript. It talks to an API in Java and Spring Boot, which keeps its data in PostgreSQL. Both run on their own, so either one can change without the other.

### How joining works

1. **Fill in one form.** You don’t need an account first.
2. **Pay with Stripe.** The membership is saved as unpaid, and you go to Stripe’s checkout page. The club never sees your card.
3. **Stripe tells us it’s paid.** It sends the API a message (a webhook), and the membership turns on for a year.

People can still choose cash or e-transfer. Those wait in the admin panel until someone on the team approves them.

### Who can do what

You can sign in with Google or a password. Everyone has a role, such as member, blog editor or admin, and the API checks it before anything private. A request to an address it doesn’t know is refused.

## Splitting it up, then putting it back

The API started as one app. In March 2026 we split it into services for sign-in, users, memberships and the newsletter, with a gateway in front. RabbitMQ passed messages between them, and Redis was there to limit how many requests one address could make. Each service ran on its own server on Railway, our cloud host. A teammate led the change, and the whole team was excited to try it.

It worked, but we were paying for five Java servers that sat idle most of the time. Redis made too little difference at our size to be worth running, and RabbitMQ was one more thing to look after. In the end we agreed it was all overkill for a club website.

So in October I merged it back into one app, and Redis and RabbitMQ went with it. That removed about 3,100 lines and added fewer than 1,000. I kept two things from the split:

- **The same addresses.** The website didn’t need to change, because every API address stayed the same.
- **The same borders.** Each part still has its own package, and a test fails if they get tangled. If the club ever outgrows one app, we can split it again.

## Problems

- **Payment messages that didn’t match.** Stripe signs each message so you can tell it’s real, but our host was changing the message on the way in, which broke the signature. Now the API only takes the ID from the message, then asks Stripe for the real event. A fake message gets nowhere.
- **People stuck halfway.** If someone filled in the form but didn’t pay, trying again told them they already had a membership. Now it picks up where they left off and takes them back to the payment page.

## What improved

- The share of people who fill in the form and go on to pay rose by 30%.
- Card payments turn a membership on by themselves, so nobody has to match them up.
- The back end is one app to host instead of five, plus Redis and RabbitMQ.

### How we measured the 30%

We run the same two events every year, one in September and one in January. For each, we looked at everyone who submitted the membership form and counted how many paid and how many never did. Then we compared that with the same event the year before.
