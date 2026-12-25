## 1. Server
- [x] 1.1 Migration with privileges, policies, constraints and match rules
- [x] 1.2 Test that applies every migration and attacks each hole
- [x] 1.3 `scripts/test-sql.sh`, also in CI
- [x] 1.4 Apply the migration to the production project

## 2. Clients
- [x] 2.1 `guardMatchPresence` in game-core, used by the three apps
- [x] 2.2 Resignations only from the losing side; unplayed matches shown as unrated
- [x] 2.3 Security headers on the web, victory sound on desktop, abandoned matches neutral on Home
- [ ] 2.4 Abandonment between two installed apps on the production broker

## 3. Maintenance
- [x] 3.1 Update dependencies
- [x] 3.2 Remove dead code and share the copied pure utilities
- [x] 3.3 Split the desktop App and both Settings pages

## 4. Shared broker login
- [x] 4.1 Remove `/api/mqtt-config` and the shared broker login

## 5. Found by playing on the production broker
- [x] 5.1 Store every move in order when the answer outruns the server, in the three apps
- [x] 5.2 Give mobile guests a session when they go online
