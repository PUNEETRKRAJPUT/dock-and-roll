# Dock and Roll: the fiction bible

This file fixes the story world for every level writer: the company, the system, the people, the calendar, the map, the metaphors and the voice. It does not teach Docker; the curriculum and level specs do that. Read sections 3, 7 and 9 before writing any chat thread.

Order of authority: the owner's brief, then this file, then a level's own text. If the game's code and this file disagree about what a service does, the code wins; report the mismatch instead of writing around it. Every number here is a story number, invented for the fiction and kept consistent on purpose.

## 1. The company in one page

**SeatPakki** sells confirmed seats on inter-city buses and on inter-city trains run by a handful of private operator partners. It is a website and a light mobile web app, in Hindi and English. Its one promise is on every ticket: **"Seat pakki, ya paisa wapas."** If the seat you paid for is not there when you board (bus cancelled, seat double-sold, vehicle swapped for a smaller one), the refund starts by itself, with no form and no phone call, and reaches you within 24 hours.

**Where it came from.** Garima Rai and Shashwat Mishra grew up in Gorakhpur and studied together. Three years ago they travelled home for Chhath on a bus ticket bought from an agent near Anand Vihar. The seat had been sold twice. They stood in the aisle for fourteen hours, and the agent's phone stayed switched off. SeatPakki is their answer to that night, and the promise is the reason operators and users both trust it.

**Where it is.** A second-floor office in Sector 62, Noida, above a photocopy shop, with a chai tapri at Gate 2. Twelve people: two founders, four engineers, one QA engineer, a support lead with two support agents, one finance and operations person, and the learner.

**What it sells through whom.** 41 bus operators, most of them family firms with 15 to 60 buses that ran on paper charts and phone calls until SeatPakki onboarded them, and two private inter-city train operators that run their own chair-car trains and sell their own seats. Named partners: **Jhumka Roadlines** (Bareilly; UP and Kumaon routes), **Buransh Travels** (Haldwani; hill routes), **Sarson Safar** (Ludhiana; joins during the story), **Purvaiya Intercity** (trains on the Delhi, Lucknow, Gorakhpur, Patna corridor) and **Doab Intercity** (trains on the Delhi, Kanpur, Prayagraj corridor). SeatPakki never touches the national railway's own booking system, and no level may suggest it does.

**Who uses it.** People who live in Delhi-NCR and belong somewhere else. Recurring user types for complaint screenshots (use first names only, vary them, never make community the point):
- a nursing student going from Delhi to Darbhanga twice a year;
- a factory worker in Manesar going home to Azamgarh for Chhath;
- a family booking 45 seats for a wedding party to Sikar;
- four college friends going to the hills on a long weekend;
- a son in Gurugram booking a Friday bus for his mother in Bareilly on a slow phone connection.

**Why it is growing.** The refund promise is real and automatic; it serves small-town routes the big apps ignore; it onboards a small operator in a week; and it spreads by word of mouth in hostels, PGs and factory dormitories. Story numbers: about 8,000 seats on a normal day, 20,000 on a Friday, 45,000 on the worst day of the Diwali to Chhath peak. At 10:00 every morning search traffic jumps to roughly twelve times normal within ninety seconds (see section 8).

**Why the learner is here.** Until now everything ran on one rented machine the team calls `bada-server`, started by hand with shell scripts, with a smaller `chhota-server` for staging. Last year, on Dhanteras evening, someone upgraded a system library so that `ticket-worker` could draw PDFs, and `fare-service` refused to start. SeatPakki was down for 47 minutes in the worst hour of the year. Garima made one decision after that: hire a platform engineer (Vandana), put everything in containers, and get through the next Diwali to Chhath peak without an outage. The learner joins that project in the week after Chhath, with a year to go.

**World rules.** No AI, no LLM, no "smart" prediction anywhere in the product; surge is a rule table. No real-money games, lucky draws or betting. No real company, agency, politician, cricketer or celebrity appears as a character, partner, rival or punchline. Real cities, stations, roads and bus stands are places only. "Tatkal" is never a product name; characters may say "tatkal jaisa rush" in passing.

### Name checks (web search, 28 November 2026)

A plain web search, weak on small Indian businesses. "No hit" is not a trademark clearance. Not checked for any name: trademark registers, app stores, domain names, the company registry.

| Name | Used for | What the search found |
|---|---|---|
| SeatPakki | The company | No company, app or site under "SeatPakki", "Seat Pakki" or "PakkiSeat". |
| SafarPakka | Alternate company name 1 | No exact hit. Several unrelated travel firms begin with "Safar". |
| BerthPakki | Alternate company name 2 | No hit. |
| SeatHazir | Alternate company name 3 | No hit. |
| Turant | The 10:00 window | Mild clash in another sector: "Turannt" (earlier "Turant Delivery"), a Delhi logistics startup, and "Turant - CSC", a cargo tracking app. Common Hindi word used only as a feature name. Fallback: "Dus Baje Window". |
| Jhumka Roadlines | Bus partner, Bareilly | No operator by this name. "Jhumka" is a real landmark and boarding point in Bareilly. Never quote the film song. |
| Buransh Travels | Bus partner, Haldwani | No hit. |
| Sarson Safar | Bus partner, Ludhiana | No hit. |
| Purvaiya Intercity | Train partner | No hit. Never shorten to "Purvanchal", which is a real train name. |
| Doab Intercity | Train partner | No hit. |
| ChuktaPay | The gateway that `payment-mock` imitates | No hit. |
| ChitthiHub | The message vendor | No hit. |
| Cast names (section 3) | Eleven people | Each full name searched. No famous person found; all are ordinary names shared by private individuals. One first pick for the earlier intern was dropped because a real Delhi-area startup founder carries it. |

Rejected on purpose: any name built on an election symbol or a party colour (lantern, lotus, cycle, broom, arrow and so on). Do not invent new ones.

