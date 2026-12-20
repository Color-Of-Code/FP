// SysML v2 — lens IBD: the function that over returns
// over :: Lens s a ⟶ (a ⟶ a) ⟶ s ⟶ s      over l f s = set l (f (get l s)) s
//
// Reading guide:
//   • the «block» frame is the update function s ⟶ s; its boundary ports are its call
//     interface: the structure s in, the updated copy out
//   • the lens l and the update f are fixed (captured) when over is applied — they live inside
//   • s travels on TWO wires: one into get, to read the focus, and one that bypasses f
//     entirely and meets the updated focus at set — f only ever sees the focus a
//   • the same lens l is used on both sides; that is why a lens bundles get and set

package LensSignature {
    private import FpDiagram::*;

    part def updater {
        port s {
            in value;
            @FpNodePresentation {
                :>> typeLabel = "s";
                :>> tooltip = "s : the whole structure — actual parameter, supplied on every call";
            }
        }
        port result {
            out value;
            @FpNodePresentation {
                :>> typeLabel = "s";
                :>> tooltip = "result : s — a copy of the input with the focused field updated; nothing is mutated";
            }
        }

        part l {
            @FpNodePresentation {
                :>> typeLabel = "Lens s a — captured";
                :>> role = "hof";
                :>> tooltip = "l : Lens s a — focuses on one field of s: supplies both get and set; fixed when over was applied";
            }
        }
        part f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ a — captured";
                :>> role = "hof";
                :>> tooltip = "f : a ⟶ a — update applied to the focused field only; fixed when over was applied";
            }
        }

        part get {
            @FpNodePresentation {
                :>> typeLabel = "get l s";
                :>> role = "function";
                :>> tooltip = "get l s :: a — read the focused field.";
            }
            port l {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "Lens s a";
                }
            }
            port s {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "s";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "a";
                    :>> label = "";
                }
            }
        }
        part call {
            @FpNodePresentation {
                :>> typeLabel = "f a";
                :>> role = "function";
                :>> tooltip = "Apply the update to the focus. f never sees the rest of s.";
            }
            port f {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a ⟶ a";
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
                    :>> typeLabel = "a";
                    :>> label = "";
                }
            }
        }
        part set {
            @FpNodePresentation {
                :>> typeLabel = "set l a' s";
                :>> role = "function";
                :>> tooltip = "set l a' s :: s — return a copy of s with the focus replaced by a'. Everything outside the focus comes from the original s.";
            }
            port l {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "Lens s a";
                }
            }
            port a {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "a";
                }
            }
            port s {
                in value;
                @FpNodePresentation {
                    :>> typeLabel = "s";
                }
            }
            port _ {
                out value;
                @FpNodePresentation {
                    :>> typeLabel = "s";
                    :>> label = "";
                }
            }
        }

        connection connect l to get.l { @FpEdgePresentation { :>> label = "lens"; } }
        connection connect s to get.s { @FpEdgePresentation { :>> label = "read"; } }
        connection connect get._ to call.a { @FpEdgePresentation { :>> label = "focus"; } }
        connection connect f to call.f { @FpEdgePresentation { :>> label = "update"; } }
        connection connect l to set.l { @FpEdgePresentation { :>> label = "same lens"; } }
        connection connect call._ to set.a { @FpEdgePresentation { :>> label = "new focus a'"; } }
        connection connect s to set.s { @FpEdgePresentation { :>> label = "original bypasses f"; } }
        connection connect set._   to result;
    }

    view diagram : FpIbdView {
        @FpViewPresentation {
            :>> name = "over";
        }
        doc /*over :: Lens s a ⟶ (a ⟶ a) ⟶ s ⟶ s — inside over: get the focus, apply f to it, then set the result back into the original s*/
        expose updater;
        render fpIbdDiagram;
    }
}
