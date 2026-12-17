package FunctionMapping {
    private import FpDiagram::*;

    action def Mapping {
        item zero : "0";
        item one : "1";
        item two : "2";
        item twiceZero : "0";
        item twiceOne : "2";
        item twiceTwo : "4";

        flow from zero to twiceZero : "double";
        flow from one to twiceOne : "double";
        flow from two to twiceTwo : "double";
    }

    #FpViewPresentation { name = "Image: {0, 2, 4}"; }
    view diagram : FpActivityView {
        doc /* double: domain {0, 1, 2} ⟶ codomain {0, 1, 2, 3, 4} */
        expose Mapping;
        render fpActivityDiagram;
    }
}
