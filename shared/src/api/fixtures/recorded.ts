/**
 * RECORDED, not written by hand. These are the example levels of levels/_examples as the real
 * loader and the real toLevelView and toGameState give them. To record again after a level
 * file or the contract changes:
 *
 *   DNR_RECORD=1 pnpm --filter @dnr/shared exec vitest run test/api/recorded.test.ts
 *
 * The test in that file fails while this file and the levels disagree.
 */
import type { Ideal } from "../ideal.js";
import type { LevelView } from "../level-view.js";
import type { GameState } from "../state.js";

/** The very first load: the save file has no name yet, so the page shows the welcome screens. */
export const GAME_STATE_NEW: GameState = {
  "player": {
    "id": "player-7f3a91",
    "name": null
  },
  "chapters": [
    {
      "id": "ch2",
      "title": "Drawings: images and registries",
      "station": "Lucknow Charbagh",
      "premise": "Company ki aadhi images sirf Shashwat ke laptop pe hain. Unhe aisi jagah le jana hai jahan poori team pahunch sake. Raste mein Tanuj ki 1.4 GB wali image bhi milegi.",
      "levels": [
        {
          "id": "ch2-09-subah-subah-pull-band",
          "title": "Subah subah pull band",
          "mode": "decision",
          "daemon": "dev",
          "status": "open",
          "attempts": 0,
          "hintsUsed": 0,
          "lastVerdict": null
        }
      ]
    },
    {
      "id": "ch4",
      "title": "Lighter and faster: lean images",
      "station": "Tundla Junction",
      "premise": "Bill Day aa gaya hai, aur kohra wali raaton mein poori team build ka intezaar karti hai. Ab image ka size aur build ka time number hain, aur yeh number tumhe hilane hain.",
      "levels": [
        {
          "id": "ch4-01-ek-line-badli-poora-install",
          "title": "Ek line badli, poora install dobara",
          "mode": "file",
          "daemon": "dev",
          "status": "locked",
          "attempts": 0,
          "hintsUsed": 0,
          "lastVerdict": null
        }
      ]
    },
    {
      "id": "ch6",
      "title": "The luggage van: storage",
      "station": "Ghaziabad Junction",
      "premise": "Kisi ne ek container hataya aur poore din ki test bookings uske saath chali gayi. Holi aur Eid ke rush se pehle data ko pakka ghar chahiye, aur restore karke dikhana hai.",
      "levels": [
        {
          "id": "ch6-02-container-gaya-bookings-nahi",
          "title": "Container gaya, bookings nahi",
          "mode": "terminal",
          "daemon": "dev",
          "status": "locked",
          "attempts": 0,
          "hintsUsed": 0,
          "lastVerdict": null
        }
      ]
    }
  ],
  "nextLevel": "ch2-09-subah-subah-pull-band",
  "checklist": [],
  "checklistTotal": 3,
  "impact": []
};

