# 6. Partial Application and Currying

> Mathematical background: [Adjunction](../ct/adjunction.md) — the curry/uncurry adjunction $({-}
> \times A) \dashv (A \Rightarrow {-})$
>
> **In plain terms:** A two-input addition function needs two numbers. You can make a new function
> that already has one number, or change the function so it accepts the numbers one at a time.

## Why make a new function?

Suppose `add` takes two arguments:

```text
add(a, b) = a + b
add(5, 3) = 8
```

In the previous chapter, `map` applied a one-argument function to each list item. `add` needs two
arguments, so it cannot directly do the job we want. Fix the first argument at `5` to get `add5`:

```text
add5(b) = add(5, b)
add5(3) = 8
map(add5, [1, 2, 3]) = [6, 7, 8]
```

The diagram traces both steps. It shows the mathematical curry operation on `addPair`, a function
whose one input is a pair, then applies `5` to the returned function and passes that function to
`map`.

![Currying addPair, fixing 5, and mapping add5](06-currying/currying-partial-map.svg)

## Partial application

**Partial application** supplies some, but not all, of a function's arguments and returns a
specialized function for the arguments that remain. For a function with two separate parameters,
`add5` behaves like `add` with its first argument fixed to `5`; each call still supplies `b`.

In conventional programming syntax, `(a, b) => c` can mean a function with two separate parameters.
For example:

```text
add(a, b) = a + b
add5 = partial(add, 5)
add5(3) = 8
```

Partial application does not require currying. A closure, `bind`, or a library helper can fix an
argument in a function that takes separate parameters. The implementation varies by language; the
observable result is a new callable function.

A pair-taking function has only one argument: the pair itself. To fix one component without
currying, a wrapper can build the pair on each call:

```text
addPair((a, b)) = a + b
add5(b) = addPair((5, b))
```

![Partial application: add5 = add 5 fixes a = 5 inside; only b remains an input port](06-currying/function2.svg)

In this block diagram, the frame is the new function value `add5`. The captured value `a = 5` is
inside it; `b` is supplied on each call. The original `add` still has both of its parameters.

## Currying

**Currying** changes the shape of a function so it takes one argument and returns a function for the
next argument. It does not supply any argument by itself.

These notations describe different call shapes:

| Notation      | Meaning                                            |
| ------------- | -------------------------------------------------- |
| `(a, b) ⟶ c`  | One input whose value is a pair                    |
| `(a, b) => c` | Two separate parameters in programming pseudocode  |
| `a ⟶ (b ⟶ c)` | One input `a`, returning a function that takes `b` |

For example, `addPair` accepts a pair. Currying it produces a function that accepts the values one
at a time:

```text
addPair : (Int, Int) ⟶ Int
addPair((a, b)) = a + b
addPair((5, 3)) = 8
curriedAdd = curry(addPair)
curriedAdd(5)(3) = 8
```

`curriedAdd` still has no values fixed when it is created. Its type changes from `(a, b) ⟶ c` to
`a ⟶ (b ⟶ c)`.

![Currying: (a,b) => c ⟹ a ⟶ (b ⟶ c) — one input port per call, no value fixed yet](06-currying/function2-2.svg)

The `curry` and `uncurry` functions adapt between these call shapes:

```text
curry   : ((a, b) ⟶ c) ⟶ (a ⟶ b ⟶ c)
uncurry : (a ⟶ b ⟶ c) ⟶ ((a, b) ⟶ c)
```

`curry` packs the two separately supplied arguments into the pair the original function expects.
`uncurry` takes a pair apart and supplies its values in two calls to the curried function.

![curry :: ((a, b) ⟶ c) ⟶ (a ⟶ b ⟶ c) — inside curry: the two separately supplied arguments are packed into a pair for f](06-currying/curry-ibd.svg)

![uncurry :: (a ⟶ b ⟶ c) ⟶ ((a, b) ⟶ c) — inside uncurry: the pair is taken apart and g is applied in two stages](06-currying/uncurry-ibd.svg)

## How they relate

> **Currying changes how arguments are supplied. Partial application fixes some arguments. Neither
> operation requires the other, but curried functions make partial application particularly
> convenient.**

Applying the first argument to a curried function is partial application:

```text
curriedAdd(5)       -- a function that still needs b
add5 = curriedAdd(5)
add5(3) = 8
```

But currying alone does not specialize the function: before `5` is supplied, the function still
works for any `a`. Conversely, a closure can produce `add5` from a two-parameter function without
first changing that function's call shape.

Haskell functions are written in curried form by default, but a function can still take a pair as
one argument, as `addPair` does. In F#, functions declared as `let add a b = ...` are curried;
tupled functions such as `let addPair (a, b) = ...` and .NET methods can have different call shapes.

## Examples

Each runnable example prints the result of `add5(3)`, a second partial-application function called
with `3`, and mapping `add5` over `[1, 2, 3]`. The outputs are `8`, `8`, and `6 7 8`.

### C\#

