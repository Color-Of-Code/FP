package FunctionDeclaration {
    private import FpDiagram::*;

    part def Signature {
        port in x : Integer;
        port out result : Integer;

        part double {
            @FpNodePresentation {
                :>> typeLabel = "Integer ⟶ Integer";
                :>> role = "function";
            }
            port in _ : Integer {
                @FpNodePresentation {
                    :>> label = "";
                }
            }
            port out y : Integer;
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
