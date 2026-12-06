"""__TITLE__ — a calculator for the terminal. Made with SketchFlow.

Type a calculation such as  12 * (3 + 4) / 2  and press Enter.
Supports + - * / % ** and brackets. Type 'history' to see past results or 'q' to quit.
"""
import ast
import operator

OPS = {
    ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul,
    ast.Div: operator.truediv, ast.Mod: operator.mod, ast.Pow: operator.pow,
    ast.USub: operator.neg, ast.UAdd: operator.pos,
}


def calculate(text):
    """Safely evaluate a maths expression (no eval)."""
    def walk(node):
        if isinstance(node, ast.Expression):
            return walk(node.body)
        if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
            return node.value
        if isinstance(node, ast.BinOp) and type(node.op) in OPS:
            left, right = walk(node.left), walk(node.right)
            if isinstance(node.op, ast.Pow) and abs(right) > 1000:
                raise ValueError("That power is too large.")
            return OPS[type(node.op)](left, right)
        if isinstance(node, ast.UnaryOp) and type(node.op) in OPS:
            return OPS[type(node.op)](walk(node.operand))
        raise ValueError("Only numbers and + - * / % ** ( ) are allowed.")
    text = text.replace("×", "*").replace("÷", "/").replace("^", "**")
    result = walk(ast.parse(text, mode="eval"))
    return round(result, 10)


def main():
    print("=== __TITLE__ ===")
    print(__doc__.split("\n\n", 1)[1])
    history = []
    while True:
        text = input("> ").strip()
        if text.lower() in ("q", "quit", "exit"):
            print("Bye!")
            break
        if text.lower() == "history":
            print("\n".join(f"  {e} = {r}" for e, r in history) or "  No calculations yet.")
            continue
        if not text:
            continue
        try:
            result = calculate(text)
            if isinstance(result, float) and result.is_integer():
                result = int(result)
            history.append((text, result))
            print(f"= {result}")
        except ZeroDivisionError:
            print("You can't divide by zero.")
        except (ValueError, SyntaxError) as error:
            print(f"Sorry, I can't calculate that. {error if isinstance(error, ValueError) else 'Check the brackets and operators.'}")


if __name__ == "__main__":
    main()
