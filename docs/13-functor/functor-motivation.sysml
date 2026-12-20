package FunctorMotivation {
    private import FpDiagram::*;

    part def GenericMapping {
        part listMap : "map_list :: List a ⟶ List b" {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "The same mapping logic is duplicated for each container.";
            }
        }
        part maybeMap : "map_maybe :: Maybe a ⟶ Maybe b";
        part treeMap : "map_tree :: Tree a ⟶ Tree b";
        part f : "a ⟶ b" {
            @FpNodePresentation {
                :>> role = "hof";
                :>> tooltip = "One plain function is reused inside every functor.";
            }
        }
        part fmap : "fmap :: (a ⟶ b) ⟶ F a ⟶ F b" {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "fmap lifts f according to the container's structure.";
            }
        }

        connection connect f to fmap : "function argument";
    }

    view diagram : FpIbdView {
        doc /* fmap replaces container-specific mapping code */
        expose GenericMapping;
        render fpIbdDiagram;
    }
}
