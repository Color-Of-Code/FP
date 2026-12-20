package OpticsMotivation {
    private import FpDiagram::*;

    item def Person;
    item def String;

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
        item person : Person { out value : Person; }
        item city : String { out value : String; }
        action rebuild : RebuildPerson {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Without a lens, every intermediate immutable record must be reconstructed.";
            }
        }
        item rebuilt : Person { in value : Person; }

        item path {
            out value;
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
        item updated : Person { in value : Person; }

        flow from person.value to rebuild.person;
        flow from city.value to rebuild.city;
        flow from rebuild.updated to rebuilt.value;
        flow from person.value to set.person;
        flow from path.value to set.lens;
        flow from city.value to set.city;
        flow from set.updated to updated.value;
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
