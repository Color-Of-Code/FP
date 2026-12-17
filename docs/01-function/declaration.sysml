package FunctionDeclaration {
    private import FpDiagram::*;

    part def Signature {
        port in x : Integer;
        port out result : Integer;

        #FpNodePresentation { role = "function"; }
        part double : "Integer ⟶ Integer" {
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
