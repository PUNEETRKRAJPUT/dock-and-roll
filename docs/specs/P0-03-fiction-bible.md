# P0-03: fiction bible

**Goal.** One document, `docs/fiction.md`, that keeps the world, the people and the Hinglish voice
consistent across about 170 levels written by many agents.

**Runs Docker: no.** Files you own: `docs/fiction.md`, `scripts/check/P0-03.sh`,
`docs/handoffs/P0-03.md`.

## Decided by Puneet (2026-11-28)
A train and bus ticket booking startup in North India. Chat and story in Hinglish (Roman script);
teaching in plain English. The audience is backend interns from North India.

## Must contain (headings)
1. The company in one page (working name SeatPakki; three alternates in case of a clash).
2. The system the learner containerizes, with these exact service names: `search-api` (Node.js),
   `fare-service` (Java), `payment-mock` (Go), `ticket-worker` (Python), `web`, plus Postgres and Redis.
3. The cast: 10 to 12 people, including a patient senior platform engineer who mentors over chai, a
   stressed CTO, a frontend teammate, QA, night on-call, support lead, finance, an operator partner,
   and the earlier intern who left bad Dockerfiles behind.
4. The scale and incident calendar: at least 12 named moments (the 10:00 window, Friday homecoming,
   Holi, Diwali to Chhath, winter fog, hill weekends, board exams, wedding season, a gateway outage,
   an SMS delay, an operator onboarding, a power cut mid-deploy).
5. The route map: one real station for each of chapters 0 to 14 in a believable order from the
   plains to a hill line, plus the Finale, each with a two or three line premise.
6. Railway words for Docker ideas: 20 or more pairs, each with where the comparison breaks.
7. Voice and Hinglish style guide, with good and bad lines, the chat thread format, and three
   complete sample threads.
8. Recurring devices: the production checklist, the impact log, chai-break explainers, the earlier
   intern's leftovers, the 10:00 countdown.
9. Do and do not for level writers.

## Hard constraints
No real brands, organisations, operators, politicians or celebrities as characters or partners;
real places and festivals are fine. The fictional rush window is not called "Tatkal". Nothing
communal, casteist, sexist or regionally mocking. No gambling. No AI features in the product.
Every invented name carries "checked" with what was found, or "not checked".

## Acceptance (`scripts/check/P0-03.sh`, exit 0)
The nine headings exist; all seven service names appear; at least 10 cast rows; 16 route stops; at
least 20 word pairs; three sample threads; none of a list of banned brand names appears outside the
sentence that bans them. No Docker call in the script.

## Handoff
What was written, which names are unchecked, and the decisions the orchestrator must make.