## 2. The system the learner will containerize

One booking, end to end: `web` shows the search page; `search-api` finds departures and seats and asks `fare-service` for prices; the user pays through `payment-mock`; the booking is confirmed in Postgres; a job goes onto a queue in Redis; `ticket-worker` picks it up, makes the PDF and sends the message. Service names are fixed because the game's code uses them. Write them in backticks, lower case, exactly as below.

**`search-api` (Node.js: search routes and seats).** The heart of the product: from, to, date in; departures with seats left out. It also holds a seat for eight minutes while the user pays. Shashwat wrote it in the company's first three months and still reviews every change to it with visible anxiety. It is the first service the learner containerizes, and the story hands ownership over step by step; by the Finale the learner's name is on it.

**`fare-service` (Java: fares and surge).** Turns a seat into a price. Surge is a plain rule table with a hard cap of 1.5 times, and Garima's standing rule is that festival specials never surge ("tyohaar pe surge nahi"). Bhavna owns it and defends it. It takes its time to start and it likes memory, so it is blamed for every slowdown, usually wrongly.

**`payment-mock` (Go: a fake payment gateway).** In the story the real gateway is the fictional ChuktaPay. Pawan wrote `payment-mock` so the team could test payments at night without real money, and it can be told to misbehave on purpose: slow answers, missing callbacks, double callbacks. It is the smallest thing in the system and Pawan is quietly proud of that. No real money exists anywhere in the game.

**`ticket-worker` (Python: PDF ticket with a QR code, then the fake SMS/WhatsApp message, from a queue).** Tanuj, the earlier intern, wrote it in one week before the first Diwali. It works, mostly. It has no real owner ("sabka hai, matlab kisi ka nahi"), it is where the legacy Dockerfiles live, and it is the service Anamika's team feels first, because a ticket that does not arrive is a customer standing at a bus stand. It is given to the learner with Vandana as reviewer. Messages go out through the fictional vendor ChitthiHub, which in the game is always a fake.

**`web` (a static frontend behind a reverse proxy).** The only door the public uses; everything else stays inside. Gurleen owns the pages and cares about how they load on a cheap phone at a bus stand. The proxy in front of it is shared ground between Gurleen and Vandana, and several stories start with the two of them politely disagreeing about whose problem a 502 is.

**Postgres.** The record of truth: operators, routes, bookings, refunds. Vandana runs it; Bhavna writes most of the schema changes. House rule, repeated often: "booking table ko bina backup koi haath nahi lagata."

**Redis.** Seat holds, the ticket job queue and the search cache. Pawan owns it because he is the one who gets called when it fills up at night.

## 3. The cast

| Name | Role | Home town | How they talk | What they want | Running gag |
|---|---|---|---|---|---|
| Vandana Bisht | Senior platform engineer, the learner's mentor | Almora, Uttarakhand | Calm, complete sentences, answers a question with a better question | A production she does not have to babysit, and to make herself unnecessary | "Pehle logs." Refuses to be called ma'am. Chai order: adrak zyada, cheeni kam |
| Shashwat Mishra | CTO, co-founder | Gorakhpur, UP | Fast bursts, half sentences, three short messages where one would do | No outage at 10:00, and some sleep | "Server bada kar dete hain." Offers to fix it "seedha server pe" and is stopped every time |
| Garima Rai | CEO, co-founder | Gorakhpur, UP | Warm, clear, a little formal; ends on a decision and a date | The promise kept even when it costs money | Every message ends with a deadline ("Friday tak"). Owes the team a Shimla offsite |
| Bhavna Rathore | Backend engineer, owns `fare-service` | Jodhpur, Rajasthan | Methodical, exact, slightly formal; loves a graph | `fare-service` to stop being blamed first | "Blame karne se pehle graph dekh lo." Defends the slow start: "woh warm-up kar raha hai" |
| Pawan Dahiya | Backend engineer, night on-call, wrote `payment-mock` | Rohtak, Haryana | Very few words, flat and dry | One night with zero calls | Reports disasters in one calm line. Counts the night: "Aaj phone 3 baar baja." |
| Gurleen Sandhu | Frontend developer, owns `web` | Ludhiana, Punjab | Quick, friendly, peer voice; thinks in screenshots | Pages that load on a weak signal; staging that matches production | Names git branches after sweets. Says "frontend ne kuch nahi chheda, pakka" and is right about half the time |
| Saba Ansari | QA engineer | Aligarh, UP | Precise and polite with dry wit; everything arrives as numbered steps | The same behaviour on her laptop, staging and production | Finds a bug within five minutes of anyone typing "done". "Reproduce karke dikhao." |
| Anamika Jha | Customer support lead | Darbhanga, Bihar | Mostly Hindi, no jargon, speaks for the customer | An honest answer she can give a customer right now | "Screenshot bhej rahi hoon." Always asks: "Customer ko kya bolun?" |
| Lalit Thakur | Finance and operations | Mandi, Himachal Pradesh | Formal "aap", numbers first, gentle sarcasm | A cloud bill he can explain line by line | Appears on the 1st with "Bill aa gaya hai." Converts waste into cups of chai |
| Sarvesh Saxena ("Saxena ji") | Operations manager, Jhumka Roadlines (partner contact) | Bareilly, UP | Courteous formal Hindi, no tech words, prefers voice notes and phone calls | Full buses, and drivers who are not blamed for app errors | Opens with "Namaskar", closes with "Baaki sab kushal mangal." Sends seat layouts as photos of paper charts |
| Tanuj Sachdeva | The earlier intern, left five months ago | Janakpuri, Delhi | Breezy, fast, apologetic; lives on in comments and file names | Then: to make it work before Diwali. Now: not to be remembered as "that intern" | `# temp fix, Monday ko theek karunga - T`. Monday never came |
| {{player.name}} | Backend intern, about six months of experience | Never stated | Has no scripted lines (see section 7) | To become the person who is trusted with production | Seniors say "tum". Nothing about the learner's gender, town, food or faith is ever assumed |

