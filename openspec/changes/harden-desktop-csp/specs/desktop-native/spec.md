# Spec Delta

## ADDED Requirements

### Requirement: Webview Content Security Policy
The desktop webview CSP SHALL NOT allow inline or evaluated scripts: `script-src` SHALL NOT contain `'unsafe-inline'` or `'unsafe-eval'`. The CSP SHALL set `object-src 'none'` and `base-uri 'self'`. CI SHALL fail if these constraints are violated.

#### Scenario: Injected inline script is blocked
- **GIVEN** an attacker-controlled string containing `<img src=x onerror="...">` reaches the DOM
- **WHEN** the webview parses it
- **THEN** the inline handler is not executed

#### Scenario: CI guards the policy
- **GIVEN** a commit adds `'unsafe-inline'` to `script-src` in `tauri.conf.json`
- **WHEN** CI runs
- **THEN** the check fails
