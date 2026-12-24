## MODIFIED Requirements

### Requirement: Chat Without Free Text
Desktop, web and mobile SHALL let players chat only with a fixed, shared list of phrases and stickers. A chat message SHALL carry the code of one of them and no text. Receiving clients SHALL drop any message whose code is not on the list, SHALL show the message in the reader's language, and SHALL name its sender as the room does, not as the message says. A player SHALL wait 3 seconds between two messages and SHALL be able to mute the rival for the rest of the room.

#### Scenario: Sending a phrase
- **GIVEN** two connected players using different languages
- **WHEN** one of them sends "Buena jugada"
- **THEN** the other one reads "Nice move"

#### Scenario: Message with free text
- **GIVEN** a rival with an older or modified client
- **WHEN** a chat message arrives with text or with an unknown code
- **THEN** nothing is shown

#### Scenario: Muted rival
- **GIVEN** a player who muted the rival
- **WHEN** the rival sends a message
- **THEN** it is not shown, and the match continues as usual

#### Scenario: Chat during a desktop match
- **GIVEN** an online match on desktop
- **WHEN** either player sends a phrase or a sticker
- **THEN** it shows for a moment on the card of its sender and stays in the chat of the match

## ADDED Requirements

### Requirement: Desktop Quick Match
Desktop SHALL find a rival with one action: it SHALL join a waiting public room of another player with the chosen time or, without one, open a public room with it. When the host of the joined room is gone it SHALL look for another before opening its own.

#### Scenario: Somebody waits with the same time
- **GIVEN** a public room waiting with 5 minutes and 3 seconds
- **WHEN** a player looks for a rival with that time
- **THEN** they join that room

#### Scenario: Nobody waits
- **WHEN** no public room has the chosen time
- **THEN** a public room opens and waits for a rival
