"""__TITLE__ — tic-tac-toe in the terminal. Made with SketchFlow.

Play against the computer (easy, smart or unbeatable) or with a friend.
Squares are numbered like a phone keypad:

     1 | 2 | 3
     4 | 5 | 6
     7 | 8 | 9
"""
import os
import random

# SKETCHFLOW_SEED keeps the in-app preview consistent between replays; in a normal terminal it is unset.
random.seed(os.environ.get("SKETCHFLOW_SEED"))

LINES = [(0, 1, 2), (3, 4, 5), (6, 7, 8), (0, 3, 6), (1, 4, 7), (2, 5, 8), (0, 4, 8), (2, 4, 6)]


def show(board):
    cells = [board[i] or str(i + 1) for i in range(9)]
    rows = [f" {cells[r * 3]} | {cells[r * 3 + 1]} | {cells[r * 3 + 2]}" for r in range(3)]
    print("\n" + "\n---+---+---\n".join(rows) + "\n")


def winner(board):
    for a, b, c in LINES:
        if board[a] and board[a] == board[b] == board[c]:
            return board[a]
    return "draw" if all(board) else None


def minimax(board, player, depth):
    w = winner(board)
    if w == "O":
        return 10 - depth
    if w == "X":
        return depth - 10
    if w == "draw":
        return 0
    scores = []
    for i in range(9):
        if not board[i]:
            board[i] = player
            scores.append(minimax(board, "X" if player == "O" else "O", depth + 1))
            board[i] = ""
    return max(scores) if player == "O" else min(scores)


def best_move(board):
    options = []
    best = None
    for i in range(9):
        if board[i]:
            continue
        board[i] = "O"
        score = minimax(board, "X", 0)
        board[i] = ""
        if best is None or score > best:
            best, options = score, [i]
        elif score == best:
            options.append(i)
    return random.choice(options)


def computer_move(board, level):
    free = [i for i in range(9) if not board[i]]
    smart_chance = {"easy": 0.25, "smart": 0.7, "unbeatable": 1.0}[level]
    return best_move(board) if random.random() < smart_chance else random.choice(free)


def ask(prompt, valid):
    while True:
        answer = input(prompt).strip().lower()
        if answer in valid:
            return answer
        print(f"Please type one of: {', '.join(valid)}")


def ask_square(board, name):
    while True:
        answer = input(f"{name}, choose a square (1-9): ").strip()
        if answer.isdigit() and 1 <= int(answer) <= 9:
            i = int(answer) - 1
            if not board[i]:
                return i
            print("That square is taken — pick another one.")
        else:
            print("Type a number from 1 to 9.")


def play_round(mode, level, starter):
    board = [""] * 9
    turn = starter
    names = {"X": "You", "O": "Computer"} if mode == "1" else {"X": "Player X", "O": "Player O"}
    show(board)
    while True:
        if mode == "1" and turn == "O":
            i = computer_move(board, level)
            print(f"Computer plays {i + 1}")
        else:
            i = ask_square(board, names[turn])
        board[i] = turn
        show(board)
        w = winner(board)
        if w == "draw":
            print("It's a draw!")
            return "D"
        if w:
            print("You win! 🎉" if mode == "1" and w == "X" else f"{names[w]} wins!")
            return w
        turn = "O" if turn == "X" else "X"


def main():
    print("=== __TITLE__ ===")
    print(__doc__.split("\n\n", 2)[2])
    mode = ask("1 = play against the computer, 2 = two players: ", ["1", "2"])
    level = "unbeatable"
    if mode == "1":
        level = ask("Difficulty — easy, smart or unbeatable: ", ["easy", "smart", "unbeatable"])
    scores = {"X": 0, "O": 0, "D": 0}
    starter = "X"
    while True:
        result = play_round(mode, level, starter)
        scores[result] += 1
        print(f"Score — X: {scores['X']}  O: {scores['O']}  Draws: {scores['D']}")
        if ask("Play again? (y/n): ", ["y", "n", "yes", "no"]) in ("n", "no"):
            print("Thanks for playing!")
            break
        starter = "O" if starter == "X" else "X"


if __name__ == "__main__":
    main()