**Vandana Bisht** is the main teaching voice. She spent nine years running infrastructure at a large telecom before Garima hired her after the Dhanteras outage. Her father retired as a train guard, which is why every explanation of hers turns into a train. She never hands over the fix; she asks the one question that points at it, and she explains the why afterwards over chai. She is never sarcastic to the learner and never in a hurry, even at 2 AM.

**Shashwat Mishra** wrote most of the first version himself and still carries all of it in his head. He is brilliant, kind and permanently one incident away from panic. His instinct under stress is a bigger server or a quick fix by hand; the story lets him be wrong about that often and gracious about it afterwards. He is the reason "it works on my laptop" is a company joke.

**Garima Rai** appears rarely: all-hands notes, operator deals, the moments when the promise costs money and she pays it anyway. She is the moral centre. When she writes in a thread, the argument is over.

**Bhavna Rathore** is the most careful engineer on the team and the best documenter. She is the learner's model for how to disagree with evidence. She uses "aap" with Garima and Saxena ji and "tum" with the learner.

**Pawan Dahiya** works 22:00 to 07:00 through festival season and likes it that way. He is not grumpy; he is economical. He hands over each morning with a three-line note that is a small masterclass in incident writing. His rare long message means something is seriously wrong.

**Gurleen Sandhu** is two years ahead of the learner and remembers exactly how confusing the first month was. She is the learner's friend in the threads: she admits her own mistakes first, which makes it safe for the learner to have some.

**Saba Ansari** is the reason the team wants identical environments. She is never wrong about what she saw, and she is funny in a way that takes a second to land. Her bug reports are a format writers should copy: steps, expected, actual.

**Anamika Jha** has done support for nine years and can hear a real problem inside an angry message. She uses the least English of anyone. Her question "customer ko kya bolun?" forces engineers to state impact in plain words, and that is its job in every thread she is in.

**Lalit Thakur** keeps the company solvent and is the only one who reads the whole cloud invoice. He is on the engineers' side: every rupee he saves is a refund the promise can afford. He loves the impact log more than anyone.

**Saxena ji** has run buses for twenty-six years and distrusts software in a completely reasonable way. He stands for every small operator: if the app shows the wrong seat count, his conductor gets shouted at. He is always treated with respect, and he is often right.

**Tanuj Sachdeva** is not a villain and never a joke about competence. He was alone, new and rushed before the company's first Diwali, and every bad file he left has a note that shows the pressure behind it. He now works in Gurugram and sometimes replies as a guest in the chat with context and a real apology. Writers should make the learner feel "that could have been me".

## 4. The scale and incident calendar

The story year runs from the learner's joining (16 November, the week after Chhath) to the next Chhath. Dates below are story dates, fixed for the fiction; festival dates move every real year, so never print a year. Festival rows are about travel demand only: no religious commentary, no ritual or food jokes. Chapters move through the year in order: Ch 0-1 November; Ch 2-4 December to January; Ch 5-6 February to March; Ch 7 April; Ch 8 May to June; Ch 9 July; Ch 10 August; Ch 11-12 September to mid October; Ch 13-14 late October; Finale 27 October to 9 November. Recurring moments (C01 to C03) may be used in any chapter.

| ID | Moment | Story date | What goes wrong for users |
|---|---|---|---|
| C01 | **Turant window** | Every day, 10:00 to 10:05 | Operators release held-back seats for next-day travel. Search crawls; a seat shown as free is gone at payment; people pay and are told "sold out". |
| C02 | **Ghar Chalo Friday** | Every Friday, 17:00 to 22:00 | Homecoming rush out of Delhi. Payment retries create duplicate bookings; tickets arrive after the bus has left Anand Vihar or Kashmere Gate. |
| C03 | **Bill Day** | 1st of every month, 11:00 | Nothing breaks for users. Lalit walks in with the cloud invoice and one awkward question. |
| C04 | **Shaadi season ("Baraat Block")** | 22 November to 12 December; peak 28 November | One person books 45 seats for a wedding party. The hold expires mid-payment; half the group gets tickets and half does not. |
| C05 | **Kohra season (winter fog)** | 18 December to 25 January; worst night 2 January | Operators delay or cancel by the dozen overnight. Thousands of reschedules and refunds queue up; users wait in the cold with no message; refunds run three days late. |
| C06 | **Long weekends to the hills** | 30 December to 1 January; 23 to 26 January; every Friday from 15 May to 30 June | Thursday-night search spike. Small hill buses sell out in minutes while the cache still says "4 seats left". |
| C07 | **Magh Mela snan day, Prayagraj** | 29 January | Doab Intercity adds 14 extra departures the night before, loaded by hand. Tickets carry the wrong boarding time. |
| C08 | **Board exam season** | 15 February to 28 March | Quiet weekdays and a trickle of family cancellations. Then the last-paper evening (28 March) spikes while services scaled down to save money are slow to wake. |
| C09 | **Holi** | 14 March; rush 11 to 13 March; return 16 March | Biggest homecoming before Diwali. Double taps on slow networks become double bookings. On Holi morning traffic is near zero for six hours, then the return rush lands while half the team is offline. |
| C10 | **Eid homecoming** | 21 March | The date is confirmed only the evening before, so a week of demand arrives in one evening. Search times out on western UP routes. |
| C11 | **New operator onboarding: Sarson Safar** | Go-live 6 April, a week before Baisakhi (13 April) | Seat layouts arrive as phone photos and one spreadsheet with merged cells. Buses show zero seats, or seat 43 on a 40-seater gets sold. |
| C12 | **"Batti Gul" deploy** | 9 June, 15:40 | Office power cut in the middle of a deploy done by hand. Production is left half new and half old; checkout shows a fare of Rs 0 or an error for 25 minutes. |
| C13 | **Kanwar season diversions** | 20 July to 2 August | Highways towards Haridwar and Dehradun are diverted; bus timings shift by two to five hours. Tickets and messages still show the old time, and people miss buses. |
| C14 | **Rakhi long weekend** | 14 to 17 August | Raksha Bandhan and Independence Day together: homecoming and hill traffic at once, the heaviest non-festival Friday of the year. Ticket messages run an hour late. |
| C15 | **ChuktaPay outage** | 3 September, 11:20 to 12:05 | Money leaves the user's account but the confirmation never reaches SeatPakki. No ticket; users retry and pay twice. |
| C16 | **ChitthiHub delay** | 19 September, evening | Tickets are made but messages land 40 to 90 minutes late. Users reach the boarding point with nothing to show. Retries then send one user the same message 14 times. |
| C17 | **Dussehra rehearsal** | 9 to 11 October | The first real load of the season, treated by the team as a mock Diwali. Whatever wobbles here will break in three weeks. |
| C18 | **Diwali to Chhath peak** | Dhanteras 27 October; Diwali 29 October; Chhath 2 to 5 November; return rush 6 to 9 November | Two weeks of everything at once: C01, C02, group bookings, late messages, refunds. Last year this is where the 47-minute outage happened. |

