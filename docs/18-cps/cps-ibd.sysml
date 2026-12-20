// SysML v2 — CPS IBD: the function that toCps returns
// toCps :: (a ⟶ b) ⟶ (a ⟶ (b ⟶ r) ⟶ r)      toCps f x k = k (f x)
//
// Reading guide:
//   • the «block» frame is the CPS function; its boundary ports are its call interface:
//     the argument x and the continuation k in, the answer r out
//   • f is fixed (captured) when toCps builds the function — it lives inside
//   • f x still computes b, but b does not RETURN to the caller: it is handed to k
//   • the answer r is whatever k produces — the rest of the program takes over from here

package CpsSignature {
    private import FpDiagram::*;

    part def cps_f {
        port x {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "a";
                :>> tooltip = "x : a — the argument, supplied on every call";
            }
        }
        port k {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "b ⟶ r";
                :>> tooltip = "k : b ⟶ r — the continuation: what to do with the result, i.e. the rest of the computation. Supplied on every call.";
            }
        }
        port result {
            out value;
            @FpNodePresentation {
                :>> typeLabel = "r";
                :>> tooltip = "result : r — the answer, produced by k. The function never returns b.";
            }
        }

        part f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ b — captured";
                :>> role = "hof";
                :>> tooltip = "f : a ⟶ b — an ordinary function that returns its result; fixed when toCps was applied";
            }
        }

        part run_f {
            @FpNodePresentation {
                :>> typeLabel = "f x";
                :>> role = "function";
                :>> tooltip = "The original computation: f x produces b.";
            }
            port f {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a ⟶ b";
                }
            }
            port a {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "b";
                    :>> label = "";
                }
            }
        }
        part call_k {
            @FpNodePresentation {
                :>> typeLabel = "k b";
                :>> role = "function";
                :>> tooltip = "Instead of returning b to a caller, hand it to the continuation: k b. Control passes forward; nothing returns here.";
            }
            port k {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "b ⟶ r";
                }
            }
            port b {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "b";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "r";
                    :>> label = "";
                }
            }
        }

        connection connect f to run_f.f { @FpEdgePresentation { :>> label = "captured"; } }
        connection connect x to run_f.a { @FpEdgePresentation { :>> label = "argument"; } }
        connection connect run_f._ to call_k.b { @FpEdgePresentation { :>> label = "b (not returned)"; } }
        connection connect k to call_k.k { @FpEdgePresentation { :>> label = "continuation"; } }
        connection connect call_k._ to result;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "toCps";
        }
        doc /*toCps :: (a ⟶ b) ⟶ (a ⟶ (b ⟶ r) ⟶ r) — inside toCps: f computes b, but b is handed to the continuation k instead of being returned*/
        expose cps_f;
        render fpIbdDiagram;
    }
}
