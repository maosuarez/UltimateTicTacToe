# Spec Delta

## ADDED Requirements

### Requirement: System Bars and Keyboard
Mobile content and controls SHALL stay clear of the status bar, notch and gesture bar on Android and iOS. While the keyboard is open, the focused field and the action that submits the form SHALL be reachable.

#### Scenario: Phone with gesture navigation
- **GIVEN** an Android phone with a gesture bar
- **WHEN** any screen with the tab bar is shown
- **THEN** the title is below the status bar and the tabs are above the gesture bar

#### Scenario: Typing on a small phone
- **GIVEN** the sign-up form on a 360x640 screen
- **WHEN** the player focuses the last field
- **THEN** the field is visible and the submit button can be reached by scrolling