/** A new game with the name set and nothing played: the first level is open, the rest are locked. */
export const GAME_STATE_FRESH: GameState = {
  "player": {
    "id": "player-7f3a91",
    "name": "Asha"
  },
  "chapters": [
    {
      "id": "ch2",
      "title": "Drawings: images and registries",
      "station": "Lucknow Charbagh",
      "premise": "Company ki aadhi images sirf Shashwat ke laptop pe hain. Unhe aisi jagah le jana hai jahan poori team pahunch sake. Raste mein Tanuj ki 1.4 GB wali image bhi milegi.",
      "levels": [
        {
          "id": "ch2-09-subah-subah-pull-band",
          "title": "Subah subah pull band",
          "mode": "decision",
          "daemon": "dev",
          "status": "open",
          "attempts": 0,
          "hintsUsed": 0,
          "lastVerdict": null
        }
      ]
    },
    {
      "id": "ch4",
      "title": "Lighter and faster: lean images",
      "station": "Tundla Junction",
      "premise": "Bill Day aa gaya hai, aur kohra wali raaton mein poori team build ka intezaar karti hai. Ab image ka size aur build ka time number hain, aur yeh number tumhe hilane hain.",
      "levels": [
        {
          "id": "ch4-01-ek-line-badli-poora-install",
          "title": "Ek line badli, poora install dobara",
          "mode": "file",
          "daemon": "dev",
          "status": "locked",
          "attempts": 0,
          "hintsUsed": 0,
          "lastVerdict": null
        }
      ]
    },
    {
      "id": "ch6",
      "title": "The luggage van: storage",
      "station": "Ghaziabad Junction",
      "premise": "Kisi ne ek container hataya aur poore din ki test bookings uske saath chali gayi. Holi aur Eid ke rush se pehle data ko pakka ghar chahiye, aur restore karke dikhana hai.",
      "levels": [
        {
          "id": "ch6-02-container-gaya-bookings-nahi",
          "title": "Container gaya, bookings nahi",
          "mode": "terminal",
          "daemon": "dev",
          "status": "locked",
          "attempts": 0,
          "hintsUsed": 0,
          "lastVerdict": null
        }
      ]
    }
  ],
  "nextLevel": "ch2-09-subah-subah-pull-band",
  "checklist": [],
  "checklistTotal": 3,
  "impact": []
};

/** A game under way: one level passed (a checklist line earned), the next started, the last locked. */
export const GAME_STATE_PLAYING: GameState = {
  "player": {
    "id": "player-7f3a91",
    "name": "Asha"
  },
  "chapters": [
    {
      "id": "ch2",
      "title": "Drawings: images and registries",
      "station": "Lucknow Charbagh",
      "premise": "Company ki aadhi images sirf Shashwat ke laptop pe hain. Unhe aisi jagah le jana hai jahan poori team pahunch sake. Raste mein Tanuj ki 1.4 GB wali image bhi milegi.",
      "levels": [
        {
          "id": "ch2-09-subah-subah-pull-band",
          "title": "Subah subah pull band",
          "mode": "decision",
          "daemon": "dev",
          "status": "passed",
          "attempts": 2,
          "hintsUsed": 1,
          "lastVerdict": "right"
        }
      ]
    },
    {
      "id": "ch4",
      "title": "Lighter and faster: lean images",
      "station": "Tundla Junction",
      "premise": "Bill Day aa gaya hai, aur kohra wali raaton mein poori team build ka intezaar karti hai. Ab image ka size aur build ka time number hain, aur yeh number tumhe hilane hain.",
      "levels": [
        {
          "id": "ch4-01-ek-line-badli-poora-install",
          "title": "Ek line badli, poora install dobara",
          "mode": "file",
          "daemon": "dev",
          "status": "started",
          "attempts": 2,
          "hintsUsed": 1,
          "lastVerdict": "works_but_wrong"
        }
      ]
    },
    {
      "id": "ch6",
      "title": "The luggage van: storage",
      "station": "Ghaziabad Junction",
      "premise": "Kisi ne ek container hataya aur poore din ki test bookings uske saath chali gayi. Holi aur Eid ke rush se pehle data ko pakka ghar chahiye, aur restore karke dikhana hai.",
      "levels": [
        {
          "id": "ch6-02-container-gaya-bookings-nahi",
          "title": "Container gaya, bookings nahi",
          "mode": "terminal",
          "daemon": "dev",
          "status": "locked",
          "attempts": 0,
          "hintsUsed": 0,
          "lastVerdict": null
        }
      ]
    }
  ],
  "nextLevel": "ch4-01-ek-line-badli-poora-install",
  "checklist": [
    {
      "level": "ch2-09-subah-subah-pull-band",
      "line": "I know what Docker Hub counts when I am not signed in, and I sign in with a token of my own, never a shared password.",
      "earnedAt": "2026-11-29T03:24:00.000000000Z"
    }
  ],
  "checklistTotal": 3,
  "impact": []
};

