package FunctionTotality {
    private import FpDiagram::*;

    action def Comparison {
        item zero : "x = 0";
        item one : "x = 1";
        item two : "x = 2";

        item twiceZero : "0";
        item twiceOne : "2";
        item twiceTwo : "4";
        item missing : "undefined";
        item divideByOne : "2";
        item divideByTwo : "1";

        flow from zero to twiceZero : "double x";
        flow from zero to missing : "2 div x";
        flow from one to twiceOne : "double x";
        flow from one to divideByOne : "2 div x";
        flow from two to twiceTwo : "double x";
        flow from two to divideByTwo : "2 div x";
    }

    view diagram : FpActivityView {
        doc /* On inputs 0, 1 and 2, double is total but 2 div x is undefined at 0 */
        expose Comparison;
        render fpActivityDiagram;
    }
}
