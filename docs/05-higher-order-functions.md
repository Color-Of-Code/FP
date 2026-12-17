# 5. Higher-Order Functions

Look at two functions that walk a list and do different work:

```text
-- Pseudocode without a higher-order function
doubleAll xs:
    result = []
    for x in xs:
        result.append(x * 2)
    return result

squareAll xs:
    result = []
    for x in xs:
        result.append(x * x)
    return result

doubleAll [1, 2, 3]  -- [2, 4, 6]
squareAll [1, 2, 3]  -- [1, 4, 9]
```

The traversal is the same; only the calculation changes. Extract that varying calculation as a
function argument:

```text
double x = x * 2
square x = x * x

doubleAll xs = map double xs
squareAll xs = map square xs
```

Now one `map` can apply either function to each element. A **higher-order function** (HOF) is a
function that takes a function as an argument, returns a function as its result, or does both.

## Pass a function to `map`

For lists, `map` applies the supplied function to each element and keeps the list's length and
order:

```text
map square [1, 2, 3] = [1, 4, 9]
```

![mapping square over 1, 2, 3 yields 1, 4, 9](05-higher-order-functions/map-example.svg)

Its general type is `map :: (a ⟶ b) ⟶ [a] ⟶ [b]`: it takes a function from `a` to `b`, then a list
of `a`, and returns a list of `b`.

In many languages, `map` is specifically the list operation. Haskell's `fmap` generalizes mapping to
other types that support it; the more general abstraction is introduced in
[Functor](./13-functor.md).

![map :: (a ⟶ b) ⟶ Container a ⟶ Container b — inside map: f is applied to each element; the shape bypasses f and is refilled with the results](05-higher-order-functions/map-ibd.svg)

Inside `map`, the elements go through `f`, while the list's shape—its length and order—is kept
separately and used to assemble the output.

`filter` also takes a function, but uses it to select elements instead of transforming them:

```text
map square [1, 2, 3, 4]   = [1, 4, 9, 16]
filter even [1, 2, 3, 4]  = [2, 4]
```

`map` returns one result per input. `filter` returns only the inputs for which its predicate returns
`true`.

![map transforms each element while filter selects matching elements](05-higher-order-functions/higher-order-functions-motivation.svg)

## Return a function

A HOF can also return a function. For example, `adder 5` returns a function that adds five:

```text
adder n = \x -> x + n

add5 = adder 5    -- add5 is \x -> x + 5
add5 3 = 8
```

The returned function retains `n = 5` after `adder` has finished. This is a **closure**: a function
together with the surrounding value it uses. The later call supplies `x = 3`; `x` is not the
captured value.

![adder 5 returns x ↦ x + 5, which gives 8 for input 3](05-higher-order-functions/higher-order-functions.svg)

![adder :: Int ⟶ (Int ⟶ Int) — n is captured in the returned function](05-higher-order-functions/adder-ibd.svg)

Chapter 4's `compose(g, f)` is a HOF in both ways: it takes functions `g` and `f`, then returns
their composition. Other common examples such as `zipWith` also take a function, here to combine
corresponding elements from two lists.

## Examples

Each example maps `square` over `[1, 2, 3]`, then calls the function returned by `adder 5` with `3`.
The results are `1 4 9` and `8`.

### C\#

```csharp
using System;
using System.Linq;

class Program
{
    static int Square(int x) => x * x;
    static Func<int, int> Adder(int n) => x => x + n;

    static void Main()
    {
        int[] numbers = { 1, 2, 3 };
        var squares = numbers.Select(Square).ToArray();
        var add5 = Adder(5);

        Console.WriteLine(string.Join(" ", squares)); // 1 4 9
        Console.WriteLine(add5(3)); // 8
    }
}
```

`Adder` takes an integer and returns a function; `Select` receives `Square` as its selector.

### F\#

