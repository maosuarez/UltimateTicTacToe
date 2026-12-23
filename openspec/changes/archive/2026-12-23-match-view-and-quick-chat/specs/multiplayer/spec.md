## ADDED Requirements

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
