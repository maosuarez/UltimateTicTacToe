## ADDED Requirements

### Requirement: Top-Level and Route-Level Error Boundaries
The user interface SHALL protect application views using React Error Boundaries at the application root and around major navigational route containers. Unhandled runtime errors within any subview (such as social views, modal dialogs, or match boards) SHALL be intercepted locally, preventing the entire application window from rendering a blank white screen, and SHALL display an accessible error fallback UI with user recovery actions.

#### Scenario: Catching runtime error in a navigational view
- **GIVEN** a user navigating to an application view whose child component encounters an unhandled runtime error during render or lifecycle execution
- **WHEN** the error is thrown
- **THEN** the route error boundary intercepts the exception, logs diagnostic details safely, and renders a localized fallback card with options to retry or navigate back to the main menu without terminating the global layout.

#### Scenario: User recovers from isolated view error
- **GIVEN** an error boundary displaying a localized fallback UI
- **WHEN** the user clicks "Reintentar" (Retry) or switches to an alternate navigation tab
- **THEN** the error boundary state is reset and normal application rendering resumes without requiring a full window reload.