/** The three example levels (decision, file, terminal), each as the open level with nothing done in it. */
export const LEVEL_VIEW_FIXTURES: readonly LevelView[] = [
  {
    "id": "ch2-09-subah-subah-pull-band",
    "chapter": "ch2",
    "station": "Lucknow Charbagh",
    "title": "Subah subah pull band",
    "mode": "decision",
    "daemon": "dev",
    "needs": {
      "images": [],
      "memory_mb": 0,
      "ports": []
    },
    "show_me": "none",
    "chat": {
      "channel": "#platform",
      "date": "9 December",
      "messages": [
        {
          "at": "09:12",
          "from": "gurleen",
          "name": "Gurleen",
          "text": "Koi aur bhi atka hai? Subah se meri koi image pull nahi ho rahi. Kal tak sab theek tha."
        },
        {
          "at": "09:13",
          "from": "saba",
          "name": "Saba",
          "text": "Main bhi. Steps: 1) office WiFi pe raho 2) koi bhi image pull karo. Expected: image. Actual: limit wala error. Phone ke hotspot pe wahi pull chal jata hai."
        },
        {
          "at": "09:14",
          "from": "shashwat",
          "name": "Shashwat",
          "text": "Hub down hai kya?? Main apna password yahin daal deta hoon. Sab mere account se login kar lo."
        },
        {
          "at": "09:15",
          "from": "vandana",
          "name": "Vandana",
          "text": "Shashwat, password chat mein nahi aayega. Aur Hub down nahi hai, Saba ka hotspot wala step yahi bata raha hai."
        },
        {
          "at": "09:16",
          "from": "pawan",
          "name": "Pawan",
          "text": "Raat 3 baje akela tha, sab pull hua. Subah 12 log aaye, ruk gaya."
        },
        {
          "at": "09:18",
          "from": "lalit",
          "name": "Lalit",
          "text": "Agar iska ilaaj paid plan hai, toh pehle yeh bataiye ki bina paise ke kya ho sakta hai. Sirf pooch raha hoon."
        },
        {
          "at": "09:20",
          "from": "vandana",
          "name": "Vandana",
          "text": "Asha, office ka WiFi bahar se ek hi address dikhta hai. Socho ki ginti kiski ho rahi hai."
        },
        {
          "at": "09:21",
          "from": "vandana",
          "name": "Vandana",
          "text": "Options task card pe hain. Ek chuno aur ek line mein wajah likho. 10 baje se pehle sabka pull chalna chahiye."
        }
      ]
    },
    "exists": "- Twelve laptops in one office, all on the same internet connection.\n- Nobody on the team is signed in to Docker Hub.\n- Nothing runs in this level. It is a decision.\n",
    "brainstorm": {
      "prompt": "Each person pulled only a few images this morning. Why would pulls fail for the whole office at once?",
      "options": [
        {
          "id": "a",
          "label": "Docker Hub counts pulls by where they come from, and the office looks like one place."
        },
        {
          "id": "b",
          "label": "Docker Hub is down."
        },
        {
          "id": "c",
          "label": "The images were removed from Docker Hub overnight."
        },
        {
          "id": "d",
          "label": "The laptops are out of disk space."
        }
      ],
      "guess": null
    },
    "teach": "Docker Hub limits how many images can be pulled, counted over 6 hours:\n\n| Who is pulling | Pulls per 6 hours |\n|---|---|\n| Not signed in | 100, counted per IPv4 address (per /64 subnet on IPv6) |\n| Signed in, Personal plan | 200 |\n| Signed in, Pro, Team or Business plan | unlimited, subject to fair use |\n\nThe first row is the one that surprises a team. Pulls made without signing in are counted by the address they come from, not by person.\n\nA worked example: five people share one address and none of them is signed in. Each pulls 30 images in a morning. That is 150 pulls from one address against a limit of 100, so the last pulls of the morning fail, for whoever happens to make them.\n\nTo sign in from a terminal you can paste a **personal access token** where the password is asked for, and you must when the account uses two-factor sign-in or SSO. You make the token in your Docker account. It has a description, an optional expiry date and its own permissions, and it is shown only once, when you create it.\n",
    "docs": {
      "url": "https://docs.docker.com/docker-hub/usage/",
      "title": "Docker Hub usage and limits (Docker docs)"
    },
    "task": "Pulls fail for the whole office every morning. Pick the fix you would propose in `#platform`, and write one line that says why.\n",
    "inputs": {
      "flags": [],
      "quizzes": [
        {
          "id": "hub_limit_fix",
          "question": "What do you propose?",
          "select": "one",
          "options": [
            {
              "id": "a",
              "label": "Everyone signs in to Docker Hub on their own laptop, with their own account and a personal access token."
            },
            {
              "id": "b",
              "label": "Shashwat posts his Docker Hub password in the chat and everyone signs in as him."
            },
            {
              "id": "c",
              "label": "Wait. The count covers 6 hours, so pull in the afternoon."
            },
            {
              "id": "d",
              "label": "Buy a paid Docker plan for all twelve people today."
            }
          ],
          "reason": {
            "min_chars": 20
          }
        }
      ],
      "files": []
    },
    "hints": {
      "revealed": [],
      "remaining": 3
    },
    "interview": null,
    "impact": null,
    "status": "open",
    "attempts": 0,
    "lastVerdict": null,
    "idealUnlocked": false
  },
  {
    "id": "ch4-01-ek-line-badli-poora-install",
    "chapter": "ch4",
    "station": "Tundla Junction",
    "title": "Ek line badli, poora install dobara",
    "mode": "file",
    "daemon": "dev",
    "needs": {
      "images": [
        "node:24-alpine"
      ],
      "memory_mb": 512,
      "ports": []
    },
    "show_me": "layer_cake",
    "chat": {
      "channel": "#platform",
      "date": "3 January, kohra wali raat ke baad",
      "messages": [
        {
          "at": "08:52",
          "from": "pawan",
          "name": "Pawan",
          "text": "Raat ka note: kohra tha, `search-api` mein delay message ke 3 fix gaye. Har fix ek line ka tha, har build ne saari dependencies dobara install ki. Aaj phone 5 baar baja."
        },
        {
          "at": "08:54",
          "from": "saba",
          "name": "Saba",
          "text": "Confirm. Steps: 1) `search-api` mein ek comment badlo 2) build chalao. Expected: kuch second mein build. Actual: poora install phir se, har baar."
        },
        {
          "at": "08:55",
          "from": "shashwat",
          "name": "Shashwat",
          "text": "Server bada kar dete hain? Zyada CPU, jaldi install."
        },
        {
          "at": "08:56",
          "from": "lalit",
          "name": "Lalit",
          "text": "Bade server ka bill bhi bada aayega. Pehle yeh bataiye ki ek line ke liye poora install kyun hota hai."
        },
        {
          "at": "08:58",
          "from": "vandana",
          "name": "Vandana",
          "text": "Sahi sawaal hai. Build har step ka result yaad rakhta hai, jab tak us step se pehle kuch na badle."
        },
        {
          "at": "08:59",
          "from": "vandana",
          "name": "Vandana",
          "text": "Asha, apni Dockerfile mein dekho ki source kis line pe copy hota hai aur install kis line pe."
        },
        {
          "at": "09:00",
          "from": "bhavna",
          "name": "Bhavna",
          "text": "Before aur after ka time likh lena. Impact log mein number ke bina koi nahi maanega."
        },
        {
          "at": "09:01",
          "from": "vandana",
          "name": "Vandana",
          "text": "Steps task card pe hain. Target: source ki ek line badle toh install dobara na chale."
        }
      ]
    },
    "exists": "- `workspace/search-api/`: the service. It is copied from the company's code if it was not there yet. If you played the Dockerfile chapter, your `Dockerfile` is already in it.\n- The image `node:24-alpine`, already pulled.\n- No image is built for you. You build `sp/search-api:2` yourself.\n",
    "brainstorm": {
      "prompt": "Only one line of source changed. Why would the build install every dependency again?",
      "options": [
        {
          "id": "a",
          "label": "The Dockerfile copies the source before it installs, and a changed step makes the steps after it run again."
        },
        {
          "id": "b",
          "label": "A build never keeps anything from the build before it."
        },
        {
          "id": "c",
          "label": "The base image is downloaded again on every build, and that resets everything."
        },
        {
          "id": "d",
          "label": "The server is too small to keep the last build."
        }
      ],
      "guess": null
    },
    "teach": "A build runs the Dockerfile one instruction at a time and keeps the result of each one. On the next build it reuses a result when it can, and the rule for \"can\" is strict:\n\n- For `COPY` and `ADD`, the builder makes a checksum from the metadata of the files being copied. If that changed for any file, the step runs again. A file's modification time is not part of it.\n- For other instructions, such as `RUN`, only the text of the command is compared.\n- Once one step has to run again, every step after it runs again too.\n\nSo the order of the lines decides what a small change costs. Put what changes rarely and costs a lot first, and what changes often last. For dependencies that is three steps: copy the files that list them, install, then copy the rest.\n\nA worked example for a Python service, which is not your service:\n\n```dockerfile\nCOPY requirements.txt ./\nRUN pip install -r requirements.txt\nCOPY . .\n```\n\nEditing a `.py` file changes only what the last line copies, so the install above it is reused. Editing `requirements.txt` changes the first line, and the install runs again, which is what you want.\n",
    "docs": {
      "url": "https://docs.docker.com/build/cache/optimize/",
      "title": "Optimize cache usage in builds (Docker docs)"
    },
    "task": "Make a one-line change to the source cheap to build.\n\nEdit `workspace/search-api/Dockerfile`, or write it if you have none, so that:\n\n1. it starts from `node:24-alpine` and the app lives in `/app`;\n2. the dependencies are installed with `npm ci`, and that step is reused when only source files change;\n3. the service starts with `node src/server.js`.\n\nBuild it as `sp/search-api:2`, then press Check. The game builds your Dockerfile, changes one line in `src/server.js`, builds again, and looks at which steps ran the second time.\n\nTime a repeat build before you start and again when you are done. The two numbers go in the impact log.\n",
    "inputs": {
      "flags": [],
      "quizzes": [],
      "files": [
        "workspace/search-api/Dockerfile"
      ]
    },
    "hints": {
      "revealed": [],
      "remaining": 3
    },
    "interview": null,
    "impact": {
      "metric": "build_seconds",
      "label": "search-api repeat build after a one-line change"
    },
    "status": "open",
    "attempts": 0,
    "lastVerdict": null,
    "idealUnlocked": false
  },
  {
    "id": "ch6-02-container-gaya-bookings-nahi",
    "chapter": "ch6",
    "station": "Ghaziabad Junction",
    "title": "Container gaya, bookings nahi",
    "mode": "terminal",
    "daemon": "dev",
    "needs": {
      "images": [
        "alpine:3.24"
      ],
      "memory_mb": 128,
      "ports": []
    },
    "show_me": "yard_map",
    "chat": {
      "channel": "#platform",
      "date": "5 March, Holi rush se ek hafta pehle",
      "messages": [
        {
          "at": "11:02",
          "from": "saba",
          "name": "Saba",
          "text": "Staging pe kal ki test bookings nahi dikh rahi. Steps: 1) `search-api` ka naya container chalao 2) bookings ki list kholo. Expected: kal ki list. Actual: khaali."
        },
        {
          "at": "11:03",
          "from": "shashwat",
          "name": "Shashwat",
          "text": "Phir se?? Pichhli baar bhi container hatate hi sab gaya tha. Kaun dekh raha hai?"
        },
        {
          "at": "11:04",
          "from": "bhavna",
          "name": "Bhavna",
          "text": "Is baar data container ke andar nahi tha. Kal maine bookings ek volume mein likhwayi thi, naam `sp-bookings`. Record ke liye."
        },
        {
          "at": "11:05",
          "from": "gurleen",
          "name": "Gurleen",
          "text": "Toh list khaali kyun hai? Frontend ne kuch nahi chheda, pakka."
        },
        {
          "at": "11:06",
          "from": "vandana",
          "name": "Vandana",
          "text": "Kyunki naya container us volume ke bina chala hai. Container hat gaya, volume wahin ka wahin hai."
        },
        {
          "at": "11:07",
          "from": "vandana",
          "name": "Vandana",
          "text": "Volume parcel van jaisa hai, par ek jagah comparison toot jata hai. Van train ke saath jati hai, volume host pe hi rehta hai."
        },
        {
          "at": "11:08",
          "from": "saba",
          "name": "Saba",
          "text": "Mujhe proof chahiye. Kal ki aakhri booking ka id bata do, main apni sheet se mila lungi."
        },
        {
          "at": "11:10",
          "from": "vandana",
          "name": "Vandana",
          "text": "Asha, pehle khud dekho ki data volume mein hai ya nahi. Steps task card pe hain. Volume ko mat hatana, sirf container badalna hai."
        }
      ]
    },
    "exists": "The same situation, set up on your machine:\n\n- A volume named `sp-bookings`. Yesterday's container wrote `bookings.txt` into it, one booking on each line.\n- `sp-search-api-old`, yesterday's container. It has stopped. It is the only container that ever had the volume attached.\n- The image `alpine:3.24`. Today it stands in for the real service: the lesson is the volume, not the app.\n",
    "brainstorm": {
      "prompt": "Yesterday's container is about to be removed. What happens to the bookings it wrote into the volume?",
      "options": [
        {
          "id": "a",
          "label": "They go with it. Whatever a container wrote is removed when the container is removed."
        },
        {
          "id": "b",
          "label": "They stay. A volume is not part of the container that used it."
        },
        {
          "id": "c",
          "label": "They stay while the container is only stopped, and go when it is removed."
        },
        {
          "id": "d",
          "label": "They move into the image, so the next container starts with them."
        }
      ],
      "guess": null
    },
    "teach": "A container has a writable layer of its own, and the Docker docs are blunt about it: \"Data written to the container layer doesn't persist when the container is destroyed.\"\n\nA **volume** is storage you mount into a container at a path. It is not part of the container, and it persists after the container is removed. You attach it when you start the container, with `-v <volume>:<path>`.\n\nThe example in the docs:\n\n```console\n$ docker run --rm -v /foo -v awesome:/bar busybox top\n```\n\nThis container has two volumes. `-v /foo` gives only a path, so that one is anonymous. `-v awesome:/bar` attaches the volume named `awesome` at `/bar`. When the container exits, `--rm` removes the container and the anonymous volume. `awesome` is kept.\n\nWhat to remember:\n\n- Volumes are never removed automatically. Removing a container leaves a named volume where it was.\n- `-v` belongs to one `docker run`. A new container has the volume only if its own `docker run` attaches it.\n- A volume that already holds files hides whatever the image had at that path.\n",
    "docs": {
      "url": "https://docs.docker.com/engine/storage/volumes/",
      "title": "Volumes (Docker docs)"
    },
    "task": "Prove that yesterday's bookings outlived yesterday's container, then hand them to a new one.\n\n1. Remove the stopped container `sp-search-api-old`.\n2. Read `bookings.txt` from the volume `sp-bookings`, and type the booking id on its **last line** into the box. Any container with the volume attached can read the file; it does not have to stay up.\n3. Start a container named `sp-search-api` from `alpine:3.24`, with `sp-bookings` attached at `/data` and the command `sleep 3600` so that it stays up.\n\nDo not remove the volume.\n",
    "inputs": {
      "flags": [
        {
          "id": "last_booking",
          "prompt": "Booking id on the last line of bookings.txt"
        }
      ],
      "quizzes": [],
      "files": []
    },
    "hints": {
      "revealed": [],
      "remaining": 4
    },
    "interview": null,
    "impact": null,
    "status": "open",
    "attempts": 0,
    "lastVerdict": null,
    "idealUnlocked": false
  }
];

