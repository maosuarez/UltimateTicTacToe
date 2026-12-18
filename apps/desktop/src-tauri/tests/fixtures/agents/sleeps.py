import time


class Agent:
    def mount(self):
        pass

    def act(self, game_state):
        time.sleep(6)
        return game_state["valid_moves"][0]
