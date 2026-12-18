# 2. Immutability

An immutable value does not change after it is created. If we need a changed value, we create
another one and keep the original.

Suppose two parts of a program refer to the same mutable user:

```text
user = { name = "Alice", age = 30 }
a = user
b = user
user.age = 31

-- a and b now both observe age 31
```

An immutable update gives us two versions instead:

```text
user  = { name = "Alice", age = 30 }
a = user
b = user
older = { user | age = 31 }

-- a and b still observe age 30; older has age 31
```

![Who still sees age 30?](02-immutability/immutability-motivation.svg)

The diagram compares the same starting value. With mutation, both aliases see the changed user. With
an immutable update, both aliases still refer to the original and the new version is separate.

## What immutability does—and does not—mean

**Immutability is a property of data. Purity is a property of computation.** They can support each
other, but neither guarantees the other.

| Idea                  | Meaning                                                                                            |
| --------------------- | -------------------------------------------------------------------------------------------------- |
| **Immutable value**   | Its observable contents cannot be changed after creation.                                          |
| **Immutable binding** | A name cannot be made to refer to another value. This does not by itself make the value immutable. |
| **Pure function**     | Its result depends only on its inputs and it has no observable side effects.                       |

A function can return an immutable timestamp and still be impure if it reads the changing clock.
Conversely, an implementation of a pure calculation may use a private mutable buffer, provided that
mutation cannot be observed and the result depends only on the inputs. Immutability does not make
purity automatic or prove it.

These protections apply at different levels. JavaScript `const` prevents rebinding a name; it does
not freeze the object. `Object.freeze` prevents changing an object's own properties, but is shallow.
Object spread copies the outer object and keeps references to nested values:

```js
const user = {
  name: "Alice",
  address: { city: "Berlin" },
};
const frozen = Object.freeze(user);
const copy = { ...frozen, name: "Bob" };

copy.address.city = "Paris";
console.log(user.name, copy.name, user.address.city); // Alice Bob Paris
```

The frozen object's own `name` remains `"Alice"`, while the copied object's `name` is `"Bob"`. Both
objects still share the same mutable `address`, so the change to its city is visible through `user`.
The same issue arises when a frozen record or copied object contains a mutable list, map, or object.
Safe sharing requires the shared parts to be immutable too, or to be protected by another
discipline.

## Persistent data structures

A **persistent data structure** keeps prior versions usable when an update creates a new version. It
may do so by copying changed parts and sharing unchanged parts. Here, prepending `0` to a
singly-linked list makes one new node and reuses the old list as its tail:

![Prepending reuses the original list tail](02-immutability/immutability.svg)

The grouped cells `[1, 2, 3]` are the whole original list `xs`. They are also the tail of `ys`,
whose new head contains `0`. That prepend takes O(1) time and space for this list representation. An
update in a persistent balanced tree typically copies the path to the changed node, which takes
O(log n) new nodes. These costs depend on the data structure and operation; immutability does not
make every update cheap. For example, copying an ordinary array to change one item may take O(n).

Keeping an old version lets you inspect or restore it, but it is not free: retained versions use
memory, even when they share most of their structure. Versions that are no longer reachable can be
reclaimed by the runtime.

## Examples

Each example starts with Alice at age 30 and creates a second value at age 31. The original
remains 30. Whether a language enforces that guarantee, and whether it is shallow or deep, varies.

### C\#

```csharp
using System;

record User(string Name, int Age);

class Program
{
    static void Main()
    {
        var alice = new User("Alice", 30);
        var older = alice with { Age = 31 };
        Console.WriteLine($"{alice.Age} -> {older.Age}"); // 30 -> 31
    }
}
```

A record's `with` expression creates a new record. It is a shallow copy: a mutable object stored in
one of its fields can still be shared.

### F\#

```fsharp
type User = { Name: string; Age: int }

let alice = { Name = "Alice"; Age = 30 }
let older = { alice with Age = 31 }

printfn "%d -> %d" alice.Age older.Age // 30 -> 31
```

