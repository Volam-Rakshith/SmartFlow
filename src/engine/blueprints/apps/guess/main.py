"""__TITLE__ — number guessing game. Made with SketchFlow."""
import os
import random

# SKETCHFLOW_SEED keeps the in-app preview consistent between replays; in a normal terminal it is unset.
random.seed(os.environ.get("SKETCHFLOW_SEED"))


def ask_number(prompt, low, high):
    while True:
        text = input(prompt).strip()
        if text.lstrip("-").isdigit() and low <= int(text) <= high:
            return int(text)
        print(f"Please type a whole number from {low} to {high}.")


def play(maximum):
    secret = random.randint(1, maximum)
    low, high, tries = 1, maximum, 0
    print(f"\nI'm thinking of a number between 1 and {maximum}.")
    while True:
        guess = ask_number(f"Your guess ({low}-{high}): ", 1, maximum)
        tries += 1
        if guess == secret:
            print(f"Yes! It was {secret}. You got it in {tries} {'try' if tries == 1 else 'tries'}.")
            return tries
        gap = abs(guess - secret) / maximum
        hint = " — very close!" if gap <= 0.05 else " — far away." if gap >= 0.3 else "."
        if guess < secret:
            low = max(low, guess + 1)
            print(f"Higher than {guess}{hint}")
        else:
            high = min(high, guess - 1)
            print(f"Lower than {guess}{hint}")


def main():
    print("=== __TITLE__ ===")
    levels = {"1": 50, "2": 100, "3": 1000}
    best = None
    while True:
        choice = input(f"Pick a range — 1) 1-50  2) 1-{100}  3) 1-1000: ").strip()
        maximum = levels.get(choice)
        if not maximum:
            print("Type 1, 2 or 3.")
            continue
        tries = play(maximum)
        if best is None or tries < best:
            best = tries
            print("That's your best score so far!")
        if input("Play again? (y/n): ").strip().lower() not in ("y", "yes"):
            print("Thanks for playing!")
            break


if __name__ == "__main__":
    main()
