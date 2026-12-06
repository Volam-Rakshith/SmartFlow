"""__TITLE__ — a to-do list for the terminal. Made with SketchFlow.

Tasks are saved to tasks.json next to this file, so they are still there next time.
"""
import json
import os

FILE = "tasks.json"


def load():
    if os.path.exists(FILE):
        try:
            with open(FILE, encoding="utf-8") as f:
                return json.load(f)
        except (OSError, ValueError):
            print("tasks.json could not be read — starting with an empty list.")
    return []


def save(tasks):
    with open(FILE, "w", encoding="utf-8") as f:
        json.dump(tasks, f, indent=2)


def show(tasks):
    if not tasks:
        print("  No tasks yet.")
        return
    for i, t in enumerate(tasks, 1):
        mark = "x" if t["done"] else " "
        flag = " (!)" if t.get("priority") == "high" else ""
        print(f"  {i}. [{mark}] {t['text']}{flag}")
    done = sum(t["done"] for t in tasks)
    print(f"  {done} of {len(tasks)} done")


def pick(tasks, verb):
    if not tasks:
        print("There are no tasks yet.")
        return None
    text = input(f"Number of the task to {verb}: ").strip()
    if text.isdigit() and 1 <= int(text) <= len(tasks):
        return int(text) - 1
    print("That number isn't on the list.")
    return None


def main():
    print("=== __TITLE__ ===")
    tasks = load()
    menu = "\n1) Show  2) Add  3) Mark done  4) Edit  5) Delete  6) Clear done  7) Quit"
    while True:
        print(menu)
        choice = input("Choose 1-7: ").strip()
        if choice == "1":
            show(tasks)
        elif choice == "2":
            text = input("Task: ").strip()
            if not text:
                print("A task needs some text.")
                continue
            high = input("Important? (y/n): ").strip().lower() in ("y", "yes")
            tasks.append({"text": text, "done": False, "priority": "high" if high else "normal"})
            save(tasks)
            print("Added.")
        elif choice == "3":
            i = pick(tasks, "mark as done")
            if i is not None:
                tasks[i]["done"] = True
                save(tasks)
                print(f"Done: {tasks[i]['text']} ✓")
        elif choice == "4":
            i = pick(tasks, "edit")
            if i is not None:
                text = input("New text: ").strip()
                if text:
                    tasks[i]["text"] = text
                    save(tasks)
                    print("Updated.")
        elif choice == "5":
            i = pick(tasks, "delete")
            if i is not None:
                removed = tasks.pop(i)
                save(tasks)
                print(f"Deleted: {removed['text']}")
        elif choice == "6":
            before = len(tasks)
            tasks = [t for t in tasks if not t["done"]]
            save(tasks)
            print(f"Removed {before - len(tasks)} finished task(s).")
        elif choice == "7":
            print("Goodbye!")
            break
        else:
            print("Please type a number from 1 to 7.")


if __name__ == "__main__":
    main()
