package FunctionDeclaration {
    private import FpDiagram::*;

    part def Signature {
        port in x : Integer;
        port out result : Integer;

        part double : "Integer ⟶ Integer" {
            @FpNodePresentation {
                :>> role = "function";
            }
            port in _ : Integer;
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
