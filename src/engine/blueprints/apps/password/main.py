"""__TITLE__ — secure password generator. Made with SketchFlow.

Uses Python's `secrets` module, which is designed for passwords and security tokens.
"""
import math
import os
import random
import secrets
import string

# Inside the SketchFlow preview (and only there) a seeded generator keeps replays identical.
# Everywhere else the cryptographically secure `secrets` generator is used.
_PREVIEW_SEED = os.environ.get("SKETCHFLOW_SEED")
RNG = random.Random(_PREVIEW_SEED) if _PREVIEW_SEED else secrets.SystemRandom()

SYMBOLS = "!@#$%^&*()-_=+[]{};:,.?/"


def yes(prompt):
    return input(prompt).strip().lower() in ("", "y", "yes")


def make_password(length, pools):
    alphabet = "".join(pools)
    chars = [RNG.choice(pool) for pool in pools]  # at least one of each kind
    chars += [RNG.choice(alphabet) for _ in range(length - len(chars))]
    RNG.shuffle(chars)
    return "".join(chars)


def main():
    print("=== __TITLE__ ===")
    while True:
        text = input("Length (6-64, Enter for 16): ").strip() or "16"
        if not text.isdigit() or not 6 <= int(text) <= 64:
            print("Please type a number from 6 to 64.")
            continue
        length = int(text)
        pools = []
        if yes("Uppercase letters? (Y/n): "):
            pools.append(string.ascii_uppercase)
        if yes("Lowercase letters? (Y/n): "):
            pools.append(string.ascii_lowercase)
        if yes("Numbers? (Y/n): "):
            pools.append(string.digits)
        if yes("Symbols? (Y/n): "):
            pools.append(SYMBOLS)
        if not pools:
            print("You need at least one kind of character — using lowercase letters.")
            pools.append(string.ascii_lowercase)
        bits = round(length * math.log2(len("".join(pools))))
        strength = "weak" if bits < 40 else "okay" if bits < 64 else "strong" if bits < 90 else "very strong"
        for _ in range(3):
            print("  " + make_password(length, pools))
        print(f"Strength: {strength} (about {bits} bits of randomness)")
        if input("Make more? (y/n): ").strip().lower() not in ("y", "yes"):
            break


if __name__ == "__main__":
    main()
