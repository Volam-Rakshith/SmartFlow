// Built-in starter recipes for classic small programs ("make a calculator", "BMI calculator",
// "even or odd" …). Each recipe is plain step text that the FlowForge parser turns into an
// editable flowchart, so the generated code really works in every supported language.
// Recipes are only used when the user's description is an idea rather than step-by-step logic.

export interface Recipe {
  id: string;
  title: string;
  /** Matched against the whole description (case-insensitive). */
  match: RegExp;
  /** Step text in the FlowForge syntax (indentation = blocks). */
  steps: string;
}

export const RECIPES: Recipe[] = [
  {
    id: 'bmi',
    title: 'BMI Calculator',
    match: /\bbmi\b|\bbody\s+mass\s+index\b/i,
    steps: `Read weight in kg (number)
Read height in metres (number)
Set bmi = weight_in_kg / (height_in_metres * height_in_metres)
Set bmi = round(bmi * 10) / 10
Print "Your BMI is " + bmi
If bmi < 18.5:
    Print "Category: Underweight"
Otherwise:
    If bmi < 25:
        Print "Category: Normal weight"
    Otherwise:
        If bmi < 30:
            Print "Category: Overweight"
        Otherwise:
            Print "Category: Obese"`,
  },
  {
    id: 'interest',
    title: 'Simple Interest Calculator',
    match: /\b(?:simple\s+)?interest\b/i,
    steps: `Read principal (number)
Read rate in percent per year (number)
Read time in years (number)
Set interest = principal * rate_in_percent_per_year * time_in_years / 100
Set total = principal + interest
Print "Interest: " + interest
Print "Total amount: " + total`,
  },
  {
    id: 'temperature',
    title: 'Temperature Converter',
    match: /\b(?:temperature|celsius|fahrenheit|centigrade)\b/i,
    steps: `Read direction (text) (C to convert Celsius to Fahrenheit, F for the reverse)
Read temperature (number)
If direction == "C" or direction == "c":
    Set converted = temperature * 9 / 5 + 32
    Print temperature + " °C = " + converted + " °F"
Otherwise:
    Set converted = (temperature - 32) * 5 / 9
    Print temperature + " °F = " + converted + " °C"`,
  },
  {
    id: 'grade',
    title: 'Grade Calculator',
    match: /\b(?:grades?|average\s+(?:of\s+)?(?:\d+\s+|three\s+)?(?:marks|scores|subjects))\b|\bmarks?\b.*\b(?:average|grade|result|percentage)\b|\bresult\s+(?:calculator|generator)\b/i,
    steps: `Read mark1, mark2 and mark3 (number)
Set average = (mark1 + mark2 + mark3) / 3
Set average = round(average * 100) / 100
Print "Average: " + average
If average >= 90:
    Print "Grade: A"
Otherwise:
    If average >= 75:
        Print "Grade: B"
    Otherwise:
        If average >= 60:
            Print "Grade: C"
        Otherwise:
            If average >= 40:
                Print "Grade: D"
            Otherwise:
                Print "Grade: F"`,
  },
  {
    id: 'guess',
    title: 'Number Guessing Game',
    match: /\bguess(?:ing)?\b.*\bnumber\b|\bnumber\b.*\bguess(?:ing)?\b|\bguessing\s+game\b/i,
    steps: `Set secret = floor(random() * 100) + 1
Set guess = 0
Set attempts = 0
Print "I am thinking of a number between 1 and 100."
While guess != secret:
    Read guess (number)
    Increment attempts
    If guess < secret, print "Too low, try again."
    If guess > secret, print "Too high, try again."
Print "Correct! You found it in " + attempts + " attempts."`,
  },
  {
    id: 'factorial',
    title: 'Factorial Calculator',
    match: /\bfactorial\b/i,
    steps: `Read n (number)
If n < 0:
    Print "Factorial is not defined for negative numbers."
Otherwise:
    Set factorial = 1
    For i from 1 to n, set factorial = factorial * i
    Print "Factorial of " + n + " is " + factorial`,
  },
  {
    id: 'fibonacci',
    title: 'Fibonacci Series',
    match: /\bfibonacci\b/i,
    steps: `Read how many terms (number)
Set first = 0
Set second = 1
Repeat how_many_terms times:
    Print first
    Set following = first + second
    Set first = second
    Set second = following`,
  },
  {
    id: 'prime',
    title: 'Prime Number Checker',
    match: /\bprime\b/i,
    steps: `Read n (number)
Set is_prime = n >= 2
Set divisor = 2
While divisor * divisor <= n and is_prime:
    If n % divisor == 0, set is_prime = false
    Increment divisor
If is_prime, print n + " is a prime number." Otherwise, print n + " is not a prime number."`,
  },
  {
    id: 'leap',
    title: 'Leap Year Checker',
    match: /\bleap\s*year\b/i,
    steps: `Read year (number)
If (year % 4 == 0 and year % 100 != 0) or year % 400 == 0, print year + " is a leap year." Otherwise, print year + " is not a leap year."`,
  },
  {
    id: 'even-odd',
    title: 'Even or Odd Checker',
    match: /\beven\b.*\bodd\b|\bodd\b.*\beven\b|\beven\s+number|\bodd\s+number/i,
    steps: `Read n (number)
If n % 2 == 0, print n + " is even." Otherwise, print n + " is odd."`,
  },
  {
    id: 'table',
    title: 'Multiplication Table',
    match: /\b(?:multiplication|times)\s+tables?\b|\btable\s+of\s+(?:a\s+)?number\b/i,
    steps: `Read n (number)
For i from 1 to 10, print n + " x " + i + " = " + n * i`,
  },
  {
    id: 'largest',
    title: 'Largest of Three Numbers',
    match: /\b(?:largest|biggest|greatest|maximum|max)\b.*\b(?:three|3)\b|\b(?:three|3)\s+numbers\b.*\b(?:largest|biggest|greatest|maximum|max)\b/i,
    steps: `Read a, b and c (number)
Set largest = a
If b > largest, set largest = b
If c > largest, set largest = c
Print "The largest number is " + largest`,
  },
  {
    id: 'area',
    title: 'Area Calculator',
    match: /\barea\b|\bcircle\b.*\bradius\b|\bperimeter\b/i,
    steps: `Read shape (text) (circle or rectangle)
If shape == "circle":
    Read radius (number)
    Set area = 3.14159 * radius * radius
    Print "Area of the circle: " + round(area * 100) / 100
Otherwise:
    Read length and width (number)
    Set area = length * width
    Print "Area of the rectangle: " + area`,
  },
  {
    id: 'vote',
    title: 'Voting Eligibility Checker',
    match: /\b(?:vot(?:e|ing)\s+eligib\w*|eligib\w*\s+(?:to|for)\s+vot\w*|can\s+vote|age\s+check(?:er)?|adult\s+or\s+minor)\b/i,
    steps: `Read age (number)
If age >= 18, print "You are eligible to vote." Otherwise, print "You are not eligible to vote yet."`,
  },
  {
    id: 'sum-n',
    title: 'Sum of Numbers',
    match: /\bsum\s+of\s+(?:first\s+)?n\b|\bsum\s+of\s+(?:the\s+)?(?:first\s+)?(?:\w+\s+)?natural\s+numbers\b|\bsum\s+(?:from\s+)?1\s+to\s+n\b/i,
    steps: `Read n (number)
Set total = 0
For i from 1 to n, add i to total
Print "Sum of 1 to " + n + " is " + total`,
  },
  {
    id: 'add-two',
    title: 'Add Two Numbers',
    match: /\b(?:add|sum|adds|adding)\b.*\btwo\s+numbers\b|\btwo\s+numbers\b.*\b(?:sum|add|total)\b/i,
    steps: `Read first number and second number (number)
Set total = first_number + second_number
Print "Sum: " + total`,
  },
  {
    id: 'calculator',
    title: 'Calculator',
    match: /\bcalculator\b|\barithmetic\b|\badd,?\s+subtract/i,
    steps: `Read first number (number)
Read operator (text) (+, -, * or /)
Read second number (number)
Set result = 0
Set ok = true
If operator == "+", set result = first_number + second_number
If operator == "-", set result = first_number - second_number
If operator == "*", set result = first_number * second_number
If operator == "/" and second_number != 0, set result = first_number / second_number
If operator == "/" and second_number == 0, set ok = false
If operator != "+" and operator != "-" and operator != "*" and operator != "/", set ok = false
If ok, print "Result: " + result. Otherwise, print "Cannot calculate: use +, -, * or / and do not divide by zero."`,
  },
  {
    id: 'hello',
    title: 'Hello World',
    match: /\bhello,?\s*world\b|\bgreet(?:ing)?\s+(?:the\s+)?user\b/i,
    steps: `Print "Hello, World!"
Read your name (text)
Print "Nice to meet you, " + your_name + "!"`,
  },
];

/** Returns the first recipe whose keywords appear in the description. Order matters (specific first). */
export function matchRecipe(text: string): Recipe | undefined {
  const t = text.replace(/\s+/g, ' ');
  return RECIPES.find((r) => r.match.test(t));
}
