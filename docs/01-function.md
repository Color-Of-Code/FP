# 1. Function

> Mathematical background: [Types and Functions](../ct/types-functions.md) — inputs and outputs;
> [Lambda Calculus](../ct/lambda-calculus.md) — defining and applying functions.

You need two tickets per guest. A **function** lets you write the rule once, whether you have three
guests or five.

## From a calculation to a function

```text
-- Write the calculation each time
3 + 3    -- 6
5 + 5    -- 10
```

```text
-- Give the rule a name
double x = x + x

double 3    -- 6
double 5    -- 10
```

![Applying double to 3 gives 6](01-function/application.svg)

The **definition** `double x = x + x` names the input **parameter** `x`. The **application**
`double 3` supplies `3` as the **argument**. Many languages write `double(3)`.

## Types and values

A **type** describes a set of possible values. `Bool` has just two:

![Bool has exactly two values: True and False](01-function/type.svg)

A **value** is one member of a type. Read `3 :: Integer` as “3 has type Integer”.

![3 is one of the infinitely many integers](01-function/value.svg)

## Reading a type signature

The **declaration** gives the input and output types, not the calculation.

![double :: Integer ⟶ Integer](01-function/declaration.svg)

In `f :: a ⟶ b`, `a` is the **domain** (allowed inputs) and `b` the **codomain** (allowed outputs).
They can differ: `isEven :: Integer ⟶ Bool`.

For this example, give `double` the domain `{0, 1, 2}` and the codomain `{0, 1, 2, 3, 4}`. Which
outputs does it actually reach?

![double: image versus codomain](01-function/function.svg)

The arrows land on `{0, 2, 4}`. This set of outputs is the **image**. The codomain also includes `1`
and `3`, but no input doubles to either of them.

## Two questions about a function

**Is it pure?** A pure function depends only on its arguments and has no observable side effects.
Calling `double 3` twice gives `6` both times. A version that also prints a ticket is **impure**:
replacing the call with `6` would lose the printout. Reading a changing guest count instead of
taking it as an argument also breaks purity. Many languages leave such effects out of the signature.

**Is it total?** A total function returns a result for every input in its domain. A **partial**
function leaves some inputs without a result. Compare doubling with integer division `2 div x` on
the entire three-value domain `{0, 1, 2}`.

![On inputs 0, 1 and 2, double is total but 2 div x is undefined at 0](01-function/definitions.svg)

At `x = 0`, `double` returns `0`. On the right, the arrow is missing because `2 div 0` is
**undefined**. There is no result. “Undefined” is not a value in the codomain. Restrict the domain
to `{1, 2}` and division becomes total.

The two questions are independent: division can be pure but partial, while a function that logs and
doubles every input can be total but impure, assuming logging always succeeds.

## Functions are values

`double` is a function; `double 3` is a number. You can give the function another name without
calling it, pass it to another function, or return it as a result. This is what **first-class
functions** means.

```text
tickets = double    -- keep the function
tickets 3           -- call it: 6
```

## Examples

Pick a language you know. Each example gives the doubling function a second name and calls it with
`3`. Only the surrounding code prints `6`; the function itself just returns a number.

### C\#

```csharp
using System;

static int Double(int x) => x + x;
Func<int, int> tickets = Double;
Console.WriteLine(tickets(3)); // 6
```

### F\#

```fsharp
let doubleTickets x = x + x
let tickets = doubleTickets
printfn "%d" (tickets 3) // 6
```

### Ruby

```ruby
double = ->(x) { x + x }
tickets = double
puts tickets.call(3) # 6
```

### C++

```cpp
#include <iostream>

int main() {
    auto twice = [](int x) { return x + x; };
    auto tickets = twice;
    std::cout << tickets(3) << '\n'; // 6
}
```

### JavaScript

```js
const double = (x) => x + x;
const tickets = double;
console.log(tickets(3)); // 6
```

### Python

```python
def double(x: int) -> int:
    return x + x

tickets = double
print(tickets(3))  # 6
```

### Haskell

```hs
double :: Integer -> Integer
double x = x + x

tickets = double

main :: IO ()
main = print (tickets 3)  -- 6
```

### Rust

```rust
fn double(x: i32) -> i32 {
    x + x
}

fn main() {
    let tickets = double;
    println!("{}", tickets(3)); // 6
}
```

### Go

```go
package main

import "fmt"

func double(x int) int { return x + x }

func main() {
    tickets := double
    fmt.Println(tickets(3)) // 6
}
```

## Check your understanding

What is the type of `tickets`, and what is the type of `tickets 4`? Then predict the value of
`tickets (double 4)`. Keep the function value distinct from the result of calling it.

Both calls produce a result without changing the input. What happens when the input is a guest list
that other code still uses? [2. Immutability](./02-immutability.md) explores how to keep the
original list intact.
