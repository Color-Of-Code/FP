package OpticsMotivation {
    private import FpDiagram::*;

    action def RebuildPerson {
        in  person : Person;
        in  city : String;
        out updated : Person;
    }

    action def SetCity {
        in  person : Person;
        in  lens {
            @FpNodePresentation {
                :>> typeLabel = "Lens Person String";
            }
        }
        in  city : String;
        out updated : Person;
    }

    action def NestedUpdate {
        item person : Person;
        item city : String;
        action rebuild : RebuildPerson {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Without a lens, every intermediate immutable record must be reconstructed.";
            }
        }
        item rebuilt : Person;

        item path {
            @FpNodePresentation {
                :>> label = "Lens Person String";
                :>> role = "hof";
                :>> tooltip = "A composed lens focuses from Person through Address to the city name.";
            }
        }
        action set : SetCity {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "set updates the focused field and returns a new Person.";
            }
        }
        item updated : Person;

        flow from person to rebuild;
        flow from city to rebuild;
        flow from rebuild to rebuilt;
        flow from person to set;
        flow from path to set;
        flow from city to set;
        flow from set to updated;
    }

    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "lens update";
            :>> direction = "LR";
        }
        doc /*optics motivation*/
        expose NestedUpdate;
        render fpActivityDiagram;
    }
}
