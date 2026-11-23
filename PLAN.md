# Hindsight — Implementation Plan

A daily web game. You see a real news headline or social post from a past year with the
date hidden, guess the year once, then bet on your own confidence. Bold correct guesses
score big; confident wrong ones cost you. You share a grid that shows your confidence
against your accuracy.

Target: open, play, and share in under 90 seconds. No account required.

---

## 1. Why the confidence bet is the whole product

"Guess the year" is a trivia game — you either know it or you don't, and there is nothing
to decide. The confidence bet turns it into a decision under uncertainty: you have to
introspect on *how much* you know before you commit. That makes a wrong answer
interesting (were you appropriately unsure?) and a right answer earned (did you back it?).

Everything else in this plan serves that mechanic. The two design rules that follow from it:

1. **The bet must have teeth.** If maximum confidence is always optimal, the mechanic is
   decoration. The payout table has to make each confidence tier the correct choice over a
   distinct range of self-assessed certainty. See §3.
2. **The long-term stat is calibration, not score.** The retention hook is
   "you said Locked In 14 times and were right 5 — you are overconfident." That is a
   genuinely novel thing for a daily game to tell you about yourself.

---

## 2. Game loop

One puzzle per day, **three headlines** per puzzle (not one). Three rounds keeps the play
under ~90 seconds, gives the share grid actual rows, and smooths luck so a single unknowable
headline doesn't ruin a day. Krillion uses seven prompts; three is the right number here
because each round carries two decisions instead of one.

Per round:

1. **The clipping.** Headline renders as an archival newspaper clipping (or a post card for
   social). All explicit dates removed. Source publication is shown — era clues are the
   point, so only literal dates are scrubbed, never context.
2. **Guess the year.** A single horizontal timeline is the only control. Drag to scrub,
   snap to year, arrow keys for fine adjustment, and a tap-to-type fallback. This is the
   signature interaction and should feel physical and satisfying on a phone.
3. **Lock it, then bet.** Three tiers, named for flavor: **Hunch**, **Pretty Sure**,
   **Locked In**. One tap. Shown with its payout and penalty so the bet is informed.
4. **Reveal.** The marker travels from your year to the true year along the timeline, the
   year digits flip, the score counts up. Below it: the real date, the source with a link,
   and one line of context on why the headline mattered. The fact is what makes a loss feel
   worthwhile — Krillion does this too, and it's a meaningful part of why it retains.
5. **Distribution.** "31% of players guessed within 2 years. You beat 68%."

After round three: result card, share grid, streak, calibration summary, countdown to
tomorrow.

---

## 3. Scoring (the part worth getting exactly right)

### Accuracy base points

Let `e = |guess − actual|` in years.

| Error | Label | Base |
|---|---|---|
| 0 | Dead on | 100 |
| 1 | One year out | 80 |
| 2 | Two years out | 65 |
| 3 | Three years out | 50 |
| 4–5 | Warm | 35 |
| 6–10 | Cold | 15 |
| 11+ | Miss | 0 |

Retuned after the first playtest. The original curve (100 / 60 / 40 / 20 / 5) paid a
three-year error a fifth of a perfect answer, and on a 126-year timeline that reads as
failure rather than as nearly getting it — the drop from two years to three was 20 points in
one step, and "Cold" at 5 was indistinguishable from missing. Each step now costs 15–20
points, which a test enforces. The exact year still pays 100 so that being right outright
stays the prize.

### Confidence multiplier and penalty

| Tier | Multiplier | Penalty on a Miss |
|---|---|---|
| Hunch | ×1 | 0 |
| Pretty Sure | ×2 | −20 |
| Locked In | ×3 | −60 |

`score = base × multiplier` when `base > 0`, else `score = −penalty`.

### Why these numbers

The naive table (penalties 0 / −25 / −50 against multipliers 1 / 2 / 3) is **degenerate**:
both upgrade thresholds land on the same probability, so "Pretty Sure" is never the uniquely
correct pick and the middle tier is dead weight.

Working it through: let `p` be your subjective probability of landing a non-miss and `B` the
base points you expect if you land one. Upgrading from tier `k−1` to `k` pays off when
`p·B > Δpenalty·(1−p)`. With penalties 0 / 20 / 60, the gaps are 20 and 40 — they grow —
so at a typical `B ≈ 60` the thresholds separate cleanly:

