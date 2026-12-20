// SysML v2 — Prob bind: implementation activity (law of total probability)
// For each outcome (a, pa) in the distribution, apply f to get a sub-distribution,
// then weight each (b, pb) by pa. Collect all weighted outcomes into Prob b.
// This is P(B=b) = Σ_a P(B=b | A=a) · P(A=a) — Bayes / law of total probability.

package ProbBindImpl {
    private import FpDiagram::*;

    item def Double;
    item def a;

    action def ApplyBranch {
        in  a_val  : a;
        in  pa     : Double;          // probability of this a outcome
        in  f {
            @FpNodePresentation {
                :>> typeLabel = "a ⟶ Prob b";
            }
        }
        out sub_b {        // conditional distribution for this branch
            @FpNodePresentation {
                :>> typeLabel = "Prob b";
            }
        }
    }

    action def WeightBranch {
        in  sub_b {
            @FpNodePresentation {
                :>> typeLabel = "Prob b";
            }
        }
        in  pa       : Double;
        out weighted { // each (b, pb) scaled by pa
            @FpNodePresentation {
                :>> typeLabel = "[(b, pa·pb)]";
            }
        }
    }

    action def Merge {
        in  w1 {
            @FpNodePresentation {
                :>> typeLabel = "[(b, pa·pb)]";
            }
        }
        in  w2 {
            @FpNodePresentation {
                :>> typeLabel = "[(b, pa·pb)]";
            }
        }
        out dist_b {         // marginal distribution over b
            @FpNodePresentation {
                :>> typeLabel = "Prob b";
            }
        }
    }

    action def ProbBindProcess {
        item dist_a {
            out value;
            @FpNodePresentation {
                :>> label = "Prob a";
                :>> role = "type";
                :>> tooltip = "Prob a = [(a, p)] — each (a, pa) is an outcome with probability pa. Repeats for every element (∀ a).";
            }
        }
        item f {
            out value;
            @FpNodePresentation {
                :>> label = "a ⟶ Prob b";
                :>> role = "hof";
                :>> tooltip = "(a ⟶ Prob b) — conditional distribution: given each outcome a, returns a distribution over b";
            }
        }
        // two representative branches (pattern repeats ∀ a in dist_a)
        item a1      : a {
            inout value : a;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "Outcome a1 from Prob a";
            }
        }
        item pa1     : Double {        // P(A = a1)
            inout value : Double;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "P(A = a1) — probability of outcome a1";
            }
        }
        item a2      : a {
            inout value : a;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "Outcome a2 from Prob a";
            }
        }
        item pa2     : Double {        // P(A = a2)
            inout value : Double;
            @FpNodePresentation {
                :>> role = "value";
                :>> tooltip = "P(A = a2) — probability of outcome a2";
            }
        }
        action branch1 : ApplyBranch {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Apply f(a1): get the conditional distribution Prob b given A = a1";
            }
        }
        action branch2 : ApplyBranch {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Apply f(a2): get the conditional distribution Prob b given A = a2";
            }
        }
        item sub1 {
            inout value;
            @FpNodePresentation {
                :>> label = "Prob b";
                :>> role = "type";
                :>> tooltip = "Prob b — conditional distribution for branch a1";
            }
        }
        item sub2 {
            inout value;
            @FpNodePresentation {
                :>> label = "Prob b";
                :>> role = "type";
                :>> tooltip = "Prob b — conditional distribution for branch a2";
            }
        }
        action weight1 : WeightBranch {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Scale: each (b, pb) in sub1 gets weight pa1 * pb — P(B=b | A=a1) * P(A=a1)";
            }
        }
        action weight2 : WeightBranch {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Scale: each (b, pb) in sub2 gets weight pa2 * pb — P(B=b | A=a2) * P(A=a2)";
            }
        }
        item w1 {
            inout value;
            @FpNodePresentation {
                :>> label = "[(b, pa1·pb)]";
                :>> role = "value";
                :>> tooltip = "[(b, pa1·pb)] — weighted outcomes for branch a1";
            }
        }
        item w2 {
            inout value;
            @FpNodePresentation {
                :>> label = "[(b, pa2·pb)]";
                :>> role = "value";
                :>> tooltip = "[(b, pa2·pb)] — weighted outcomes for branch a2";
            }
        }
        action 'merge'   : Merge {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Concatenate: w1 ++ w2 (and repeat for all other branches). Result is the marginal distribution P(B).";
            }
        }
        item dist_b {
            in value;
            @FpNodePresentation {
                :>> label = "Prob b";
                :>> role = "type";
                :>> tooltip = "Prob b — the marginal distribution: P(B=b) = Σ_a P(B=b|A=a)·P(A=a)";
            }
        }

        flow from dist_a.value to a1.value { @FpEdgePresentation { :>> label = "∀ a"; } }
        flow from dist_a.value to pa1.value { @FpEdgePresentation { :>> label = "∀ a"; } }
        flow from dist_a.value to a2.value { @FpEdgePresentation { :>> label = "∀ a"; } }
        flow from dist_a.value to pa2.value { @FpEdgePresentation { :>> label = "∀ a"; } }

        flow from a1.value to branch1.a_val;
        flow from pa1.value to branch1.pa;
        flow from f.value to branch1.f;
        flow from branch1.sub_b to sub1.value;
        flow from sub1.value to weight1.sub_b;
        flow from pa1.value to weight1.pa;
        flow from weight1.weighted to w1.value;

        flow from a2.value to branch2.a_val;
        flow from pa2.value to branch2.pa;
        flow from f.value to branch2.f;
        flow from branch2.sub_b to sub2.value;
        flow from sub2.value to weight2.sub_b;
        flow from pa2.value to weight2.pa;
        flow from weight2.weighted to w2.value;

        flow from w1.value to 'merge'.w1;
        flow from w2.value to 'merge'.w2;
        flow from 'merge'.dist_b to dist_b.value;

        first branch1 then weight1;
        first branch2 then weight2;
        first weight1 then 'merge';
        first weight2 then 'merge';
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "bind";
        }
        doc /*Prob bind: apply f per outcome, weight by pa, merge — law of total probability — also called: flatMap, SelectMany, >>=*/
        expose ProbBindProcess;
        render fpActivityDiagram;
    }
}

