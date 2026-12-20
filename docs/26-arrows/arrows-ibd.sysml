// SysML v2 — arrows IBD: the arrow that first returns
// first :: A b c ⟶ A (b, d) (c, d)      first f (b, d) = (f b, d)
//
// Reading guide:
//   • drawn for the plain function arrow (→), where running an arrow is applying it
//   • the «block» frame is the lifted arrow; its boundary ports are its call interface:
//     the pair p in, the new pair out
//   • the original arrow is fixed (captured) when first lifts it — it lives inside
//   • the pair is split: b goes through the arrow, d bypasses it on its own wire
//   • the two parts meet again in the output pair — the arrow never sees d

package ArrowsSignature {
    private import FpDiagram::*;

    part def lifted {
        port p {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "(b, d)";
                :>> tooltip = "p : (b, d) — the pair the lifted arrow runs on, supplied on every call";
            }
        }
        port result {
            out value;
            @FpNodePresentation {
                :>> typeLabel = "(c, d)";
                :>> tooltip = "result : (c, d) — the arrow's output paired with the untouched second component";
            }
        }

        part arrow {
            @FpNodePresentation {
                :>> typeLabel = "A b c — captured";
                :>> role = "hof";
                :>> tooltip = "arrow : A b c — an arrow from b to c (for plain functions: b ⟶ c); fixed when first lifted it";
            }
        }

        part split {
            @FpNodePresentation {
                :>> typeLabel = "(b, d)";
                :>> role = "function";
                :>> tooltip = "Take the pair apart: b is for the arrow, d is set aside.";
            }
            port _ {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "(b, d)";
                    :>> label = "";
                }
            }
            port b {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "b";
                }
            }
            port d {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "d";
                }
            }
        }
        part run {
            @FpNodePresentation {
                :>> typeLabel = "arrow b";
                :>> role = "function";
                :>> tooltip = "Run the arrow on b only — it never sees d.";
            }
            port arrow {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "A b c";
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
                    :>> typeLabel = "c";
                    :>> label = "";
                }
            }
        }
        part join_pair {
            @FpNodePresentation {
                :>> typeLabel = "(c, d)";
                :>> role = "function";
                :>> tooltip = "Put the pair back together: the arrow's result and the untouched d.";
            }
            port c {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "c";
                }
            }
            port d {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "d";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "(c, d)";
                    :>> label = "";
                }
            }
        }

        connection connect p to split._ { @FpEdgePresentation { :>> label = "pair"; } }
        connection connect arrow to run.arrow { @FpEdgePresentation { :>> label = "captured"; } }
        connection connect split.b to run.b { @FpEdgePresentation { :>> label = "first component"; } }
        connection connect split.d to join_pair.d { @FpEdgePresentation { :>> label = "bypasses the arrow"; } }
        connection connect run._ to join_pair.c { @FpEdgePresentation { :>> label = "result"; } }
        connection connect join_pair._ to result;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "first";
        }
        doc /*first :: A b c ⟶ A (b, d) (c, d) — inside first: the arrow runs on b only; d bypasses it and rejoins the result*/
        expose lifted;
        render fpIbdDiagram;
    }
}
