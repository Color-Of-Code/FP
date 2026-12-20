package FunctorMotivation {
    private import FpDiagram::*;

    part def GenericMapping {
        part listMap {
            @FpNodePresentation {
                :>> typeLabel = "map_list :: List a ⟶ List b";
                :>> role = "function";
                :>> tooltip = "The same mapping logic is duplicated for each container.";
            }
        }
        part maybeMap {
            @FpNodePresentation {
                :>> typeLabel = "map_maybe :: Maybe a ⟶ Maybe b";
            }
        }
        part treeMap {
            @FpNodePresentation {
                :>> typeLabel = "map_tree :: Tree a ⟶ Tree b";
            }
        }
        part f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ b";
                :>> role = "hof";
                :>> tooltip = "One plain function is reused inside every functor.";
            }
        }
        part fmap {
            @FpNodePresentation {
                :>> typeLabel = "fmap :: (a ⟶ b) ⟶ F a ⟶ F b";
                :>> role = "function";
                :>> tooltip = "fmap lifts f according to the container's structure.";
            }
        }

        connection connect f to fmap { @FpEdgePresentation { :>> label = "function argument"; } }
    }

    view diagram : FpIbdView {
        doc /* fmap replaces container-specific mapping code */
        expose GenericMapping;
        render fpIbdDiagram;
    }
}