/** The file example part-way: started, a guess locked, one hint shown, two attempts made. */
export const LEVEL_VIEW_IN_PROGRESS: LevelView = {
  "id": "ch4-01-ek-line-badli-poora-install",
  "chapter": "ch4",
  "station": "Tundla Junction",
  "title": "Ek line badli, poora install dobara",
  "mode": "file",
  "daemon": "dev",
  "needs": {
    "images": [
      "node:24-alpine"
    ],
    "memory_mb": 512,
    "ports": []
  },
  "show_me": "layer_cake",
  "chat": {
    "channel": "#platform",
    "date": "3 January, kohra wali raat ke baad",
    "messages": [
      {
        "at": "08:52",
        "from": "pawan",
        "name": "Pawan",
        "text": "Raat ka note: kohra tha, `search-api` mein delay message ke 3 fix gaye. Har fix ek line ka tha, har build ne saari dependencies dobara install ki. Aaj phone 5 baar baja."
      },
      {
        "at": "08:54",
        "from": "saba",
        "name": "Saba",
        "text": "Confirm. Steps: 1) `search-api` mein ek comment badlo 2) build chalao. Expected: kuch second mein build. Actual: poora install phir se, har baar."
      },
      {
        "at": "08:55",
        "from": "shashwat",
        "name": "Shashwat",
        "text": "Server bada kar dete hain? Zyada CPU, jaldi install."
      },
      {
        "at": "08:56",
        "from": "lalit",
        "name": "Lalit",
        "text": "Bade server ka bill bhi bada aayega. Pehle yeh bataiye ki ek line ke liye poora install kyun hota hai."
      },
      {
        "at": "08:58",
        "from": "vandana",
        "name": "Vandana",
        "text": "Sahi sawaal hai. Build har step ka result yaad rakhta hai, jab tak us step se pehle kuch na badle."
      },
      {
        "at": "08:59",
        "from": "vandana",
        "name": "Vandana",
        "text": "Asha, apni Dockerfile mein dekho ki source kis line pe copy hota hai aur install kis line pe."
      },
      {
        "at": "09:00",
        "from": "bhavna",
        "name": "Bhavna",
        "text": "Before aur after ka time likh lena. Impact log mein number ke bina koi nahi maanega."
      },
      {
        "at": "09:01",
        "from": "vandana",
        "name": "Vandana",
        "text": "Steps task card pe hain. Target: source ki ek line badle toh install dobara na chale."
      }
    ]
  },
  "exists": "- `workspace/search-api/`: the service. It is copied from the company's code if it was not there yet. If you played the Dockerfile chapter, your `Dockerfile` is already in it.\n- The image `node:24-alpine`, already pulled.\n- No image is built for you. You build `sp/search-api:2` yourself.\n",
  "brainstorm": {
    "prompt": "Only one line of source changed. Why would the build install every dependency again?",
    "options": [
      {
        "id": "a",
        "label": "The Dockerfile copies the source before it installs, and a changed step makes the steps after it run again."
      },
      {
        "id": "b",
        "label": "A build never keeps anything from the build before it."
      },
      {
        "id": "c",
        "label": "The base image is downloaded again on every build, and that resets everything."
      },
      {
        "id": "d",
        "label": "The server is too small to keep the last build."
      }
    ],
    "guess": {
      "option": "b",
      "reason": "I think every build starts from nothing.",
      "at": "2026-11-29T03:41:00.000000000Z"
    }
  },
  "teach": "A build runs the Dockerfile one instruction at a time and keeps the result of each one. On the next build it reuses a result when it can, and the rule for \"can\" is strict:\n\n- For `COPY` and `ADD`, the builder makes a checksum from the metadata of the files being copied. If that changed for any file, the step runs again. A file's modification time is not part of it.\n- For other instructions, such as `RUN`, only the text of the command is compared.\n- Once one step has to run again, every step after it runs again too.\n\nSo the order of the lines decides what a small change costs. Put what changes rarely and costs a lot first, and what changes often last. For dependencies that is three steps: copy the files that list them, install, then copy the rest.\n\nA worked example for a Python service, which is not your service:\n\n```dockerfile\nCOPY requirements.txt ./\nRUN pip install -r requirements.txt\nCOPY . .\n```\n\nEditing a `.py` file changes only what the last line copies, so the install above it is reused. Editing `requirements.txt` changes the first line, and the install runs again, which is what you want.\n",
  "docs": {
    "url": "https://docs.docker.com/build/cache/optimize/",
    "title": "Optimize cache usage in builds (Docker docs)"
  },
  "task": "Make a one-line change to the source cheap to build.\n\nEdit `workspace/search-api/Dockerfile`, or write it if you have none, so that:\n\n1. it starts from `node:24-alpine` and the app lives in `/app`;\n2. the dependencies are installed with `npm ci`, and that step is reused when only source files change;\n3. the service starts with `node src/server.js`.\n\nBuild it as `sp/search-api:2`, then press Check. The game builds your Dockerfile, changes one line in `src/server.js`, builds again, and looks at which steps ran the second time.\n\nTime a repeat build before you start and again when you are done. The two numbers go in the impact log.\n",
  "inputs": {
    "flags": [],
    "quizzes": [],
    "files": [
      "workspace/search-api/Dockerfile"
    ]
  },
  "hints": {
    "revealed": [
      "A step is reused only if nothing before it changed. Which line of your Dockerfile changes every time you edit a source file?"
    ],
    "remaining": 2
  },
  "interview": null,
  "impact": {
    "metric": "build_seconds",
    "label": "search-api repeat build after a one-line change"
  },
  "status": "started",
  "attempts": 2,
  "lastVerdict": "works_but_wrong",
  "idealUnlocked": false
};