F# record fields are immutable by default; the copy-and-update expression leaves `alice` unchanged.
F# lists are persistent too: `0 :: [1; 2; 3]` reuses the original list as its tail.

### Ruby

```ruby
user = { name: "Alice", age: 30 }.freeze
older = user.merge(age: 31).freeze

puts "#{user[:age]} -> #{older[:age]}" # 30 -> 31
```

`freeze` prevents changing this hash, and `merge` returns a new hash. Freezing is shallow, so nested
objects need their own protection.

### C++

```cpp
#include <iostream>
#include <string>

struct User {
    const std::string name;
    const int age;
};

int main() {
    const User alice{"Alice", 30};
    const User older{alice.name, 31};
    std::cout << alice.age << " -> " << older.age << '\n'; // 30 -> 31
}
```

Here the fields are `const`, and the strings are values. A `const` pointer or reference to a mutable
object would not make that object's contents immutable.

### JavaScript

```js
const alice = Object.freeze({ name: "Alice", age: 30 });
const older = Object.freeze({ ...alice, age: 31 });

console.log(`${alice.age} -> ${older.age}`); // 30 -> 31
```

`Object.freeze` protects these records' own fields; it does not recursively freeze nested objects.
Object spread makes a shallow copy, not a persistent data structure.

### Python

```python
from dataclasses import dataclass, replace

@dataclass(frozen=True)
class User:
    name: str
    age: int

alice = User("Alice", 30)
older = replace(alice, age=31)

print(f"{alice.age} -> {older.age}")  # 30 -> 31
```

`frozen=True` prevents rebinding the dataclass fields, but does not make mutable objects stored in
those fields immutable.

### Haskell

```hs
data User = User { name :: String, age :: Int } deriving Show

alice :: User
alice = User { name = "Alice", age = 30 }

older :: User
older = alice { age = 31 }

main :: IO ()
main = print (age alice, age older) -- (30,31)
```

The record update returns a new value; the original remains available.

### Rust

```rust
#[derive(Clone)]
struct User {
    name: String,
    age: u32,
}

fn main() {
    let alice = User { name: String::from("Alice"), age: 30 };
    let older = User { age: 31, ..alice.clone() };
    println!("{} -> {}", alice.age, older.age); // 30 -> 31
}
```

An ordinary binding cannot be reassigned or mutated unless declared `mut`. Rust also provides
interior-mutability types, so immutability is not a blanket property of every value.

### Go

```go
package main

import "fmt"

type User struct {
	Name string
	Age  int
}

func main() {
	alice := User{Name: "Alice", Age: 30}
	older := alice
	older.Age = 31
	fmt.Printf("%d -> %d\n", alice.Age, older.Age) // 30 -> 31
}
```

Copying this struct separates its string and integer fields, but does not make either copy
immutable—`older.Age` can be changed. Copies of structs containing slices or maps can still share
underlying data.

## Try it

Suppose two parts of a program share a mutable address whose city is `"Berlin"`. If one changes it
to `"Paris"`, what does the other part observe? Would copying only the outer user object change your
answer?

Chapter 3, [Equational Reasoning](./03-equational-reasoning.md), builds on purity and the absence of
hidden mutation to explain when replacing an expression with its value preserves behaviour.

## Going further

Prepending to an immutable singly linked list creates one cell and reuses the old list as its tail:

```hs
main :: IO ()
main = do
    let xs = [1, 2, 3]
        ys = 0 : xs
    print xs -- [1,2,3]
    print ys -- [0,1,2,3]
```

By contrast, adding a value to the front of an array-like list by copying its elements costs O(n):

```python
xs = [1, 2, 3]
ys = [0, *xs]
print(xs, ys)  # [1, 2, 3] [0, 1, 2, 3]
```

The list implementation determines the cost: the Haskell cons operation is O(1), while constructing
the Python list copies the existing elements.
