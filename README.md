# Overlap

A no-sign-in meeting planner for globally distributed teams. [Open the live planner](https://bhavyajoshi0321-dev.github.io/timezone-overlap/).

Pick 2–4 cities, each city's hours, and a duration. Select a UTC day from the week, then a start in 15-minute increments. Copy local times or download an iCalendar file to import yourself; Overlap cannot read or write any calendar.

**Try a daylight-saving example:** the preset spans the New York spring-forward boundary on 14 March 2027. A 60-minute meeting starts at 01:30 GMT−5 in New York and ends at 03:30 GMT−4. The same instant is 12:00–13:00 in India.

## Design and date model

The compact comparison uses a common timeline, a pattern seen in [Every Time Zone](https://everytimezone.com/). The explicit city/time comparison is informed by [timeanddate's meeting planner](https://www.timeanddate.com/worldclock/meeting.html). The UI is an original implementation.

The engine iterates real UTC minutes and uses [ECMA-402 Intl.DateTimeFormat](https://tc39.es/ecma402/#datetimeformat-objects) with named [IANA zones](https://www.iana.org/time-zones) to derive each city's local date, weekday, minute and offset. It precomputes unavailable minutes and local date boundaries, then queries the prefix counts across each duration. This avoids adding guessed offsets, skipping folded instants or inventing invalid wall times.

- Each start is on a UTC quarter hour. Working-hour rules apply in each local date; an entire meeting must fit within a single local work window in every city. End times are exclusive.
- This is a deterministic work-hours planner, not a calendar availability checker. It does not account for holidays, overnight shifts, participants' events or private data.
- Time-zone rules come from the browser runtime. An old browser may contain outdated IANA data.
- The calendar file uses explicit UTC stamps. It is not sent or imported automatically. No database, tracking or runtime third-party requests are used.

## Run and test

```sh
node --test tests/engine.test.js
pip install -r tests/requirements.txt
python -m playwright install chromium
python -m http.server 8320 --bind 127.0.0.1
# In a second terminal:
python tests/browser.py
```

CI and the local Chromium suite cover spring gaps, fall folds, exact calendar timestamps, date rollover, controls, download and 320px/390px/1440px responsive behavior. Set `LAB_BROWSER` to an existing Chromium executable if needed.
