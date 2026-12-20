package TypeClassesMotivation {
    private import FpDiagram::*;

    part def PolymorphicDispatch {
        part showInt : "showInt :: Int ⟶ String" {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Manual dispatch requires a separate function for each type.";
            }
        }
        part showBool : "showBool :: Bool ⟶ String";
        part showClass : "class Show a where show :: a ⟶ String" {
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "A type class groups the shared operation behind one contract.";
            }
        }
        part intInstance : "instance Show Int" {
            @FpNodePresentation {
                :>> role = "function";
            }
        }
        part boolInstance : "instance Show Bool";
        part print : "print :: Show a ⇒ a ⟶ IO ()" {
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "One polymorphic client works with every Show instance.";
            }
        }

        connection connect showClass to intInstance : "implements";
        connection connect showClass to boolInstance : "implements";
        connection connect intInstance to print : "dispatch";
        connection connect boolInstance to print : "dispatch";
    }

    view diagram : FpIbdView {
        doc /* Type classes replace manual dispatch with polymorphic use */
        expose PolymorphicDispatch;
        render fpIbdDiagram;
    }
}
