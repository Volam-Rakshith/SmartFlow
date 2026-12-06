"""__TITLE__ — BMI calculator. Made with SketchFlow.

BMI is a rough guide for adults; it doesn't account for muscle, age or body shape.
"""


def ask_number(prompt, low, high):
    while True:
        text = input(prompt).strip()
        try:
            value = float(text)
        except ValueError:
            print("Please type a number.")
            continue
        if low <= value <= high:
            return value
        print(f"Please type a number between {low:g} and {high:g}.")


def category(bmi):
    if bmi < 18.5:
        return "Underweight"
    if bmi < 25:
        return "Healthy weight"
    if bmi < 30:
        return "Overweight"
    return "Obese"


def main():
    print("=== __TITLE__ ===")
    while True:
        height_cm = ask_number("Height in cm: ", 50, 260)
        weight_kg = ask_number("Weight in kg: ", 10, 400)
        metres = height_cm / 100
        bmi = weight_kg / (metres * metres)
        print(f"\nYour BMI is {bmi:.1f} — {category(bmi)}.")
        print(f"A healthy weight for your height is about {18.5 * metres ** 2:.0f}–{24.9 * metres ** 2:.0f} kg.")
        if input("\nCalculate again? (y/n): ").strip().lower() not in ("y", "yes"):
            break
    print("Stay healthy!")


if __name__ == "__main__":
    main()
