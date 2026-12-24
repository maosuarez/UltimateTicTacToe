## ADDED Requirements

### Requirement: Web Security Headers
Every page of the web application SHALL forbid being framed by other sites, content type sniffing and access to camera, microphone and location, and SHALL limit the referrer sent to other sites to the origin.

#### Scenario: Page inside a frame
- **WHEN** another site puts the application in a frame
- **THEN** the browser does not show it
