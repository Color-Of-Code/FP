# 4. Composition

> Mathematical background: [Category](../ct/category.md) — objects, morphisms, composition laws

Composition combines two functions into a new function. First, see what that means for actual
values.

## Apply two functions

Let `add1 x = x + 1` and `double x = x * 2`. We want a function that adds one, then doubles. Read
`double ∘ add1` as “double after add1”:

```text
h = double ∘ add1

h 3 = double (add1 3)
    = double 4
    = 8
```

![Applying add1 then double to 3 gives 8](04-composition/composition.svg)

The order matters: the rightmost function runs first. This example evaluates one input; the
definition below describes composition for every input of the right type.

## The composition rule

For functions `f :: A ⟶ B` and `g :: B ⟶ C`, composition creates a function from `A` to `C`:

```text
g ∘ f :: A ⟶ C
(g ∘ f)(x) = g(f(x))
```

The output type of `f` must match the input type of `g`. The intermediate value of type `B` is
passed from `f` to `g`; it is not separately exposed by the composed function. If `g = id`, the
final result is precisely `f(x)`. In named helpers below, `compose(g, f)` uses the same order as
`g ∘ f`.

![(∘) :: (B ⟶ C) ⟶ (A ⟶ B) ⟶ (A ⟶ C) — pass f(x) directly to g](04-composition/composition-ibd.svg)

The frame shows the composed function's public interface: it receives `x` and returns `c`. The
functions `f` and `g` are supplied when the composition is built; the intermediate `b` stays inside
the calculation.

Build a reusable function first, then call it:

```text
h = compose(double, add1)  -- build h
h(3) = 8                   -- run h
```

This names the same calculation as `double ∘ add1`.

## Composition laws

The laws connect composition to the equational reasoning in
[Chapter 3](./03-equational-reasoning.md). Assume the functions are pure and total, their input and
output types line up, and equality means they return the same result for every input.

### Identity

Let `id_A` leave a value of type `A` unchanged, and `id_B` leave a value of type `B` unchanged. For
`f :: A ⟶ B`:

```text
id_B ∘ f = f = f ∘ id_A
```

Apply either side to `x :: A`:

```text
(id_B ∘ f)(x) = id_B(f(x)) = f(x)
(f ∘ id_A)(x) = f(id_A(x)) = f(x)
```

### Associativity

We already built a function that adds one and then doubles. To add a third step, `square x = x * x`,
we could reuse that function and square its output. Or we could build a function that doubles and
then squares, and feed it the output of `add1`:

```text
add1ThenDouble   = compose(double, add1)
doubleThenSquare = compose(square, double)
```

![Two ways to package the same three steps](04-composition/composition-motivation.svg)

Each named function has one input and one output. On input `3`, `add1ThenDouble` takes `3` through
`4` to `8`, while `doubleThenSquare` takes `4` through `8` to `64`. The boundary of the reusable
function moves, but the full pipeline still passes `3 → 4 → 8 → 64` in both cases.

For `f :: A ⟶ B`, `g :: B ⟶ C`, and `h :: C ⟶ D`, grouping the compositions differently gives the
same function:

```text
(h ∘ g) ∘ f = h ∘ (g ∘ f)
```

For any `x :: A`, both sides reduce to the same nested call:

```text
((h ∘ g) ∘ f)(x)
= (h ∘ g)(f(x))
= h(g(f(x)))
= h((g ∘ f)(x))
= (h ∘ (g ∘ f))(x)
```

Composition is associative, but not commutative: grouping may change, while the order of the
functions must stay the same.

## Examples

Each example composes `add1` followed by `double`, then applies the result to `3`. It prints `8`.
F#, Ruby, and Haskell have built-in composition operators; those operators express the same order
with their own notation. Other examples use `compose(g, f)`, where `f` runs first and `g` second.

### C\#

```csharp
using System;

class Program
{
    static Func<Ta, Tc> Compose<Ta, Tb, Tc>(Func<Tb, Tc> g, Func<Ta, Tb> f) =>
        x => g(f(x));

    static void Main()
    {
        Func<int, int> add1 = x => x + 1;
        Func<int, int> doubleValue = x => x * 2;
        var h = Compose(doubleValue, add1);
        Console.WriteLine(h(3)); // 8
    }
}
```

### F\#

```fsharp
let add1 x = x + 1
let double x = x * 2

let h = add1 >> double // forward composition: left function runs first
printfn "%d" (h 3) // 8
```

### Ruby

```ruby
add1 = ->(x) { x + 1 }
double = ->(x) { x * 2 }

h = add1 >> double # Proc#>> applies the left proc first
puts h.call(3) # 8
```

### C++

```cpp
#include <functional>
#include <iostream>

using IntFunction = std::function<int(int)>;

IntFunction compose(IntFunction g, IntFunction f) {
    return [g, f](int x) { return g(f(x)); };
}

int main() {
    IntFunction add1 = [](int x) { return x + 1; };
    IntFunction doubleValue = [](int x) { return x * 2; };
    auto h = compose(doubleValue, add1);
    std::cout << h(3) << '\n'; // 8
}
```

### JavaScript

```js
const compose = (g, f) => (x) => g(f(x));
const add1 = (x) => x + 1;
const double = (x) => x * 2;

const h = compose(double, add1);
console.log(h(3)); // 8
```

### Python

```python
def compose(g, f):
    return lambda x: g(f(x))


add1 = lambda x: x + 1
double = lambda x: x * 2
h = compose(double, add1)

print(h(3))  # 8
```

### Haskell

```hs
add1 :: Integer -> Integer
add1 x = x + 1

double :: Integer -> Integer
double x = x * 2

h :: Integer -> Integer
h = double . add1

main :: IO ()
main = print (h 3) -- 8
```

### Rust

```rust
fn compose<A, B, C, F, G>(g: G, f: F) -> impl Fn(A) -> C
where
    F: Fn(A) -> B,
    G: Fn(B) -> C,
{
    move |x| g(f(x))
}

fn main() {
    let add1 = |x: i32| x + 1;
    let double = |x: i32| x * 2;
    let h = compose(double, add1);
    println!("{}", h(3)); // 8
}
```

### Go

```go
package main

import "fmt"

func compose[A, B, C any](g func(B) C, f func(A) B) func(A) C {
	return func(x A) C { return g(f(x)) }
}

func main() {
	add1 := func(x int) int { return x + 1 }
	double := func(x int) int { return x * 2 }
	h := compose(double, add1)
	fmt.Println(h(3)) // 8
}
```

## Try it

Predict the result of `add1 ∘ double` applied to `3`. The functions are the same, but the order
changes: `double` runs first.

Chapter 5, [Higher-Order Functions](./05-higher-order-functions.md), explores functions that take
other functions as inputs—the capability that lets composition accept `f` and `g`.

## Going further

A text pipeline composes in the same order: trim whitespace first, then format the result.

```text
trim("  hello  ") = "hello"
format("hello") = "[hello]"
h = compose(format, trim)
h("  hello  ") = "[hello]"
```