```csharp
using System;
using System.Linq;

Func<int, Func<int, int>> curriedAdd = a => b => a + b;
Func<int, int> add5 = curriedAdd(5);

Func<int, int, int> add = (a, b) => a + b;
Func<int, int> add5b = b => add(5, b);

int[] numbers = { 1, 2, 3 };
Console.WriteLine(add5(3)); // 8
Console.WriteLine(add5b(3)); // 8
Console.WriteLine(string.Join(" ", numbers.Select(add5))); // 6 7 8
```

### F\#

```fsharp
let add a b = a + b
let add5 = add 5

let addPair (a, b) = a + b
let add5b b = addPair (5, b)

let numbers = [1; 2; 3]
printfn "%d" (add5 3) // 8
printfn "%d" (add5b 3) // 8
printfn "%s" (numbers |> List.map add5 |> List.map string |> String.concat " ") // 6 7 8
```

### Ruby

```ruby
add = ->(a, b) { a + b }
curried_add = add.curry
add5 = curried_add.call(5)

add5b = ->(b) { add.call(5, b) }
numbers = [1, 2, 3]
puts add5.call(3) # 8
puts add5b.call(3) # 8
puts numbers.map(&add5).join(" ") # 6 7 8
```

### C++

```cpp
#include <algorithm>
#include <cstddef>
#include <functional>
#include <iostream>
#include <iterator>
#include <vector>

int main() {
    auto curriedAdd = [](int a) {
        return [a](int b) { return a + b; };
    };
    auto add5 = curriedAdd(5);

    auto add = [](int a, int b) { return a + b; };
    auto add5b = std::bind(add, 5, std::placeholders::_1);

    std::vector<int> numbers{1, 2, 3};
    std::vector<int> results;
    std::transform(numbers.begin(), numbers.end(), std::back_inserter(results), add5);

    std::cout << add5(3) << '\n'; // 8
    std::cout << add5b(3) << '\n'; // 8
    for (std::size_t i = 0; i < results.size(); ++i) {
        if (i > 0) std::cout << ' ';
        std::cout << results[i];
    }
    std::cout << '\n'; // 6 7 8
}
```

### JavaScript

```js
const curriedAdd = (a) => (b) => a + b;
const add5 = curriedAdd(5);

const add = (a, b) => a + b;
const add5b = add.bind(null, 5);

const numbers = [1, 2, 3];
console.log(add5(3)); // 8
console.log(add5b(3)); // 8
console.log(numbers.map(add5).join(" ")); // 6 7 8
```

### Python

```python
from collections.abc import Callable
from functools import partial


def curried_add(a: int) -> Callable[[int], int]:
    return lambda b: a + b


add5 = curried_add(5)


def add(a: int, b: int) -> int:
    return a + b


add5b = partial(add, 5)
numbers = [1, 2, 3]
print(add5(3))  # 8
print(add5b(3))  # 8
print(" ".join(map(str, map(add5, numbers))))  # 6 7 8
```

### Haskell

```hs
add :: Int -> Int -> Int
add a b = a + b

addPair :: (Int, Int) -> Int
addPair (a, b) = a + b

curriedAdd :: Int -> Int -> Int
curriedAdd = curry addPair
add5 :: Int -> Int
add5 = add 5

add5b :: Int -> Int
add5b = curriedAdd 5

numbers :: [Int]
numbers = [1, 2, 3]

main :: IO ()
main = do
    print (add5 3) -- 8
    print (add5b 3) -- 8
    putStrLn (unwords (map (show . add5) numbers)) -- 6 7 8
```

### Rust

```rust
fn main() {
    let curried_add = |a: i32| move |b: i32| a + b;
    let add5 = curried_add(5);

    let add = |a: i32, b: i32| a + b;
    let add5b = |b| add(5, b);

    let numbers = [1, 2, 3];
    let results: Vec<i32> = numbers.iter().map(|&n| add5(n)).collect();
    println!("{}", add5(3)); // 8
    println!("{}", add5b(3)); // 8
    println!(
        "{}",
        results.iter().map(|n| n.to_string()).collect::<Vec<_>>().join(" ")
    ); // 6 7 8
}
```

### Go

```go
package main

import "fmt"

func main() {
	curriedAdd := func(a int) func(int) int {
		return func(b int) int { return a + b }
	}
	add5 := curriedAdd(5)

	add := func(a, b int) int { return a + b }
	add5b := func(b int) int { return add(5, b) }

	numbers := []int{1, 2, 3}
	results := make([]int, len(numbers))
	for i, n := range numbers {
		results[i] = add5(n)
	}

	fmt.Println(add5(3))  // 8
	fmt.Println(add5b(3)) // 8
	fmt.Println(results[0], results[1], results[2]) // 6 7 8
}
```

## Try it

Without running the code, change `add5` to `add2 = curriedAdd(2)`. What are `add2(3)` and
`map(add2, [1, 2, 3])`? Then try `subtract(a, b) = a - b`: what result does fixing `a = 5` produce
for an input of `3`, and why would fixing `b = 5` produce a different result?

Currying and partial application change how functions are called and reused. Chapter 7,
[Algebraic Data Types](./07-adt.md), addresses a different question: how to represent data that
combines fields or chooses between alternatives.
