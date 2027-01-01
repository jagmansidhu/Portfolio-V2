## What I did

<!-- What was it, who was it for, and what was your part? -->

I built a shared-living app for roommates and landlords that covers expenses, chores, leases and messaging.

## How I did it

<!-- The approach, the tools, and why you picked them. -->

The backend is a Java and Spring Boot REST API and the frontend is React. Each runs in its own Docker service on separate Railway servers, with Log4j for logging. JUnit and Mockito tests check how the API behaves and catch regressions before production.

## Problems

<!-- What went wrong or was hard, and how you worked it out. -->

## What improved

<!-- What changed because of it, and what you would do next. -->

Redis caching and batch queries cut API latency by 73%, from 547 to 148 ms.
