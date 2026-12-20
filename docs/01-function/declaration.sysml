package FunctionDeclaration {
    private import FpDiagram::*;

    part def Signature {
        port x {
            in value : ScalarValues::Integer;
            @FpNodePresentation { :>> typeLabel = "Integer"; }
        }
        port result {
            out value : ScalarValues::Integer;
            @FpNodePresentation { :>> typeLabel = "Integer"; }
        }

        part double {
            @FpNodePresentation {
                :>> typeLabel = "Integer ⟶ Integer";
                :>> role = "function";
            }
            port _ {
                in value : ScalarValues::Integer;
                @FpNodePresentation {
                    :>> typeLabel = "Integer";
                    :>> label = "";
                }
            }
            port y {
                out value : ScalarValues::Integer;
                @FpNodePresentation { :>> typeLabel = "Integer"; }
            }
        }

        connection connect x to double._;
        connection connect double.y to result;
    }

    view diagram : FpIbdView {
        doc /* double :: Integer ⟶ Integer */
        expose Signature;
        render fpIbdDiagram;
    }
}
