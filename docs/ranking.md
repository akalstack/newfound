# How the ranking works

A score is a way to sort a list. It is not a quality rating, and Newfound does not call a tool the best. Every part of it is in the data, so you can judge for yourself. The code is in [src/core/rank.ts](../src/core/rank.ts).

## Growth

Growth is counted over 1, 7 and 30 days. For each window the first number available is used, and the answer says which one:

| `basis` | What it is | Measured? |
| --- | --- | --- |
| `since-creation` | The repository is younger than the window, so all its stars count | Yes |
| `snapshots` | Stars now, minus our own dated count from the start of the window | Yes |
| `star-history` | Stars per day from GitHub's star history endpoint, whole days only, not counting today | Yes |
| `average` | Total stars divided by age | **No, an estimate.** It is always labelled |

Star history leaves out people who removed their star. GitHub says its day boundaries may not match UTC.

## Score, 0 to 100

| Part | Points | Formula |
| --- | ---: | --- |
| Growth | 60 | `log10(1 + pace) / log10(3001)`, where pace is stars gained per day in the window. 3,000 a day reaches the maximum |
| Share | 15 | Part of all its stars that came in the window |
| Health | 25 | 5 points each, below |

Health points: forks per star (5% reaches the maximum), commit authors in the last 30 days (5 people), commits in the last 30 days (20), a licence, and a release together with a push in the last 14 days. Authors are counted by commit email in the latest 50 commits, so the count can be off.

Then:

- `average` growth multiplies the score by 0.85.
- At least 500 stars with fewer than 1 fork per 100 stars multiplies it by 0.8. This can mean bought stars. It can also mean an app that few people fork, so it is shown as a caution, not an accusation.

Maturity warnings such as pre-alpha do not change the score. They are shown next to the tool.

"Created in the last 48 hours" sorts by stars per hour since creation, with a minimum of 2 hours.

## What gets in

Star floors depend on age and are in [config/discovery.json](../config/discovery.json). There is no language, topic or category filter. Teams in [config/watched-orgs.json](../config/watched-orgs.json) are collected from 10 stars.

Left out: forks, archived repositories, lists, courses, dotfiles, adult content, obvious spam, and repositories whose stars look bought: at least 150 stars with fewer than 5 forks and under 0.5% forks per star, or 40 to 149 stars with no forks and no program code. A real project can be caught by the star rule; add it to `include` to restore it. Every repository left out is in `excluded.json` with the reason, so mistakes can be found and [fixed](../CONTRIBUTING.md).

## Categories and text

Categories, ecosystems, maturity statements, speed claims and install commands come from fixed rules over the description, topics and README. No language model is used. A tool that fits no category is listed under Other.

A speed claim is quoted from the project. Newfound does not measure speed.
