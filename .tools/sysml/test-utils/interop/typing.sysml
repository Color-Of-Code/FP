package TypeLibrary {
    private import FpDiagram::*;

    action def 'evaluate value' {
        in _ : ScalarValues::Integer;
        out result : ScalarValues::Integer {
            @FpNodePresentation { :>> label = ""; }
        }
    }
}

package PortableValues {
    private import FpDiagram::*;

    action def Compute {
        attribute 'starting value' : ScalarValues::Integer = -3;
        action evaluate : TypeLibrary::'evaluate value';
        item expression {
            @FpNodePresentation { :>> label = "3 + 3"; }
        }
    }

    view diagram : FpDiagram::FpActivityView {
        doc /* Portable typed values */
        expose Compute;
        render fpActivityDiagram;
    }
}
