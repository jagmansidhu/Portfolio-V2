I lead software development for the UBC Men’s Mental Health Club. I planned the architecture, and I assign the work, review code and run the hosting. I also wrote most of the back end: sign-in, memberships, payments and the admin panel. About five of us have worked on it.

## What it is

The club’s website, where people find events, read the blog and become members. An admin panel lets the club’s team look after memberships.

Before this, people filled in a form and sent an e-transfer, then someone had to match the two by hand. I wanted joining to take one visit, with nobody checking payments in the middle.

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

The API started as one app. In March 2026 we split it into services for sign-in, users, memberships and the newsletter, with a gateway in front. Redis was there to limit how many requests one address could make, and RabbitMQ passed messages between the services. A teammate led that change.

It worked, but it meant hosting five apps, Redis and RabbitMQ for a club website. That cost more than we needed to spend, and one sign-up now depended on several apps talking to each other.

So I merged it back into one app, and Redis and RabbitMQ went with it. That removed about 3,100 lines and added fewer than 1,000. I kept two things from the split:

- **The same addresses.** The website didn’t need to change, because every API address stayed the same.
- **The same borders.** Each part still has its own package, and a test fails if they get tangled. If the club ever outgrows one app, we can split it again.

If I did it again, I’d start with one well-organized app and only split it when something forced us to.

## Problems

- **Payment messages that didn’t match.** Stripe signs each message so you can tell it’s real, but our host was changing the message on the way in, which broke the signature. Now the API only takes the ID from the message, then asks Stripe for the real event. A fake message gets nowhere.
- **People stuck halfway.** If someone filled in the form but didn’t pay, trying again told them they already had a membership. Now it picks up where they left off and takes them back to the payment page.

## What improved

- Conversion rates rose by 30% compared with the old way of joining.
- Card payments turn a membership on by themselves, so nobody has to match them up.
- The back end is one app to host instead of five, plus Redis and RabbitMQ.

<!-- To add: what merging back saves each month, and how the 30% was counted. -->