/** The ideal answer of the file example, beside a learner's own Dockerfile; they have no .dockerignore. */
export const IDEAL_FIXTURE: Ideal = {
  "level": "ch4-01-ek-line-badli-poora-install",
  "markdown": "```dockerfile\nFROM node:24-alpine\nWORKDIR /app\nCOPY package.json package-lock.json ./\nRUN npm ci\nCOPY . .\nEXPOSE 3000\nCMD [\"node\", \"src/server.js\"]\n```\n\nRead it against the rule \"a changed step makes every later step run again\":\n\n- `COPY package.json package-lock.json ./` changes only when a dependency changes.\n- `RUN npm ci` comes right after it, so it is reused until that day.\n- `COPY . .` is the step a source edit changes. Nothing slow comes after it.\n- `EXPOSE 3000` publishes nothing. It tells whoever runs the image which port the service listens on.\n- `CMD` is a JSON array, the exec form: no shell stands between Docker and `node`.\n\nThe `.dockerignore` beside it keeps `node_modules`, `.git` and `.env` out of the build context, so `COPY . .` cannot pick them up from your machine.\n",
  "files": [
    {
      "path": "workspace/search-api/Dockerfile",
      "content": "FROM node:24-alpine\nWORKDIR /app\nCOPY package.json package-lock.json ./\nRUN npm ci\nCOPY . .\nEXPOSE 3000\nCMD [\"node\", \"src/server.js\"]\n",
      "yours": "FROM node:24-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nCMD [\"node\", \"src/server.js\"]\n"
    },
    {
      "path": "workspace/search-api/.dockerignore",
      "content": "node_modules\n.git\n.env\n",
      "yours": null
    }
  ]
};
