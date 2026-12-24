## Why
Only Home followed the mobile layout rules. The other screens scrolled to reach their main action, mixed control sizes and styles, and the tab bar had five actions.

## What Changes
- The tab bar has three actions: Play, Ranking and More. More opens a label above it with Friends, History, Profile and Settings.
- Every screen shares one frame: a fixed header, content that scrolls only when it does not fit, and the main action fixed at the bottom.
- Online play is split into Create, Join and Rooms, one at a time.
- Sign-in, local setup and the choice of rival use the board that plays by itself, like Home.
- Controls are at least 48 dp, text at least 12 and fields 16. Passwords can be shown.
- Friends and Achievements offer a sign-in button to guests.
- Account shows two or three recent matches, depending on the height, instead of five.

## Out of scope
- Game rules, online protocol and stored data.

## Superseded
Settings left the More menu in `2026-12-23-mobile-single-profile`. The main specs keep the newer text.
