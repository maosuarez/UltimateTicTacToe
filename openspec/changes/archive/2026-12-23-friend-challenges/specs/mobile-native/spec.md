## ADDED Requirements
### Requirement: Mobile Friend Presence
While a signed-in user has the mobile app open it SHALL share them as online with their accepted friends, and as away as soon as it goes to the background. Friends SHALL be listed as online or offline, and the list SHALL follow changes without a reload.

#### Scenario: App in the background
- **GIVEN** a user seen online by a friend
- **WHEN** they switch to another app
- **THEN** the friend no longer sees them online and cannot challenge them

#### Scenario: Friend comes online on the phone
- **GIVEN** the Friends screen open
- **WHEN** a friend opens any of the apps
- **THEN** they move to the online section with a Challenge button

## MODIFIED Requirements
### Requirement: Mobile Friends View
The mobile app SHALL let a signed-in user view friends, add a friend by username, and accept, decline or remove friendships. Tapping a friend SHALL open a sheet with their avatar, status, rating, position in the ranking and the record of online matches between both, from which they can be challenged when online, or removed.

#### Scenario: Accepting a request
- **WHEN** a signed-in user accepts a pending request
- **THEN** the requester appears in the friends list.

#### Scenario: Guest access
- **WHEN** a guest opens Friends
- **THEN** a prompt to sign in is shown.

#### Scenario: Friend offline
- **WHEN** the user opens the sheet of a friend who is not online
- **THEN** it says so and offers no challenge
