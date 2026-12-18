class Agent:
    def mount(self):
        self.turns = 0

    def act(self, game_state):
        self.turns += 1
        if self.turns == 1:
            raise ValueError("boom")
        return game_state["valid_moves"][0]
