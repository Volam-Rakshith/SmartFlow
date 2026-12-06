"""__TITLE__ — rock, paper, scissors against the computer. Made with SketchFlow."""
import os
import random

# SKETCHFLOW_SEED keeps the in-app preview consistent between replays; in a normal terminal it is unset.
random.seed(os.environ.get("SKETCHFLOW_SEED"))

MOVES = {"r": "rock", "p": "paper", "s": "scissors"}
BEATS = {"rock": "scissors", "paper": "rock", "scissors": "paper"}


def main():
    print("=== __TITLE__ ===")
    print("Type r (rock), p (paper) or s (scissors). Type q to quit.")
    you = computer = draws = 0
    while True:
        choice = input("\nYour move: ").strip().lower()
        if choice in ("q", "quit"):
            break
        move = MOVES.get(choice[:1]) if choice else None
        if not move:
            print("Please type r, p, s or q.")
            continue
        cpu = random.choice(list(BEATS))
        print(f"You chose {move}, the computer chose {cpu}.")
        if move == cpu:
            draws += 1
            print("It's a draw.")
        elif BEATS[move] == cpu:
            you += 1
            print(f"{move.capitalize()} beats {cpu} — you win this round!")
        else:
            computer += 1
            print(f"{cpu.capitalize()} beats {move} — the computer wins this round.")
        print(f"Score — you: {you}  computer: {computer}  draws: {draws}")
    print(f"\nFinal score — you: {you}  computer: {computer}  draws: {draws}")
    print("You won overall! 🏆" if you > computer else "The computer won overall." if computer > you else "It's a tie overall.")


if __name__ == "__main__":
    main()
