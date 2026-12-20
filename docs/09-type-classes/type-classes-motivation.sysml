package TypeClassesMotivation {
    private import FpDiagram::*;

    part def PolymorphicDispatch {
        part showInt {
            @FpNodePresentation {
                :>> typeLabel = "showInt :: Int ⟶ String";
                :>> role = "function";
                :>> tooltip = "Manual dispatch requires a separate function for each type.";
            }
        }
        part showBool {
            @FpNodePresentation {
                :>> typeLabel = "showBool :: Bool ⟶ String";
            }
        }
        part showClass {
            @FpNodePresentation {
                :>> typeLabel = "class Show a where show :: a ⟶ String";
                :>> role = "type";
                :>> tooltip = "A type class groups the shared operation behind one contract.";
            }
        }
        part intInstance {
            @FpNodePresentation {
                :>> typeLabel = "instance Show Int";
                :>> role = "function";
            }
        }
        part boolInstance {
            @FpNodePresentation {
                :>> typeLabel = "instance Show Bool";
            }
        }
        part print {
            @FpNodePresentation {
                :>> typeLabel = "print :: Show a ⇒ a ⟶ IO ()";
                :>> role = "value";
                :>> tooltip = "One polymorphic client works with every Show instance.";
            }
        }

        connection connect showClass to intInstance { @FpEdgePresentation { :>> label = "implements"; } }
        connection connect showClass to boolInstance { @FpEdgePresentation { :>> label = "implements"; } }
        connection connect intInstance to print { @FpEdgePresentation { :>> label = "dispatch"; } }
        connection connect boolInstance to print { @FpEdgePresentation { :>> label = "dispatch"; } }
    }

    view diagram : FpIbdView {
        doc /* Type classes replace manual dispatch with polymorphic use */
        expose PolymorphicDispatch;
        render fpIbdDiagram;
    }
}
