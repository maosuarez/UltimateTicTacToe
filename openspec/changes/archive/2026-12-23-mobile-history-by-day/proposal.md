# Mobile history by day

## Why
The mobile history is a flat list where every match looks the same. Players cannot see how they are doing or look at one way of playing, and only the latest 50 matches of an account are there.

## What Changes
- Matches are grouped by day and each one is shown as a duel between X and O.
- Tabs show all matches or only online, AI or local ones, with totals for the open tab.
- Every match of the account is listed and counted.

## Impact
- Specs: `mobile-native`.
- Code: the history screen and its components, `useMatchHistory` and `getUserMatches` on mobile. No database change.
