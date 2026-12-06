"""__TITLE__ — a multiple-choice quiz for the terminal. Made with SketchFlow.

Edit the QUESTIONS list to change the quiz.
"""
import os
import random

# SKETCHFLOW_SEED keeps the in-app preview consistent between replays; in a normal terminal it is unset.
random.seed(os.environ.get("SKETCHFLOW_SEED"))

TOPIC = __TOPIC__
QUESTIONS = __QUESTIONS__


def ask(question, number, total):
    print(f"\nQuestion {number} of {total}: {question['q']}")
    letters = "ABCD"[: len(question["options"])]
    for letter, option in zip(letters, question["options"]):
        print(f"  {letter}) {option}")
    while True:
        answer = input("Your answer: ").strip().upper()
        if len(answer) == 1 and answer in letters:
            return letters.index(answer)
        print(f"Please type one of: {', '.join(letters)}")


def main():
    print(f"=== {TOPIC} ===")
    print(f"{len(QUESTIONS)} questions. Type the letter of your answer.")
    while True:
        questions = QUESTIONS[:]
        random.shuffle(questions)
        score = 0
        for number, question in enumerate(questions, 1):
            chosen = ask(question, number, len(questions))
            right = question["options"][question["answer"]]
            if chosen == question["answer"]:
                score += 1
                print("Correct! " + question.get("why", ""))
            else:
                print(f"Not quite — the answer is {right}. " + question.get("why", ""))
        percent = round(score / len(questions) * 100)
        print(f"\nYou scored {score} out of {len(questions)} ({percent}%).")
        print("Perfect score! 🏆" if percent == 100 else "Great job!" if percent >= 70 else "Good effort!" if percent >= 40 else "Keep practising!")
        if input("Play again? (y/n): ").strip().lower() not in ("y", "yes"):
            print("Thanks for playing!")
            break


if __name__ == "__main__":
    main()
