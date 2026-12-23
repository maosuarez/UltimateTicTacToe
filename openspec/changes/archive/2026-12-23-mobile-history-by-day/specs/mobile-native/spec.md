## ADDED Requirements
### Requirement: Mobile History by Day with Totals
Mobile history SHALL group matches under their day on the phone's calendar and SHALL show each as X against O, with the loser dimmed, the mode, the moves and the result. Tabs SHALL choose between all, online, AI and local matches. Above the list, the open tab SHALL show how many were played, won, drawn and lost, in that order, counting every match of the account and the ones only on the phone.

#### Scenario: Choosing a way to play
- **GIVEN** a player with online and AI matches
- **WHEN** they open the AI tab
- **THEN** only matches against the AI are listed, and the totals count only those

#### Scenario: Local matches among all
- **GIVEN** a player with 2 local matches among others
- **WHEN** they look at all matches
- **THEN** the local ones count as played but not as won, drawn or lost, and a note says so

#### Scenario: Local tab
- **WHEN** the player opens the Local tab
- **THEN** the totals are the matches won by X, the draws and the matches won by O

#### Scenario: Nothing in a tab
- **GIVEN** a player without online matches
- **WHEN** they open the Online tab
- **THEN** the app says so and offers to play that way
