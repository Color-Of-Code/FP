# 3. Equational Reasoning

A pure calculation can be rewritten one equal expression at a time without changing its value.
Following those equalities to a result is **equational reasoning**.

## Calculate a result

Let `double n = n + n`. Work out `double (double 3)`:

```text
double (double 3)
= double (3 + 3)   -- unfold the inner double
= double 6        -- add 3 + 3
= 6 + 6            -- unfold the outer double
= 12               -- add 6 + 6
```

In each line, `=` means “has the same value as.” The first line is an expression; each next line is
equal to it, and the final line is the answer.

![Equal steps: double (double 3) = 12](03-equational-reasoning/equational-reasoning.svg)

This calculation evaluates one input. Equational reasoning also works in the other direction: an
equal expression may be rewritten to suit the problem at hand.

## From one result to a general property

A single calculation does not prove a rule for every input. For example, with mathematical integers,
`double (x + y) = double x + double y` holds for all `x` and `y`:

```text
double (x + y)
= (x + y) + (x + y)          -- definition of double
= (x + x) + (y + y)          -- reorder and regroup addition
= double x + double y       -- definition of double
```

This proof uses the usual commutative and associative laws of integer addition. Each rewrite
preserves the value for every pair of integers. In a programming language with bounded integers or
checked overflow, the arithmetic rules and overflow behaviour must also be considered.

## When substitution is safe

An expression is **referentially transparent** when it can be replaced by its value without changing
the program's observable behaviour. A pure call such as `double 3` always denotes `6`, so replacing
that call with `6` is safe. Immutable inputs help keep the values stable, but immutability alone
does not make a computation pure.

Compare that with a call that changes shared state:

```text
counter = 0
tick() increments counter and returns its new value

first  = tick()   -- returns 1; counter is now 1
second = tick()   -- returns 2; counter is now 2
total  = first + second   -- 3
```

The two calls have different results, so neither occurrence has one fixed value that can replace
every call. The diagram shows the changing counter and returned values:

![tick() + tick() threads the counter and adds both results](03-equational-reasoning/equational-reasoning-motivation.svg)

Equational reasoning is not permission to reorder any code. An expression that can perform I/O,
change state, throw an exception, or fail to terminate may be observable in ways a pure calculation
is not. Rewrites must preserve types, input conditions, and observable behaviour; even the order of
evaluation can matter.

Later chapters use equations to state rules that hold for all values of the relevant types. The
essential question remains the same: what assumptions make both sides equal?

## Examples

Each runnable example evaluates `double (double 3)` and prints `12`.

### C\#

```csharp
using System;

class Program
{
    static int Twice(int n) => n + n;

    static void Main()
    {
        Console.WriteLine(Twice(Twice(3))); // 12
    }
}
```

### F\#

```fsharp
let twice n = n + n

printfn "%d" (twice (twice 3)) // 12
```

### Ruby

```ruby
twice = ->(n) { n + n }

puts twice.call(twice.call(3)) # 12
```

### C++

```cpp
#include <iostream>

int twice(int n) {
    return n + n;
}

int main() {
    std::cout << twice(twice(3)) << '\n'; // 12
}
```

### JavaScript

```js
const twice = (n) => n + n;

console.log(twice(twice(3))); // 12
```

### Python

```python
def twice(n: int) -> int:
    return n + n


print(twice(twice(3)))  # 12
```

### Haskell

```hs
twice :: Integer -> Integer
twice n = n + n

main :: IO ()
main = print (twice (twice 3)) -- 12
```

### Rust

```rust
fn twice(n: i32) -> i32 {
    n + n
}

fn main() {
    println!("{}", twice(twice(3))); // 12
}
```

### Go

```go
package main

import "fmt"

func twice(n int) int {
	return n + n
}

func main() {
	fmt.Println(twice(twice(3))) // 12
}
```

## Try it

Change the input from `3` to `4`. Predict `double (double 4)` before calculating it. Then ask
whether the general property above still holds for `x = 2` and `y = 5`.

Chapter 4, [Composition](./04-composition.md), asks how to combine functions into a single
calculation without writing each intermediate call by hand.