- `p < 0.25` → **Hunch** is optimal
- `0.25 < p < 0.40` → **Pretty Sure** is optimal
- `p > 0.40` → **Locked In** is optimal

Each tier owns a real range of belief, which is what makes the bet a decision. **The
load-bearing invariant: penalty gaps must grow faster than multiplier gaps.** Any future
tuning has to preserve that, so it belongs in a unit test, not a comment.

A purist alternative is to ask for an explicit probability ("how sure are you within ±2
years: 50 / 70 / 90%") and score with a proper scoring rule like Brier or log. It's more
rigorous and more honest, but it asks players to think in probabilities in a five-second
window, which fights the "easy and fast" requirement. Ship three named tiers; the data model
should store the raw tier so a proper rule can be back-tested on real play data later.

Tune the base table against real playtest data before launch — target a median daily score
around 40–50% of max so that a great day feels rare.

---

## 4. Share grid

Must be plain text with emoji, paste-safe everywhere, and spoiler-free (no years).

```
Hindsight #142 — 260

● 🟩  ◐ 🟨  ● 🟥
Locked 2/2 · calibration 78%

hindsight.game
```

Rows encode exactly the thing the game is about: the confidence glyph (`○` Hunch,
`◐` Pretty Sure, `●` Locked In) sits next to the accuracy tile (🟩 within 1, 🟨 within 5,
🟥 miss). Confidence against accuracy, readable at a glance, and the pattern `● 🟥` is
visibly embarrassing in a way that drives conversation.

Color must not be the only encoding — the glyph pairing plus the text summary carry it for
color-blind players.

---

## 5. Content pipeline (the real risk)

The game needs 3 vetted items every day forever, with no date leakage and no legal exposure.
This is the part that kills projects like this, so it gets built as infrastructure, not a
content folder.

### Launch theme: internet and computing history

**Decision.** The first pack is internet and computing history, not general news. The reason
is measured, not aesthetic. Sourcing a print headline to a standard we would defend takes
three or four corroborating sources, and all four popular attributions checked so far were
wrong (§9). Sourcing an internet artefact takes one search and lands on the thing itself: a
CMU backup tape, a Usenet archive with its Message-ID, a scan of the Homebrew newsletter, a
W3C-hosted post file, a company press release, the tweet. Ten verified items came from ten
searches with no corrections needed.

Call it an order of magnitude cheaper per item, which is the difference between a year of
content being plausible and being a staffing problem. It also leans into the "social post"
half of the original brief, which the general-news pool was never going to serve well.

**This is a resequencing, not a cull.** Twenty-four of the 35 verified items are general
news, including the fifteen Sun front pages. They stay in the repository as a second pack
rather than being deleted — the archive work is done and it is good. What changes is which
pack ships first and where new sourcing effort goes. Implementing that needs a `theme` field
on `Item` and per-theme scheduling in `daily.ts`; until then the launch-pack items and the
general-news items share one pool.

**Honest runway.** Roughly thirteen verified items are on-theme today, which is under five
days. Renderings cannot be retired yet either: dropping all 68 would leave 37 items, below
the 14-day floor the tests enforce. The order of work is to build the on-theme verified pool
to about 45 items, add the `theme` field, then retire off-theme renderings in batches.

**Two schema gaps block bulk sourcing.** Both surfaced within the first handful of candidates
and both will recur constantly, so they are worth fixing before volume work rather than
during it:

1. **`date` asserts a precision the sources often do not have.** Elk Cloner's poem is
   quoted identically by five sources, but they date it only to "early 1982" or "February
   1982". The schema demands a full ISO date and the reveal renders it as "February 1, 1982",
   which is a fabricated day. A great many internet artefacts are year-certain and
   day-unknown. `date` needs a companion precision of `day | month | year`, with
   `formatItemDate` showing only what is known. The year is all the game actually needs.
2. **Not every documented fact is a usable card.** `symbolics.com` was the first `.com`,
   registered 1985-03-15, and the WHOIS record still proves it — but a card reading
   "symbolics.com" tells the player nothing about what they are dating, and inventing framing
   text is precisely what `VerifiedItem` forbids. Items like this need a presentation that
   labels the artefact ("First `.com` domain registered") without passing invented wording off
   as a quotation. Until that exists, artefact-without-text candidates get skipped.

Both were hit while sourcing four candidates, which is a useful ratio to know: roughly half
of well-documented internet history is not directly usable under the current schema.

### Sources, best first

| Source | License posture | Era | Notes |
|---|---|---|---|
| **Chronicling America** (Library of Congress) | Public domain | 1770s–1963 | Real scanned front pages. Legally clean, visually gorgeous — you can show the actual clipping. Harvester built: `npm run ingest:chronam`. |
| **Publisher retrospectives** | Quote single headline with attribution | Varies | A paper's own "greatest front pages" feature lists exact wording and date, which is the cheapest reliable verification available. |
| **Wikipedia Portal:Current events** + year articles | CC BY-SA, attribution required | 2000–today | Structured and dated. Event descriptions rather than true headlines; needs editorial rewriting into headline voice. |
| **GDELT / Internet Archive TV News** | Metadata open, varies | 1979–today | Good for discovery and volume. |
| **NYT Archive API** | Free for development; TOS restricts commercial redisplay | 1851–today | Excellent data, needs a license conversation before commercial use. |
| **Social posts** | Author holds copyright | 2006–today | Highest legal risk. Limit to a handful of widely-documented iconic posts, always attributed and linked. |

### Legal posture on headlines — not legal advice, get a lawyer before launch

Short headlines generally attract thin-to-no copyright protection in the US because they
lack the required originality, and quoting a single headline with attribution and a link to
the source is a strong fair-use posture. The defensible operating rules:

- One headline only, never article body text.
- Always display the publication name and a link to the original.
- Lead with public-domain and CC-licensed material; keep paywalled-press items a minority.
- Publish a visible takedown contact and honor requests within 24 hours.
- Keep `license` and `attribution` as required, non-null fields on every item so compliance
  is enforced by the schema rather than by discipline.

### What the Chronicling America API will and will not give you

Worth knowing before anyone budgets time for automated extraction, because this was measured
rather than assumed:

- The **legacy `chroniclingamerica.loc.gov` API was retired in 2025**. Everything now goes
  through `www.loc.gov/collections/chronicling-america/` with `fo=json`. Search latency is
  tens of seconds, so harvesting is a batch job, never a request-time operation.
- Front pages are identifiable: results are titled `Image 1 of <Paper> (<City>), <Date>`, and
  sequence 1 is the front page.
- Page OCR is reachable via `resource.fulltext_file`, but **the word-coordinates service
  returns plain text with no type-size information**, despite accepting an `alto_xml` format
  parameter. Text arrives in column-interleaved reading order.
- **Automated headline extraction is therefore not viable from this endpoint.** The approach
  that would work — rank text blocks by font size, because the banner headline is by
  definition the largest type on the page — needs the real ALTO XML in the bulk OCR datasets,
  which does carry `FONTSIZE`. That is the upgrade path.
- OCR quality on letterpress is poor enough to settle the argument: a smoke run over
  1912-04-16 produced `1012` for 1912, `(59,600` for $59,600, and `OXB CBXT T1 OXK CFXT`
  for what was presumably "ONE CENT". Nothing from this source can ship unread.

So the harvester emits candidates with `needsTranscription: true`, a citable page URL, a scan
image, and a best-effort headline guess that exists only to tell a reviewer whether the page
is worth opening. A human transcribes from the scan. That is not a stopgap; given the data, it
is the correct design.

### Ingestion → review → schedule

1. **Ingest** (cron): pull candidates into `items` with `status = 'candidate'`, capturing
   source, URL, publish date, and license.
2. **Scrub** (automated): strip explicit years, full dates, and ordinals from the text into
   `redacted_text`. Flag anything the regex pass is unsure about for human eyes. Era clues
   stay — reasoning from them is the game.
3. **Score difficulty** (LLM-assisted): estimate how guessable the year is, and tag an era
   bucket so a day's three rounds span different decades.
4. **Human approval** (required): a small admin queue where an editor approves, edits the
   redaction, writes the one-line context fact, and sets difficulty. **Nothing auto-publishes.**
   Krillion's own FAQ describes the same LLM-plus-manual-pass approach, and it's the only way
   to avoid a humiliating leak or an offensive pairing.
5. **Schedule**: build a `puzzles` row per calendar date with three ordered items, mixing
   difficulty (one gettable, one medium, one hard) and eras. **Keep a 60–90 day buffer** so
   an ingestion outage is never a player-visible outage.

---

## 6. Architecture for scale

The key insight: a daily game is a read-mostly workload where every player on earth requests
the **identical** payload. That makes it almost free to scale if the hot path never touches a
database.

```
                    ┌─────────────────────────────────┐
  Player ──────────▶│  CDN  (static app + puzzle JSON)│   ~all traffic stops here
                    └─────────────────────────────────┘
                                   │ 1 req/player/day
                    ┌──────────────▼──────────────────┐
                    │  Edge fn:  POST /score          │   stateless, returns answer + points
                    └──────────────┬──────────────────┘
                          counters │        │ async batch
                    ┌──────────────▼──┐  ┌──▼──────────────┐
                    │ Redis (KV)      │  │ Postgres        │
                    │ live histograms │  │ content + plays │
                    └─────────────────┘  └─────────────────┘
```

**Puzzle delivery.** A cron job pre-generates each day's puzzle as immutable, content-hashed
JSON in object storage, fronted by the CDN. No origin hit, no DB read, infinite horizontal
scale. The app shell is static too.

**Answers are not in the payload.** Shipping answers client-side (the Wordle approach) scales
perfectly but is trivially spoilable and kills the aggregate-stats feature. Instead the
puzzle JSON contains only redacted text and metadata, and a single stateless
`POST /score` edge function takes `{puzzle_date, round, guess, confidence}` and returns the
true year, the context fact, and the points. That is roughly one request per player per
round — cheap on an edge runtime, and it's also the natural place to record play data.

**Aggregate stats.** Increment a Redis counter per `(date, round, guess_year)` at the edge,
and serve the histogram as its own short-TTL cached JSON refreshed every few minutes. Never
compute percentiles with a live query per request.

**Identity: guest-first.** A random UUID in `localStorage`, with all progress, streaks, and
calibration history stored locally. The game is fully playable with zero auth, which is a
large part of why Krillion converts visitors into players. Accounts arrive later as an
*optional* magic-link login that syncs the local history to the server and links the anon ID.

**Day rollover.** Index puzzles by **calendar date resolved on the client**, the way Wordle
and Connections do, rather than a global UTC cutoff. A player in Tokyo shouldn't wait until
9am for "today." Sharing stays coherent because puzzle #142 is the same three headlines for
everyone who plays it.

**Cost at 1M DAU.** Roughly 10M requests/day, nearly all CDN cache hits, plus ~3M edge
invocations and batched DB writes. That lands in the low tens of dollars per month for
compute, dominated by bandwidth. The architecture's only real scaling limit is the
editorial pipeline, which is why §5 gets the most engineering attention.

### Stack

Next.js (App Router) on Vercel, Tailwind for styling, Framer Motion for the timeline reveal,
Neon or Supabase Postgres for content and plays, Upstash Redis for counters. An
all-Cloudflare variant (Workers + D1 + KV + Durable Objects) is cheaper at very high volume
and worth revisiting if traffic justifies it; it is not worth the early friction.

### Data model sketch

```sql
items(id, kind, text, redacted_text, context_fact, source_name, source_url,
      published_on, actual_year, license, attribution, image_url,
      era_bucket, difficulty, status, notes)

puzzles(id, puzzle_date UNIQUE, number, status)
puzzle_items(puzzle_id, item_id, position)         -- 3 rows per puzzle

plays(id, anon_id, puzzle_date, position, guess_year,
      confidence, error, points, created_at)        -- append-only, partitioned by date

day_stats(puzzle_date, position, guess_year, count) -- rollup for the histogram
users(id, email, created_at)
user_anon_links(user_id, anon_id)                   -- many anon ids per user
```

---

## 7. Visual direction

The brief is "appealing and not distracting," which means one strong metaphor and almost no
chrome. Krillion commits hard to undersea-and-a-mascot; Hindsight should commit to **archival
print**.

- Warm newsprint cream background, near-black ink, exactly one accent color for the timeline
  marker and scores.
- The headline is the hero: a serif display face, large, set like a real clipping with a
  subtle rule and the publication name in small caps. Everything else is a clean system
  sans-serif to keep the page fast.
- One control on screen at a time. The timeline is the entire interface during a guess.
- Motion is reserved for the reveal — marker travel, year flip, score count-up. Nothing
  animates while the player is thinking.
- Mobile-first, thumb-reachable timeline, works one-handed.
- Accessibility is not a phase-two item: keyboard-operable slider with a numeric input
  fallback, `prefers-reduced-motion` honored on the reveal, AA contrast, and non-color
  encoding in both the result UI and the share grid.

---

## 8. Phasing

**Phase 0 — prove the mechanic. Built.** See §9 for what shipped and what changed.

**Phase 1 — make it a daily (weeks 2–3).** The gating item is content volume, not code: 103
items is 34 days before everything has been seen, and a year needs about 1,100. Build the
on-theme verified pool against the launch theme above, add a `theme` field and per-theme
scheduling, and add `license` to `Item` while the pool is small enough to backfill by hand.
Then the infrastructure: Postgres content model, admin review queue, scheduler with a 60-day
buffer, `POST /score` so answers stop shipping to the client, CDN puzzle generation,
distribution stats, streaks.

**Phase 2 — retention (weeks 4–6).** Optional accounts and cross-device sync, the calibration
profile page ("your overconfidence by decade"), result card image for social, archive.

**Phase 3 — scale and money.** Automated ingestion at volume, one-time archive/unlimited
unlock, themed packs (tech, sports, music headlines), localization.

---

## 9. Phase 0 as built

`npm run dev` to play, `npm test` for the suite, `npm run build` to verify. Next.js 16,
Tailwind 4, Vitest. No backend, no accounts, no network calls — the whole page prerenders
statically and all state lives in `localStorage`.

```
src/content/types.ts      Item union; makes misattribution a compile error
src/content/verified.ts   24 real front pages and posts, each with a citation
src/content/renderings.ts 68 headline-voice placeholders, to be retired
src/content/items.ts      the combined pool, ~30 days of play
src/lib/scoring.ts        payout table and the break-even maths
src/lib/daily.ts          local-date puzzle selection, seeded shuffle
src/lib/stats.ts          streaks and the calibration number
src/lib/share.ts          share text and clipboard
src/components/           Timeline, Clipping, ConfidencePicker, RoundReveal, Summary
scripts/ingest-chronam.mjs  Chronicling America candidate harvester
```

### The content model earns its keep at compile time

`Item` is a discriminated union. A `VerifiedItem` must carry both a `publication` and a
`sourceUrl`; a `RenderedItem` declares `publication?: never`, so attributing invented wording
to a real masthead fails to compile rather than failing review. That matters more than it
sounds: the first version of the card caption printed the `source` field, which meant a
rendering of the Sputnik launch was captioned "LAUNCH OF SPUTNIK 1" directly above the
headline — handing over the identification and faking a byline in one go.

Selection enforces one item per decade **and** one per masthead per day, relaxing each
constraint only if the pool cannot satisfy it. Without the masthead rule, a pool with 14 Sun
front pages in it will happily serve three of them on the same day.

### Deviations from the plan above, and why

- **Three rounds, not one.** Planned as single-round, but one round gives the share grid no
  rows and makes a single unknowable headline ruin the day. Same code path, better playtest.
- **CSS transitions instead of Framer Motion.** The reveal is a marker translate and a score
  count-up. Neither needs a 50 KB dependency, and `prefers-reduced-motion` is simpler to
  honour directly.
- **Four share tiles, not three.** Green, amber, neutral, red. With three, "barely scored"
  and "missed" shared a colour, which is the one distinction the grid exists to show.
- **System serif rather than a web font.** Georgia and friends give the newsprint voice at
  zero network cost. Revisit when the brand matters more than the first paint.

### What the tests actually pin down

Three of them earn their keep beyond ordinary coverage:

- **The incentive invariant** (`scoring.test.ts`): every confidence tier must be the uniquely
  optimal pick over some range of belief, checked across all plausible payouts. The first
  payout table drafted for §3 failed this, which is how the bug was found.
- **No leaked years in prompts** (`daily.test.ts`): a year in the displayed text makes the
  round unscoreable, and it is invisible on review.
- **No leaked years in share text** (`share.test.ts`): a shared result that names a year
  spoils the puzzle for everyone who reads it.

Plus: every day for 400 days fills three rounds from three distinct decades and three distinct
mastheads, every verified item cites an `https` source, and the verified share of the pool
cannot fall below a quarter.

### Verification notes worth keeping

Four near-misses so far, every one an attribution or a date that a confident secondary source
got wrong. Assume the popular version of a famous headline is wrong until two independent
sources agree:

- Two reference features attribute the **"NIXON RESIGNS"** front page to the *New York Times*.
  It was the *Washington Post*, 9 August 1974, over a subhead reading "Ford Assumes Presidency
  Today" — confirmed by Newsweek, a rare-newspaper dealer listing and a university archive.
- Poynter dates **"Headless Body in Topless Bar"** to 1993. It ran 15 April 1983, per the
  *New York Times* obituary of the editor who wrote it, the *Post* itself, CBS and the *Guardian*.
- **"THE CROWNING GLORY — EVEREST CONQUERED"** is widely recalled as a *Daily Express*
  splash. It was the *Daily Mail*, 2 June 1953 — the Mail's own coronation retrospective, a
  press-image archive listing and a dealer describing a physical copy all agree.
- **"STICKS NIX HICK PIX"** (*Variety*, 17 July 1935) is usually quoted as "STIX NIX HIX PIX",
  a later variant. Wikipedia's own *July 1935* page contradicts its dedicated article on this.
  Quote Investigator traced the original to the ProQuest scan of page 1.

The pattern is that the memorable version of a headline drifts toward being funnier or
pithier than what was printed. Only the archived page or post settles it, which is the real
argument for the transcription step in §5 rather than more secondary research.

Editorially, deaths, atrocities and disasters are excluded from the verified pool. Asking
someone to bet on the year of a tragedy is distasteful, and the famous ones are trivially
datable anyway, so they are weak puzzles as well as poor taste. Tabloid oddities are the
inverse on both counts, which is why "WEREWOLF SEIZED IN SOUTHEND" is better content here
than any front page about a war.

### Known Phase 0 limits

- **Answers ship to the client.** Unavoidable without a backend, and fine for playtesting.
  Phase 1 moves the reveal behind `POST /score` as described in §6.
- **The verified pool still leans on one masthead.** It is 31% of the content across 15
  publications and 10 decades, but 15 of the 31 verified items — 48% — are Sun front pages,
  because one publisher retrospective happened to document exact wording and dates for fifty
  of them. That is down from 58% and now sits just under a tested 50% ceiling, so the next
  verified item *must* come from somewhere else or the build fails. Keep tightening the
  ceiling as non-Sun sourcing lands.
- **Pre-1960 coverage still depends on renderings.** Verified items exist for 1912, 1935,
  1941, 1948 and 1953, but the gaps between them are renderings. That era's front pages exist
  as scans behind noisy OCR, not as transcribed lists, so filling it is transcription work.
- **The strongest sourcing in the pool is the computing posts, not the newspapers.** The
  emoticon, Linux, Bitcoin and covfefe entries quote the archived message itself — a CMU
  backup tape, a Usenet archive with its Message-ID, the metzdowd pipermail archive and an
  academic presidency archive with UTC timestamps. Newspaper entries mostly quote accounts of
  a page rather than the page. Worth remembering when deciding what to add next: internet
  history is cheap to verify to primary-source standard, print history is not.
- **Citations for the pre-1990 American headlines are secondary** — reference features and
  obituaries rather than page scans. Good enough to have caught two errors (see §9), not good
  enough for launch.
- **No archive, no accounts, no distribution stats.** All Phase 1 and 2.

## 10. Open decisions

- **Year range.** A fixed 1900–2024 timeline is simple and learnable; a per-item range is
  fairer but leaks information about the answer. Recommend fixed, with a separate
  "deep archive" pack later for pre-1900.
- **Rounds per day.** Three is the recommendation; validate against playtest session length.
- **Does the no-tragedy line extend to renderings?** Right now it covers only the verified
  pool, so day 1 still opens with the Wall Street Crash and the Bin Laden raid while the
  verified items are oddities and politics. Playing it, the tonal mismatch is noticeable.
  Applying the rule to the whole pool would cost roughly a dozen renderings; recommend doing
  it when the verified pool is large enough to absorb the loss.
- **Social posts at all?** They add enormous flavor and the most legal risk. Consider
  launching headlines-only and adding posts once counsel has weighed in.
- **Proper scoring rule.** Store raw confidence tiers from day one so a Brier/log-based
  variant can be back-tested on real data before deciding.
