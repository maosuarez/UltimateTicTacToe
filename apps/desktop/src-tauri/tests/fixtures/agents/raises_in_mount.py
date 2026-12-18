class Agent:
    def mount(self):
        raise RuntimeError("no model")

    def act(self, game_state):
        return game_state["valid_moves"][0]
