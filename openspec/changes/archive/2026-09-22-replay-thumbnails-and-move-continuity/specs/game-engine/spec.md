## MODIFIED Requirements

### Requirement: Deterministic Replay Reconstruction
The replay system SHALL reconstruct identical board states by applying the sequence of `MoveHistory` deterministically from move 0 up to $N$. Replay state reconstruction SHALL apply every recorded move using the authoritative player symbol recorded in `MoveHistory.by` without skipping moves due to out-of-order turn inference. The resulting active sub-board (`activeSb`) SHALL evaluate to `null` whenever the destination sub-board is already decided or completely occupied, preserving seamless sequential board progression across all moves.

#### Scenario: Time travel in replay
- **GIVEN** a recorded match with 30 moves
- **WHEN** navigating to move index 15
- **THEN** the reconstructed `GameState` matches exactly the state after the 15th move.

#### Scenario: Sequential replay continuity through drawn and completed boards
- **GIVEN** a recorded match containing a move directed to a sub-board that is already full or won
- **WHEN** reconstructing the board state through that move
- **THEN** the subsequent move is applied faithfully without being skipped, and the active player receives free choice of sub-board.

#### Scenario: Turn and move attribution preservation
- **GIVEN** a sequence of moves stored in `match_moves`
- **WHEN** evaluating board state at any step
- **THEN** each cell reflects the exact player who made the move, and turn alternation matches the recorded game history.
