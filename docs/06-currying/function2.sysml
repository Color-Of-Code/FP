// SysML v2 — partial application as an internal block diagram
// add5(b) = add(5, b)   — fixes a = 5 inside the closure; only b stays open
//
// Reading guide:
//   • the «block» frame is the new function value add5 : Int ⟶ Int
//   • boundary ports are its call interface: the actual argument b in, the result out
//   • the part a is the fixed (captured) value — it lives inside, not on the boundary
//   • add keeps both of its original parameter ports; partial application only
//     changes WHO feeds them

package Function2PartialApplication {
    private import FpDiagram::*;

    part def add5 {
        port b {
            in value : ScalarValues::Integer;
            @FpNodePresentation {
                :>> typeLabel = "Int";
                :>> tooltip = "b : Int — actual parameter, supplied on every call: add5(3)";
                :>> laneId = "call";
                :>> laneLabel = "Call add5";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "0";
            }
        }
        port result {
            out value : ScalarValues::Integer;
            @FpNodePresentation {
                :>> typeLabel = "Int";
                :>> tooltip = "result : Int — what each call returns: add5(3) = 8";
                :>> laneId = "call";
                :>> laneLabel = "Call add5";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "2";
            }
        }

        part a {
            @FpNodePresentation {
                :>> typeLabel = "Int = 5";
                :>> role = "value";
                :>> tooltip = "a = 5 — fixed when add5 was created; captured in the closure, never passed again";
                :>> laneId = "captured";
                :>> laneLabel = "Captured argument";
                :>> laneOrder = "0";
                :>> laneMemberOrder = "1";
            }
        }
        part add {
            @FpNodePresentation {
                :>> typeLabel = "(Int, Int) => Int";
                :>> role = "function";
                :>> tooltip = "add : (Int, Int) => Int — the original two-parameter function, unchanged";
                :>> laneId = "call";
                :>> laneLabel = "Call add5";
                :>> laneOrder = "1";
                :>> laneMemberOrder = "1";
            }
            port b {
                in value : ScalarValues::Integer;
                @FpNodePresentation { :>> typeLabel = "Int"; }
            }
            port a {
                in value : ScalarValues::Integer;
                @FpNodePresentation { :>> typeLabel = "Int"; }
            }
            port _ {
                out value : ScalarValues::Integer;
                @FpNodePresentation {
                    :>> typeLabel = "Int";
                    :>> label = "";
                }
            }
        }

        connection connect b     to add.b;
        connection connect a     to add.a;
        connection connect add._ to result;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "partial application";
            :>> alignLaneColumns = "true";
        }
        doc /*Partial application: add5(b) = add(5, b)*/
        expose add5;
        render fpIbdDiagram;
    }
}
