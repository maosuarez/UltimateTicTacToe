## ADDED Requirements

### Requirement: Shared Screen Styles
Screens that desktop and web share SHALL take their layout from one stylesheet in `packages/ui`. Each app SHALL only add what its platform needs, such as the phone layout of the web.

#### Scenario: Changing a shared screen
- **GIVEN** the podium of the ranking, present in both apps
- **WHEN** its layout changes in the shared stylesheet
- **THEN** desktop and web show the change
