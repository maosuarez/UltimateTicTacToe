# Spec Delta

## ADDED Requirements

### Requirement: Expired Authentication Link Recovery
The password reset and email confirmation pages SHALL be reachable without a session. When the link is invalid or expired they SHALL say so and SHALL let the user request a new email from the same page, without revealing whether the address is registered.

#### Scenario: Expired reset link
- **GIVEN** a visitor without a session
- **WHEN** they open an expired password reset link
- **THEN** they see that the link expired and can request a new one by entering their email

#### Scenario: Expired confirmation link
- **GIVEN** a visitor without a session
- **WHEN** they open an expired confirmation link
- **THEN** they see that the link expired and can resend the confirmation email

#### Scenario: Unknown email
- **GIVEN** the expired-link page
- **WHEN** a new email is requested for an unregistered address
- **THEN** the same neutral confirmation is shown as for a registered address
