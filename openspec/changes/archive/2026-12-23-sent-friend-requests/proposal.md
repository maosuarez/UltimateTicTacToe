## Why
After "Add", the player stayed in the suggestions with the same button, and a second try failed with "You already sent a request". No app showed the requests the user had sent.

## What Changes
- Friends shows requests received and requests sent apart, on desktop, web and mobile. A sent request is marked as pending and can be canceled.
- A player leaves the suggestions as soon as the request is sent. The button is disabled while it is on its way.
- Adding a player who had already asked accepts their request instead of creating a second one.
- A player's profile shows a pending request or an existing friendship, also after reopening it.
- The web shows why a suggested player could not be added.

## Out of scope
- Database changes: the existing table and policies already allow it.
