class Agent:
    def mount(self):
        pass

    def act(self, game_state):
        print("debug")
        return game_state["valid_moves"][0]
