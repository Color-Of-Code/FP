package TypeClasses {
    private import FpDiagram::*;

    part def InstanceDispatch {
        part showClass {
            @FpNodePresentation {
                :>> typeLabel = "Show: show :: a ⟶ String";
                :>> role = "type";
                :>> tooltip = "A type class declares operations required of its instances.";
            }
        }
        part intInstance {
            @FpNodePresentation {
                :>> typeLabel = "Show Int";
                :>> role = "function";
                :>> tooltip = "An implementation supplies the class operation for Int.";
            }
        }
        part boolInstance {
            @FpNodePresentation {
                :>> typeLabel = "Show Bool";
            }
        }
        part client {
            @FpNodePresentation {
                :>> typeLabel = "printAll :: Show a ⇒ [a] ⟶ IO ()";
                :>> role = "value";
                :>> tooltip = "The caller depends on the contract, not a specific type.";
            }
        }

        connection connect showClass to intInstance { @FpEdgePresentation { :>> label = "implements"; } }
        connection connect showClass to boolInstance { @FpEdgePresentation { :>> label = "implements"; } }
        connection connect intInstance to client { @FpEdgePresentation { :>> label = "selected by type"; } }
        connection connect boolInstance to client { @FpEdgePresentation { :>> label = "selected by type"; } }
    }

    view diagram : FpIbdView {
        doc /* Type classes define operations and select instances */
        expose InstanceDispatch;
        render fpIbdDiagram;
    }
}
