package TraversalOptic {
    private import FpDiagram::*;

    item def S;

    action def CollectTargets {
        in  optic {
            @FpNodePresentation {
                :>> typeLabel = "Traversal S A";
            }
        }
        in  source : S;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "[A]";
                :>> label = "";
            }
        }
    }

    action def ModifyTargets {
        in  optic {
            @FpNodePresentation {
                :>> typeLabel = "Traversal S A";
            }
        }
        in  transform {
            @FpNodePresentation {
                :>> typeLabel = "A ⟶ A";
            }
        }
        in  source : S;
        out _ : S {
            @FpNodePresentation {
                :>> label = "";
            }
        }
    }

    action def TraversalProcess {
        item source : S { out value : S; }
        item optic {
            out value;
            @FpNodePresentation {
                :>> label = "Traversal S A";
            }
        }
        action collect : CollectTargets;
        item targets {
            in value;
            @FpNodePresentation {
                :>> label = "[A]";
            }
        }

        item transform {
            out value;
            @FpNodePresentation {
                :>> label = "A ⟶ A";
                :>> role = "hof";
                :>> tooltip = "Applied to every focused A; there may be zero, one, or many targets.";
            }
        }
        action modify : ModifyTargets;
        item updated : S { in value : S; }

        flow from optic.value to collect.optic { @FpEdgePresentation { :>> label = "Traversal S A"; } }
        flow from source.value to collect.source { @FpEdgePresentation { :>> label = "S"; } }
        flow from collect._ to targets.value { @FpEdgePresentation { :>> label = "zero or more A"; } }

        flow from optic.value to modify.optic { @FpEdgePresentation { :>> label = "Traversal S A"; } }
        flow from transform.value to modify.transform { @FpEdgePresentation { :>> label = "A ⟶ A"; } }
        flow from source.value to modify.source { @FpEdgePresentation { :>> label = "S"; } }
        flow from modify._ to updated.value { @FpEdgePresentation { :>> label = "same structure, all foci modified"; } }
    }

    view diagram : FpActivityView {
        doc /*Traversal updates and collects zero or more targets*/
        expose TraversalProcess;
        render fpActivityDiagram;
    }
}