## 5. The route map

The chapter map is one real, continuous rail journey: from Gorakhpur, where the founders come from, across the plains to Delhi, north to Kalka, and up the narrow-gauge hill line to Shimla, where Garima has promised the team an offsite "jab ek poora tyohaar bina outage ke nikal jayega". Station facts are kept to a minimum on purpose; check any railway trivia before printing it in a level.

- **Ch 0 - Gorakhpur Junction - setup and first run.** Joining week. A laptop, a desk, the story of the aisle and the fourteen hours, and the first sight of "it works on Shashwat's laptop". Nothing the learner does here can break anything, and Vandana says so on day one.
- **Ch 1 - Gonda Junction - containers.** The learner runs pieces of SeatPakki one at a time on their own machine. Gurleen's first container "died" in four seconds and she still tells the story. Wedding season is on and the team is busy around the learner.
- **Ch 2 - Lucknow Charbagh - images and registries.** Half the company's images exist only on Shashwat's laptop ("laptop hi registry hai"). The learner moves them somewhere the whole team can reach, and meets Tanuj's 1.4 GB image tagged `latest`.
- **Ch 3 - Kanpur Central - Dockerfiles.** The factory town of the route, and the chapter where things get built properly. The learner opens `ticket-worker`, finds `Dockerfile.final2`, and writes the first clean ones. Fog season begins and delay messages have to go out.
- **Ch 4 - Tundla Junction - lean and fast images.** Bill Day meets the impact log. `fare-service` takes nine minutes to build and everyone waits on it during fog nights. Sizes and build times become numbers the learner is asked to move.
- **Ch 5 - Aligarh Junction - networking.** Saba's verdict on staging: "akela chalta hai, saath mein nahi." `search-api` cannot find the database, and only `web` should be reachable from outside. Holi is a week away.
- **Ch 6 - Ghaziabad Junction - storage.** Someone removes a container and a day of test bookings disappears with it. Before the Holi and Eid homecomings the learner gives Postgres and Redis a proper home and proves a restore, under Bhavna's backup rule.
- **Ch 7 - New Delhi - Compose.** The biggest junction on the route: all seven pieces come up together for the first time, as one rake. Saba finally gets the same stack as everyone else, and the Sarson Safar onboarding needs the whole system running on one laptop for a demo.
- **Ch 8 - Panipat Junction - debugging and on-call.** The learner shadows Pawan's night shift through the summer hill-rush Fridays. Containers that restart forever, logs that say nothing, and the afternoon the lights go out mid-deploy.
- **Ch 9 - Kurukshetra Junction - internals.** Vandana calls it "gyaan wala station". After a kill nobody can explain, she spends a week of chai breaks showing what a container really is underneath, while kanwar season diversions keep the schedules in chaos.
- **Ch 10 - Ambala Cantt - registry, CI/CD and supply chain.** The junction where the lines divide. A hotfix built on a laptop over the Rakhi weekend goes wrong, and "production mein kaun si image chal rahi hai?" has no answer. Builds leave laptops for good.
- **Ch 11 - Chandigarh - security.** The planned city: sectors, boundaries, a place for everything. Purvaiya Intercity sends a 40-question security questionnaire before renewing, Tanuj's committed `.env` resurfaces, and the ChuktaPay outage shows what the logs have been leaking.
- **Ch 12 - Kalka - production on one host.** The last station of the plains, where the gauge changes. `bada-server` finally runs everything in containers, and deploys happen in daylight without dropping a booking. The Dussehra rehearsal is the exam.
- **Ch 13 - Barog - orchestration with Swarm on three nodes.** The longest tunnel on the hill line: go in with one server, come out with three. The rehearsal proved one machine is not enough, so Vandana switches a node off on purpose to see what happens.
- **Ch 14 - Solan - Kubernetes bridge and the wider world.** The view opens up. Purvaiya Intercity's engineers run Kubernetes and want to compare notes; the learner maps what they already know onto it, and Vandana is honest about what SeatPakki does not need yet.
- **Finale - Shimla - the "Chhath Special".** The Diwali to Chhath peak, run for real, with the learner on the on-call rota beside Pawan. The checklist is complete, the mock interviews are the learner's conversion interview from intern to engineer (Vandana, Shashwat and Bhavna on the panel), and the offsite is finally booked.

## 6. Railway words for Docker ideas

Use these in story text and chai-break explainers only. Commands, task text and checker feedback always use the real term. On first use give the real term first and the railway picture second, and say where the picture stops being true.