```fsharp
let square x = x * x
let adder n = fun x -> x + n

let numbers = [1; 2; 3]
let squares = List.map square numbers
let add5 = adder 5

printfn "%s" (String.concat " " (List.map string squares)) // 1 4 9
printfn "%d" (add5 3) // 8
```

### Ruby

```ruby
square = ->(x) { x * x }
adder = ->(n) { ->(x) { x + n } }

numbers = [1, 2, 3]
squares = numbers.map(&square) # & passes the Proc as the block
add5 = adder.call(5)

puts squares.join(" ") # 1 4 9
puts add5.call(3) # 8
```

### C++

```cpp
#include <algorithm>
#include <cstddef>
#include <iostream>
#include <iterator>
#include <vector>

int square(int x) {
    return x * x;
}

auto adder(int n) {
    return [n](int x) { return x + n; };
}

int main() {
    std::vector<int> numbers{1, 2, 3};
    std::vector<int> squares;
    std::transform(numbers.begin(), numbers.end(), std::back_inserter(squares), square);
    auto add5 = adder(5);

    for (std::size_t i = 0; i < squares.size(); ++i) {
        if (i > 0) std::cout << ' ';
        std::cout << squares[i];
    }
    std::cout << '\n' << add5(3) << '\n'; // 1 4 9, then 8
}
```

### JavaScript

```js
const square = (x) => x * x;
const adder = (n) => (x) => x + n;

const numbers = [1, 2, 3];
const squares = numbers.map(square);
const add5 = adder(5);

console.log(squares.join(" ")); // 1 4 9
console.log(add5(3)); // 8
```

### Python

```python
def square(x: int) -> int:
    return x * x


def adder(n: int):
    return lambda x: x + n


numbers = [1, 2, 3]
squares = list(map(square, numbers))
add5 = adder(5)

print(" ".join(map(str, squares)))  # 1 4 9
print(add5(3))  # 8
```

### Haskell

```hs
square :: Int -> Int
square x = x * x

adder :: Int -> (Int -> Int)
adder n = \x -> x + n

numbers :: [Int]
numbers = [1, 2, 3]

squares :: [Int]
squares = map square numbers

add5 :: Int -> Int
add5 = adder 5

main :: IO ()
main = do
    putStrLn (unwords (map show squares)) -- 1 4 9
    print (add5 3) -- 8
```

For lists, Haskell's `map` is list-specific; use `fmap` for the generalized mapping operation.

### Rust

```rust
fn square(x: i32) -> i32 {
    x * x
}

fn adder(n: i32) -> impl Fn(i32) -> i32 {
    move |x| x + n
}

fn main() {
    let numbers = vec![1, 2, 3];
    let squares: Vec<i32> = numbers.iter().copied().map(square).collect();
    let add5 = adder(5);

    println!(
        "{}",
        squares.iter().map(i32::to_string).collect::<Vec<_>>().join(" ")
    ); // 1 4 9
    println!("{}", add5(3)); // 8
}
```

### Go

```go
package main

import "fmt"

func square(x int) int {
	return x * x
}

func adder(n int) func(int) int {
	return func(x int) int { return x + n }
}

func mapSlice[A, B any](xs []A, f func(A) B) []B {
	result := make([]B, len(xs))
	for i, x := range xs {
		result[i] = f(x)
	}
	return result
}

func main() {
	numbers := []int{1, 2, 3}
	squares := mapSlice(numbers, square)
	add5 := adder(5)

	fmt.Println(squares[0], squares[1], squares[2]) // 1 4 9
	fmt.Println(add5(3))                            // 8
}
```

## Try it

Predict the results of `map double [1, 2, 3]` and `adder 7` called with `3`. Then change only the
function passed to `map` from `double` to `square`. What stays the same, and what changes?

Chapter 6, [Currying and Partial Application](./06-currying.md), explains how a multi-argument
function can be applied one argument at a time to produce functions such as `add5`.
