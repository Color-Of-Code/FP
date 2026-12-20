package Bridge {
    public import FpDiagram::*;
}

package PortableRelationships {
    private import FpDiagram::*;

    action def Check {
        in candidate : ScalarValues::Integer;
        out accepted : ScalarValues::Integer;
    }

    action def Report {
        in reason : ScalarValues::Integer;
    }

    action def Route {
        item input {
            out value : ScalarValues::Integer;
        }
        decide test {
            in value : ScalarValues::Integer;
            out passed : ScalarValues::Integer;
            out failed : ScalarValues::Integer;
            out isValid : ScalarValues::Boolean;
        }
        action check : Check {
            @Bridge::FpNodePresentation { :>> label = "Check input"; }
        }
        action report : Report;
        action log;

        flow from input.value to test.value;
        flow toCheck from test.passed to check.candidate {
            @Bridge::FpEdgePresentation { :>> label = "valid"; }
        }
        flow toReport from test.failed to report.reason;
        first test if test.isValid then toCheck;
        first test if not test.isValid then toReport;
        first check then log;

        comment why about test /* Only valid input reaches check. */
    }

    view diagram : FpActivityView {
        doc /* Portable relationships */
        expose Route;
        render fpActivityDiagram;
        @Bridge::FpViewPresentation { :>> direction = "LR"; }
    }
}