| Railway word | Docker idea | Where the comparison breaks |
|---|---|---|
| Coach | Container | A parked coach is still a coach. A container is only a running process with walls around it; when that process exits, the container stops. |
| Coach design drawing | Image | A drawing holds no steel; an image holds the actual files. It is closer to a sealed, finished shell that can be stamped out any number of times. |
| Build stages of a coach (shell, wiring, seats, paint) | Image layers | Two coaches cannot share one physical shell. Two images do share identical layers, stored once. |
| Workshop job card | Dockerfile | A workshop never skips a step because yesterday's result is lying around. A build does, and one changed line forces every later step to run again. |
| Standard underframe from the factory | Base image | You inherit everything in it, flaws included, and it never updates itself. You have to rebuild. |
| Workshop versus platform (tools stay behind) | Multi-stage build | Each stage is a complete image of its own. Only what is explicitly copied forward reaches the final one. |
| Depot | Registry | A depot holds real coaches on limited sidings. A registry holds images, and pulling one makes a copy without taking anything away. |
| Yard (the game's own word, see `docs/PLAN.md` section 2) | A Docker daemon: one machine running Docker | A railway yard only sorts and stables coaches. A daemon also builds them from drawings and runs them. Never use "yard" for a registry. |
| Number painted on the coach side | Tag | Paint can be redone: a tag can be moved to a different image at any time. `latest` is only a default name, not "newest". |
| Number stamped on the frame | Digest | Nobody assigns it. It is calculated from the content, so any change at all gives a different digest. |
| Locomotive | Docker Engine (the daemon) | A loco pulls the coaches. The daemon only starts and watches them; they run directly on the host's kernel (on a Mac, the kernel of a hidden Linux VM). |
| Compartment walls | Namespaces | Every coach still rides the same track behind the same engine: all containers share one kernel. It is a separate view, not a separate machine. |
| Berth count and load limit | Resource limits (cgroups) | An overloaded coach is just crowded. A container over its memory limit is killed outright; one over its CPU limit is only slowed down. |
| Tracks | Network | Tracks do not look anyone up. A user-defined network also resolves names, and one container can sit on several networks at once. |
| Station code (NDLS, GKP) | Service or container name | A station code is permanent and known everywhere. A container name resolves only inside its network, and the address behind it changes on restart. |
| Platform number | Published port | A platform is where the train physically stands. A published port is a forwarding rule from host to container; containers on the same network talk without publishing anything. |
| Parcel van | Volume | A parcel van travels with the train. A volume stays on the host and outlives the container; it is attached, not carried. |
| A passenger's own trunk from home | Bind mount | Not a copy. The container sees the host's real folder, and a change on either side shows on both at once. |
| Destination board and reservation chart | Environment variables | Fixed when the container starts. Anyone who can inspect the container can read them, so they are the wrong place for secrets. |
| Guard's locked box | Secrets | A box goes wherever it is carried. A secret is delivered only to services granted it, and one baked into an image layer stays in the history even after a later step deletes it. |
| Rake composition | Compose file | A composition is only a list and an order. A Compose file also declares networks, volumes and settings, and "start after" does not mean "wait until ready" unless a health condition says so. |
| Fitness certificate | Health check | A certificate is issued now and then by an inspector. A health check runs every few seconds, and plain Docker only reports "unhealthy"; by itself it restarts nothing. |
| Guard's whistle versus pulling the chain | Stop versus kill (SIGTERM, SIGKILL) | A driver always hears the whistle. A process that is not wired to receive SIGTERM never reacts to it and is killed when the timeout runs out. |
| Guard's journal | Logs | A journal is written on purpose. Docker captures only what the process prints to stdout and stderr; files written inside the container are not in `docker logs`. |
| Relief crew | Restart policy | A relief crew can think. A restart policy starts the same thing again blindly, so a broken container simply crash-loops. |
| Control room | Orchestrator | A control room is people using judgment. An orchestrator is a loop that compares the wanted state with the actual state; it fixes counts, not causes. |
| A division with its own sheds and staff | Node | Stations are not interchangeable. Nodes are meant to be, and work moves between them without anyone asking. |
| Extra coaches for the rush | Replicas | Extra coaches add seats to one train. Replicas are separate identical copies, which only works if the service keeps no state of its own. |
| Changing rolling stock one coach at a time | Rolling update | Nobody swaps coaches on a moving train. A rolling update starts new containers and stops old ones, and requests in flight are lost unless shutdown is graceful. |
| Parts manifest and inspection stamp | SBOM, scan and signature | A stamp says somebody looked. A scan knows only published vulnerabilities, so a clean scan is not proof of safety. |
| Change of gauge at Kalka | Moving to Kubernetes | The passenger changes trains and the journey continues: images and containers carry over, but the files that describe them do not. |

## 7. Voice and Hinglish style guide

### Rules

1. **Two languages, two jobs.** Chat threads and story lines are Hinglish. Task text, hints, command explanations, checker feedback and error help are plain English, always. Never mix the two inside one block.
2. **Roman script only.** No Devanagari, no Gurmukhi, no Urdu script, anywhere.
3. **Technical words stay in English and are never translated:** container, image, build, tag, pull, push, port, volume, network, logs, deploy, restart, queue, cache, health check. Service names and commands go in backticks.
4. **Hindi carries the grammar, English carries the nouns.** A good line has Hindi verbs and connectors around English technical words: roughly half to two-thirds Hindi. Switch language at clause boundaries, not word by word.
5. **Short.** One to three sentences per message, about 16 words per sentence at most, 6 to 10 messages per thread, under a minute to read.
6. **The learner is "tum".** Never "tu". "Aap" comes only from Lalit and Saxena ji, who use it with everyone. Use {{player.name}}, not "beta", "bhai", "bro" or "intern".
7. **Never assume the learner's gender.** Hindi verbs give it away, so avoid second-person forms that carry gender (rahe ho / rahi ho, aaye the / aayi thi, karoge / karogi). Use imperatives ("logs dekho"), "tumne" sentences ("tumne image build ki"), "tumhe" sentences ("tumhe khud dikh jayega") or the name with "online ho?". Each character's own verbs must match that character: Vandana "dekh rahi hoon", Pawan "dekh raha hoon".
8. **Digits for numbers and times.** "10 baje", "raat 2:10 pe", "1.4 GB", "Rs 499". The time column is 24-hour IST.
9. **One spelling per word.** Use the table below. No SMS spellings ("h", "kr", "nhi", "plz"), no stretched letters ("bhaaai"), no capitals for shouting, at most one exclamation mark in a thread.
10. **No emoji** in chat, story or UI text. A reaction, if needed, is written as text: `(Gurleen: +1)`.

| Write | Not | Write | Not |
|---|---|---|---|
| hai (one), hain (many, or respect) | h, he | nahi | nhi, nahin, nai |
| kya, kyun, kaise | kyu, kese | haan | han, ha |
| theek | thik, teek | accha | acha, achha |
| mein (in), main (I) | me, mai | hoon | hu, hun |
| yeh, woh | ye, wo, vo | toh | to, tho |
| pehle, baad mein | pahle, bad me | abhi, kabhi | abi, kbhi |
| bahut, thoda, zyada | bohot, thora, jyada | sirf, bas | srf, bass |
| kar do, kar lo, karo | krdo, kr lo | raha, rahi, rahe | rha, rhi, rhe |
| paisa, rupaye | pesa, rupay | chai, tapri | chay, tapari |

### How the main characters sound different

The same news ("`ticket-worker` is down") from nine mouths. If two characters' lines could be swapped without anyone noticing, rewrite them.

- **Vandana:** "ticket-worker band hai. Pehle logs dekhte hain, phir decide karte hain."
- **Shashwat:** "ticket-worker down?? Kab se? Kaun dekh raha hai? Main server pe aa raha hoon."
- **Pawan:** "ticket-worker gaya. Teesri baar. Dekh raha hoon."
- **Saba:** "ticket-worker down. Steps: 1) booking karo 2) payment success 3) 5 minute ruko. Expected: ticket. Actual: kuch nahi."
- **Gurleen:** "App pe 'Ticket aa raha hai' wala spinner 10 minute se ghoom raha hai. Frontend ne kuch nahi chheda, pakka."
- **Bhavna:** "fare-service ke graph normal hain. Is baar hum nahi hain, record ke liye."
- **Anamika:** "Customer bol rahe hain ticket nahi aaya. 60 log queue mein hain. Unhe kya bolun?"
- **Lalit:** "Yeh worker jitni baar restart hota hai, kya bill bhi utni baar badhta hai? Sirf pooch raha hoon."
- **Saxena ji:** "Namaskar. Humari 9 baje wali gaadi ke yatriyon ko ticket ka message nahi mila hai. Kripya dekh lijiye. Baaki sab kushal mangal."

### Eight good lines

1. "Container chal raha hai, par bahar se koi usse baat nahi kar pa raha. Port publish kiya tha?" (Hindi frame, English nouns, ends on a pointing question.)
2. "Ghabrao mat. Tumhare laptop pe jo tootega, woh wahin theek bhi ho jayega." (Reassures without talking down; no gendered verb.)
3. "Image 1.4 GB ki hai. Itne mein toh poori train aa jaye." (A joke about the system, in the world's own vocabulary.)
4. "Pehle logs dekho, phir guess karo. Ulta mat karna." (Short, quotable, teaches a habit.)
5. "10 baje se pehle yeh deploy nahi jayega. 14 minute bache hain." (Uses the countdown; states a rule and a number.)
6. "Chai ke baad batati hoon ki `-p 3000:3000` mein dono 3000 alag kyun hain." (Sets up an explainer; command stays in backticks; verb matches Vandana.)
7. "Saxena ji ka phone aaya tha. Unki Bareilly wali bus ki seats app pe dikh hi nahi rahi." (A technical problem arriving as a human one.)
8. "Kal raat 2:10 pe ticket-worker teen baar mara. Teeno baar exit code 137." (Pawan: facts, numbers, no adjectives.)

### Eight bad lines

1. "Chalo dabba chalate hain aur chhavi kheenchte hain!" (Translates technical words. Nobody says this, and the learner cannot search for it.)
2. "Bro literally yeh container toh full on fire hai yaar, let's gooo!" (Social-media slang with no Hindi grammar and no information.)
3. "The container is chal raha on port 3000 and we should usko restart karo." (Word-by-word switching inside an English sentence. Switch at the clause.)
4. "Arre yaar, arre bhai, kya kar diya yaar tumne yaar." (Filler stacked on filler. One "yaar" per thread is plenty.)
5. "Tum ek atyant pratibhashali vidyarthi ho aur humein tum par garv hai." (Textbook Hindi that no engineer speaks at work.)
6. "Kr diya h, dekh lo plz. Thnx." (SMS spelling. Breaks the spelling table and reads as careless.)
7. "Tum kal late aaye the, isliye yeh hua." (Assumes the learner's gender, and blames. Rewrite: "Kal yeh step reh gaya tha, aaj pehle wahi karte hain.")
8. "Kitne containers the?" (A film line with one word swapped. Borrowed jokes date quickly and lean on real films and stars, which the world rules exclude.)

### Words and moves to avoid

- Any gaali, mild or abbreviated. Any joke about a person's region, language, accent, religion, caste, surname, gender, body, food or marital status. No "Bihari", "bhaiya" or similar used as a label; no jokes about turbans, twelve o'clock, accents or "small town" people.
- "Ghar wapsi" for the Friday rush (it is a political phrase); the name is Ghar Chalo Friday.
- Sexist framing of any kind: "ladki hoke", "yeh ladkon ka kaam hai", praise that is really surprise.
- Humiliation of the learner: "dimaag hai ya nahi", "itna bhi nahi aata". A senior may be worried; a senior is never contemptuous.
- Religious exclamations as punchlines, and festival cliches. Festival greetings in the team chat are fine and go to everyone.
- Real film dialogues, song lines, cricketers, actors, politicians, news events.
- Corporate filler in either language: "synergy", "circle back", "kindly do the needful".

### How jokes work

Jokes come from the situation: a 1.4 GB image, a file called `final2`, a CTO offering a bigger server, a power cut at the worst moment, the price of chai. Seniors laugh at themselves first. Nobody laughs at the learner, at a customer or at an operator. At most one joke per thread, never in the last message (the last message is the handover to the task), and during an active incident nobody jokes until it is resolved.

### Chat thread format

Every level opens with one thread. A thread has a header (channel and story date) and 6 to 10 messages. A message has exactly three parts: **time** (24-hour, HH:MM), **speaker** (first name as in the cast table; "Saxena ji" for Sarvesh Saxena) and **message**. The level spec owns the file schema; this is the content contract.

- Channels: `#platform` (daily work, Vandana's home), `#oncall` (incidents), `#support-escalations` (Anamika), `#operators` (Saxena ji and other partners), `#paisa` (Lalit and the bill), `#general` (Garima).
- Times move forward and are believable: one or two minutes between replies, nothing between 09:45 and 10:20 except Turant talk, Pawan only between 22:00 and 09:45.
- Attachments are written in square brackets inside the message: `[screenshot: ...]`, `[voice note 0:40: ...]`, `[file: Dockerfile.final2]`.
- The first message sets the scene. The last message hands over to the task card and comes from whoever leads the thread, usually Vandana. The learner has no scripted lines; colleagues address {{player.name}} directly.
- A thread raises the problem and points at where to look. It never contains the full answer, and it never contains a command the learner has not yet been taught.

**Sample 1: beginner level (first container).**

```
#platform - 17 November, joining week
09:31  Vandana    Good morning {{player.name}}. Kal install ho gaya tha, aaj tumhara pehla container chalega.
09:32  Gurleen    Welcome to the club. Mera pehla container 4 second mein band ho gaya tha. Maine socha laptop kharab hai.
09:33  Vandana    Laptop theek tha. Container ka kaam khatam ho gaya tha, isliye woh ruk gaya. Yeh farak aaj tumhe khud dikh jayega.
09:35  Shashwat   Ek request. {{player.name}} ke laptop se production ki taraf kuch nahi jayega. 10 baje Turant window hai.
09:36  Vandana    Shashwat, inke paas production ka access hai hi nahi. Saans lo.
09:38  Pawan      Night shift khatam. Ek baat yaad rakhna: container ka band hona hamesha problem nahi hota. Kabhi kabhi woh bas kaam karke ghar chala jata hai.
09:40  Vandana    Plan simple hai. Pehle ek container jo "hello" bolke nikal jaye, phir ek jo chalta rahe. Dono ka farak hi aaj ka lesson hai.
09:41  Vandana    Steps task card pe hain. Atak jao toh yahin likh dena. Tumhare laptop pe jo tootega, woh wahin theek bhi ho jayega.
```

**Sample 2: mid-game incident (the API cannot reach the database).**

```
#platform - 11 March, Holi rush starts tomorrow
14:05  Saba       Staging pe search toot gaya hai. Steps: 1) Lucknow se Delhi, kal ki date 2) Search button dabao. Expected: buses ki list. Actual: 500, har route pe.
14:06  Gurleen    Confirm. Web pe "Kuch gadbad ho gayi" aa raha hai. Frontend ne kuch nahi chheda, pakka.
14:07  Bhavna     fare-service tak request aa hi nahi rahi. Problem humse pehle hai.
14:08  Shashwat   Postgres chal raha hai, maine abhi dekha. Container up hai. Toh dikkat kya hai?
14:10  Vandana    search-api ke logs mein ek hi line baar baar aa rahi hai: `connect ECONNREFUSED 127.0.0.1:5432`
14:11  Vandana    {{player.name}}, is line ko dhyan se padho. Postgres chal raha hai, yeh sach hai. Par search-api usse dhoondh kahan raha hai?
14:12  Shashwat   Mere laptop pe toh yahi config chalti thi.
14:13  Vandana    Tumhare laptop pe dono ek hi machine pe the. Ab dono apne apne container mein hain. {{player.name}}, task card dekho. Kal ke rush se pehle staging pe search wapas chahiye.
```

**Sample 3: advanced night incident (containers killed for memory during the festival rush).**

```
#oncall - night of 2 November, Chhath rush
01:52  Pawan      ticket-worker phir gaya. 20 minute mein teesri baar. Exit code 137.
01:53  Anamika    Support queue mein 140 log hain. Sabka ek hi message: "paisa kat gaya, ticket nahi aaya". [screenshot: payment success at 01:31, no ticket message]
01:54  Pawan      Payment theek hai, booking theek hai. Queue mein 2,300 ticket jobs pending hain. Worker uthta hai aur 2 minute mein mar jata hai.
01:55  Vandana    Online hoon. Pawan, baar baar restart karna ilaaj nahi hai. {{player.name}}, online ho?
01:56  Shashwat   Server ki RAM double kar dete hain abhi. Subah dekh lenge.
01:57  Vandana    Bina number ke limit badhana andhere mein teer chalana hai. Pehle yeh dekhte hain ki worker ko kisne maara, aur usse kitni memory mili thi.
01:59  Pawan      Ek cheez aaj alag hai. Chhath special pe ek booking mein 6 se 8 passenger hain. Har passenger ka QR, sab ek hi PDF mein.
02:00  Vandana    Yeh kaam ki baat hai. {{player.name}}, task card khol lo. Target: worker zinda rahe, queue khaali ho, aur atke hue ticket subah 5 baje ki gaadi se pehle pahunch jayein.
02:01  Anamika    Main customers ko bol rahi hoon ki ticket 30 minute mein aa jayega. Mujhe jhootha mat banana.
```

## 8. Recurring devices

**The Pakki Checklist (the production checklist).** Vandana keeps a one-page list titled "Production mein jaane se pehle". It starts empty. The learner earns it one line at a time, usually at the end of a chapter, and each line is written in plain English in the learner's own words ("I ..."). A line is earned only after the learner has done the thing, never just read about it. By the Finale the full page is the learner's interview crib sheet, and Garima pins it in `#general`. The curriculum owns the final wording; the shape is one or two lines per chapter, for example: "Every image I run is pinned to a tag or digest I chose", "Only the proxy publishes a port", "Data that must survive lives in a volume and I have restored it once", "Every container has a memory limit I can justify with a number", "A deploy drops zero requests and I have measured it".

**The impact log.** A running table of before and after, shown in the UI and loved by Lalit. Every optimisation level ends by writing one row; no row, no bragging. Columns: what was measured, before, after, level. The standing metrics are image size, build time (first build and repeat build), stop time, failed requests during a deploy, time to bring the whole stack up on a fresh machine, and peak memory. Rules: the learner measures both numbers on their own machine; the story never prints a number the learner cannot reproduce; Lalit converts the saving into something human ("itne mein office ki 3 mahine ki chai"). Story starting points, to be replaced by measured values once the sample services exist: `ticket-worker` image 1.42 GB; `fare-service` repeat build 9 min 10 s; `search-api` stop time 10 s; 312 failed requests during a deploy; "do din" to set up a new laptop.

**Chai break explainers.** When a level needs a "why", Vandana takes the learner down to the tapri at Gate 2. Format: a title in the form "Chai break: <one question>", then 5 to 8 short Hinglish messages or one short paragraph from Vandana, built on one railway picture from section 6, with one line that says where the picture breaks ("yahan comparison toot jata hai"), ending with something to try at the terminal. Rules: one idea per chai; never during an active incident (chai comes after); the precise definition still lives in the English teaching text. Her order never changes: adrak zyada, cheeni kam. The learner's order is never stated.

**Tanuj's leftovers.** The earlier intern's files are the game's supply of realistic bad practice. They live where a real team would find them: beside the service, with names like `Dockerfile.final`, `Dockerfile.final2`, `Dockerfile.new.USE_THIS`, `run_dont_touch.sh`, `docker-compose.old.yml`, and comments signed "- T" (`# temp fix, Monday ko theek karunga - T`, `# pata nahi kyun chal raha hai, mat chhedna - T`). Each leftover demonstrates exactly one bad habit, has a note or commit message that explains the pressure behind it, and still "works" in the narrow way that made it survive. Rules: the learner fixes the file, not the person; nobody in the cast mocks Tanuj; when he replies as a guest he adds context and owns it ("Sorry yaar, us raat bas chalana tha"). Exact file paths belong to the level specs.

**The 10:00 countdown.** The Turant window is the company's heartbeat. Morning levels may show a clock ("09:46, 14 minute to Turant") and the team lives by three rules: no deploy between 09:45 and 10:20; whoever breaks staging before 10:00 fixes it before chai; and at 10:06 Pawan or Vandana posts the one-line result ("Turant nikal gaya. 0 errors." or the bad version). Use it for stakes and rhythm, not to punish: by default the countdown is story time, not a real timer the learner can fail. The phrase "Turant ke baad" is the team's way of saying "not now".

**Smaller threads to keep alive.** Garima's Shimla offsite promise. Shashwat's bigger server. Pawan's night count. Gurleen's branch names (`fix/jalebi`, `feature/gajak`). Saxena ji's paper seat charts. Anamika's "customer ko kya bolun?". Bill Day on the 1st.

## 9. Do and do not for level writers

**Do**
- Open every level with one thread in the section 7 format, ending on a handover to the task card: 6 to 10 messages for a level that opens a scene or an incident, 3 to 5 for a short follow-on level in the same scene.
- Start from a person with a problem (a customer, an operator, a colleague), then arrive at the technical cause.
- Hang the level on a calendar ID from section 4 and a station from section 5, and keep the story date consistent with the chapter.
- Keep each character's voice, want and gag as in section 3. Check your lines against "how the main characters sound different".
- Let Vandana ask the pointing question and explain the why afterwards. Let the learner do the fixing.
- Use exact service names in backticks, the five named partners, ChuktaPay and ChitthiHub. Use story numbers from this file, or measure new ones.
- Use a railway picture only with its "where it breaks" line, and only from the table in section 6.
- Treat Tanuj, Saxena ji, customers and the learner with respect in every line.
- Write for a reader whose gender, home town, faith and food you do not know.
- If you need a new person, partner, product name or calendar moment, stop and ask the orchestrator; it must be added here first.

**Do not**
- Do not put Hinglish in task text, hints or checker feedback, or English teaching paragraphs in the chat.
- Do not translate a technical term, use Devanagari, use emoji, or use SMS spelling.
- Do not name any real company, booking app, payment firm, transport corporation, bus operator, politician, cricketer, actor or film. Do not call any product "Tatkal".
- Do not suggest SeatPakki sells or touches the national railway's tickets. Its trains belong to Purvaiya Intercity and Doab Intercity only.
- Do not add AI, LLM, chatbot, prediction or "smart" features to the product, and no real-money games or lucky draws.
- Do not make a joke that depends on anyone's region, religion, caste, surname, gender, accent or body, and do not write a festival as anything but a travel rush.
- Do not give the learner scripted lines, a gendered verb, or a scolding.
- Do not let a thread give away the fix, or mention a command the learner has not been taught yet.
- Do not invent railway trivia, Docker facts or statistics to decorate a scene. If it is not in this file, the curriculum or the official Docker documentation, leave it out.
- Do not change a fixed fact here (names, dates, the promise, the 47 minutes, the 1.5 times surge cap, the eight-minute seat hold) to suit one level.
